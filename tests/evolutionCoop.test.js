import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {Scene,Vector3} from 'three'
import {advanceClock,earn,nextArena,freshRun,weaponStats} from '../src/progression.js'
import {coreKey,EVOLUTIONS} from '../src/evolutions.js'
import {movement} from '../src/motion.js'
import {createOrdnance} from '../src/ordnance.js'
import {createEnemies} from '../src/enemies.js'

// Keep real poses, models, card logic and combat. Only the DOM, transport
// and audiovisual sinks are replaced in these two-peer simulations.
const styles=registerHooks({load(url,ctx,next){
  return url.endsWith('.css')?{format:'module',source:'',shortCircuit:true}:next(url,ctx)
}})
const {Coop}=await import('../src/coop.js')
styles.deregister()

function peer(t,id){
  const run={...freshRun(),level:6,pending:1,bonuses:{weak:8,charge:7,grip:5}}
  run.inventory.push({id:'tesla',rarity:3,ammo:16},{id:'smg',rarity:1,ammo:32})
  const world=new Scene(),packets=[],hits=[],fx=[]
  const arena={spawn:{x:0,z:10},obstacles:[],bounds:{minX:-30,maxX:30,minZ:-30,maxZ:30},
    enemySpawns:Array.from({length:8},(_,i)=>({x:i*3,z:0}))}
  const enemies=createEnemies(world,arena,1)
  const g={world,run,arena,enemies,walls:[],seed:187,clear:true,
    pos:new Vector3(0,1.65,10),motion:movement(),aim:0,slash:0,yaw:0,pitch:0,
    get item(){return run.inventory[run.active]},
    health:{snapshot:()=>[],applyFrame(){}},
    reportHits(owner,list){hits.push(...list.map(h=>({...h,owner})))},
    traces:{flights(){},arc(){},shot(){},evolution(weapon,p,origin){fx.push([weapon,p.toArray(),origin.toArray()])}},
  }
  g.ordnance=createOrdnance(g)
  const coop=g.coop=new Coop(g,{id,host:id===0,members:[0,1],send:m=>packets.push(structuredClone(m))})
  coop.hud=()=>{}
  coop.roster()
  t.after(()=>{
    enemies.dispose()
    for(const unit of coop.others)unit.model.dispose()
  })
  return {coop,g,run,packets,hits,fx,remote:coop.others[0]}
}

test('a guest choice is rebuilt from the selected slot even when the host still has the pistol active',t=>{
  const host=peer(t,0),guest=peer(t,1)
  const mirror=host.remote.run
  guest.run.active=1
  assert.equal(mirror.active,0)
  assert.equal(host.coop.cards(mirror,1).find(c=>c.evolution).evolution,'pistol')
  const cards=guest.coop.cards()
  const index=cards.findIndex(c=>c.evolution==='tesla')
  assert.ok(index>=0)
  guest.coop.choose(index)
  cards[index].select()
  const [packet]=guest.packets
  const offer=list=>list.map(({key,rarity})=>[key,rarity])
  assert.deepEqual(offer(host.coop.cards(mirror,1,packet.active)),offer(cards))
  host.coop.receive(1,{...packet,active:9})
  assert.equal(mirror.pending,1)
  host.coop.receive(1,packet)
  host.coop.receive(1,packet)
  assert.equal(mirror.pending,0)
  assert.deepEqual(mirror.bonuses,guest.run.bonuses)
  assert.equal(weaponStats(mirror,mirror.inventory[1]).name,EVOLUTIONS.tesla.name)
  assert.ok(!weaponStats(mirror).evolved)
  assert.equal(host.run.pending,1)
})

test('host and guest get the same streak, XP and one portal extension',t=>{
  const {g,run,coop,packets}=peer(t,0)
  g.draw=()=>{}
  for(let n=0;n<3;n++)earn(run,{xp:80})
  advanceClock(run,1,false)
  advanceClock(run,43,true)
  nextArena(run)
  t.after(()=>clearTimeout(coop.loadingTimer))
  coop.begin()
  const guest=packets.find(m=>m.type==='begin').run
  const team=packets.find(m=>m.type==='frame').progress
  for(const p of [run,guest,team]){
    assert.deepEqual([p.xp,p.streakXPCarry,p.streak,p.streakSpan,p.streakUntil-p.elapsed],[241,60,3,5,5])
  }
})

test('the first arena frame uses each shooter’s own weapon, evolution and attachments',t=>{
  const {g,coop,remote,packets}=peer(t,0)
  g.clear=false
  g.draw=()=>{}
  remote.run.active=1
  remote.run.bonuses[coreKey('tesla')]=1
  remote.run.mods.barrel=2
  t.after(()=>clearTimeout(coop.loadingTimer))
  coop.begin()
  const [host,guest]=packets.find(m=>m.type==='frame').players
  assert.deepEqual(host.pose.mods,{...g.run.mods,evolved:false})
  assert.equal(guest.pose.weapon,'tesla')
  assert.deepEqual(guest.pose.mods,{...remote.run.mods,evolved:true})
})

