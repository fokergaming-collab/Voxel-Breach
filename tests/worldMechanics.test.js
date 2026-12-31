import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3,Box3} from 'three'
import {createWorldMechanics,mechanismSites} from '../src/worldMechanics.js'
import {worldSounds} from '../src/worldSounds.js'
import {arenaLayout} from '../src/arenaLayout.js'
import {randomSource} from '../src/random.js'

const themes=['market','jungle','crater','harbor','alpine','sakura','neon','desert','fungus','void']
test('all 100 arenas have repeatable, separated mechanism sites outside solid cover',()=>{
  for(let stage=1;stage<=100;stage++){
    const data=arenaLayout(randomSource(stage),stage)
    const theme=themes[Math.floor((stage-1)/10)]
    const sites=mechanismSites(data,theme,randomSource(stage))
    assert.deepEqual(sites,mechanismSites(data,theme,randomSource(stage)))
    assert.equal(sites.length,theme==='neon'?2:3)
    for(const s of sites){
      for(const q of data.enemySpawns)assert.ok(Math.hypot(s.x-q.x,s.z-q.z)>=2.1)
      for(const q of sites)if(s!==q)assert.ok(s.distanceTo(q)>=11)
      for(const b of data.obstacles)assert.ok(Math.hypot(
        Math.max(0,Math.abs(s.x-b.x)-b.w/2),Math.max(0,Math.abs(s.z-b.z)-b.d/2))>=1.75)
    }
  }
})

function scenario(theme){
  const root=new Group()
  const data=arenaLayout(randomSource(1),1)
  const sounds=[]
  const world=createWorldMechanics(root,{theme},data,randomSource(43),name=>sounds.push(name))
  const [a,b]=world.sites
  const foe={position:a.clone().add(new Vector3(.5,0,0)),hp:100,maxHp:100,aimHeight:1}
  const motion={feet:0,vy:0,grounded:true,slide:0}
  const g={pos:a.clone(),motion,run:{hp:100},moving:true,walls:[],enemies:{
    list:[foe],remaining:1,
    nudge(e,x,z){e.position.x+=x;e.position.z+=z},
    injure(e,s,p,d){e.hp-=d},
    damagePlayer(d,s,unit){(unit??g).run.hp-=d}
  }}
  function tick(n=1){
    for(let i=0;i<n;i++)world.update(g,.02)
    root.traverse(m=>{if(m.isInstancedMesh)assert.ok(m.count<=m.instanceMatrix.count)})
  }
  return {a,b,foe,motion,g,tick,world,sounds}
}

test('all lava vents give a full first warning, even the one nearest activation',()=>{
  const {world,g,tick,sounds}=scenario('crater')
  const first=world.sites[2]
  g.pos.copy(first)
  let start
  for(let n=0;n<150;n++){
    tick()
    if(start===undefined&&sounds.includes('worldPrime'))start=n
    if(g.run.hp<100){
      assert.ok(n-start>=70)
      break
    }
  }
  assert.equal(g.run.hp,86)
  assert.equal(sounds.filter(c=>c==='worldLava').length,1)
})

test('save just before a hit preserves it exactly once and solid cover protects both sides',()=>{
  for(const [theme,timer] of [['crater',4.7],['jungle',5],['desert',3.25]]){
    const pending=scenario(theme)
    pending.world.restore([timer+.0002,0,0])
    const hit=scenario(theme)
    hit.world.restore(JSON.parse(JSON.stringify(pending.world.snapshot())))
    hit.tick()
    assert.ok(hit.g.run.hp<100)
    const after=scenario(theme)
    after.world.restore(hit.world.snapshot())
    after.tick()
    assert.equal(after.g.run.hp,100)
    const covered=scenario(theme)
    const {a,g,foe}=covered
    g.pos.copy(foe.position)
    g.walls.push(new Box3(a.clone().add(new Vector3(.1,0,-1)),a.clone().add(new Vector3(.3,2,1))))
    covered.world.restore(pending.world.snapshot())
    covered.tick()
    assert.equal(g.run.hp,100)
    assert.equal(foe.hp,100)
  }
})

test('guest receives one cue per activation despite batched frames and clock corrections',()=>{
  const {world,g,tick,sounds}=scenario('desert')
  g.coop={guest:true}
  world.restore([3.97,0,0],true)
  world.restore([3.89,0,0],true)
  tick()
  world.restore([3.24,0,0],true)
  tick()
  world.restore([3.28,0,0],true)
  tick(5)
  assert.deepEqual(sounds,['worldPrime','worldSpikes'])
  assert.equal(g.run.hp,100)
})

