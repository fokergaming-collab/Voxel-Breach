import {rankProgress} from './rankProgress.js'
import {normalizeName} from './rankRules.js'

const storage='vb1.ranking',offline='vb1.offline'
const unavailable='Nie udało się połączyć z rankingiem. Spróbuj ponownie lub zagraj offline.'
const storageError='Włącz zapisywanie danych w przeglądarce lub zagraj offline.'
function profile(){
  try{
    const data=JSON.parse(localStorage.getItem(storage))
    if(/^[a-f0-9]{64}$/.test(data?.token))return {name:normalizeName(data.name),token:data.token}
  }catch{}
  return null
}
function remember(data){
  try{localStorage.setItem(storage,JSON.stringify(data))}catch{throw new Error(storageError)}
}
function registration(){
  const saved=profile()
  if(saved)return saved
  const bytes=crypto.getRandomValues(new Uint8Array(32))
  const device={token:Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('')}
  // Persist before sending so a timeout during registration is recoverable.
  remember(device)
  return device
}

export function ranking(stats,render,onConflict){
  let latest=0,cached,stamp=0,lastSent
  const name=()=>profile()?.name
  function skipped(){
    try{return sessionStorage.getItem(offline)==='1'}catch{return false}
  }
  function skip(){
    try{sessionStorage.setItem(offline,'1')}catch{}
  }
  async function load(offset=0,limit=50,account=profile()){
    const progress=account?.name?rankProgress(stats):null
    const body=progress?JSON.stringify({...account,progress}):null
    const seq=++latest
    let response,data
    try{
      response=await fetch('/api/ranking?offset='+offset+'&limit='+limit,{
        method:body?'POST':'GET',body,keepalive:true,signal:AbortSignal.timeout(9000),
        headers:body?{'Content-Type':'application/json'}:{}
      })
      data=await response.json()
    }catch{throw new Error(unavailable)}
    if(response.status===409){
      const error='Ta nazwa jest już zajęta. Wybierz inną.'
      if(account.name===name()){
        remember({token:account.token})
        onConflict(error)
      }
      throw new Error(error)
    }
    if(!response.ok||!Array.isArray(data.rows)||body&&!normalizeName(data.me?.name))throw new Error(unavailable)
    if(body&&profile()?.token===account.token&&name()!==data.me.name){
      remember({token:account.token,name:data.me.name})
    }
    if(seq===latest){
      lastSent=JSON.stringify(progress)
      stamp=Date.now()
      if(offset===0)cached={...data,rows:data.rows.slice(0,10)}
      else cached=null
    }
    return data
  }
  async function join(input){
    const device=navigator.locks?await navigator.locks.request(storage,registration):registration()
    await load(0,10,{...device,name:device.name||input})
    try{sessionStorage.removeItem(offline)}catch{}
  }
  function changed(){
    return name()&&lastSent!==JSON.stringify(rankProgress(stats))
  }
  async function refresh(force=false){
    if(!force&&cached&&!changed()&&Date.now()-stamp<30000)return render(cached)
    if(!cached)render(null)
    try{render(await load(0,10))}
    catch{cached=null;render({error:true})}
  }
  function flush(){
    if(changed())load(0,10).catch(()=>{})
  }
  return {name,join,skipped,skip,refresh,flush,load}
}
