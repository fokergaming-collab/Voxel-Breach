import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Color} from 'three'
import {classes} from '../src/classes.js'
import {createTeammate,TEAM_COLORS} from '../src/teammate.js'
import {WEAPONS} from '../src/arsenal.js'

test('all seven classes have different armour and keep the squad marker through every pose',()=>{
  const scene=new Scene()
  const actor=createTeammate(scene,2)
  const silhouettes=new Set(),palettes=new Set()
  for(const {id:classId} of classes){
    actor.update(0,{classId})
    const plates=actor.root.getObjectByName('Pancerz'),lights=actor.root.getObjectByName('Wizjer')
    palettes.add(plates.instanceColor.array.join())
    silhouettes.add(plates.instanceMatrix.array.join())
    const color=new Color(),slot=new Color(TEAM_COLORS[2])
    assert.ok(Array.from({length:lights.count},(_,i)=>{
      lights.getColorAt(i,color)
      return color.getHex()===slot.getHex()
    }).some(Boolean),classId)
    for(const state of [{moving:true,sprinting:true},{slide:1},{crouch:1},{slash:.5},{hp:0}]){
      actor.update(.1,{classId,...state})
      assert.equal(actor.root.children.length,4)
      for(const mesh of [plates,lights]){
        assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
        assert.ok(mesh.instanceColor.array.every(Number.isFinite))
        assert.equal(mesh.parent,actor.root)
      }
    }
  }
  assert.equal(silhouettes.size,7)
  assert.equal(palettes.size,7)
  actor.dispose()
  assert.equal(scene.children.length,0)
})

test('stealth applies to every equipped ally weapon and ends cleanly',()=>{
  const actor=createTeammate(new Scene(),1,{classId:'assassin',marker:false})
  const gun=()=>actor.root.getObjectByName(WEAPONS[0].name)
  const armour=actor.root.getObjectByName('Pancerz')
  for(const skin of [1,6]){
    actor.update(.1,{stealth:true,skin})
    assert.equal(gun().userData.skin,skin)
    assert.equal(actor.root.children.length,3)
    assert.ok(armour.material.transparent)
    assert.ok(gun().children.every(m=>m.material.transparent&&m.material.opacity<1))
  }
  const equipped=gun()
  actor.update(.1,{stealth:false,skin:6})
  assert.equal(equipped,gun())
  assert.equal(armour.material.opacity,1)
  assert.ok(gun().children.every(m=>!m.material.transparent&&m.material.opacity===1))
  actor.dispose()
})
