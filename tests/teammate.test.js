import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createTeammate,TEAM_COLORS} from '../src/teammate.js'
import {WEAPONS} from '../src/arsenal.js'

test('the co-op aura follows evolved gear and stays hidden during stealth',()=>{
  const actor=createTeammate(new T.Scene(),1)
  const state={weapon:'tesla',mods:{evolved:true}}
  actor.update(.1,state)
  const aura=actor.root.getObjectByName('Aura')
  assert.ok(aura?.visible)
  actor.update(.1,{...state,stealth:true})
  assert.ok(!aura.visible)
  actor.update(.1,state)
  assert.ok(aura.visible && aura.material.transparent)
  actor.update(.1,{weapon:'tesla'})
  assert.equal(actor.root.getObjectByName('Aura'),undefined)
  actor.dispose()
})

test('squadmates face the supplied heading and hold the selected weapon',()=>{
  const scene=new T.Scene()
  const actor=createTeammate(scene,1)
  const {root}=actor
  for(const [i,w] of WEAPONS.entries()){
    actor.update(.1,{x:2,z:-3,feet:1.55,yaw:i*.3,weapon:w.id})
    assert.deepEqual(root.position.toArray(),[2,1.55,-3])
    assert.equal(root.rotation.y,i*.3)
    const gun=root.getObjectByName(w.name)
    assert.ok(gun,w.name)
    assert.equal(root.children.length,4,'no stale weapon meshes')
    const muzzle=new T.Vector3(0,0,-1).transformDirection(gun.matrix)
    assert.ok(muzzle.z<-.94,w.name)
  }
  actor.dispose()
  assert.equal(scene.children.length,0)
})

test('four independent rigs animate on the ground, crouched, airborne, firing and downed',()=>{
  const scene=new T.Scene()
  const actors=TEAM_COLORS.map((_,i)=>createTeammate(scene,i))
  const tints=new Set()
  for(const actor of actors){
    const visor=actor.root.getObjectByName('Wizjer')
    const plates=actor.root.getObjectByName('Pancerz')
    function height(state={}){
      actor.update(.1,state)
      assert.ok(visor.instanceMatrix.array.every(Number.isFinite))
      assert.ok(plates.instanceMatrix.array.every(Number.isFinite))
      visor.computeBoundingBox()
      return visor.boundingBox.max.y
    }
    const standing=height()
    const still=plates.instanceMatrix.array.slice()
    const crouched=height({crouch:1})
    assert.ok(standing-crouched>.35)
    assert.ok(height({slide:1})<crouched)
    height({moving:true,sprinting:true})
    assert.notDeepEqual(plates.instanceMatrix.array,still)
    for(const state of [{shot:1},{reload:.6},{aim:1},{slash:.5},{vy:-8},{hp:0}])height(state)
    assert.ok(height({hp:0})<crouched)
    const color=new T.Color()
    visor.getColorAt(0,color)
    tints.add(color.getHexString())
    actor.dispose()
  }
  assert.equal(tints.size,4)
  assert.equal(scene.children.length,0)
})
