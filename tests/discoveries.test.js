import test from 'node:test'
import assert from 'node:assert/strict'
import {armoryPage} from '../src/ui.js'
import {freshRun} from '../src/progression.js'
import {discoverDrop,discoverEvolution,loadCollections,resetCollection,revealOrder} from '../src/discoveries.js'

test('legacy saves infer real inventory and evolved models, never global lists, staged prizes or training gear',()=>{
  const stats={unlocked:['pistol','smg','tesla'],evolutions:['pistol','tesla']}
  const one=freshRun()
  one.inventory.push({id:'smg'})
  one.bonuses={grip:5,evo_smg:1}
  const slots=[null,{run:one,drop:{id:'tesla'}},{run:{...one,sandbox:true}}]
  loadCollections(stats,i=>slots[i])
  assert.deepEqual(stats.collections[1],{unlocked:['pistol','smg'],evolutions:['smg'],pending:[]})
  for(const slot of [2,3])assert.deepEqual(stats.collections[slot],{unlocked:['pistol'],evolutions:[],pending:[]})
  assert.deepEqual(stats.unlocked,['pistol','smg','tesla'])
  assert.ok(!discoverDrop(stats,1,{sandbox:true},'tesla'))
  assert.ok(!discoverDrop(stats,1,{chestPreview:true},'tesla'))
  assert.ok(!discoverEvolution(stats,2,one,'smg'))
  assert.ok(discoverEvolution(stats,1,one,'pistol'))
  assert.ok(!stats.collections[2].evolutions.includes('pistol'))
})

test('drops persist per slot in ascending rarity, score once and reset independently',()=>{
  const stats={},run=freshRun()
  loadCollections(stats,()=>null)
  for(const id of ['abyss','bell','scorpion','chronos','rook']){
    assert.ok(discoverDrop(stats,1,run,id))
    assert.ok(!discoverDrop(stats,1,run,id))
  }
  assert.ok(discoverDrop(stats,3,run,'abyss'))
  assert.equal(stats.unlocked.length,6)
  const copy=JSON.parse(JSON.stringify(stats))
  loadCollections(copy,()=>null)
  assert.deepEqual(revealOrder(copy.collections[1]),['rook','scorpion','bell','chronos','abyss'])
  resetCollection(copy,1)
  assert.deepEqual(revealOrder(copy.collections[1]),[])
  assert.deepEqual(revealOrder(copy.collections[3]),['abyss'])
  assert.deepEqual(copy.unlocked,stats.unlocked)
})

test('a direct locked model or evolution request never includes its name, inspector or stats',()=>{
  for(const pending of [[],['abyss']]){
    const html=armoryPage(59,{unlocked:['pistol',...pending],pending,evolutions:['abyss']},{},'6','mastery',true)
    assert.doesNotMatch(html,/Otchłań|Pożeracz Światów|view59|evolutionPreview|numbers|fittings|preview/)
    assert.equal(html.match(/class="sealed"/g).length,4)
  }
})
