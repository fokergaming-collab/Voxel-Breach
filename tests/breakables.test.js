import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,DirectionalLight,Scene,Vector3 as V} from 'three'
import {createBallistics} from '../src/ballistics.js'
import {randomSource} from '../src/random.js'
import {arenaLayout,crosses} from '../src/arenaLayout.js'
import {placeBuildings} from '../src/buildings.js'
import {placeBreakables,createBreakables} from '../src/breakables.js'
import {createOrdnance} from '../src/ordnance.js'
import {arsenalById} from '../src/arsenal.js'

test('destructible cover stays clear of traffic, buildings and spawns across the campaign',()=>{
  const gap=(a,b)=>Math.max(Math.abs(a.x-b.x)-(a.w+(b.w??0))/2,Math.abs(a.z-b.z)-(a.d+(b.d??0))/2)
  for(let stage=1;stage<=100;stage++){
    const data=arenaLayout(randomSource('42:'+stage),stage)
    placeBuildings(data,randomSource([42,stage,'build']),stage)
    const replay=structuredClone(data)
    for(const layout of [data,replay])placeBreakables(layout,randomSource([42,stage,'break']),stage)
    const {mapDetails,obstacles,spawn,enemySpawns,chest,exit}=data
    assert.deepEqual(obstacles,replay.obstacles)
    const barrels=obstacles.filter(o=>o.kind==='barrel'),crates=obstacles.filter(o=>o.kind==='crate')
    assert.ok(barrels.length>=2&&barrels.length<=4)
    assert.ok(crates.length>=5&&crates.length<=8)
    for(const o of [...barrels,...crates]){
      for(const b of mapDetails.buildings)assert.ok(gap(o,b)>=1.75)
      for(const p of enemySpawns)assert.ok(gap(o,p)>=1.15)
      for(const p of [spawn,chest,exit])assert.ok(gap(o,p)>=4)
      for(const {points,width} of mapDetails.roads)for(let i=1;i<points.length;i++)
        assert.ok(!crosses(o,points[i-1],points[i],width/2))
    }
  }
})

const drum=(x=0)=>({kind:'barrel',x,z:0,w:1.16,d:1.16,h:1.66})
const crate=()=>({kind:'crate',x:0,z:0,w:2,d:1.3,h:1.14})
const shield={x:-1.6,z:0,w:.5,d:4,h:3}
function fixture(...obstacles){
  const scene=new Scene()
  const sun=new DirectionalLight()
  sun.castShadow=true
  sun.shadow.autoUpdate=false
  scene.add(sun)
  const arena={obstacles,bounds:{minX:-33,maxX:33,minZ:-36,maxZ:36}}
  const breakables=arena.breakables=createBreakables(scene,{theme:'market',accent:0x1548ff,trim:0xffddaa},arena)
  const walls=obstacles.map(o=>Object.assign(new Box3().setFromCenterAndSize(new V(o.x,o.h/2,o.z),new V(o.w,o.h,o.d)),{source:o}))
  let blasts=0
  const g={pos:new V(0,1,7),run:{hp:100,sandbox:true,crit:0},arena,walls,
    enemies:{list:[],shoot(){},damagePlayer(amount,p,victim){(victim??g).run.hp-=amount},
      injure(enemy,p,t,damage,critical,run){return {enemy,run,damage}}},
    traces:{blast(){blasts++},shot(){},flights(){},launch(){}},
    impactSound(){},reportHits(){},
    removeObstacle(o){
      walls.splice(walls.findIndex(b=>b.source===o),1)
      obstacles.splice(obstacles.indexOf(o),1)
    }}
  breakables.bind(g)
  const ordnance=createOrdnance(g)
  return {g,scene,sun,breakables,blasts:()=>blasts,mesh:scene.getObjectByName('Breakables').children[0],
    shoot(id){
      const hits=[]
      ordnance.fire(g,arsenalById.get(id),new V(0,0,-1),g.pos,hits)
      for(let i=0;i<60;i++)ordnance.update(1/60)
      return hits
    }}
}

test('fuel chains respect cover and preserve the initiating player on each injury',()=>{
  const {g,shoot,blasts,breakables,mesh}=fixture(drum(),drum(4.5),drum(-4),shield)
  const protectedUnit={pos:new V(-3,1,0),run:{hp:100}}
  g.coop={others:[protectedUnit],trace(){}}
  g.pos.z=4
  const enemy={position:new V(7,0,1),aimHeight:1,maxHp:100}
  g.enemies.list.push(enemy)
  const count=mesh.count,hits=shoot('pistol')
  assert.equal(blasts(),2)
  assert.deepEqual(breakables.snapshot(),[0,0,24])
  assert.equal(g.walls.length,2)
  assert.ok(g.run.hp<100)
  assert.equal(protectedUnit.run.hp,100)
  assert.equal(hits.length,1)
  assert.equal(hits[0].enemy,enemy)
  assert.equal(hits[0].run,g.run)
  breakables.update(.05)
  assert.ok(mesh.count>count)
  assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
  breakables.update(2)
  assert.equal(mesh.count,count)
})

