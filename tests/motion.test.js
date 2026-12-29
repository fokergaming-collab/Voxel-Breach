import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Vector3} from 'three'
import {MouseLook,movement,movePlayer} from '../src/motion.js'
import {deal,freshRun} from '../src/progression.js'

function setup(){
  const g={pos:new Vector3(0,1.65,0),motion:movement(),run:freshRun(),prefs:{shake:false},
    arena:{bounds:{minX:-25,maxX:25,minZ:-28,maxZ:28}},walls:[],yaw:0}
  const actions={keys:new Set(),x:0,z:0},sounds=[]
  function run(frames){for(let i=0;i<frames;i++)movePlayer(g,.01,actions,id=>sounds.push(id))}
  return {g,actions,sounds,run}
}
test('jump, no repeated jump midair, standing on low cover and falling off',()=>{
  const {g,actions,sounds,run}=setup()
  g.walls.push(new Box3(new Vector3(-1,0,-3.15),new Vector3(1,1.14,-1.7)))
  actions.keys.add('KeyW')
  run(40)
  assert.ok(Math.abs(g.pos.z+1.34)<.001)
  actions.jump=true
  run(35)
  assert.ok(g.motion.feet>1.47)
  actions.jump=true
  actions.keys.clear()
  run(40)
  assert.equal(g.motion.feet,1.14)
  assert.equal(sounds.filter(x=>x==='jump').length,1)
  actions.keys.add('KeyW')
  run(90)
  assert.equal(g.pos.y,1.65)
  assert.ok(g.motion.grounded)
})
test('slide has a fixed world direction, separate cooldown and wall collisions',()=>{
  const {g,actions,sounds,run}=setup()
  g.walls.push(new Box3(new Vector3(-1,0,-4),new Vector3(1,4,-3.5)))
  actions.slide=true
  run(12)
  g.yaw=Math.PI/2
  assert.ok(g.pos.y<1.01)
  run(65)
  assert.equal(g.pos.x,0)
  assert.ok(g.pos.z>=-3.15)
  actions.slide=true
  run(1)
  assert.equal(sounds.filter(x=>x==='slide').length,1)
  run(260)
  actions.slide=true
  run(30)
  assert.ok(g.pos.x<-3)
  assert.equal(sounds.filter(x=>x==='slide').length,2)
})
test('footstep cadence follows distance, pauses at solid cover and switches to sprint',()=>{
  const {g,actions}=setup()
  const steps=[]
  const walk=n=>{for(let i=0;i<n;i++)movePlayer(g,.01,actions,(name,gait)=>{
    if(name==='step')steps.push(gait)
  })}
  actions.z=-.5
  walk(100)
  assert.deepEqual(steps,['walk','walk'])
  actions.z=-1
  walk(100)
  assert.deepEqual(steps.slice(2),['sprint','sprint','sprint','sprint'])
  g.walls.push(new Box3(new Vector3(-3,0,-13),new Vector3(3,3,-12.5)))
  walk(100)
  const count=steps.length
  walk(200)
  assert.equal(steps.length,count)
})
test('pointer lock noise, movement spikes, frame batching and focus loss',()=>{
  const mouse=new MouseLook(),received=[]
  const game={look:(...args)=>received.push(args)}
  mouse.acquired(0)
  mouse.add(300,120,1)
  mouse.add(800,-250,45)
  mouse.add(Infinity,1,50)
  mouse.apply(game,1/60)
  assert.equal(received.length,0)
  mouse.add(12,-2,60)
  mouse.add(15,-13,61)
  mouse.apply(game,1/60)
  assert.deepEqual(received[0],[27,-15,.3])
  mouse.add(12,-2,80)
  mouse.reset()
  mouse.apply(game,1/60)
  assert.equal(received.length,1)
})
test('speed is offered at first level and mobility upgrades are functional',()=>{
  const r=freshRun()
  r.level=2;r.pending=1
  const speed=deal(r).find(c=>c.key==='speed')
  speed.select()
  assert.ok(r.speed>1)
  r.level++
  for(const key of ['jump','sprint','slide','weak']){
    let card
    for(let i=0;i<200&&!card;i++)card=deal(r).find(c=>c.key===key)
    r.pending=1
    card.select()
  }
  assert.ok(r.jumpHeight>1.55&&r.sprint>1&&r.slideRecovery<1&&r.weakBonus>0)
})
