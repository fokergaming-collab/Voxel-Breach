import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Scene,Vector3} from 'three'
import {healthDrops,healthChance} from '../src/healthDrops.js'
import {freshRun,earn,nextArena} from '../src/progression.js'

function setup(){
  const scene=new Scene(),walls=[],run=freshRun(),gains=[]
  const drops=healthDrops(scene,{minX:-8,maxX:8,minZ:-8,maxZ:8},walls,run,n=>gains.push(n))
  const enemy={position:new Vector3(0,0,0),aimHeight:1,xp:50}
  return {scene,walls,run,gains,drops,enemy}
}

test('green crosses land, restore up to five once, remain at full HP, and disappear at cleanup',()=>{
  const {scene,run,gains,drops,enemy}=setup()
  drops.spawn(enemy,.2)
  assert.equal(scene.children.length,0)
  run.bonuses.regen=6
  drops.spawn(enemy,.2)
  assert.equal(scene.children.length,1)
  const pos=enemy.position
  run.hp=81
  drops.update(.22,pos,0)
  assert.equal(run.hp,81)
  assert.ok(scene.children[0].children[0].position.y>1)
  drops.update(.4,pos,0)
  assert.equal(run.hp,86)
  drops.update(.45,pos,0)
  assert.equal(scene.children.length,0)
  run.hp=100
  drops.spawn(enemy,0)
  drops.update(1,pos,0)
  assert.equal(scene.children.length,1)
  run.hp=98
  drops.update(.01,pos,0)
  assert.equal(run.hp,100)
  assert.deepEqual(gains,[5,2])
  drops.dispose()
  assert.equal(scene.children.length,0)
})

test('no healing through walls, high above the pickup, on death, after a kill or in a portal',()=>{
  const {scene,walls,run,gains,drops,enemy}=setup()
  drops.spawn(enemy,0)
  drops.update(.7,enemy.position,0)
  const pos=scene.children[0].position.clone()
  run.hp=40
  const player=pos.clone()
  player.x+=1
  walls.push(new Box3(new Vector3(pos.x+.4,0,-8),new Vector3(pos.x+.7,4,8)))
  drops.update(.1,player,0)
  walls.length=0
  drops.update(.1,player,2)
  for(let i=0;i<3;i++)earn(run,enemy)
  nextArena(run)
  run.stage=10
  nextArena(run)
  assert.equal(run.hp,40)
  run.hp=0
  drops.update(.1,player,0)
  assert.deepEqual(gains,[])
  assert.equal(run.hp,0)
  assert.ok(healthChance(run,enemy)<healthChance(run,{elite:true}))
  drops.dispose()
})
