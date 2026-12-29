import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Scene,Vector3} from 'three'
import {fireCone,spreadCone} from '../src/accuracy.js'
import {shotPattern,WEAPONS} from '../src/arsenal.js'
import {movement,movePlayer} from '../src/motion.js'
import {deal,freshRun,weaponStats} from '../src/progression.js'
import {createViewmodel} from '../src/weapons.js'

function player(){
  const run=freshRun()
  const g={run,gun:weaponStats(run),motion:movement(),pos:new Vector3(0,1.65,0),aim:0,yaw:0,
    arena:{bounds:{minX:-30,maxX:30,minZ:-30,maxZ:30}},walls:[],prefs:{shake:false}}
  const input={keys:new Set(),x:0,z:0}
  const step=(frames,dt=.01)=>{
    for(let i=0;i<frames;i++)movePlayer(g,dt,input,()=>{})
    const {radius,drift}=spreadCone(g)
    return radius+drift
  }
  return {g,input,step}
}

test('real speed affects dispersion and pressing into a wall lets the sights settle',()=>{
  const {g,input,step}=player()
  const idle=step(1)
  input.z=-.4
  const stick=step(40)
  input.z=0
  input.keys.add('KeyW')
  const walk=step(40)
  input.keys.add('ShiftLeft')
  const sprint=step(40)
  assert.ok(idle<stick&&stick<walk&&walk<sprint)
  g.walls.push(new Box3(new Vector3(-2,0,-10),new Vector3(2,3,-8)))
  assert.ok(Math.abs(step(125)-idle)<1e-6)
})

test('crouch steadies the barrel on the ground, jump overrides it and landing settles',()=>{
  const {g,input,step}=player()
  const idle=step(1)
  input.keys.add('KeyX')
  const crouch=step(50)
  assert.ok(crouch<idle&&Math.abs(g.pos.y-1.05)<.001)
  input.keys.clear()
  input.crouch=true
  input.keys.add('KeyW')
  input.keys.add('ShiftLeft')
  assert.ok(step(40)<idle)
  assert.ok(!g.sprinting)
  input.keys.clear()
  input.jump=true
  const jump=step(1)
  const apex=step(35)
  assert.ok(jump>apex&&apex>3*idle)
  const landing=step(37)
  assert.ok(g.motion.grounded&&landing>idle&&landing<apex)
  assert.ok(Math.abs(step(90)-crouch)<1e-5)
  input.slide=true
  assert.ok(step(12)>idle&&g.pos.y>.8)
})

test('burst penalty applies once per shot, caps and recovers independently of frame rate',()=>{
  const {g,step}=player()
  const idle=step(0)
  assert.equal(fireCone(g).radius,idle)
  const second=step(8)
  assert.ok(second>idle)
  for(let i=0;i<12;i++){
    fireCone(g)
    step(8)
  }
  assert.ok(second>idle+.009)
  assert.ok(step(0)>idle+.020&&step(0)<=idle+.028)
  const peak=g.motion.bloom
  const slow=step(12,1/30)
  g.motion.bloom=peak
  const fast=step(48,1/120)
  assert.ok(Math.abs(fast-slow)<1e-10)
  assert.ok(Math.abs(step(200)-idle)<1e-5)
})

test('scope card and ADS tighten the entire moving cone for every gun',()=>{
  const {g,input,step}=player()
  input.keys.add('KeyW')
  step(25)
  fireCone(g)
  const upgraded=freshRun()
  upgraded.pending=1
  upgraded.mods={scope:0,barrel:3,mag:3,grip:3}
  deal(upgraded)[0].select()
  assert.ok(upgraded.precision<1)
  for(const w of WEAPONS){
    const item={id:w.id,rarity:0}
    g.aim=0
    g.run=freshRun()
    g.gun=weaponStats(g.run,item)
    const raw=step(0)
    g.run=upgraded
    g.gun=weaponStats(g.run,item)
    assert.ok(Math.abs(step(0)-raw*upgraded.precision)<1e-10,w.id)
    g.aim=1
    assert.ok(Math.abs(step(0)-raw*upgraded.precision*.37)<1e-10,w.id)
  }
})

test('moving volley stays inside the cone and preserves every patterned formation',()=>{
  const {g,input,step}=player()
  input.jump=true
  step(10)
  for(const w of WEAPONS){
    g.gun=w
    const bound=step(0),cone=fireCone(g)
    for(let i=0;i<w.pellets;i++){
      const ray=shotPattern(new Vector3(),w,i,0,1,cone)
      const x=ray.x/-ray.z,y=ray.y/-ray.z
      assert.ok(Math.hypot(x,y)<=bound+1e-10,w.id)
      if(!w.pattern)continue
      const shape=shotPattern(new Vector3(),w,i,0,1)
      assert.ok(Math.abs(x-cone.x-shape.x/-shape.z)<1e-10,w.id)
      assert.ok(Math.abs(y-cone.y-shape.y/-shape.z)<1e-10,w.id)
    }
  }
})

test('crouching braces the weapon without displacing aimed sights',()=>{
  const scene=new Scene(),vm=createViewmodel(scene)
  vm.equip('rifle')
  const tip=scene.getObjectByName('Rozbłysk')
  const muzzle=(crouch,aim)=>{
    vm.update(.5,{crouch,aim})
    return tip.getWorldPosition(new Vector3())
  }
  const idle=muzzle(0,0),braced=muzzle(1,0)
  assert.ok(braced.x<idle.x&&braced.y>idle.y)
  assert.ok(muzzle(0,1).distanceTo(muzzle(1,1))<1e-10)
  vm.dispose()
})
