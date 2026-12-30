import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {createHash,randomBytes} from 'node:crypto'
import {mkdtemp,rm,rmdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {localRanking} from '../server/localRanking.js'
import {rankingHandler} from '../server/ranking.js'

const empty={best:0,weapons:0,classes:0,skills:0,skins:0,kills:0,bosses:0}
const password='Test1234-super-secret'
const account=name=>({action:'register',name,password,remember:true,cloud:{stats:{best:0}},progress:empty})
const session={action:'session'}
const sync=(name,revision,cloud,progress)=>({action:'sync',name,revision,cloud,progress})

async function serve(t,handler){
  const server=createServer(handler)
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>server.close())
  const url='http://127.0.0.1:'+server.address().port+'/api/ranking'
  return (data,cookie='',query='')=>fetch(url+query,{
    method:data?'POST':'GET',headers:{'Content-Type':'application/json',cookie},
    body:data?JSON.stringify(data):undefined
  })
}

function memoryBoard(players=[]){
  let version=0
  return {
    read(){return structuredClone({version,players})},
    write(expected,updated){
      if(version!==expected)return false
      version++
      players=updated
      return true
    }
  }
}

async function success(response){
  assert.equal(response.status,200)
  return response.json()
}

function cookieOf(response){
  assert.equal(response.status,200)
  const header=response.headers.get('set-cookie')
  assert.match(header,/;\s*HttpOnly\b/i)
  return header.split(';')[0]
}

test('rejects invalid accounts, old token submissions and malformed pages before writing',async t=>{
  const send=await serve(t,rankingHandler(memoryBoard()))
  const a=account('Żółw')
  const old={name:a.name,token:randomBytes(32).toString('hex'),progress:empty}
  assert.equal((await send(old)).status,400)
  for(const body of [
    {...a,password:'Test1234!ab'},{...a,name:'<b>'},{...a,progress:{...empty,best:101}},
    {...a,cloud:{stats:[]}},{...a,cloud:{slot1:{padding:'a'.repeat(2*1024*1024)}}}
  ])assert.equal((await send(body)).ok,false)
  assert.equal((await send(null,'','?offset=-1')).status,400)
  assert.equal((await send(null,'','?limit=999')).status,400)
  assert.equal((await send(session)).status,401)
  assert.equal((await send(sync(a.name,1,a.cloud,empty))).status,401)
  assert.deepEqual(await success(await send()),{total:0,rows:[],offset:0,me:null})
})

test('account, session, cloud and high scores survive restart without exposing private data',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'vb-ranking-')),file=join(dir,'test.sqlite')
  let board=localRanking(file)
  t.after(async()=>{board.close();await rm(file);await rmdir(dir)})
  const send=await serve(t,(req,res)=>board.handler(req,res))
  const name='Żółw',cloud={stats:{best:8},slot1:{seed:1234},mastery:{pistol:{xp:20}}}
  const result=await send({...account(name),cloud,progress:{...empty,best:8,score:123456}})
  const cookie=cookieOf(result),first=await success(result)
  assert.match(result.headers.get('set-cookie'),/Max-Age=[1-9]/i)
  assert.ok(first.code)
  assert.deepEqual(first,{name,cloud,revision:1,code:first.code})
  assert.equal((await send(account('żÓŁW'))).status,409)
  const row={...empty,name,rank:1,best:8,score:800}
  assert.deepEqual(await success(await send(null,cookie)),{total:1,rows:[row],offset:0,me:row})
  assert.equal((await send(sync('Other',1,cloud,empty),cookie)).ok,false)
  const next={...cloud,stats:{best:8,skills:{power:1}},revenge:{balance:250},slot2:{seed:567},slot3:{seed:89}}
  const update=sync(name,1,next,{...empty,skills:1})
  assert.equal((await success(await send(update,cookie))).revision,2)
  assert.equal((await success(await send({...update,revision:2},cookie))).revision,2)
  assert.equal((await send(sync(name,1,cloud,{...empty,best:99}),cookie)).status,409)
  board.close()
  board=localRanking(file)
  const updated={...row,skills:1,score:825}
  assert.deepEqual(await success(await send()),{total:1,rows:[updated],offset:0,me:null})
  assert.deepEqual(await success(await send(null,cookie,'?offset=1&limit=50')),{total:1,rows:[],offset:1,me:updated})
  const profile={name,cloud:next,revision:2}
  assert.deepEqual(await success(await send(session,cookie)),profile)
  const login=await send({action:'login',name:'żółw',password})
  cookieOf(login)
  assert.doesNotMatch(login.headers.get('set-cookie'),/Max-Age|Expires/i)
  assert.deepEqual(await success(login),profile)
})

