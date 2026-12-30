import {setTimeout as delay} from 'node:timers/promises'
import {nameKey,rankModes} from '../src/rankRules.js'
import {rankingPage} from './moderation.js'
import {accountAction,currentAccount,fail,sessionKey} from './accounts.js'

const actions=new Set(['register','claim','login','recover','rotate','session','sync','logout'])
async function body(req){
  const limit=1024*1024
  if(!/^application\/json(?:;|$)/i.test(req.headers['content-type'])||Number(req.headers['content-length'])>limit)return
  if(req.body!==undefined){
    const data=req.body
    if(Buffer.byteLength(JSON.stringify(data))>limit)return
    return typeof data==='string'?JSON.parse(data):data
  }
  const chunks=[]
  let bytes=0
  for await(const chunk of req){
    bytes+=chunk.length
    if(bytes>limit)return
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString())
}

// Bound authentication bursts per instance, separately from gameplay saves.
function limiter(){
  const buckets=new Map()
  return (req,input)=>{
    if(['session','sync','logout'].includes(input.action))return false
    const ip=process.env.VERCEL?req.headers['x-forwarded-for']:req.socket?.remoteAddress
    const now=Date.now()
    for(const [id,b] of buckets)if(b.until<=now)buckets.delete(id)
    function exceeded(id,limit){
      const b=buckets.get(id)??{count:0,until:now+5*60*1000}
      if(buckets.size>=5000&&!buckets.has(id))return true
      buckets.set(id,b)
      return ++b.count>limit
    }
    return exceeded(ip,50)||exceeded(ip+':'+nameKey(input.name),12)
  }
}

async function processRequest(req,store,limited){
  if(req.method!=='GET'&&req.method!=='POST')return fail(405,'method')
  const site=req.headers['sec-fetch-site']
  if(site==='cross-site')return fail(403,'origin')
  const key=sessionKey(req)
  if(req.method==='GET'){
    const params=new URL(req.url,'http://localhost').searchParams
    const mode=params.get('mode')??'solo'
    if(!Object.hasOwn(rankModes,mode)||params.getAll('mode').length>1)return fail(400,'mode')
    const limit=Number(params.get('limit')??10),offset=Number(params.get('offset')??0)
    if(!Number.isSafeInteger(offset)||offset<0||![10,50].includes(limit))return fail(400,'page')
    const {players}=await store.read()
    const active=currentAccount(players,key)
    return {data:rankingPage(players,active,offset,limit,mode)}
  }
  if(site&&site!=='same-origin'&&site!=='none')return fail(403,'origin')
  if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)return fail(403,'origin')
  let input
  try{input=await body(req)}catch{}
  if(!actions.has(input?.action))return fail(400,'action')
  if(limited(req,input))return fail(429,'busy')
  if(input.action==='session'&&!key)return fail(401,'session')
  for(let attempt=0;attempt<6;attempt++){
    const {players,version}=await store.read()
    const result=await accountAction(players,key,input)
    if(!result.write||await store.write(version,players))return result
    await delay((10+Math.random()*20)*2**attempt)
  }
  return { ...fail(503,'unavailable'),reason:'conflict' }
}

export function rankingHandler(store){
  const limited=limiter()
  return async (req,res)=>{
    let result
    try{result=await processRequest(req,store,limited)}
    catch(error){
      console.error('Ranking unavailable',error.name)
      result=fail(503,'unavailable')
      result.reason=error.constructor.name
    }
    if(result.reason&&process.env.VERCEL_ENV==='preview'&&/^[a-zA-Z0-9_]+$/.test(result.reason))
      res.setHeader('X-Ranking-Status',result.reason)
    if(result.header)res.setHeader('Set-Cookie',result.header)
    res.writeHead(result.status??200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store'})
    res.end(JSON.stringify(result.data))
  }
}
