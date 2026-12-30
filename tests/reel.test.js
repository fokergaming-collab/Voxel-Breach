import test from 'node:test'
import assert from 'node:assert/strict'
import {planReel,reelTicks} from '../src/reel.js'
import {randomSource} from '../src/random.js'
import {chestWeapons} from '../src/progression.js'

test('one assigned weapon under the pointer after a six-second reveal',()=>{
  const random=randomSource('chest')
  const distances=new Set()
  for(const stage of [5,10,100]){
    const weapons=chestWeapons(stage)
    const allowed=new Set(weapons.map(w=>w.id))
    for(let i=0;i<500;i++){
      const item=Object.freeze({id:weapons[i%weapons.length].id,rarity:2+i%3})
      const {entries,first,last,start,stop,duration,hold}=planReel(item,stage,false,random)
      distances.add(last-first)
      assert.equal(duration+hold,6000)
      assert.equal(start,first)
      assert.ok(Math.abs(stop-last)<=.440001)
      assert.ok(first>=3&&entries.length-last>3)
      assert.equal(entries[Math.round(stop)],item)
      assert.equal(entries.filter(w=>w.id===item.id).length,1)
      assert.ok(entries.every((w,j)=>allowed.has(w.id)&&w.id!==entries[j-1]?.id))
    }
  }
  assert.deepEqual(distances,new Set([61,62,63,64]))
})

test('landing point is uniform from the left to the right rim in both modes',()=>{
  const item={id:'vortex',rarity:4}
  for(const reduced of [false,true]){
    for(let i=0;i<100;i++){
      const {last,stop}=planReel(item,10,reduced,()=>i/100)
      assert.ok(Math.abs(stop-last-(i/100-.5)*.88)<1e-10)
      assert.equal(Math.round(stop),last)
    }
  }
})

test('one click per boundary, progressively farther apart up to either edge',()=>{
  for(const reduced of [false,true])for(const r of [0,.5,.99999]){
    const plan=planReel({id:'mortar',rarity:3},10,reduced,()=>r)
    const ticks=reelTicks(plan)
    assert.equal(ticks.length,plan.last-plan.first)
    if(!reduced){
      const startSpeed=(plan.stop-plan.start)*plan.curve[1]/plan.curve[0]*1000/plan.duration
      assert.ok(startSpeed>=53&&startSpeed<=58)
      const firstHalf=ticks.filter(ms=>ms<500).length
      assert.ok(firstHalf>=21&&firstHalf<=23)
      const firstSecond=ticks.filter(ms=>ms<1000).length
      assert.ok(firstSecond>=34&&firstSecond<=37)
    }
    let previous=0
    for(const [i,time] of ticks.entries()){
      const t=time/plan.duration
      assert.ok(t>0&&t<1)
      const gap=time-(ticks[i-1]??0)
      assert.ok(gap>previous)
      previous=gap
    }
  }
})

test('miniboss reel varies the order each time the small pool is exhausted',()=>{
  const item={id:chestWeapons(5)[0].id,rarity:3}
  const {entries}=planReel(item,5,false,randomSource('laps'))
  const size=chestWeapons(5).length-1
  const ids=entries.map(w=>w.id)
  const lap1=ids.slice(0,size),lap2=ids.slice(size,size*2)
  assert.notDeepEqual(lap1,lap2)
  assert.deepEqual(new Set(lap1),new Set(lap2))
})

test('reduced motion travels a shorter distance and preserves legendary edition',()=>{
  const item={id:'mortar',rarity:4,mk:2}
  const {first,last,stop,entries,duration,hold}=planReel(item,100,true)
  assert.equal(last-first,8)
  assert.equal(duration+hold,6000)
  assert.equal(entries[Math.round(stop)],item)
})