test('existing profiles are rescored and reordered on read without logging in or rewriting storage',async t=>{
  const players=[
    {...empty,name:'Adam',best:10,kills:40},
    {...empty,name:'Ewa',best:9,kills:60,skills:1,bosses:1}
  ]
  const send=await serve(t,rankingHandler({read:()=>({players})}))
  const data=await (await send()).json()
  assert.deepEqual(data.rows.map(p=>[p.rank,p.name,p.score]),[[1,'Ewa',1250],[2,'Adam',1200]])
})

test('legacy records require the original browser key and can only be claimed once',async t=>{
  const name='Agent',token=randomBytes(32).toString('hex')
  const owner=createHash('sha256').update(token).digest('hex')
  const send=await serve(t,rankingHandler(memoryBoard([{...empty,name,owner,best:8}])))
  const claim={...account(name),action:'claim',token}
  assert.equal((await send(account(name))).status,409)
  assert.equal((await send({...claim,name:'Other'})).ok,false)
  assert.equal((await send({...claim,token:'bad'})).ok,false)
  assert.equal((await send({...claim,token:randomBytes(32).toString('hex')})).ok,false)
  const result=await send(claim)
  const cookie=cookieOf(result),first=await success(result)
  assert.ok(first.code)
  assert.deepEqual(first,{name,code:first.code,cloud:claim.cloud,revision:1})
  assert.equal((await send(claim)).ok,false)
  const me={...empty,name,rank:1,best:8,score:800}
  assert.deepEqual(await success(await send(null,cookie)),{total:1,rows:[me],offset:0,me})
})

test('logout revokes a session and recovery rotates the code, password and every outstanding session',async t=>{
  const store=memoryBoard()
  const send=await serve(t,rankingHandler(store))
  const name='Orion',login={action:'login',name,password}
  const result=await send(account(name)),first=cookieOf(result)
  const {code:original}=await success(result)
  const rotate={action:'rotate',name,password}
  assert.equal((await send(rotate)).status,401)
  assert.equal((await send({...rotate,password:password+'2'},first)).ok,false)
  const {code}=await success(await send(rotate,first))
  assert.ok(code)
  assert.notEqual(code,original)
  const other=cookieOf(await send(login))
  assert.ok((await send({action:'logout'},first)).ok)
  assert.equal((await send(session,first)).status,401)
  assert.equal((await send(session,other)).status,200)
  const third=cookieOf(await send({...login,remember:true}))
  const recover={action:'recover',name,code,password:password+'2'}
  assert.equal((await send({...recover,code:'bad'})).ok,false)
  assert.equal((await send({...recover,code:original})).ok,false)
  const response=await send(recover),renewed=await success(response)
  assert.ok(renewed.code)
  assert.notEqual(renewed.code,code)
  assert.deepEqual(renewed,{code:renewed.code})
  const afterRecovery=response.headers.get('set-cookie')?.split(';')[0]
  assert.equal((await send(session,afterRecovery)).status,401)
  assert.equal((await send(recover)).ok,false)
  for(const cookie of [other,third]){
    assert.equal((await send(session,cookie)).status,401)
    assert.equal((await send(sync(name,1,{},empty),cookie)).status,401)
    assert.equal((await success(await send(null,cookie))).me,null)
  }
  assert.equal((await send(login)).ok,false)
  const last=cookieOf(await send({...login,password:recover.password}))
  const stored=JSON.stringify(store.read())
  for(const secret of [password,code,renewed.code,renewed.code.replaceAll('-',''),last.slice(last.indexOf('=')+1)]){
    assert.equal(stored.includes(secret),false)
  }
})

test('concurrent registration retries store conflicts, competing same-revision saves cannot overwrite each other',async t=>{
  const store=memoryBoard()
  let firstWrite=true
  const send=await serve(t,rankingHandler({
    read:store.read,
    write(expected,updated){
      // Force one conflict even when password hashing serializes the requests.
      if(firstWrite){firstWrite=false;return false}
      return store.write(expected,updated)
    }
  }))
  const a=account('Agent'),b=account('Pilot')
  const responses=await Promise.all([send(a),send(b),send(account('AGENT'))])
  assert.deepEqual(responses.map(r=>r.status).sort(),[200,200,409])
  const cookie=cookieOf(responses[1])
  const updates=[
    sync(b.name,1,{stats:{best:9}},{...empty,best:9}),
    sync(b.name,1,{stats:{best:0},mastery:{pistol:{xp:700}}},{...empty,skins:2})
  ]
  const saves=await Promise.all(updates.map(update=>send(update,cookie)))
  assert.deepEqual(saves.map(r=>r.status).sort(),[200,409])
  const winner=updates[saves.findIndex(r=>r.ok)]
  assert.deepEqual(await success(await send(session,cookie)),{name:b.name,revision:2,cloud:winner.cloud})
  const retry=updates[saves.findIndex(r=>!r.ok)]
  assert.equal((await success(await send({...retry,revision:2},cookie))).revision,3)
  const read=await success(await send(null,cookie))
  assert.equal(read.total,2)
  assert.equal(read.me.score,950)
  assert.equal(store.read().version,4)
})
