import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Scene,Vector3} from 'three'
import {createArena} from '../src/arena.js'
import {movePlayer,movement} from '../src/motion.js'
import {freshRun} from '../src/progression.js'

test('raised cover stays inside the original footprint and leaves gate lanes open',()=>{
  const scene=new Scene()
  for(let stage=10;stage<=100;stage+=10){
    const arena=createArena(scene,stage,936)
    for(const box of arena.upperCover){
      const base=arena.obstacles.find(o=>Math.abs(o.x-box.x)+box.w/2<=o.w/2+.001&&
        Math.abs(o.z-box.z)+box.d/2<=o.d/2+.001&&o.h<box.h)
      assert.ok(base,stage+' '+JSON.stringify(box))
    }
    for(const pier of arena.obstacles.filter(o=>o.kind==='pillar')){
      assert.ok(arena.upperCover.some(b=>b.x===pier.x&&b.z===pier.z&&b.h>6&&b.w<1))
    }
    for(const gate of arena.mapDetails.gates){
      assert.ok(arena.upperCover.every(b=>Math.abs(b.x-gate.x)>b.w/2+1.5||Math.abs(b.z-gate.z)>b.d/2+1.5))
    }
    arena.dispose()
  }
})

test('the jade serpent blocks a player walking along its plinth and supports landing on its crown',()=>{
  const arena=createArena(new Scene(),20,936)
  const {x,z,h}=arena.obstacles.find(o=>o.kind==='prop')
  const walls=[...arena.obstacles,...arena.upperCover].map(({x,z,w,d,h})=>
    new Box3(new Vector3(x-w/2,0,z-d/2),new Vector3(x+w/2,h,z+d/2)))
  const g={pos:new Vector3(x-1.82,h+1.65,z+Math.sign(z)*.66),motion:movement(),run:freshRun(),prefs:{shake:false},walls,arena,yaw:0}
  g.motion.feet=h
  const actions={keys:new Set(['KeyD']),x:0,z:0}
  for(let i=0;i<60;i++)movePlayer(g,.01,actions,()=>{})
  assert.equal(g.motion.feet,h)
  assert.ok(g.pos.x<x-1.3)
  g.pos.set(x,7,z)
  g.motion.feet=5.35
  g.motion.grounded=false
  actions.keys.clear()
  for(let i=0;i<60;i++)movePlayer(g,.01,actions,()=>{})
  assert.equal(g.motion.feet,4.32)
  arena.dispose()
})
