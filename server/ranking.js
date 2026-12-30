import {createHash} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'
import {nameKey,normalizeName,validateProgress,mergeProgress,rankPlayers} from '../src/rankRules.js'

// Only the browser knows the original random key. The public projection never
// contains the key or its digest, including when a player asks for their row.
function submission(data){
  const name=normalizeName(data?.name),progress=validateProgress(data?.progress)
  if(!name||!progress||typeof data.token!=='string'||!/^[a-f0-9]{64}$/.test(data.token))return null
  const owner=createHash('sha256').update(data.token).digest('hex')
  return {owner,name,...progress}
}

async function update(store,player){
  for(let attempt=0;attempt<6;attempt++){
    const {players,version}=await store.read()
    if(!player)return {players}
    const current=players.find(p=>p.owner===player.owner)
    if(current){
      // Reusing a browser key always returns its original profile, even if a
      // previous registration response was lost or another tab won the race.
      const merged=mergeProgress(current,player)
      if(Object.keys(merged).every(k=>current[k]===merged[k]))return {players,name:current.name}
      Object.assign(current,merged)
    }else{
      if(players.some(p=>nameKey(p.name)===nameKey(player.name)))return null
      players.push(player)
    }
    if(await store.write(version,players))return {players,name:current?.name??player.name}
    await delay((10+Math.random()*20)*2**attempt)
  }
  throw new Error('Ranking busy')
}

async function body(req){
  const limit=2048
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

export function rankingHandler(store){
  return async (req,res)=>{
    const reply=(status,data)=>{
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store'})
      res.end(JSON.stringify(data))
    }
    if(req.method!=='GET'&&req.method!=='POST')return reply(405,{error:'method'})
    if(req.headers['sec-fetch-site']==='cross-site')return reply(403,{error:'origin'})
    const params=new URL(req.url,'http://localhost').searchParams
    const limit=Number(params.get('limit')??10),offset=Number(params.get('offset')??0)
    if(!Number.isSafeInteger(offset)||offset<0||![10,50].includes(limit))return reply(400,{error:'page'})
    let player
    if(req.method==='POST'){
      try{player=submission(await body(req))}catch{}
      if(!player)return reply(400,{error:'profile'})
    }
    try{
      const result=await update(store,player)
      if(!result)return reply(409,{error:'taken'})
      const ranked=rankPlayers(result.players)
      const me=result.name?ranked.find(row=>row.name===result.name):null
      return reply(200,{rows:ranked.slice(offset,offset+limit),offset,total:ranked.length,me})
    }catch(error){
      console.error('Ranking unavailable',error.name)
      return reply(503,{error:'unavailable'})
    }
  }
}
