import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {events,arenaEvent,meteorState,meteorShower} from '../src/arenaEvents.js'
import {createEnemies} from '../src/enemies.js'
import {earn,freshRun} from '../src/progression.js'
import {claimCrystals,diamonds} from '../src/revenge.js'

const player=new Vector3(0,1.65,26)
const arena={spawn:player,exit:{x:0,z:-25},obstacles:[],bounds:{minX:-30,maxX:30,minZ:-30,maxZ:30},
  enemySpawns:Array.from({length:16},(_,i)=>({x:i%4*4,z:-Math.floor(i/4)*4}))}
const fight=(event,stage=4,options={})=>createEnemies(new Scene(),arena,stage,{timed:true,event,...options})

test('normal arenas roll 15% with stable seeds, excluding special encounters',()=>{
  let count=0
  const seen=new Set()
  for(let seed=0;seed<10000;seed++){
    const stage=2+seed%3,id=arenaEvent(seed,{stage})
    assert.equal(id,arenaEvent(seed,{stage}))
    if(id){count++;seen.add(id)}
    for(const stage of [1,11,21,31,41,51,61,71,81,91,5,10,75,100])assert.equal(arenaEvent(seed,{stage}),null)
    assert.equal(arenaEvent(seed,{stage,sandbox:true}),null)
    assert.equal(arenaEvent(seed,{stage,revenge:{id:'a',mark:1,key:'beast',stage}}),null)
  }
  assert.deepEqual(seen,new Set(Object.keys(events)))
  assert.ok(count>1380&&count<1620,count)
})
test('existing 3.2.0 invasion checkpoints still resolve the original opening roster',()=>{
  const run={stage:11}
  const seed=Array.from({length:1000},(_,i)=>i).find(i=>arenaEvent(i,run,'invasion')==='invasion')
  assert.ok(Number.isInteger(seed))
  assert.equal(arenaEvent(seed,run),null)
  assert.equal(arenaEvent(seed,run,'blood'),null)
})
test('blood moon doubles rounded EXP including skills and speeds up the whole squad',()=>{
  const base=fight(null),blood=fight('blood')
  blood.list.forEach((e,i)=>assert.equal(e.speed,base.list[i].speed*1.35))
  const run={...freshRun(),skills:{xp:9}}
  assert.equal(earn(structuredClone(run),blood.list[0],2),2*earn(run,base.list[0]))
  base.dispose()
  blood.dispose()
})
test('a Hunter always spawns alone, including arenas with a vanguard in the lead',()=>{
  for(const stage of [2,7,9,47,99]){
    const f=fight('hunter',stage)
    assert.equal(f.remaining,1)
    assert.equal(f.list[0].name,'Łowca szczelin')
    assert.ok(f.list[0].maxHp>650)
    f.dispose()
  }
})
test('rift squads mix worlds and preserve their models across saves and guest frames',()=>{
  const host=fight('rift'),guest=fight('rift')
  const ids=f=>f.list.map(e=>e.cfg.baseKind??e.kind)
  assert.equal(new Set(ids(host)).size,3)
  host.injure(host.list[0],player,host.list[0].position,1e6)
  guest.applyFrame(host.frame())
  assert.deepEqual(ids(guest),ids(host))
  guest.restore(host.snapshot())
  assert.deepEqual(ids(guest),ids(host))
  host.dispose()
  guest.dispose()
})
test('invasion replenishes after wipes, saves its clock and ends without awarding free kills',()=>{
  let kills=0
  const f=fight('invasion',6,{onKill:()=>kills++})
  for(let i=0;i<1199;i++){
    if(i<1100)for(const e of [...f.list])f.injure(e,player,e.position,1e6)
    if(i===600)f.restore(f.snapshot())
    f.update(.05,player)
    assert.ok(f.remaining)
  }
  assert.ok(kills>90)
  assert.ok(f.list.length>0)
  const before=kills
  f.update(.06,player)
  assert.equal(f.remaining,0)
  assert.equal(kills,before)
  assert.equal(f.secondsLeft,0)
  f.restore(f.snapshot())
  assert.equal(f.remaining,0)
  f.dispose()
})
test('meteor warning survives a save and the impact hits both sides including co-op guests',()=>{
  const hit=[]
  const f=fight('meteors',4,{onDamage:(_d,_p,v)=>hit.push(v?.id??0)})
  const g={pos:player,run:{stage:4,hp:100},motion:{feet:0},coop:{others:[{id:1,pos:player,feet:0,run:{hp:100}}]},
    seed:1,shower:meteorState(),time:1,enemies:f}
  meteorShower(g,.05)
  const health=f.list.reduce((a,e)=>a+e.hp,0)
  assert.equal(g.shower.strikes.length,2)
  g.shower=meteorState(JSON.parse(JSON.stringify(g.shower)))
  meteorShower(g,1.7)
  assert.deepEqual(hit,[])
  meteorShower(g,.16)
  assert.deepEqual(hit,[0,1])
  assert.ok(f.list.reduce((a,e)=>a+e.hp,0)<health)
  f.dispose()
})
test('replaying the same crystal pickup does not duplicate its reward',()=>{
  const old=globalThis.localStorage
  const db=new Map()
  globalThis.localStorage={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)}
  try{
    assert.ok(claimCrystals(123,6,0))
    assert.ok(!claimCrystals(123,6,0))
    assert.ok(claimCrystals(123,6,1))
    assert.equal(diamonds(),10)
  }finally{globalThis.localStorage=old}
})
