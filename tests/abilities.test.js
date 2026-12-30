import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Box3} from 'three'
import {classes,setClass,active,available,selectedClass,firingDelay,adjustedDamage} from '../src/classes.js'
import {cast,tickAbilities} from '../src/abilities.js'
import {freshRun,weaponStats} from '../src/progression.js'

const pos=(x=0,z=0)=>new Vector3(x,1.65,z)
const cover=new Box3(new Vector3(-2,0,-4),new Vector3(2,2,-3))
function setup(id){
  const run=freshRun()
  setClass(run,id)
  return {run,pos:pos(),yaw:0,pitch:0,motion:{feet:0},walls:[],
    arena:{bounds:{minX:-30,maxX:30,minZ:-30,maxZ:30}},
    enemies:{list:[],injure(e,p,q,d){e.hp-=d;return {enemy:e,damage:d}},nudge(e,x,z){e.position.x+=x;e.position.z+=z}},
    traces:{shot(){}},reportHits(){},coop:null}
}
const target=(x,z,boss=false)=>({position:new Vector3(x,0,z),radius:.45,aimHeight:1.55,hp:1000,boss})
function tick(g,seconds){
  for(let i=0;i<Math.round(seconds*40);i++)tickAbilities(g,.025,()=>{})
}
test('two initial choices, five earned classes and permanent purchases',()=>{
  assert.deepEqual(classes.filter(c=>available(c,{})).map(c=>c.id),['titan','ghost'])
  for(const c of classes.slice(2)){
    const stats={selectedClass:c.id,[c.stat]:c.target-1}
    assert.equal(selectedClass(stats).id,'titan')
    assert.equal(selectedClass({...stats,classes:[c.id]}),c)
    assert.equal(selectedClass({...stats,[c.stat]:c.target}),c)
  }
})
test('all seven abilities reject casts outside combat and retain cooldown across save and class change',()=>{
  for(const c of classes){
    const g=setup(c.id)
    g.clear=true
    assert.equal(cast(g),false)
    g.clear=false
    assert.ok(cast(g))
    assert.ok(active(g.run,c.id))
    assert.equal(cast(g),false)
    tick(g,.25)
    const saved=structuredClone(g.run)
    setClass(saved,c.id)
    assert.deepEqual(saved,g.run)
    setClass(saved,c.id==='ghost'?'titan':'ghost')
    assert.equal(saved.ability.left,0)
    assert.equal(saved.ability.cd,g.run.ability.cd)
    tick(g,c.cd)
    assert.ok(cast(g))
  }
})
test('blink respects cover and player radius, rejects a fully blocked blink',()=>{
  const g=setup('ghost')
  g.walls.push(cover)
  assert.ok(cast(g))
  assert.ok(g.pos.z<-2.4&&g.pos.z>=-2.64)
  g.run.ability.cd=0
  assert.equal(cast(g),false)
  assert.equal(g.run.ability.cd,0)
})
test('medic heals only living nearby allies, 7 distinct pulses and never above maximum',()=>{
  const g=setup('medic')
  g.run.hp=40
  const allies=[2,3,4,6].map((x,i)=>({run:{hp:[1,95,0,20][i],maxHp:100},pos:pos(x)}))
  g.coop={others:allies}
  assert.ok(cast(g))
  tick(g,8)
  assert.equal(g.run.hp,68)
  assert.deepEqual(allies.map(a=>a.run.hp),[29,100,0,20])
})
test('turret fires through open space only and stops when it expires',()=>{
  const g=setup('engineer'),blocked=target(0,-6),visible=target(7,-2),far=target(0,-29)
  g.enemies.list=[blocked,visible,far]
  g.walls=[cover]
  cast(g)
  tick(g,.1)
  assert.ok(visible.hp<1000)
  assert.equal(blocked.hp,1000)
  assert.equal(far.hp,1000)
  g.run.ability.left=0
  const hp=visible.hp
  tick(g,1)
  assert.equal(visible.hp,hp)
})
test('rift attracts ordinary enemies, hits stationary bosses and leaves distant enemies alone',()=>{
  const g=setup('rift'),boss=target(0,-12,true),close=target(4,-12),far=target(10,-10)
  g.enemies.list=[boss,close,far]
  cast(g)
  tick(g,.5)
  assert.ok(close.position.x<2&&close.hp<1000)
  assert.equal(boss.position.z,-12)
  assert.ok(boss.hp<1000)
  assert.equal(far.hp,1000)
})
test('berserker rate doubles and low-health damage is separate, engineer reload is shorter',()=>{
  const g=setup('berserker'),w=weaponStats(g.run)
  assert.equal(adjustedDamage(g.run,w).damage,w.damage)
  cast(g)
  assert.equal(firingDelay(g.run,w),w.interval/2)
  g.run.hp=49
  assert.equal(adjustedDamage(g.run,w).damage,Math.round(w.damage*1.2))
  tick(g,6.1)
  assert.equal(firingDelay(g.run,w),w.interval)
  assert.equal(weaponStats(setup('engineer').run).reload,w.reload*.85)
})
