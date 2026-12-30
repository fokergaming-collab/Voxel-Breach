import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import {mkdtemp,rm,rmdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {localRanking} from '../server/localRanking.js'
import {rankingHandler} from '../server/ranking.js'

const empty={best:0,weapons:0,classes:0,skills:0,skins:0,kills:0,bosses:0}
const player=name=>({name,token:randomBytes(32).toString('hex'),progress:empty})
async function serve(t,handler){
  const server=createServer(handler)
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>server.close())
  const url='http://127.0.0.1:'+server.address().port+'/api/ranking'
  return (data,query='')=>fetch(url+query,data?{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)
  }:{})
}
test('one name per browser key, validated snapshots, no private fields, persistence after restart',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'vb-ranking-')),file=join(dir,'test.sqlite')
  let board=localRanking(file)
  t.after(async()=>{board.close();await rm(file);await rmdir(dir)})
  const send=await serve(t,(req,res)=>board.handler(req,res))
  const a=player('Żółw')
  for(const body of [{...a,token:'bad'},{...a,name:'<b>'},{...a,progress:{...empty,best:101}},{...a,padding:'a'.repeat(2049)}]){
    assert.equal((await send(body)).status,400)
  }
  assert.equal((await send(null,'?offset=-1')).status,400)
  assert.equal((await send(null,'?limit=999')).status,400)
  const first=await (await send({...a,progress:{...empty,best:8,score:123456}})).json()
  assert.deepEqual(first.me,{...empty,name:a.name,rank:1,best:8,score:800})
  assert.equal((await send(player('żÓŁW'))).status,409)
  const retry=await (await send({...a,name:'Other',progress:{...empty,skills:1}})).json()
  assert.equal(retry.me.name,a.name)
  assert.equal(retry.me.score,825)
  board.close()
  board=localRanking(file)
  assert.deepEqual(await (await send()).json(),{total:1,rows:[retry.me],offset:0,me:null})
  assert.deepEqual(await (await send(a)).json(),retry)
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

test('simultaneous name claims and updates retry version conflicts without losing scores',async t=>{
  let version=0,players=[],conflicts=0
  const send=await serve(t,rankingHandler({
    read(){return structuredClone({version,players})},
    async write(expected,updated){
      await new Promise(resolve=>setTimeout(resolve,10))
      if(version!==expected){conflicts++;return false}
      version++
      players=updated
      return true
    }
  }))
  const a=player('Agent'),b=player('Pilot')
  const responses=await Promise.all([send(a),send(b),send(player('AGENT'))])
  assert.deepEqual(responses.map(r=>r.status).sort(),[200,200,409])
  assert.ok(conflicts>0)
  await Promise.all([send({...b,progress:{...empty,best:9}}),send({...b,progress:{...empty,skins:2}})])
  const read=await (await send(b)).json()
  assert.equal(read.total,2)
  assert.equal(read.me.score,950)
  assert.equal(version,4)
})
