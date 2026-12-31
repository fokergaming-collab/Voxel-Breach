import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {MathUtils,Scene,Vector3} from 'three'
import {arenaLayout} from '../src/arenaLayout.js'
import {createEnemies} from '../src/enemies.js'
import {Room,normalizeCode,roomCode} from '../src/room.js'
import {freshRun,loot,weaponStats,weaponRarity} from '../src/progression.js'

test('resume lobby requires the original size, refuses extra players and reopens a vacated seat',()=>{
  for(const [mode,size] of [['duo',2],['trio',3],['quad',4]]){
    const room=new Room(null,{changed(){}},mode)
    let rejected
    function join(){
      const link={open:true,on(event,fn){if(event==='open')fn()},close(){},
        send(packet){if(packet.type==='reject')rejected=packet.reason}}
      room.negotiate(link)
    }
    while(room.members.length<size){
      assert.equal(room.canLaunch,false)
      join()
    }
    assert.equal(room.canLaunch,true)
    join()
    assert.equal(rejected,size===4?'full':'limit')
    assert.equal(room.members.length,size)
    room.drop(1)
    assert.equal(room.canLaunch,false)
    join()
    assert.equal(room.canLaunch,true)
    room.playing=true
    assert.equal(room.canLaunch,false)
  }
})

test('arena 5 grants distinct automatic weapons and consumes each guest choice once',async t=>{
  // The co-op HUD also imports stylesheets, which have no role in the protocol.
  const styles=registerHooks({load(url,context,next){
    return url.endsWith('.css')?{format:'module',source:'',shortCircuit:true}:next(url,context)
  }})
  t.after(()=>styles.deregister())
  const {Coop}=await import('../src/coop.js')
  const run={...freshRun(),stage:5},drop=loot(run)
  const messages=new Map()
  const game={run,drop,clear:true,arena:arenaLayout(Math.random,5)}
  const host=new Coop(game,{host:true,send:(m,id)=>messages.set(id,m)})
  host.others=[1,2,3].map(id=>({id,run:structuredClone(run)}))
  host.rewards()
  const offers=[drop,...host.others.map(p=>messages.get(p.id).drop)]
  assert.equal(new Set(offers.map(item=>item.id)).size,4)
  for(const item of offers){
    assert.equal(item.rarity,weaponRarity(item.id))
    assert.equal(item.chance,item.odds.find(w=>w.id===item.id).chance)
    assert.ok(weaponStats(run,item).auto)
    assert.notEqual(item.id,'echo')
  }
  const take={type:'chest',stage:5,take:true}
  const [first,second]=host.others
  host.receive(first.id,take)
  assert.equal(weaponStats(first.run).id,offers[1].id)
  first.run.inventory[first.run.active].ammo=1
  host.receive(first.id,take)
  assert.equal(first.run.inventory[first.run.active].ammo,1)
  host.receive(second.id,{...take,take:false})
  host.receive(second.id,take)
  assert.equal(second.run.inventory.length,1)
  assert.equal(host.choosing,'P4')
  host.receive(3,take)
  assert.equal(host.choosing,'')
  assert.equal(run.inventory.length,1)
  run.stage=first.run.stage=20
  first.run.inventory.push({id:'judgement',rarity:6,ammo:1})
  host.rewards()
  const reward=first.drop.id
  for(const slot of [undefined,3,-1,'1',.5,null])host.receive(1,{...take,stage:20,slot})
  assert.equal(first.drop.id,reward)
  host.receive(1,{...take,stage:20,slot:0})
  assert.equal(first.drop,null)
  assert.deepEqual(first.run.inventory.map(w=>w.id),[reward,offers[1].id,'judgement'])
  assert.equal(first.run.active,0)
})

test('friendly room codes tolerate case, separators and whitespace',()=>{
  for(let i=0;i<100;i++){
    const code=roomCode()
    assert.match(code,/^[A-HJ-NP-Z2-9]{7}$/)
    assert.equal(normalizeCode(' '+code.slice(0,3)+'-'+code.slice(3).toLowerCase()),code)
  }
  for(const s of ['','0000000','abc','abcdefg8','A!BFGHT'])assert.equal(normalizeCode(s),'')
})

test('co-op scales regular, elite and boss health while retaining previous damage',()=>{
  for(const stage of [1,5,10,50,100]){
    MathUtils.seededRandom(5196)
    const arena=arenaLayout(()=>MathUtils.seededRandom(),stage)
    const fight=createEnemies(new Scene(),arena,stage,{timed:true})
    for(const enemy of fight.list)enemy.hp*=.75
    for(const count of [2,3,4,5,2,1]){
      fight.setPlayers(count)
      for(const enemy of fight.list){
        assert.equal(enemy.maxHp,Math.round(enemy.baseHp*[0,1,1.7,2.4,3.1][Math.min(count,4)]))
        assert.equal(enemy.hp,enemy.maxHp*.75)
      }
    }
    fight.setPlayers(3)
    const origin=new Vector3()
    const target=fight.list[0]
    target.rig.weak.getWorldPosition(origin)
    origin.z+=4
    const saved=target.hp
    const preview=fight.shoot(origin,new Vector3(0,0,-1),10,999999,0,true)
    assert.ok(preview.preview)
    assert.equal(target.hp,saved)
    const serial=fight.snapshot().serial
    // Reserves only deploy once four or fewer enemies are left.
    while(fight.list.length>4){
      fight.list.at(-1).rig.weak.getWorldPosition(origin)
      origin.z+=3
      assert.ok(fight.shoot(origin,new Vector3(0,0,-1),6,999999)?.killed)
    }
    for(let i=0;i<190;i++)fight.update(.04,new Vector3(0,1.65,30))
    assert.ok(fight.list.some(e=>e.id>=serial))
    for(const e of fight.list)assert.equal(e.maxHp,Math.round(2.4*e.baseHp))
    fight.dispose()
  }
})

test('when the host is down, enemies fight the surviving teammate',()=>{
  MathUtils.seededRandom(82)
  const arena=arenaLayout(()=>MathUtils.seededRandom(),1)
  const guest={id:1,feet:0,pos:new Vector3(0,1.65,16),run:{hp:100}}
  const victims=[]
  const fight=createEnemies(new Scene(),arena,1,{timed:true,onDamage:(amount,from,target)=>victims.push(target)})
  fight.setPlayers(2)
  for(let i=0;i<180;i++)fight.update(.04,new Vector3(0,1.65,30),0,[guest],false)
  assert.ok(victims.length)
  assert.ok(victims.every(v=>v===guest))
  fight.dispose()
})

test('shorter co-op reserves survive saves and replication without changing enemy IDs',()=>{
  for(const stage of [1,2,10,42,99,100]){
    MathUtils.seededRandom(221)
    const arena=arenaLayout(()=>MathUtils.seededRandom(),stage)
    const fight=coop=>createEnemies(new Scene(),arena,stage,{timed:true,coop})
    const solo=fight(false),host=fight(true),guest=fight(false)
    assert.equal(host.remaining,solo.remaining-Math.round(solo.remaining*.1))
    guest.applyFrame(host.frame())
    assert.equal(guest.remaining,host.remaining)
    const old=solo.snapshot()
    delete old.total
    solo.restore(host.snapshot())
    assert.equal(solo.remaining,host.remaining)
    host.restore(old)
    assert.ok(host.remaining>solo.remaining)
    for(const f of [solo,host,guest])f.dispose()
  }
})
