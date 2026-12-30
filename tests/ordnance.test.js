import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Scene,Vector3 as V} from 'three'
import {createOrdnance} from '../src/ordnance.js'
import {arsenalById,shotPattern} from '../src/arsenal.js'
import {EVOLUTIONS,coreKey} from '../src/evolutions.js'
import {createBallistics} from '../src/ballistics.js'
import {createEnemies} from '../src/enemies.js'
import {freshRun,weaponStats} from '../src/progression.js'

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
  const evolve=(id,unit=g,dir=new V(0,0,-1))=>ord.fire(unit,{...arsenalById.get(id),evolved:true},dir,unit.pos,hits)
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
  return {a,b,c,fire,evolve,advance,hits,sounds,g,ord}
}

test('every evolved weapon deals finite damage and clears its active effects',t=>{
  const {a,b,c,g,hits,ord,advance}=range(t)
  g.run.sandbox=true
  for(const id of arsenalById.keys()){
    hits.length=0
    a.position.set(0,0,0)
    b.position.set(2,0,0)
    c.position.set(5,0,0)
    for(const enemy of [a,b,c])enemy.hp=enemy.maxHp
    g.run.bonuses={[EVOLUTIONS[id].requires]:1,[coreKey(id)]:1}
    const gun=weaponStats(g.run,{id,rarity:0})
    assert.ok(gun.evolved,id)
    for(let i=0;i<gun.pellets;i++){
      const direction=shotPattern(new V(),gun,i,0,0,{radius:0})
      ord.fire(g,gun,direction,g.pos,hits)
    }
    advance(150)
    assert.ok(hits.length&&hits.every(h=>Number.isFinite(h.damage)&&h.damage>0),id)
    const {flights,burns,frozen}=ord.snapshot()
    assert.equal(flights.length+burns.length+frozen.length,0,id)
  }
})

test('Kostucha releases blades on a piercing kill even if the last enemy survives',t=>{
  const {a,b,c,g,hits,ord}=range(t)
  a.hp=1
  b.position.set(0,0,-2)
  g.run.bonuses={momentum:10,[coreKey('reaper')]:1}
  ord.fire(g,weaponStats(g.run,{id:'reaper',rarity:0}),new V(0,0,-1),g.pos,hits)
  assert.ok(a.hp<=0&&b.hp>0&&b.hp<b.maxHp&&c.hp<c.maxHp)
})

test('Egzekutor explodes on weak points, never on a lucky body hit or through cover',t=>{
  const {a,b,c,g,evolve,hits,advance}=range(t)
  g.run.crit=1
  c.position.x=-2
  g.walls.push(new Box3(new V(-1.5,0,-3),new V(-1,5,3)))
  a.model.rotation.y=0
  evolve('pistol')
  assert.ok(hits[0].headshot)
  assert.equal(b.hp,b.maxHp)
  const dir=a.rig.weak.getWorldPosition(new V()).sub(g.pos).normalize()
  evolve('pistol',g,dir)
  advance(15)
  assert.ok(b.hp<b.maxHp)
  assert.equal(c.hp,c.maxHp)
})

test('Gniew Zeusa sends three delayed storm strikes per exposed target to the correct shooter',t=>{
  const {a,b,c,g,evolve,hits,ord,advance}=range(t)
  const events=[]
  g.coop={trace(...event){events.push(event)}}
  g.walls.push(new Box3(new V(3,0,-2),new V(4,5,2)))
  evolve('tesla',{...g,id:2})
  assert.ok(events.some(([id])=>id===-3))
  assert.equal(ord.frame()[0][0],'tesla')
  hits.length=0
  advance(40)
  assert.equal(hits.length,6)
  assert.ok(hits.every(h=>h.owner===2&&(h.enemy===a||h.enemy===b)))
  assert.equal(c.hp,c.maxHp)
  assert.equal(ord.frame().length,0)
})

