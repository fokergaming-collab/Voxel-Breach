import {createHash,randomBytes,scrypt,timingSafeEqual} from 'node:crypto'
import {gzipSync,gunzipSync} from 'node:zlib'
import {promisify} from 'node:util'
import {MIN_PASSWORD_LENGTH,nameKey,normalizeName,validateProgress,mergeProgress,rankModes} from '../src/rankRules.js'
import {displayName,recordsOf} from './moderation.js'

const derive=promisify(scrypt)
const digest=value=>createHash('sha256').update(value).digest('hex')
const hex64=/^[a-f0-9]{64}$/
const random=()=>randomBytes(32).toString('hex')
const cookie=process.env.VERCEL?'__Host-vbSession':'vbSession'
const day=86400
export const fail=(status,error)=>({status,data:{error}})
const denied=()=>fail(401,'credentials')
const expired=()=>fail(401,'session')

function sessionHeader(token,seconds){
  const ttl=seconds===null?'':'; Max-Age='+seconds
  return cookie+'='+token+'; Path=/; HttpOnly; SameSite=Strict'+(process.env.VERCEL?'; Secure':'')+ttl
}
export function sessionKey(req){
  const entry=req.headers.cookie?.split(/;\s*/).find(s=>s.startsWith(cookie+'='))
  const token=entry?.slice(cookie.length+1)
  return token&&hex64.test(token)?digest(token):null
}
export function currentAccount(players,key){
  return key&&players.find(p=>p.sessions?.some(s=>s.key===key&&s.until>Date.now()))
}

// Only password verifiers and digests of high-entropy secrets go into the
// private store. Bound concurrent scrypt work on each server instance.
let busy=0
async function verifier(password,salt=randomBytes(16).toString('hex')){
  if(busy>=4)return null
  busy++
  try{
    const hash=await derive(password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024})
    return {salt,hash:hash.toString('hex')}
  }finally{busy--}
}

const isObject=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
// A partial update can only improve the submitted modes. Old clients send
// one progress object, which has always represented the solo leaderboard.
function mergeRecords(current,input){
  const submitted=Object.hasOwn(input,'records')?input.records:{solo:input.progress}
  if(!isObject(submitted))return null
  const next={...current}
  let changed=false
  for(const [mode,value] of Object.entries(submitted)){
    if(!Object.hasOwn(rankModes,mode))return null
    const progress=validateProgress(value)
    if(!progress)return null
    const before=current[mode]
    next[mode]=before?mergeProgress(before,progress):progress
    if(!before||Object.keys(progress).some(k=>next[mode][k]!==before[k]))changed=true
  }
  return changed?next:current
}
const fields=new Set(['stats','revenge','mastery','slot1','slot2','slot3'])
function safeTree(value,depth=0){
  if(depth>32)return false
  if(typeof value==='string')return !/[<>]/.test(value)
  if(typeof value==='number')return Number.isFinite(value)
  if(value===null||typeof value!=='object')return true
  return Object.entries(value).every(([k,v])=>!['__proto__','constructor','prototype'].includes(k)&&
    !/[<>]/.test(k)&&safeTree(v,depth+1))
}
function snapshot(cloud){
  if(!isObject(cloud)||!Object.entries(cloud).every(([k,v])=>fields.has(k)&&isObject(v))||!safeTree(cloud))return
  const stats=cloud.stats
  if(stats){
    for(const k of ['kills','bosses','best','lvl','streak','runs']){
      if(k in stats&&(!Number.isSafeInteger(stats[k])||stats[k]<0))return
    }
    if(['unlocked','classes','newClasses'].some(k=>k in stats&&!Array.isArray(stats[k])))return
  }
  return gzipSync(JSON.stringify(cloud)).toString('base64')
}
function restore(player){
  const cloud=JSON.parse(gunzipSync(Buffer.from(player.save,'base64'),{maxOutputLength:2*1024*1024}))
  const data={name:player.name,cloud,revision:player.revision}
  const label=displayName(player.name)
  if(label!==player.name)data.displayName=label
  return data
}
function issue(player,remember,previous,code){
  const token=random(),ttl=remember?30*day:day/2
  const session={key:digest(token),until:Date.now()+ttl*1000}
  const active=player.sessions.filter(s=>s.until>Date.now()&&s.key!==previous)
  player.sessions=[...active.slice(-5),session]
  return {write:true,header:sessionHeader(token,remember?ttl:null),data:{...restore(player),code}}
}
function rotateCode(player){
  const secret=randomBytes(16).toString('hex').toUpperCase()
  player.recovery=digest(secret)
  return secret.match(/.{4}/g).join('-')
}

// Apply the request to a fresh copy on every conditional-write retry.
// Password checks are tied to the verifier we actually read.
export async function accountAction(players,key,input){
  const {action}=input
  const active=currentAccount(players,key)
  if(action==='session')return active?{data:restore(active)}:expired()
  if(action==='logout'){
    if(active)active.sessions=active.sessions.filter(s=>s.key!==key)
    return {write:!!active,data:{ok:true},header:sessionHeader('',0)}
  }
  const name=normalizeName(input.name)
  if(!name)return fail(400,'name')
  if(action==='sync'){
    if(!active||active.name!==name)return expired()
    if(active.revision!==input.revision)return fail(409,'stale')
    const current=recordsOf(active),records=mergeRecords(current,input),save=snapshot(input.cloud)
    if(!records||!save)return fail(400,'profile')
    const write=save!==active.save||records!==current
    if(write)Object.assign(active,{records,save,revision:active.revision+1})
    return {write,data:{revision:active.revision}}
  }

  const player=players.find(p=>nameKey(p.name)===nameKey(name))
  const {password,remember}=input
  if(typeof password!=='string'||password.length<MIN_PASSWORD_LENGTH||password.length>128||!password.trim())return fail(400,'password')
  if(action==='login'||action==='rotate'){
    if(action==='rotate'&&(!active||active!==player))return expired()
    const candidate=await verifier(password,player?.password?.salt)
    if(!candidate)return fail(429,'busy')
    if(!player?.password||!timingSafeEqual(Buffer.from(player.password.hash,'hex'),Buffer.from(candidate.hash,'hex')))return denied()
    if(action==='rotate')return {write:true,data:{code:rotateCode(player)}}
    return issue(player,remember===true,key)
  }
  if(action==='recover'){
    const code=typeof input.code==='string'?input.code.replace(/[-\s]/g,'').toUpperCase():''
    if(!player?.password||!/^[0-9A-F]{32}$/.test(code)||player.recovery!==digest(code))return denied()
    const next=await verifier(password)
    if(!next)return fail(429,'busy')
    player.password=next
    player.sessions=[]
    return {write:true,data:{code:rotateCode(player)}}
  }
  if(action==='claim'){
    // This is the only use of 2.9.1 device tokens. A claimed account can
    // never fall back to passwordless login or be claimed a second time.
    if(!player||player.password||typeof input.token!=='string'||!hex64.test(input.token)||
      player.owner!==digest(input.token))return fail(403,'claim')
  }else if(action==='register'){
    if(player)return fail(409,'taken')
  }else return fail(400,'action')
  const records=mergeRecords(recordsOf(player),input),save=snapshot(input.cloud)
  if(!records||!save)return fail(400,'profile')
  const hash=await verifier(password)
  if(!hash)return fail(429,'busy')
  const account=player??{name}
  Object.assign(account,{records,password:hash,save,revision:1,sessions:[]})
  delete account.owner
  if(!player)players.push(account)
  return issue(account,remember===true,key,rotateCode(account))
}
