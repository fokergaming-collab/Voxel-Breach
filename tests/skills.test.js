import test from 'node:test'
import assert from 'node:assert/strict'
import {WEAPONS} from '../src/arsenal.js'
import {branches,nodes,skillValues,skillProfile,buySkill,cost,mitigateFatal,weaponFamily,families} from '../src/skills.js'
import {deal,applySkills,freshRun,earn,nextArena,weaponStats,chestOdds,weaponRarity} from '../src/progression.js'
import {randomSource} from '../src/random.js'
import {cooldown,damageTaken,adjustedDamage} from '../src/classes.js'
import {healthChance} from '../src/healthDrops.js'
import {skillArt} from '../src/skillArt.js'

test('all paths start open, fork separately, and require both arms for their finale',()=>{
  assert.equal(branches.length,6)
  assert.equal(new Set(nodes.map(n=>n.id)).size,60)
  assert.equal(new Set(nodes.map(n=>skillArt(n.id))).size,60)
  const stats={kills:6000,bosses:4}
  let points=skillProfile(stats).points
  for(const {nodes:group} of branches){
    assert.equal(buySkill(stats,group[1].id),false)
    for(const node of group){
      if(node.i===5)assert.equal(buySkill(stats,group[9].id),false)
      for(let i=0;i<node.max;i++){
        assert.ok(buySkill(stats,node.id))
        points-=cost(node,i)
        assert.equal(skillProfile(stats).points,points)
      }
      assert.equal(buySkill(stats,node.id),false)
    }
  }
  assert.equal(Object.keys(skillValues(stats)).length,60)
  assert.equal(buySkill(stats,'toString'),false)
})

test('old profiles earn retroactive points, exhausted budgets and malformed ranks cannot mint upgrades',()=>{
  const stats={kills:11,bosses:0,skills:{divine:1,foo:30,power:-1,hp:'1'}}
  assert.deepEqual(skillProfile(stats),{ranks:{},points:3})
  for(let i=0;i<3;i++)assert.equal(buySkill(stats,'luck'),true)
  stats.kills++
  assert.equal(buySkill(stats,'luck'),false)
  stats.bosses++
  assert.equal(buySkill(stats,'luck'),true)
  assert.equal(skillProfile(stats).points,1)
  assert.equal(skillValues(stats).luck,32)
  assert.deepEqual(skillProfile({skills:{luck:100}}),{ranks:{luck:3},points:0})
})

test('permanent ranks stack with run perks and survive reloads without restoring spent ammo or health',()=>{
  const r=freshRun()
  const skills={power:9,hp:15,crit:10,grip:6,mag:10,armor:8,charge:20,speed:8,reload:16}
  applySkills(r,skills)
  assert.deepEqual([r.hp,r.maxHp,r.crit,r.damage,r.rate,r.inventory[0].ammo],[115,115,.1,1.09,1.06,14])
  const rng=randomSource(954)
  for(const key of ['barrel','crit','power','hp','grip','mag','speed','reload']){
    r.pending=1
    let card
    for(let i=0;i<300&&!card;i++)card=deal(r,rng).find(c=>c.key===key)
    card.select()
  }
  assert.equal(r.damage,1+(9+r.bonuses.power+r.bonuses.barrel)/100)
  assert.equal(r.crit,(10+r.bonuses.crit)/100)
  assert.equal(r.maxHp,115+r.bonuses.hp)
  r.hp=16
  r.inventory[0].ammo=2
  const copy=structuredClone(r)
  applySkills(copy,skills)
  assert.deepEqual(copy,r)
  applySkills(copy,{...skills,hp:20,mag:15})
  assert.equal(copy.hp,21)
  assert.equal(copy.inventory[0].ammo,2)
})

test('specializations buff all 60 weapons and only matching families',()=>{
  assert.equal(WEAPONS.length,60)
  assert.equal(Object.keys(families).length,8)
  const run=freshRun()
  for(const w of WEAPONS){
    const family=weaponFamily(w)
    assert.ok(families[family])
    const item={id:w.id,rarity:weaponRarity(w.id)}
    const base=weaponStats(run,item)
    const boosted=weaponStats({...run,skills:{[family]:15}},item)
    assert.ok(boosted.damage>base.damage,w.id)
    if(family!=='sidearm')assert.equal(weaponStats({...run,skills:{sidearm:20}},item).damage,base.damage)
  }
})

test('luck, vault, and divine progressively increase the top tier in the same pool',()=>{
  const r={...freshRun(),stage:20}
  let last=0
  for(const skills of [{},{luck:40},{luck:40,rare:30},{luck:40,rare:30,divine:75}]){
    applySkills(r,skills)
    const pool=chestOdds(r)
    const chance=pool.find(w=>w.id==='judgement').chance
    assert.ok(chance>last)
    last=chance
    assert.ok(Math.abs(pool.reduce((n,w)=>n+w.chance,0)-1)<1e-10)
  }
})

test('recovery, streak effects and second life run once per intended event',()=>{
  const r=freshRun()
  applySkills(r,{rest:4,revive:35,regen:8,guard:20,aura:24,charge:20,xp:12,bossXP:30,momentum:15})
  assert.equal(earn(r,{xp:100,boss:true}),142)
  assert.equal(earn(r,{xp:100}),113) // +12% from the skill and +1% for the second elimination
  assert.equal(adjustedDamage(r,{damage:100}).damage,115)
  assert.equal(healthChance(r,{}),.24)
  assert.equal(cooldown(r,{cd:10}),8)
  r.hp=10
  assert.equal(damageTaken(r,100),80)
  r.ability={left:1}
  assert.equal(damageTaken(r,100),61)
  r.hp=mitigateFatal(r,10)
  assert.equal(r.hp,35)
  nextArena(r)
  assert.equal(r.hp,39)
  assert.equal(mitigateFatal(structuredClone(r),50),0)
})
