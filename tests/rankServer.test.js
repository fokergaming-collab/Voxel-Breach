import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {createHash,randomBytes} from 'node:crypto'
import {mkdtemp,rm,rmdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {localRanking} from '../server/localRanking.js'
import {rankingHandler} from '../server/ranking.js'
import {displayName} from '../server/moderation.js'

const empty={best:0,weapons:0,classes:0,skills:0,skins:0,kills:0,bosses:0}
const password='Test1234-super-secret'
const account=name=>({action:'register',name,password,remember:true,cloud:{stats:{best:0}},progress:empty})
const session={action:'session'}
const sync=(name,revision,cloud,progress)=>({action:'sync',name,revision,cloud,progress})
const registerModes=(name,records)=>({action:'register',name,password,cloud:{},records})
const syncModes=(name,revision,records)=>({action:'sync',name,revision,cloud:{},records})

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
    {...a,password:' '.repeat(10)},{...a,name:'<b>'},{...a,progress:{...empty,best:101}},
    {...a,cloud:{stats:[]}},{...a,cloud:{slot1:{padding:'a'.repeat(2*1024*1024)}}}
  ])assert.equal((await send(body)).ok,false)
  assert.equal((await send(null,'','?offset=-1')).status,400)
  assert.equal((await send(null,'','?limit=999')).status,400)
  assert.equal((await send(session)).status,401)
  assert.equal((await send(sync(a.name,1,a.cloud,empty))).status,401)
  assert.deepEqual(await success(await send()),{total:0,rows:[],offset:0,me:null})
})

