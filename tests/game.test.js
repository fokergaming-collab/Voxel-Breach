import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import {WEAPONS,createWeaponModel} from '../src/weapons.js'
import {createArena} from '../src/arena.js'
import {createEnemies} from '../src/enemies.js'
import {freshRun,earn,deal,loot,stageHasChest,equipDrop,weaponStats,nextArena,selectWeapon} from '../src/progression.js'
import {isEliteLevel,isBossLevel,startsChapter,chapterIndex} from '../src/campaign.js'

test('a streak follows simulation time, expires and resets on the next arena',()=>{
  const run=freshRun()
  earn(run,{xp:5})
  run.elapsed=2.95
  earn(run,{xp:5})
  assert.equal(run.streak,2)
  run.elapsed=run.streakUntil
  earn(run,{xp:5})
  assert.equal(run.streak,1)
  earn(run,{xp:5})
  assert.equal(run.xp,20)
  assert.equal(run.streak,2)
  nextArena(run)
  assert.equal(run.streak,0)
})

test('a new chest weapon can be swapped back, re-equipping does not overwrite history',()=>{
  const run=freshRun()
  equipDrop(run,{id:'smg',rarity:1})
  selectWeapon(run,1)
  assert.equal(run.previous,0)
  selectWeapon(run,run.previous)
  assert.equal(run.previous,1)
  equipDrop(run,{id:'pistol',rarity:3})
  assert.equal(run.previous,1)
  assert.equal(run.active,0)
})

test('fresh run, multi-level experience and long-run upgrade choices',()=>{
  const r=freshRun()
  assert.equal(weaponStats(r).id,'pistol')
  earn(r,{xp:1115,boss:true})
  assert.deepEqual([r.bosses,r.level,r.pending,r.xp],[1,3,2,5])
  assert.equal(r.stage,1)
  for(let i=0;i<32;i++){
    if(!r.pending)earn(r,{xp:r.goal})
    const cards=deal(r)
    assert.equal(new Set(cards.map(c=>c.key)).size,3)
    assert.equal(new Set(cards.map(c=>c.rarity)).size,3)
    assert.ok(cards.every(c=>c.rarity>=0&&c.rarity<5))
    cards[0].select()
    assert.ok(Object.values(r.mods).every(n=>n<=3))
  }
  assert.deepEqual(Object.values(r.mods),[3,3,3,3])
  assert.ok(r.damage<=1.35&&r.resistance<=.24&&(r.bonuses.regen||0)<=12&&r.maxHp<=160)
  assert.ok(r.speed<=1.2&&r.sprint<=1.18&&r.weakBonus<=.4&&r.crit<=.21)
})

test('one campaign, separate map and character levels, no level 101',()=>{
  const r=freshRun()
  const scene=new THREE.Scene()
  const arena={spawn:{x:0,z:23},bounds:{minX:-25,maxX:25,minZ:-28,maxZ:28},obstacles:[],
    enemySpawns:Array.from({length:26},(_,i)=>({x:i-12,z:0}))}
  const cardsOn=[]
  for(let n=1;n<=100;n++){
    assert.equal(r.stage,n)
    assert.equal(chapterIndex(n),Math.ceil(n/10)-1)
    assert.equal(startsChapter(n),n%10===1)
    const units=createEnemies(scene,arena,n)
    assert.equal(units.list.filter(e=>e.boss).length,Number(n%10===0))
    assert.equal(units.list.filter(e=>e.elite).length,Number(n%10===5))
    for(const enemy of units.list){
      earn(r,enemy)
      if(r.pending){
        cardsOn.push(n)
        const cards=deal(r)
        assert.equal(cards.length,3)
        cards[0].select()
      }
    }
    units.dispose()
    assert.equal(scene.children.length,0)
    const prev=[r.xp,r.level,r.goal]
    r.hp=15
    r.inventory[0].ammo=0
    assert.equal(nextArena(r),n<100)
    if(n<100){
      assert.deepEqual([r.xp,r.level,r.goal],prev)
      assert.equal(r.hp,15)
      assert.equal(r.inventory[0].ammo,weaponStats(r).mag)
    }
  }
  assert.equal(r.stage,100)
  assert.equal(cardsOn[0],3)
  assert.equal(cardsOn.filter(n=>n<=10).length,3)
  assert.ok(cardsOn.length>=20&&cardsOn.length<=27)
  assert.equal(r.bosses,10)
  console.log('Character upgrades on arenas',cardsOn)
})

test('all drops are unique and the original pistol can be re-equipped',()=>{
  const r=freshRun(),seen=new Set()
  assert.equal(stageHasChest(0),false)
  assert.equal(stageHasChest(110),false)
  for(r.stage=1;r.stage<=100;r.stage++){
    assert.equal(stageHasChest(r.stage),r.stage===5||r.stage%10===0)
    if(!stageHasChest(r.stage)){
      assert.equal(loot(r),null)
      continue
    }
    const item=loot(r)
    const key=[item.id,item.rarity,item.mk].join('/')
    assert.ok(!seen.has(key))
    seen.add(key)
    assert.ok(item.rarity>=2)
    if(r.inventory.length<WEAPONS.length)assert.ok(!r.inventory.some(w=>w.id===item.id))
    equipDrop(r,item)
    assert.equal(weaponStats(r).id,item.id)
    assert.equal(weaponStats(r).mag,r.inventory[r.active].ammo)
  }
  assert.equal(seen.size,11)
  assert.equal(r.inventory.length,12)
  assert.equal(weaponStats(r,r.inventory[0]).id,'pistol')
})