test('destruction refreshes the static shadow pass without baking airborne fragments',()=>{
  const {sun,mesh,breakables,shoot}=fixture(drum())
  const count=mesh.count
  assert.equal(sun.shadow.needsUpdate,false)
  shoot('pistol')
  assert.equal(sun.shadow.needsUpdate,true)
  breakables.update(.05)
  const withDebris=mesh.count
  assert.ok(withDebris>count)
  mesh.onBeforeShadow()
  assert.equal(mesh.count,count)
  for(let i=0;i<mesh.count;i++)assert.equal(mesh.instanceMatrix.array[i*16],0)
  mesh.onAfterShadow()
  assert.equal(mesh.count,withDebris)
})

test('a crate shields a second barrel in either obstacle order',()=>{
  for(const order of [false,true]){
    const cover={...crate(),x:2.1,h:2.26}
    const targets=[cover,drum(5)]
    const {g,shoot,blasts}=fixture(drum(),...(order?targets.reverse():targets))
    shoot('pistol')
    assert.equal(blasts(),1)
    assert.equal(g.walls.length,1)
    assert.equal(g.walls[0].source.x,5)
  }
})

test('saw and direct plasma impacts apply damage once to solid cover',()=>{
  for(const id of ['saw','plasma','mortar']){
    const {g,breakables}=fixture({...crate(),h:2.26})
    const ord=createOrdnance(g)
    ord.fire(g,{...arsenalById.get(id),damage:12},new V(0,0,-1),g.pos,[])
    ord.update(.9)
    assert.deepEqual(breakables.snapshot(),[56],id)
  }
})

test('a piercing round reaches exposed fuel and a lethal chain never injures a corpse',()=>{
  const {g,blasts,shoot}=fixture(drum(),drum(4))
  const enemy={position:new V(0,0,2),aimHeight:1,maxHp:100,hp:100}
  g.enemies.list.push(enemy)
  g.enemies.shoot=(p,dir,range,damage,w,preview,run,seen)=>{
    if(!seen.size)return {enemy,damage,distance:5}
  }
  g.enemies.injure=(target,p,point,damage)=>{
    assert.ok(target.hp>0)
    target.hp-=damage
    return {enemy:target,damage,killed:target.hp<=0}
  }
  const hits=shoot('railgun')
  assert.equal(hits.length,2)
  assert.equal(hits[1].killed,true)
  assert.equal(blasts(),2)
})

test('every weapon produces finite projectile and debris effects against a barrel',()=>{
  for(const [id,w] of arsenalById){
    const {scene,g,breakables,mesh}=fixture(drum())
    const traces=g.traces=createBallistics(scene,g.arena)
    const ord=createOrdnance(g)
    let active=false
    const count=mesh.count
    for(let i=0;i<Math.ceil(24/w.damage);i++)ord.fire(g,w,new V(0,0,-1),g.pos,[])
    for(let i=0;i<45;i++){
      ord.update(1/60)
      breakables.update(1/60)
      traces.update(1/60)
      if(mesh.count>count)active=true
    }
    assert.ok(active,id)
    assert.equal(g.walls.length,0,id)
    scene.traverse(o=>{
      if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite),id)
    })
    traces.dispose()
  }
})

test('guests render breakage once and never apply predicted or restored blast damage',()=>{
  const {g,blasts,breakables}=fixture(drum(),crate())
  g.coop={guest:true}
  g.pos.z=2
  breakables.hit(g.arena.obstacles[0],100,g.run)
  assert.equal(blasts(),0)
  breakables.restore([0,24],true)
  breakables.restore([0,24],true)
  breakables.restore([24,46],true)
  assert.equal(blasts(),1)
  assert.equal(g.run.hp,100)
  assert.deepEqual(breakables.snapshot(),[0,24])
  assert.equal(g.walls.length,1)
})

test('gunfire, a knife and moving projectiles remove the matching collision box',()=>{
  const {g,breakables,shoot}=fixture(crate())
  shoot('pistol')
  assert.deepEqual(breakables.snapshot(),[22])
  g.pos.z=2
  breakables.melee(g.pos,new V(0,0,-1),2.35,g.run)
  assert.equal(g.walls.length,0)
  for(const id of ['mortar','saw','vortex']){
    const shot=fixture(drum())
    shot.shoot(id)
    assert.equal(shot.g.walls.length,0,id)
  }
})