test('guest activates a shared trigger, disconnection releases it, remote motion plays effects only',()=>{
  const gong=scenario('sakura')
  const u={run:{hp:100},pos:gong.a.clone(),feet:0}
  gong.g.pos.copy(gong.b).add(new Vector3(3,0,0))
  gong.g.coop={others:[u]}
  gong.tick()
  assert.ok(gong.foe.worldStun>0)
  gong.g.coop.others=[]
  gong.tick(410)
  assert.equal(gong.a.left,0)
  assert.deepEqual(gong.sounds,['worldGong'])
  const portal=scenario('neon')
  portal.g.pos.set(32,0,32)
  portal.g.coop={guest:true,others:[u]}
  portal.tick(5)
  assert.deepEqual(portal.g.pos.toArray(),[32,0,32])
  assert.deepEqual(portal.sounds,['worldNeon'])
  portal.g.pos.copy(portal.a)
  portal.tick()
  assert.equal(portal.g.pos.distanceTo(portal.b),0)
})

test('spice carpet repels, harbour pulls, gong stuns, solid walls stop pulses',()=>{
  for(const [theme,direction] of [['market',1],['harbor',-1],['sakura',0]]){
    const {foe,a,tick}=scenario(theme)
    tick(10)
    if(direction)assert.equal(Math.sign(foe.position.x-a.x-.5),direction)
    else assert.ok(foe.worldStun>1)
  }
  const {a,foe,g,tick}=scenario('sakura')
  g.walls.push(new Box3(a.clone().add(new Vector3(.1,0,-1)),a.clone().add(new Vector3(.3,2,1))))
  tick()
  assert.equal(foe.worldStun,undefined)
})

test('hazards warn before damage, allow escape and never damage from guest simulation',()=>{
  for(const theme of ['jungle','desert','crater']){
    const {foe,g,tick,world}=scenario(theme)
    tick(theme==='crater'?160:10)
    assert.equal(g.run.hp,100)
    const state=world.snapshot()
    const restored=scenario(theme)
    restored.world.restore(state)
    assert.deepEqual(restored.world.snapshot(),state)
    restored.g.motion.feet=3
    restored.tick(130)
    assert.equal(restored.g.run.hp,100)
    tick(130)
    assert.ok(foe.hp<100&&g.run.hp<100)
    if(theme==='jungle')assert.equal(g.run.hp,91)
    const guest=scenario(theme)
    guest.g.coop={guest:true}
    guest.world.restore(state,true)
    guest.tick(130)
    assert.equal(guest.g.run.hp,100)
    assert.equal(guest.foe.hp,100)
  }
})

test('teleport latch survives a save, ice follows movement, mushrooms respect gravity and void lifts',()=>{
  const portal=scenario('neon')
  portal.tick(5)
  assert.equal(portal.g.pos.distanceTo(portal.b),0)
  const copy=scenario('neon')
  copy.world.restore(portal.world.snapshot())
  copy.g.pos.copy(portal.g.pos)
  copy.tick(5)
  assert.equal(copy.g.pos.distanceTo(copy.b),0)
  copy.g.pos.x+=2
  copy.tick()
  copy.g.pos.copy(copy.b)
  copy.tick()
  assert.equal(copy.g.pos.distanceTo(copy.a),0)
  const ice=scenario('alpine')
  ice.tick()
  ice.g.pos.z-=.12
  ice.tick()
  assert.ok(ice.motion.slide>0&&ice.motion.dz===-1)
  for(const event of ['gravity',null]){
    const bounce=scenario('fungus')
    bounce.g.arenaEvent=event
    bounce.tick()
    assert.ok(Math.abs(bounce.motion.vy**2/(event?12:48)-6.45)<.01)
  }
  const lift=scenario('void')
  lift.tick()
  assert.ok(lift.motion.vy>0)
})

test('world cues provide bounded audio layers and individual gains',()=>{
  for(const bake of Object.values(worldSounds)){
    const layers=[]
    const add=(...args)=>layers.push(args)
    const gain=bake(add,add)
    assert.ok(gain>0&&gain<1&&layers.length>1)
    assert.ok(layers.every(args=>args.every(n=>n>=0&&Number.isFinite(n))))
  }
})