test('new runs favor undiscovered guns without duplicating equipped ones',()=>{
  const r=freshRun()
  r.stage=10
  const discovered=new Set(WEAPONS.slice(0,-1).map(w=>w.id))
  const drop=loot(r,discovered)
  assert.equal(drop.id,WEAPONS.at(-1).id)
  equipDrop(r,drop)
  const next=loot(r,discovered)
  assert.ok(!r.inventory.some(w=>w.id===next.id))
})

test('the first boss chest can showcase all new attacks without duplicates',()=>{
  const r=freshRun(), offered=new Set()
  r.stage=5
  const showcase=new Set(['tesla','mortar','saw','vortex'])
  const discovered=new Set(WEAPONS.map(w=>w.id).filter(id=>!showcase.has(id)))
  const starter=loot(r,discovered)
  assert.ok(!showcase.has(starter.id))
  equipDrop(r,starter)
  r.stage=10
  for(let i=0;i<4;i++)offered.add(loot(r,null,offered).id)
  assert.deepEqual(offered,showcase)
  assert.ok(!offered.has(loot(r,offered).id))
})

test('every weapon gets a physical modification for each mod slot',()=>{
  const shape=(id,mods)=>{
    const gun=createWeaponModel(id,0,mods), sizes=[]
    gun.traverse(m=>{
      if(!m.geometry)return
      sizes.push(m.geometry.attributes.position.count)
      m.geometry.dispose()
      m.material.dispose()
    })
    return sizes
  }
  for(const w of WEAPONS){
    const base=shape(w.id,{})
    for(const key of ['mag','barrel','scope','grip'])assert.notDeepEqual(shape(w.id,{[key]:1}),base,w.id+' '+key)
  }
})

test('seeded layout, ten distinct bosses, shooting range and cleanup',()=>{
  const scene=new THREE.Scene(),bosses=new Set()
  let first
  for(const stage of [1,1,5,10,20,30,40,50,60,70,80,90,100]){
    const arena=createArena(scene,stage,42)
    if(first&&stage===1)assert.deepEqual(first,arena.obstacles)
    first=arena.obstacles
    assert.ok(arena.obstacles.every(b=>Math.abs(b.x)-b.w/2>=3 ||
      b.z+b.d/2<arena.enemySpawns[0].z || b.z-b.d/2>arena.spawn.z))
    for(const point of [arena.exit,arena.chest]){
      assert.ok(arena.obstacles.every(b=>Math.abs(b.x-point.x)-b.w/2>=2.5 ||
        Math.abs(b.z-point.z)-b.d/2>=2.5))
    }
    const units=createEnemies(scene,arena,stage,{})
    const e=units.list[0]
    assert.equal(Boolean(e.boss),isBossLevel(stage))
    assert.equal(Boolean(e.elite),isEliteLevel(stage))
    if(e.boss)bosses.add(e.name)
    const from=e.position.clone().add(new THREE.Vector3(0,e.aimHeight,7))
    const dir=new THREE.Vector3(0,0,-1)
    assert.equal(units.shoot(from,dir,1,5000),null)
    assert.equal(units.shoot(from,dir,20,e.maxHp)?.killed,true)
    units.dispose()
    arena.dispose()
    assert.equal(scene.children.length,0)
  }
  assert.equal(bosses.size,10)
})

test('defeated models shed moving coloured blocks on host and replica and release them',()=>{
  const arena={spawn:{x:0,z:10},bounds:{minX:-25,maxX:25,minZ:-28,maxZ:28},
    obstacles:[],enemySpawns:[{x:0,z:0}]}
  const host=new THREE.Scene(),guest=new THREE.Scene()
  const units=createEnemies(host,arena,20),replica=createEnemies(guest,arena,20)
  replica.applyFrame(units.frame())
  const boss=units.list[0],player=new THREE.Vector3(0,1.65,7)
  const target=boss.rig.weak.getWorldPosition(new THREE.Vector3())
  units.injure(boss,player,target,boss.maxHp,true)
  replica.applyFrame(units.frame())
  for(const [scene,team] of [[host,units],[guest,replica]]){
    const bits=scene.getObjectByName('Odłamki pancerza')
    team.updateFragments(.03)
    assert.ok(bits.count>30&&bits.count<=120)
    const matrix=bits.instanceMatrix.array.slice(0,16)
    team.updateFragments(.17)
    assert.notDeepEqual(bits.instanceMatrix.array.slice(0,16),matrix)
    assert.ok(bits.instanceMatrix.array.every(Number.isFinite))
    assert.ok(new Set(bits.instanceColor.array).size>6)
    for(let i=0;i<42;i++)team.updateFragments(.05)
    assert.equal(bits.count,0)
    team.dispose()
  }
})
