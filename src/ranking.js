import {rankRecords} from './rankProgress.js'
import {normalizeName,rankModes} from './rankRules.js'
import {accountName,profile,activateProfile,guestData,imported,synced,retryLocal} from './profileStore.js'

const legacyKey='vb1.ranking',offline='vb1.offline',rememberKey='vb1.signedIn'
const messages={
  unavailable:'Brak połączenia z serwerem. Spróbuj ponownie.',
  credentials:'Nieprawidłowa nazwa gracza lub hasło.',
  session:'Sesja wygasła. Zaloguj się ponownie.',
  claim:'Nie udało się potwierdzić profilu. Jeśli masz już hasło, wybierz logowanie.',
  taken:'Ta nazwa jest już zajęta. Wybierz inną.',
  busy:'Za dużo prób. Odczekaj kilka minut i spróbuj ponownie.',
  stale:'Na innym urządzeniu jest nowszy zapis.',
  profile:'Nie udało się zapisać profilu. Sprawdź dane zapisów.',
  action:'Nie udało się wysłać danych. Sprawdź rozmiar zapisów.'
}
export function legacyProfile(){
  try{
    const data=JSON.parse(localStorage.getItem(legacyKey))
    const name=normalizeName(data?.name)
    if(/^[a-f0-9]{64}$/.test(data?.token))return {name,token:data.token}
  }catch{}
}
async function request(input,options={}){
  let response,data
  try{
    response=await fetch('/api/ranking',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),
      signal:AbortSignal.timeout(16000),...options
    })
    data=await response.json()
  }catch{throw new Error(messages.unavailable)}
  if(!response.ok){
    const reason=input.action==='recover'&&data.error==='credentials'?'Nazwa gracza lub kod odzyskiwania są nieprawidłowe.':messages[data.error]
    throw Object.assign(new Error(reason||messages.unavailable),{kind:data.error})
  }
  return data
}
function remember(value){
  // The actual session is an HttpOnly cookie. This marker only controls
  // whether to show the login page while booting.
  try{
    sessionStorage.removeItem(offline)
    if(value)localStorage.setItem(rememberKey,'1')
    else localStorage.removeItem(rememberKey)
  }catch{}
}
export function ranking(stats,render,onStatus){
  let cached,stamp=0,pending,release,mode='solo',generation=0
  function selectMode(next){
    if(!Object.hasOwn(rankModes,next)||mode===next)return
    mode=next
    cached=null
    generation++
  }
  // Tabs share cookies and the local backup. Only one can edit at a time.
  async function lock(){
    if(!navigator.locks||release)return
    await new Promise((resolve,reject)=>{
      navigator.locks.request('vb1.profile',{ifAvailable:true},held=>{
        if(!held)return reject(Error('Konto jest otwarte w innej karcie. Zamknij ją i odśwież stronę.'))
        return new Promise(done=>{release=done;resolve()})
      }).catch(reject)
    })
  }
  function unlock(){
    release?.()
    release=null
    cached=null
  }
  window.addEventListener('pagehide',unlock)
  function skipped(){
    try{return sessionStorage.getItem(offline)==='1'}catch{return false}
  }
  function skip(){
    try{sessionStorage.setItem(offline,'1')}catch{}
  }
  function returning(){
    try{return !!localStorage.getItem(rememberKey)}catch{return false}
  }
  async function restore(){
    await lock()
    try{activateProfile(await request({action:'session'}))}
    catch(error){
      unlock()
      if(error.kind==='session')remember(false)
      throw error
    }
  }
  async function authenticate(input){
    const legacy=legacyProfile()
    const claim=input.action==='claim'
    if(claim&&(!legacy||legacy.name&&input.name!==legacy.name))throw Error(messages.claim)
    if(claim||input.action==='register'){
      // An existing 2.9.1 save belongs only to its original name.
      const transfer=claim||!legacy?.name
      if(claim)input.token=legacy.token
      try{input.cloud=transfer?guestData():{}}
      catch{throw Error(messages.profile)}
      input.records=transfer?rankRecords(stats):{}
    }
    if(input.action!=='rotate')await lock()
    let result
    try{result=await request(input)}
    finally{
      if(input.action==='recover'||(!result&&input.action!=='rotate'))unlock()
    }
    if(input.action==='recover'||input.action==='rotate')return result
    remember(true)
    activateProfile(result)
    if(input.cloud)imported(input.cloud)
    if(claim||!legacy?.name&&input.action==='register'){
      try{localStorage.removeItem(legacyKey)}catch{}
    }
    cached=null
    return result
  }
  async function send(player,leaving){
    const changes=player.changes
    const input={action:'sync',name:player.name,revision:player.revision,cloud:player.cloud,records:rankRecords(stats)}
    player.syncing=true
    onStatus()
    try{
      const data=await request(input,{keepalive:leaving&&JSON.stringify(input).length<60000})
      synced(player,changes,data.revision)
      player.failure=null
      cached=null
    }catch(error){
      player.failure=error
      if(error.kind==='stale'){
        const latest=await request({action:'session'})
        if(latest.name===player.name){
          if(JSON.stringify(latest.cloud)===JSON.stringify(player.cloud)){
            synced(player,player.changes,latest.revision)
            player.failure=null
            return
          }
          player.conflict=latest
        }
      }
      throw error
    }finally{
      player.syncing=false
      onStatus()
    }
  }
  async function sync(leaving=false){
    if(pending)await pending
    const player=profile()
    if(!player?.dirty)return
    if(player.conflict)throw new Error(messages.stale)
    if(!pending)pending=send(player,leaving).finally(()=>{pending=null})
    await pending
  }
  function flush(leaving=false){return sync(leaving).catch(()=>{})}
  async function logout(){
    await sync()
    await request({action:'logout'})
    remember(false)
    activateProfile(null)
    unlock()
  }
  async function resolve(useRemote){
    const remote=profile().conflict
    if(useRemote)activateProfile(remote,false)
    else{retryLocal();await sync()}
    cached=null
  }
  async function load(offset=0,limit=50){
    const player=profile(),selected=mode,id=++generation
    await flush()
    if(id!==generation||player!==profile())throw new Error(messages.unavailable)
    const response=await fetch('/api/ranking?offset='+offset+'&limit='+limit+'&mode='+selected,{
      credentials:player?'same-origin':'omit',signal:AbortSignal.timeout(9000)
    })
    const data=await response.json()
    if(!response.ok||!Array.isArray(data.rows)||id!==generation||player!==profile())throw new Error(messages.unavailable)
    if(player&&!data.unranked&&!data.notPlayed&&data.me?.name!==accountName()){
      player.failure=Object.assign(new Error(messages.session),{kind:'session'})
      onStatus()
      data.me=null
    }
    if(!offset){
      stamp=Date.now()
      cached={...data,rows:data.rows.slice(0,10)}
    }
    return data
  }
  async function refresh(force=false){
    if(!force&&cached&&!profile()?.dirty&&Date.now()-stamp<30000)return render(cached,mode)
    if(!cached)render(null,mode)
    const request=load(0,10),id=generation
    try{
      const data=await request
      if(id===generation)render(data,mode)
    }catch{
      if(id===generation){cached=null;render({error:true},mode)}
    }
  }
  return {name:accountName,mode:()=>mode,selectMode,authenticate,restore,returning,logout,unlock,skipped,skip,refresh,flush,sync,resolve,load}
}