test('Armagedon splits into five non-recursive bomblets and keeps their trajectories on disk and guest screens',t=>{
  const {g,evolve,ord,advance,hits}=range(t)
  evolve('mortar')
  advance(25)
  const frame=ord.frame()
  assert.equal(frame.length,5)
  assert.ok(frame.every(f=>f.at(-1)==='small'))
  assert.equal(new Set(frame.map(f=>f[3].join())).size,5)
  let visible
  const guest=createOrdnance({...g,traces:{flights(list){visible=list}}})
  guest.display(JSON.parse(JSON.stringify(frame)))
  assert.equal(visible.filter(f=>f.small).length,5)
  const next=createOrdnance(g)
  next.restore(JSON.parse(JSON.stringify(ord.snapshot())))
  assert.deepEqual(next.frame(),frame)
  hits.length=0
  advance(50,next)
  assert.ok(hits.length>0)
  assert.deepEqual(next.frame(),[])
})

test('Rzeźnik refreshes exactly three blades, following the shooter until expiry',t=>{
  const {g,evolve,ord,advance,b}=range(t)
  evolve('saw')
  advance(15)
  evolve('saw')
  g.pos.z=4
  b.position.set(2.25,0,4)
  advance(28)
  const ring=ord.frame().filter(f=>f.at(-1)==='orbit')
  assert.equal(ring.length,3)
  for(const [,p] of ring)assert.ok(Math.abs(Math.hypot(p[0],p[2]-4)-2.25)<.01)
  assert.ok(b.hp<b.maxHp)
  const next=createOrdnance(g)
  next.restore(JSON.parse(JSON.stringify(ord.snapshot())))
  assert.deepEqual(next.frame(),ord.frame())
  advance(140,next)
  assert.deepEqual(next.frame(),[])
})

test('Czarna Dziura pulls from beyond the base radius then explodes once after its pulses',t=>{
  const {evolve,ord,advance,b,c,hits}=range(t)
  c.position.x=7
  evolve('vortex')
  advance(90)
  assert.ok(c.position.x<1)
  const impacts=hits.filter(h=>h.enemy===b)
  assert.equal(impacts.length,4)
  assert.ok(impacts[3].damage>impacts[2].damage)
  assert.equal(ord.frame().length,0)
})

test('Epoka Lodowcowa freezes movement and shatters on death during freeze even after saving',t=>{
  const {a,b,c,g,evolve,ord,advance}=range(t)
  g.walls.push(new Box3(new V(3,0,-2),new V(4,5,2)))
  evolve('frost')
  const start=a.position.clone()
  g.enemies.update(.1,g.pos)
  assert.ok(a.position.equals(start))
  const next=createOrdnance(g)
  next.restore(JSON.parse(JSON.stringify(ord.snapshot())))
  g.enemies.injure(a,g.pos,a.position.clone(),a.maxHp,false,g.run)
  advance(10,next)
  assert.ok(b.hp<b.maxHp)
  assert.equal(c.hp,c.maxHp)
  assert.equal(next.snapshot().frozen.length,0)
})

test('Piekło jumps twice, stopping when its finite burns expire',t=>{
  const {b,c,g,evolve,ord,advance}=range(t)
  evolve('ember')
  const next=createOrdnance(g)
  next.restore(JSON.parse(JSON.stringify(ord.snapshot())))
  advance(22,next)
  assert.equal(next.snapshot().burns.length,2)
  advance(50,next)
  assert.ok(b.hp<b.maxHp&&c.hp<c.maxHp)
  advance(150,next)
  assert.equal(next.snapshot().burns.length,0)
})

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
  const {g,hits,fire,evolve,advance,ord}=range(t)
  g.coop={guest:true}
  for(const id of arsenalById.keys()){
    fire(id)
    evolve(id)
  }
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

