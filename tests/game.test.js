import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import {WEAPONS,createWeaponModel} from '../src/weapons.js'
import {createArena} from '../src/arena.js'
import {createEnemies} from '../src/enemies.js'
import {freshRun,earn,advanceClock,deal,loot,chestOdds,stageHasChest,equipDrop,weaponStats,nextArena,selectWeapon} from '../src/progression.js'
import {weaponRarity} from '../src/rarity.js'
import {isEliteLevel,isBossLevel,startsChapter,chapterIndex} from '../src/campaign.js'

test('a streak only counts combat time, with grace for the first kill past a portal',()=>{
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
  advanceClock(run,1,false)
  advanceClock(run,90,true)
  assert.equal(run.streakUntil-run.elapsed,2)
  nextArena(run)
  assert.equal(run.streak,2)
  assert.equal(run.streakSpan,5)
  advanceClock(run,4.99,false)
  assert.equal(earn(run,{xp:100}),101)
  assert.equal(run.streak,3)
  assert.equal(run.streakSpan,3)
  advanceClock(run,3,false)
  nextArena(run)
  assert.equal(run.streak,0)
})

test('each pair of kills adds one percent through x20, including Blood Moon',()=>{
  const run=freshRun()
  earn(run,{xp:100})
  nextArena(run)
  advanceClock(run,5.9,false)
  for(const amount of [101,101,102,102,103,103,104,104,105,105,106,106,107,107,108,108,109,109,110,110,110])
    assert.equal(earn(run,{xp:100}),amount)
  assert.equal(earn(run,{xp:100},2),220)
  advanceClock(run,3,false)
  assert.equal(earn(run,{xp:100}),100)
})

test('small kills accrue fractional streak XP across level ups and expired chains',()=>{
  const run=freshRun()
  run.xp=480
  earn(run,{xp:20})
  earn(run,{xp:20},2)
  assert.equal(run.level,2)
  assert.equal(run.xp,20)
  assert.equal(run.streakXPCarry,40)
  advanceClock(run,4,false)
  for(let i=0;i<20;i++)earn(run,{xp:22})
  assert.equal(run.xp,482) // 20 enemies, with a total bonus of 100% of one enemy.
  assert.equal(run.streakXPCarry,40)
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
      // Measure the baseline campaign progression without any combo bonuses.
      advanceClock(r,7,false)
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

test('three slots keep all accepted chest drops out of later rolls, even after a swap',()=>{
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
    assert.equal(item.rarity,weaponRarity(item.id))
    if(r.inventory.length<WEAPONS.length)assert.ok(!r.inventory.some(w=>w.id===item.id))
    if(r.inventory.length===3){
      const before=structuredClone(r)
      for(const invalid of [undefined,3,-1,'1',.5,null]){
        assert.equal(equipDrop(r,item,invalid),false)
        assert.deepEqual(r,before)
      }
      assert.equal(equipDrop(r,item,r.stage%3),true)
      assert.equal(r.active,r.stage%3)
      assert.ok(r.inventory.every((w,i)=>i===r.active||w.id===before.inventory[i].id))
    }else assert.equal(equipDrop(r,item),true)
    assert.equal(weaponStats(r).id,item.id)
    assert.equal(weaponStats(r).mag,r.inventory[r.active].ammo)
  }
  assert.equal(seen.size,11)
  assert.equal(r.inventory.length,3)
  assert.equal(r.retired.length,9)
})

test('discovery boosts a missing Divine by half its weight without forcing it to drop',()=>{
  const r={...freshRun(),stage:20}
  const discovered=new Set(WEAPONS.map(w=>w.id))
  discovered.delete('judgement')
  const odds=chestOdds(r,discovered)
  const weight=id=>odds.find(w=>w.id===id).chance
  assert.ok(Math.abs(weight('judgement')/weight('seraph')-1.5)<1e-10)
  assert.ok(weight('judgement')<.001)
  assert.equal(odds.length,WEAPONS.length-1)
  assert.ok(!odds.some(w=>w.id==='pistol'))
})

test('first boss uses normal boss odds and co-op offers stay distinct',()=>{
  const r={...freshRun(),stage:5}
  const starter=loot(r,null,null,()=>0)
  assert.ok(weaponStats(r,starter).auto)
  equipDrop(r,starter)
  r.stage=10
  const odds=chestOdds(r)
  assert.deepEqual(odds,chestOdds({...r,stage:20}))
  assert.equal(odds.length,WEAPONS.length-r.inventory.length)
  const offered=new Set()
  for(let i=0;i<4;i++){
    const item=loot(r,null,offered,()=>0)
    assert.ok(!item.odds.some(w=>offered.has(w.id)))
    offered.add(item.id)
  }
  assert.equal(offered.size,4)
})

test('high-tier drops stay rare even with every Fortune skill',()=>{
  const r={...freshRun(),stage:20}
  const chance=(pool,stars)=>pool.reduce((sum,w)=>sum+(w.rarity+1>=stars?w.chance:0),0)
  const normal=chestOdds(r)
  const lucky=chestOdds({...r,luck:.4,skills:{rare:30,divine:75}})
  assert.ok(chance(chestOdds({...r,stage:5}),4)<.15)
  for(const [stars,low,high,luckyLow,luckyHigh] of [
    [4,.14,.16,.27,.30],
    [5,.02,.03,.08,.10],
    [7,.0005,.001,.005,.01]
  ]){
    assert.ok(chance(normal,stars)>low&&chance(normal,stars)<high)
    assert.ok(chance(lucky,stars)>luckyLow&&chance(lucky,stars)<luckyHigh)
  }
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
