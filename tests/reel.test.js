import test from 'node:test'
import assert from 'node:assert/strict'
import {planReel} from '../src/reel.js'
import {randomSource} from '../src/random.js'
import {chestWeapons} from '../src/progression.js'

test('one assigned weapon under the pointer, from either edge to near centre',()=>{
  const random=randomSource('chest')
  const offsets=new Set()
  for(const stage of [5,10,100]){
    const weapons=chestWeapons(stage)
    const allowed=new Set(weapons.map(w=>w.id))
    for(let i=0;i<500;i++){
      const item=Object.freeze({id:weapons[i%weapons.length].id,rarity:2+i%3})
      const {entries,first,last,stop,duration}=planReel(item,stage,false,random)
      const shift=stop-last
      offsets.add(Math.floor(shift*10))
      assert.ok(Math.abs(shift)>.034&&Math.abs(shift)<.426)
      assert.ok(duration>=4050&&duration<=4500)
      assert.ok(first>=3&&last-first>=23&&entries.length-last>3)
      assert.equal(entries[Math.round(stop)],item)
      assert.equal(entries.filter(w=>w.id===item.id).length,1)
      assert.ok(entries.every((w,j)=>allowed.has(w.id)&&w.id!==entries[j-1]?.id))
    }
  }
  assert.equal(offsets.size,10)
})

test('reduced motion steps through whole cards and preserves legendary edition',()=>{
  const item={id:'mortar',rarity:4,mk:2}
  const {start,stop,entries}=planReel(item,100,true)
  assert.ok(Math.abs(stop-start-5)<1e-10)
  assert.notEqual(stop,Math.round(stop))
  assert.equal(entries[Math.round(stop)],item)
})