test('the host uses its own evolution and fittings for a remote weapon, including the pellet count',t=>{
  const host=peer(t,0),guest=peer(t,1)
  const {run,model}=host.remote
  host.g.clear=false
  guest.run.active=2
  guest.run.bonuses[coreKey('smg')]=1
  guest.run.mods.barrel=3
  const enemy=host.g.enemies.list[0]
  enemy.position.set(0,0,0)
  enemy.hp=enemy.maxHp=10000
  guest.g.pos.y=enemy.aimHeight
  const ray=[0,0,-1]
  guest.coop.attack([ray,ray])
  const [attack]=guest.packets
  assert.equal(attack.pose.mods.evolved,true)
  host.coop.receive(1,structuredClone(attack))
  assert.equal(host.hits.length,0)
  assert.deepEqual(host.remote.pose.mods,{...run.mods,evolved:false})
  host.coop.cooldown=1
  host.coop.tick(.016)
  assert.ok(model.root.getObjectByName(weaponStats(run,run.inventory[2]).name))
  run.bonuses[coreKey('smg')]=1
  run.mods.scope=2
  host.coop.receive(1,attack)
  assert.equal(host.hits.length,2)
  assert.ok(host.hits.every(h=>h.owner===1&&h.enemy===enemy))
  host.coop.tick(.016)
  const gun=model.root.getObjectByName(EVOLUTIONS.smg.name)
  assert.ok(gun?.getObjectByName('Celownik'))
  assert.ok(!gun.getObjectByName('Lufa wzmacniana'))
  assert.equal(model.root.getObjectByName('Wektor'),undefined)
})

test('a host-confirmed storm is shown to its shooter and never deals damage on the guest',t=>{
  const host=peer(t,0),guest=peer(t,1)
  host.g.clear=false
  guest.run.active=1
  guest.run.bonuses[coreKey('tesla')]=host.remote.run.bonuses[coreKey('tesla')]=1
  const enemy=host.g.enemies.list[0]
  enemy.position.set(0,0,0)
  enemy.hp=enemy.maxHp=10000
  guest.g.pos.y=enemy.aimHeight
  guest.coop.attack([[0,0,-1]])
  host.coop.receive(1,guest.packets[0])
  host.coop.broadcast()
  const frame=host.packets.find(m=>m.type==='frame')
  assert.ok(frame.players.find(p=>p.id===1).pose.mods.evolved)
  const [,origin,end,weapon]=frame.tracers.find(([id])=>id===-3)
  assert.equal(weapon,'tesla')
  guest.coop.receive(0,frame)
  assert.deepEqual(guest.fx,[[weapon,end,origin]])
  assert.equal(guest.g.ordnance.frame().length,0)
  const hp=enemy.hp
  host.g.ordnance.update(.25)
  guest.g.ordnance.update(.25)
  assert.ok(enemy.hp<hp)
  assert.equal(guest.hits.length,0)
})

test('Chronos freezes enemies on the host, replicates to the shooter and expires without stopping the team',t=>{
  for(const evolved of [false,true]){
    const host=peer(t,0),guest=peer(t,1)
    host.g.clear=false
    host.g.impactSound=guest.g.impactSound=()=>{}
    host.g.traces.blast=guest.g.traces.blast=()=>{}
    for(const run of [guest.run,host.remote.run]){
      run.inventory.push({id:'chronos',rarity:6,ammo:8})
      run.active=3
      if(evolved)Object.assign(run.bonuses,{reload:6,evo_chronos:1})
    }
    const [target,second,distant]=host.g.enemies.list
    for(const e of host.g.enemies.list){
      e.position.set(20,0,0)
      e.hp=e.maxHp=10000
    }
    target.position.x=0
    second.position.x=3
    distant.position.x=6.5
    guest.g.pos.y=target.aimHeight
    guest.coop.attack([[0,0,-1]])
    const shot=guest.packets[0]
    host.coop.receive(1,shot)
    host.coop.receive(1,shot)
    assert.equal(host.hits.filter(h=>h.enemy===target).length,1)
    assert.ok(host.hits.every(h=>h.owner===1))
    assert.ok(target.frozen>0&&second.frozen>0)
    assert.equal(!!distant.frozen,evolved)
    assert.equal(host.g.run.hp,100)
    assert.equal(host.remote.run.hp,100)
    host.coop.broadcast()
    const frame=host.packets.find(m=>m.type==='frame')
    guest.coop.receive(0,frame)
    const mirror=guest.g.enemies.list.find(e=>e.id===target.id)
    assert.ok(mirror.frozen)
    assert.equal(guest.hits.length,0)
    host.g.ordnance.update(.12)
    const saved=host.g.ordnance.snapshot()
    const resumed=peer(t,0).g
    resumed.ordnance.restore(saved)
    const restored=resumed.enemies.list.find(e=>e.id===target.id)
    assert.equal(restored.frozen,target.frozen)
    assert.equal(saved.frozen.length,evolved?3:2)
    resumed.ordnance.update(.5)
    assert.equal(restored.frozen,0)
    host.g.ordnance.update(.5)
    assert.equal(target.frozen,0)
    host.coop.broadcast()
    guest.coop.receive(0,host.packets.at(-1))
    assert.ok(!mirror.frozen)
  }
})
