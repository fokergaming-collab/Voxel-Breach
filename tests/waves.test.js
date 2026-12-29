import test from 'node:test'
import assert from 'node:assert/strict'
import {MathUtils,Scene,Vector3} from 'three'
import {arenaLayout} from '../src/arenaLayout.js'
import {createEnemies} from '../src/enemies.js'

test('reserves survive gaps, spawn safely and bring ten different support models',()=>{
  MathUtils.seededRandom(2247)
  const bodies=new Set(),names=new Set()
  for(let stage=2;stage<100;stage+=10){
    const arena=arenaLayout(()=>MathUtils.seededRandom(),stage)
    const player=new Vector3(0,1.65,30)
    const waves=[]
    const fight=createEnemies(new Scene(),arena,stage,{
      timed:true,onWave:(n,total)=>waves.push([n,total]),
    })
    const total=fight.remaining
    let killed=0
    assert.ok(fight.list.length<total/2)
    for(let n=1;n<=3;n++){
      assert.equal(fight.remaining,total-killed)
      assert.ok(fight.list.length>0)
      for(const e of fight.list){
        assert.ok(e.position.distanceTo(player)>9)
        if(e.cfg.standard){
          names.add(e.name)
          bodies.add(JSON.stringify(e.rig.targets.map(m=>Array.from(m.geometry.attributes.position.array))))
        }
        if(stage===22&&e.kind==='sniper')assert.equal(e.cfg.color,0xff9a22)
      }
      while(fight.list.length){
        const e=fight.list[0]
        const origin=e.rig.weak.getWorldPosition(new Vector3())
        origin.z+=3
        assert.ok(fight.shoot(origin,new Vector3(0,0,-1),5,9999)?.killed)
        killed++
      }
      if(n<3){
        assert.ok(fight.remaining>0)
        for(let i=0;i<20;i++)fight.update(.04,player)
        assert.equal(fight.list.length,0)
        for(let i=0;i<10;i++)fight.update(.04,player)
      }
    }
    assert.deepEqual(waves,[[2,3],[3,3]])
    assert.equal(fight.remaining,0)
    assert.equal(killed,total)
    fight.dispose()
  }
  assert.equal(names.size,10)
  assert.equal(bodies.size,10)
})