test('celestial attacks hit distinct visible targets and send their secondary rays back to the shooter',t=>{
  const {a,b,c,fire,g,hits,sounds}=range(t)
  const events=[]
  g.coop={trace(...event){events.push(event)}}
  g.walls.push(new Box3(new V(3,0,-2),new V(4,5,2)))
  fire('seraph',{...g,id:2})
  assert.deepEqual(hits.map(h=>h.enemy.id),[a.id,b.id])
  assert.equal(c.hp,c.maxHp)
  assert.deepEqual(events.map(([id])=>id),[2,-1,-2])
  assert.ok(events[0][2].equals(events[2][1]))
  hits.length=events.length=g.walls.length=0
  for(const [i,e] of g.enemies.list.filter(e=>![a,b,c].includes(e)).entries())
    e.position.set(-2-i,0,-1)
  fire('judgement')
  assert.equal(hits.length,6)
  assert.equal(new Set(hits.map(h=>h.enemy.id)).size,6)
  assert.deepEqual(sounds,['seraph','judgement'])
  for(const [id,p,q] of events.slice(2)){
    assert.equal(id,-2)
    assert.ok(p.y>q.y&&p.x===q.x&&p.z===q.z)
  }
})

test('ice spreads within line of sight and fire remembers its source after loading',t=>{
  const {a,b,c,g,fire,ord,advance,hits}=range(t)
  fire('aurora')
  assert.ok(a.chill>1&&b.chill>1&&!c.chill)
  fire('dragon')
  fire('dragon')
  const next=createOrdnance(g)
  next.restore(JSON.parse(JSON.stringify(ord.snapshot())))
  assert.equal(next.snapshot().burns[0][4],'dragon')
  hits.length=0
  advance(62,next)
  assert.equal(hits.length,3)
})

test('critical power affects every pierced enemy, phantom keeps full damage, quasar skips direct hits in splash',t=>{
  const {a,b,c,g,fire,hits}=range(t)
  b.position.set(0,0,-2)
  c.position.set(2,0,-2)
  g.run.crit=1
  g.run.skills={critPower:40}
  fire('phantom')
  assert.deepEqual(hits.map(h=>h.enemy.id),[a.id,b.id])
  assert.ok(hits.every(h=>h.headshot))
  const boosted=hits.map(h=>h.damage)
  g.run.crit=0
  hits.length=0
  fire('phantom')
  hits.forEach((h,i)=>assert.ok(Math.abs(boosted[i]-h.damage*2.4)<1e-5))
  hits.length=0
  fire('quasar')
  assert.deepEqual(hits.map(h=>h.enemy.id),[a.id,b.id,c.id])
})

test('stasis respects cover, survives save, and only the evolved repeat doubles the primary hit',t=>{
  const {a,b,c,fire,evolve,advance,ord,g,hits}=range(t)
  g.walls.push(new Box3(new V(3,0,-2),new V(4,5,2)))
  fire('chronos')
  assert.ok(a.frozen>0&&b.frozen>0&&!c.frozen)
  const hp=a.hp
  const saved=ord.snapshot()
  a.frozen=b.frozen=0
  const next=createOrdnance(g)
  next.restore(saved)
  assert.ok(a.frozen>0&&b.frozen>0)
  evolve('chronos')
  assert.equal(hp-a.hp,hits[0].damage*2)
  assert.equal(hits.filter(h=>h.enemy===a).length,2)
  assert.ok(!c.frozen)
  advance(40,next)
  assert.equal(a.frozen,0)
})

test('void implosion pulls exposed enemies and cannot reach through its impact wall',t=>{
  const {a,b,c,fire,g}=range(t)
  g.walls.push(new Box3(new V(-6,0,-1),new V(6,5,0)))
  a.position.z=-3
  b.position.z=3
  c.position.z=5
  fire('abyss')
  assert.equal(a.hp,a.maxHp)
  assert.ok(b.hp<b.maxHp&&b.position.z<3)
  assert.ok(c.hp<c.maxHp&&c.position.z<5)
})

test('venom retains damage credit after saving and a constellation never links the same victim twice',t=>{
  const {a,b,c,fire,evolve,g,hits,ord,advance}=range(t)
  evolve('scorpion')
  assert.ok(a.chill>1&&b.chill>1&&!c.chill)
  const other=createOrdnance(g)
  other.restore(ord.snapshot())
  assert.ok(other.snapshot().burns.every(row=>row[4]==='scorpion'))
  advance(130,other)
  assert.equal(hits.filter(h=>h.enemy===b).length,6)
  hits.length=0
  fire('nebula')
  assert.deepEqual(hits.map(h=>h.enemy.id),[a.id,b.id,c.id])
})