test('registration, login, recovery codes and password reset reject 9 characters and accept 10',async t=>{
  const send=await serve(t,rankingHandler(memoryBoard()))
  const name='Pilot'
  async function check(input,cookie=''){
    const short=await send({...input,password:'a'.repeat(9)},cookie)
    assert.equal(short.status,400)
    assert.deepEqual(await short.json(),{error:'password'})
    const valid=await send(input,cookie)
    assert.equal(valid.status,200)
    return valid
  }
  const first='a'.repeat(10),next='b'.repeat(10)
  const cookie=cookieOf(await check({...account(name),password:first}))
  const rotated=await check({action:'rotate',name,password:first},cookie)
  const {code}=await rotated.json()
  await check({action:'recover',name,code,password:next})
  cookieOf(await check({action:'login',name,password:next}))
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

test('moderation folds separators, accents, repeats and digits without changing ordinary names',()=>{
  for(const name of ['KamilKOX','Żółwik','Kuro','Kuba77','Sukces','Pracuj','Pilot_105','Korweta']){
    assert.equal(displayName(name),name)
  }
  for(const name of ['jjEEbbany','P-I_Z_D-A','kUrW4','GÓWNO','KuuT4S','C_H_U_J','F_u_c_k','Sh1t','Cw3l']){
    assert.equal(displayName(name),'*****')
  }
})

test('public rows and personal results hide vulgar names but keep distinct owners, ranks and saves',async t=>{
  const first='K_u_r_w_4',second='TestSh1t'
  const send=await serve(t,rankingHandler(memoryBoard([{...empty,name:first,best:9}])))
  const response=await send({...account(second),progress:{...empty,best:7}})
  const cookie=cookieOf(response)
  const profile=await success(response)
  assert.equal(profile.name,second)
  assert.equal(profile.displayName,'*****')
  for(const query of ['','?limit=50','?offset=2&limit=50']){
    const data=await success(await send(null,cookie,query))
    assert.equal(data.total,2)
    assert.equal(data.me.rank,2)
    assert.equal(data.me.name,'*****')
    assert.equal(data.me.score,700)
    assert.deepEqual(data.rows.map(row=>row.name),query.includes('offset')?[]:['*****','*****'])
    for(const name of [first,second])assert.ok(!JSON.stringify(data).includes(name))
  }
  assert.equal((await send(sync(second,1,{stats:{best:10}},{...empty,best:10}),cookie)).status,200)
  assert.equal((await success(await send(null,cookie))).me.rank,1)
  assert.equal((await success(await send(session,cookie))).cloud.stats.best,10)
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

test('only played modes are ranked, with independent ordering, pages, masks and personal results',async t=>{
  const send=await serve(t,rankingHandler(memoryBoard()))
  const read=async (mode,cookie='',query='')=>success(await send(null,cookie,'?mode='+mode+query))
  const modes=['solo','duo','trio','quad']
  const name='Pilot',cookie=cookieOf(await send(registerModes(name,{})))
  const noRows={total:0,rows:[],offset:0,me:null}
  for(const mode of modes){
    assert.deepEqual(await read(mode),noRows)
    assert.deepEqual(await read(mode,cookie),{...noRows,notPlayed:true})
  }
  const records={solo:{...empty,best:8},duo:{...empty,best:2},trio:{...empty,best:4},quad:{...empty,best:6}}
  assert.deepEqual(await success(await send(syncModes(name,1,records),cookie)),{revision:2})
  const other=cookieOf(await send(registerModes('TestSh1t',{duo:{...empty,best:3},quad:{...empty,best:1}})))
  assert.deepEqual(await success(await send(null,cookie)),await read('solo',cookie))
  for(const mode of modes){
    const data=await read(mode,cookie),rank=mode==='duo'?2:1
    const expected={...records[mode],name,rank,score:records[mode].best*100}
    assert.equal(data.total,mode==='duo'||mode==='quad'?2:1)
    assert.deepEqual(data.me,expected)
    assert.deepEqual(data.rows[rank-1],expected)
    const masked=await read(mode,other)
    if(data.total===2){
      assert.equal(masked.me.name,'*****')
      assert.equal(masked.me.rank,3-rank)
      assert.ok(!JSON.stringify(masked).includes('TestSh1t'))
    }else assert.deepEqual(masked,{...data,me:null,notPlayed:true})
  }
  const paged=await read('duo',other,'&offset=1&limit=50')
  assert.equal(paged.me.rank,1)
  assert.deepEqual(paged.rows.map(row=>row.name),[name])
})

test('invalid mode names or incomplete records fail atomically without writing a partial score',async t=>{
  const store=memoryBoard()
  const send=await serve(t,rankingHandler(store))
  for(const mode of ['','Solo','squad','__proto__','constructor','duo&mode=solo']){
    assert.equal((await send(null,'','?mode='+mode)).status,400)
  }
  const invalid=[null,[],42,'duo',{party:empty},{constructor:empty},{['__proto__']:empty},
    {solo:empty,quad:{...empty,bosses:1}},{trio:{...empty,best:101}},{duo:{best:1}}]
  for(const records of invalid){
    assert.equal((await send(registerModes('Pilot',records))).status,400)
  }
  assert.equal(store.read().version,0)
  const cookie=cookieOf(await send(registerModes('Pilot',{})))
  for(const records of invalid){
    assert.equal((await send(syncModes('Pilot',1,records),cookie)).status,400)
  }
  assert.equal(store.read().version,1)
  assert.deepEqual(store.read().players[0].records,{})
})

test('partial mode updates keep per-field highs, ignore supplied scores and accept old clients as solo only',async t=>{
  const store=memoryBoard()
  const send=await serve(t,rankingHandler(store))
  const duo={...empty,best:15,kills:100,bosses:2,classes:1},trio={...empty,best:9}
  const cookie=cookieOf(await send(registerModes('Pilot',{duo,trio})))
  const update=async (revision,records)=>success(await send(syncModes('Pilot',revision,records),cookie))
  assert.deepEqual(await update(1,{duo:{...empty,kills:125,weapons:3,score:999999}}),{revision:2})
  assert.deepEqual(await update(2,{duo,trio}),{revision:2})
  assert.deepEqual(await update(2,{}),{revision:2})
  assert.equal((await send(syncModes('Pilot',1,{quad:empty}),cookie)).status,409)
  const solo={...empty,best:7,kills:210}
  assert.deepEqual(await success(await send(sync('Pilot',2,{},solo),cookie)),{revision:3})
  assert.deepEqual(store.read().players[0].records,{solo,duo:{...duo,kills:125,weapons:3},trio})
  assert.equal((await success(await send(null,cookie,'?mode=duo'))).me.score,2275)
  assert.equal((await success(await send(null,cookie,'?mode=quad'))).notPlayed,true)
})

test('both legacy claims and pre-mode password accounts preserve their flat solo highs on first update',async t=>{
  const token=randomBytes(32).toString('hex')
  const owner=createHash('sha256').update(token).digest('hex')
  const legacy={...empty,best:20,kills:130,skills:5}
  const players=[
    {...legacy,name:'Pilot',owner},
    {...legacy,name:'Agent',revision:4,sessions:[{key:owner,until:Date.now()+60000}]}
  ]
  const store=memoryBoard(players),send=await serve(t,rankingHandler(store))
  assert.equal((await success(await send())).total,2)
  assert.equal((await success(await send(null,'','?mode=duo'))).total,0)
  const duo={...empty,best:40,kills:200,classes:4}
  const claim={...registerModes('Pilot',{duo}),action:'claim',token}
  const cookie=cookieOf(await send(claim))
  const oldCookie=(process.env.VERCEL?'__Host-vbSession':'vbSession')+'='+token
  await success(await send(syncModes('Agent',4,{duo}),oldCookie))
  for(const [name,auth,revision] of [['Pilot',cookie,1],['Agent',oldCookie,5]]){
    const solo={...empty,best:3,kills:140}
    await success(await send(syncModes(name,revision,{solo}),auth))
    const current=store.read().players.find(player=>player.name===name)
    assert.deepEqual(current.records,{solo:{...legacy,kills:140},duo})
    assert.equal((await success(await send(null,auth))).me.best,20)
    assert.equal((await success(await send(null,auth,'?mode=duo'))).me.best,40)
    assert.equal((await success(await send(null,auth,'?mode=trio'))).notPlayed,true)
  }
})

test('legacy records require the original browser key and can only be claimed once',async t=>{
  const name='Agent',token=randomBytes(32).toString('hex')
  const owner=createHash('sha256').update(token).digest('hex')
  const send=await serve(t,rankingHandler(memoryBoard([{...empty,name,owner,best:8}])))
  const claim={...account(name),action:'claim',token,password:'a'.repeat(10)}
  assert.equal((await send({...claim,password:'a'.repeat(9)})).status,400)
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
