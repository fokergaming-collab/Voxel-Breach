import test from 'node:test'
import assert from 'node:assert/strict'
import {planReel,reelTicks} from '../src/reel.js'
import {randomSource} from '../src/random.js'
import {chestWeapons,chestOdds,freshRun,loot,equipDrop,rarities,colors,weaponRarity,rarityIndex} from '../src/progression.js'

test('one assigned weapon under the pointer after a 9.3 second reveal',()=>{
  const random=randomSource('chest')
  const distances=new Set()
  for(const stage of [5,10,100]){
    const weapons=chestWeapons(stage)
    const allowed=new Set(weapons.map(w=>w.id))
    for(let i=0;i<500;i++){
      const item=Object.freeze({id:weapons[i%weapons.length].id,rarity:2+i%3})
      const {entries,first,last,start,stop,duration,hold}=planReel(item,stage,false,random)
      distances.add(last-first)
      assert.equal(duration+hold,9300)
      assert.equal(start,first)
      assert.ok(Math.abs(stop-last)<=.440001)
      assert.ok(first>=3&&entries.length-last>3)
      assert.equal(entries[Math.round(stop)],item)
      assert.equal(entries.filter(w=>w.id===item.id).length,1)
      assert.ok(entries.every((w,j)=>allowed.has(w.id)&&w.id!==entries[j-1]?.id))
    }
  }
  assert.deepEqual(distances,new Set([178,179,180,181,182,183]))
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
      assert.ok(startSpeed>=63&&startSpeed<=66)
      assert.ok(ticks.filter(ms=>ms>4000).length>=25)
      const firstHalf=ticks.filter(ms=>ms<500).length
      assert.ok(firstHalf>=30&&firstHalf<=32)
      const firstSecond=ticks.filter(ms=>ms<1000).length
      assert.ok(firstSecond>=56&&firstSecond<=59)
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

test('all seven collectible tiers, exact drop intervals and real luck weights',()=>{
  const weapons=chestWeapons(20)
  const tiers=weapons.map(w=>weaponRarity(w.id))
  assert.deepEqual([...new Set(tiers)].sort(),[0,1,2,3,4,5,6])
  assert.equal(weaponRarity('judgement'),6)
  assert.equal(rarities[6],'Divine')
  assert.equal(colors.length,7)
  assert.equal(rarityIndex('judgement'),'1 na 50 000 000')
  const run={...freshRun(),stage:20}
  const normal=chestOdds(run)
  assert.equal(normal.length,weapons.length-1)
  const luck=chestOdds({...run,luck:.4})
  const byId=(pool,id)=>pool.find(item=>item.id===id).chance
  const relative=pool=>byId(pool,'judgement')/byId(pool,'rook')
  assert.ok(Math.abs(relative(luck)/relative(normal)-1.4**6)<1e-10)
  let start=0
  for(const entry of normal){
    const item=loot(run,null,null,()=>start+entry.chance/2)
    assert.equal(item.id,entry.id)
    assert.equal(item.rarity,entry.rarity)
    assert.equal(item.chance,entry.chance)
    assert.deepEqual(item.odds,normal)
    start+=entry.chance
  }
  assert.ok(Math.abs(start-1)<1e-10)
})

test('reel uses frozen eligibility, including single guaranteed and two-item pools',()=>{
  const rng=randomSource('frozen')
  const all=chestWeapons(20).map(w=>w.id)
  const run={...freshRun(),stage:20,luck:.3}
  for(let n=1;n<all.length;n++){
    const owned=all.slice(0,-n)
    const inventory=owned.map(id=>({id,rarity:weaponRarity(id)}))
    const item=loot({...run,inventory},null,null,rng)
    assert.equal(item.odds.length,n)
    const plan=planReel(item,20,false,rng)
    assert.equal(plan.entries[plan.last],item)
    for(const [j,w] of plan.entries.entries()){
      assert.equal(w.chance,item.odds.find(v=>v.id===w.id).chance)
      assert.notEqual(w.id,plan.entries[j-1]?.id)
      assert.equal(w.rarity,weaponRarity(w.id))
      assert.ok(!owned.includes(w.id))
    }
    if(n===1){
      assert.equal(plan.entries.length,1)
      assert.deepEqual(reelTicks(plan),[])
      assert.equal(item.chance,1)
    }
  }
  const item=loot(run)
  equipDrop(run,item)
  assert.equal('odds' in run.inventory[run.active],false)
  assert.equal('chance' in run.inventory[run.active],false)
})

test('old saves and malformed guest odds cannot put unverified cards into the reel',()=>{
  const item={id:'judgement',rarity:6,chance:.5}
  const other={id:'quasar',rarity:5,chance:.5}
  const injected={id:'<em>bad</em>',rarity:5,chance:.5}
  for(const odds of [undefined,null,{},[],[item],[item,item],[item,other,other],[item,injected],
    [item,{...other,mk:'invalid'}],[item,{...other,rarity:7}],[item,{...other,chance:NaN}]]){
    const plan=planReel({...item,odds},20,false)
    assert.ok(plan.entries.length>1)
    assert.ok(plan.entries.every(w=>weaponRarity(w.id)!=null))
    assert.equal(plan.entries[plan.last].id,item.id)
  }
})
