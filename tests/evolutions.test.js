import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {WEAPONS,shotPattern} from '../src/arsenal.js'
import {freshRun,deal,weaponStats,equipDrop,applySkills,perkNames} from '../src/progression.js'
import {EVOLUTIONS,coreKey,isEvolved} from '../src/evolutions.js'
import {evolutionArt} from '../src/evolutionArt.js'
import {randomSource} from '../src/random.js'

test('every weapon earns its own evolution in two offers, keeps it on resume, and remains a single inventory entry',()=>{
  const names=new Set(),cores=new Set(),icons=new Set()
  assert.equal(Object.keys(EVOLUTIONS).length,WEAPONS.length)
  for(const w of WEAPONS){
    const {id}=w,evo=EVOLUTIONS[id]
    assert.ok(perkNames[evo.requires],id)
    names.add(evo.name)
    cores.add(evo.core)
    const art=evolutionArt(id)
    assert.match(art,/<path /)
    assert.doesNotMatch(art,/undefined/)
    icons.add(art)
    const rng=randomSource(id)
    const run={...freshRun(),level:5,pending:2}
    equipDrop(run,{id,rarity:3})
    const card=deal(run,rng).find(c=>c.key===evo.requires)
    assert.equal(card.path,id)
    card.select()
    assert.equal(isEvolved(run,id),false)
    const core=deal(run,rng).find(c=>c.evolution===id)
    assert.equal(core.name,evo.core)
    core.select()
    assert.equal(run.pending,0)
    const restored=JSON.parse(JSON.stringify(run))
    applySkills(restored,{})
    const gun=weaponStats(restored)
    assert.equal(gun.id,id)
    assert.equal(gun.name,evo.name)
    assert.equal(gun.effect,evo.effect)
    assert.ok(gun.evolved)
    assert.equal(restored.inventory.filter(i=>i.id===id).length,1)
    assert.ok(!deal(restored,rng).some(c=>c.evolution===id))
    for(let i=0;i<gun.pellets;i++)assert.ok(Math.abs(shotPattern(new Vector3(),gun,i).length()-1)<1e-8)
  }
  for(const set of [names,cores,icons])assert.equal(set.size,WEAPONS.length)
})

test('permanent skills, training forms and partial recipes do not unlock campaign guns',()=>{
  const r=freshRun()
  r.skills={weak:10}
  r.bonuses[coreKey('pistol')]=1
  r.trainingForms={pistol:true}
  assert.equal(weaponStats(r).evolved,false)
  r.sandbox=true
  assert.equal(weaponStats(r).evolved,true)
  assert.equal(weaponStats(freshRun()).evolved,false)
})

test('exhausting standard upgrades leaves the last evolution available',()=>{
  const r={...freshRun(),level:55,pending:1,bonuses:Object.fromEntries(Object.keys(perkNames).map(key=>[key,100]))}
  assert.deepEqual(deal(r).map(c=>c.evolution),['pistol'])
})
