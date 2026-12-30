import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Box3,Scene,Matrix4} from 'three'
import {classEffects} from '../src/classEffects.js'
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
test('only titan is free, even veteran profiles must purchase all six other classes',()=>{
  assert.deepEqual(classes.filter(c=>available(c,{})).map(c=>c.id),['titan'])
  for(const c of classes.slice(1)){
    const stats={selectedClass:c.id,kills:100000,best:100,bosses:100,streak:100}
    assert.equal(selectedClass(stats).id,'titan')
    assert.equal(selectedClass({...stats,classes:[c.id]}),c)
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
test('alternating shots start on the actual bore faces and repeat only once on guest frames',()=>{
  const host=setup('engineer'),guest=setup('engineer')
  const targetEnemy=target(-4,-10)
  host.enemies.list=[targetEnemy]
  for(const g of [host,guest]){
    g.world=new Scene()
    g.classEffects=classEffects(g)
    g.shots=[]
    g.traces.shot=(...args)=>g.shots.push(args)
  }
  guest.coop={guest:true,others:[]}
  assert.ok(cast(host))
  for(let i=0;i<4;i++){
    targetEnemy.aimHeight=i<2?2.45:.73
    targetEnemy.position.x=i<2?-4:3
    tick(host,i===0?.025:.275)
    guest.run.ability=structuredClone(host.run.ability)
    tick(guest,.1)
    guest.run.ability=structuredClone(host.run.ability)
    tick(guest,.05)
    assert.equal(host.shots.length,i+1)
    assert.deepEqual(guest.shots,host.shots)
    const [origin,contact,id]=host.shots[i]
    assert.equal(id,'sentry')
    const end=targetEnemy.position.clone()
    end.y+=targetEnemy.aimHeight
    assert.ok(contact.distanceTo(end)<1e-5)
    const optics=host.world.getObjectByName('Optyka')
    optics.updateWorldMatrix(true,false)
    const m=new Matrix4()
    let matching=false
    for(let j=0;j<optics.count;j++){
      optics.getMatrixAt(j,m)
      const tip=new Vector3(0,0,-.5).applyMatrix4(m).applyMatrix4(optics.matrixWorld)
      if(origin.distanceTo(tip)<1e-5)matching=true
    }
    assert.ok(matching)
    if(i%2)assert.ok(origin.distanceTo(host.shots[i-1][0])>.4)
  }
  for(const g of [host,guest]){
    g.classEffects.dispose()
    assert.equal(g.world.children.length,0)
  }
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
