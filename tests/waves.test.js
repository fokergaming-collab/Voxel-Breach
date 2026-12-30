import test from 'node:test'
import assert from 'node:assert/strict'
import {MathUtils,Scene,Vector3} from 'three'
import {createHash} from 'node:crypto'
import {arenaLayout} from '../src/arenaLayout.js'
import {createEnemies} from '../src/enemies.js'

// Compare the actual vertex data, ignoring colour. A renamed or recoloured
// copy must not count as a new model.
function silhouette(enemy){
  const hash=createHash('sha256')
  for(const part of enemy.rig.targets)hash.update(part.geometry.attributes.position.array)
  return hash.digest('hex')
}

for(const coop of [false,true])test('all waves have unique models and equal chapter pools in '+(coop?'co-op':'solo'),()=>{
  const campaign=new Map(),shapes=new Set(),names=new Set()
  for(let chapter=0;chapter<10;chapter++){
    const models=new Set(),species=new Set()
    for(let local=1;local<=10;local++){
      const stage=chapter*10+local
      const player=new Vector3(0,1.65,26)
      const arena={spawn:player,exit:{x:0,z:-25},obstacles:[],bounds:{minX:-30,maxX:30,minZ:-30,maxZ:30},
        enemySpawns:Array.from({length:16},(_,i)=>({x:i%4*4,z:-Math.floor(i/4)*4}))}
      const fight=createEnemies(new Scene(),arena,stage,{timed:true,coop})
      const seen=new Set()
      while(fight.remaining){
        assert.ok(fight.list.length)
        for(const e of [...fight.list]){
          assert.ok(!seen.has(e.kind),stage+' repeats '+e.kind)
          seen.add(e.kind)
          const shape=silhouette(e)
          assert.ok(!shapes.has(shape),e.name+' repeats on arena '+stage)
          shapes.add(shape)
          if(!campaign.has(e.kind)){
            assert.ok(!names.has(e.name),e.name)
            names.add(e.name)
            campaign.set(e.kind,chapter)
          }
          assert.equal(campaign.get(e.kind),chapter,e.kind)
          if(!e.elite&&!e.boss){
            models.add(e.kind)
            species.add(e.cfg.kit?e.cfg.baseKind:e.kind)
          }
          fight.injure(e,player,e.position,1e6)
        }
        for(let i=0;fight.remaining&&i<20;i++)fight.update(.05,player)
      }
      fight.dispose()
    }
    assert.equal(models.size,27)
    assert.equal(species.size,11)
  }
  assert.equal(campaign.size,290)
})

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
