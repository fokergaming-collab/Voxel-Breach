import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Scene,Vector3 as V} from 'three'
import {createOrdnance} from '../src/ordnance.js'
import {arsenalById} from '../src/arsenal.js'
import {createBallistics} from '../src/ballistics.js'
import {createEnemies} from '../src/enemies.js'
import {freshRun} from '../src/progression.js'

function range(t){
  const scene=new Scene()
  const arena={spawn:{x:0,z:30},obstacles:[],bounds:{minX:-33,maxX:33,minZ:-36,maxZ:36},
    enemySpawns:Array.from({length:8},(_,i)=>({x:i*3,z:0}))}
  const enemies=createEnemies(scene,arena,1)
  const traces=createBallistics(scene,arena)
  const [a,b,c]=[0,3,6].map(i=>enemies.list[i])
  for(const e of enemies.list){
    e.position.set(26,0,0)
    e.hp=e.maxHp=10000
  }
  a.position.x=0
  b.position.x=2
  c.position.x=5
  const hits=[],sounds=[]
  const g={pos:new V(0,a.aimHeight,10),walls:[],run:freshRun(),arena,enemies,traces,
    reportHits(owner,list){hits.push(...list.map(h=>({...h,owner})))},
    impactSound(id){sounds.push(id)}}
  const ord=createOrdnance(g)
  const fire=(id,unit=g,dir=new V(0,0,-1))=>ord.fire(unit,arsenalById.get(id),dir,unit.pos,hits)
  const advance=(n,sim=ord)=>{
    for(let i=0;i<n;i++){
      sim.update(1/60)
      traces.update(1/60)
    }
  }
  t.after(()=>{
    enemies.dispose()
    traces.dispose()
    assert.equal(scene.children.length,0)
  })
  return {a,b,c,fire,advance,hits,sounds,g,ord}
}

test('electricity takes nearest visible targets only, piercing rays stop at cover',t=>{
  const {a,b,c,fire,g,hits}=range(t)
  g.walls.push(new Box3(new V(3,0,-2),new V(4,5,2)))
  fire('tesla')
  assert.deepEqual(hits.map(h=>h.enemy.id),[a.id,b.id])
  assert.ok(hits[0].damage>hits[1].damage)
  b.position.set(0,0,-3)
  c.position.set(0,0,-8)
  g.walls.push(new Box3(new V(-2,0,-6),new V(2,5,-5)))
  hits.length=0
  fire('railgun')
  assert.deepEqual(hits.map(h=>h.enemy.id),[a.id,b.id])
  assert.equal(c.hp,c.maxHp)
})

test('mortar rises and falls, splashes exposed enemies and leaves cover intact',t=>{
  const {g,a,b,c,fire,advance,hits,ord}=range(t)
  g.walls.push(new Box3(new V(3,0,-5),new V(4,5,5)))
  fire('mortar')
  advance(9)
  const frame=ord.frame()
  assert.ok(frame[0][1][1]>g.pos.y)
  let visible
  const guest=createOrdnance({...g,traces:{flights(list){visible=list}}})
  guest.display(JSON.parse(JSON.stringify(frame)))
  assert.equal(visible[0].age,.15)
  assert.equal(visible[0].v.z,-31)
  assert.deepEqual(visible[0].p.toArray(),frame[0][1])
  assert.equal(hits.length,0)
  advance(60)
  assert.ok(a.hp<b.hp&&b.hp<b.maxHp)
  assert.equal(c.hp,c.maxHp)
  assert.equal(ord.frame().length,0)
})

test('saw keeps struck targets across a save, then cuts each again on the return path',t=>{
  const {a,b,g,fire,advance,ord,hits}=range(t)
  b.position.set(0,0,-5)
  fire('saw')
  advance(16)
  const next=createOrdnance(g)
  next.restore(JSON.parse(JSON.stringify(ord.snapshot())))
  assert.deepEqual(next.frame(),ord.frame())
  advance(100,next)
  assert.deepEqual(hits.map(h=>h.enemy.id),[a.id,b.id,b.id,a.id])
  assert.equal(next.frame().length,0)
})

test('host resolves all three gravity pulses for the shooter and draws targets inward',t=>{
  const {b,g,fire,advance,hits,sounds}=range(t)
  g.coop={trace(){}}
  fire('vortex',{...g,id:2})
  advance(75)
  assert.equal(sounds.length,3)
  assert.ok(b.position.x<1)
  assert.equal(hits.filter(h=>h.enemy===b).length,3)
  assert.ok(hits.every(h=>h.owner===2))
})

test('guest simulation does not award hits and serializes no local projectiles',t=>{
  const {g,hits,fire,advance,ord}=range(t)
  g.coop={guest:true}
  for(const id of arsenalById.keys())fire(id)
  advance(50)
  assert.deepEqual(hits,[])
  assert.deepEqual(ord.frame(),[])
})

test('frost chills, a refresh does not stack burns, and plasma splashes only neighbours',t=>{
  const {a,b,g,fire,advance,hits,ord}=range(t)
  fire('frost')
  assert.ok(a.chill>1)
  fire('ember')
  fire('ember')
  const next=createOrdnance(g)
  next.restore(ord.snapshot())
  hits.length=0
  advance(62,next)
  assert.equal(hits.length,3)
  hits.length=0
  fire('plasma')
  assert.deepEqual(hits.map(h=>h.enemy.id),[a.id,b.id])
})
