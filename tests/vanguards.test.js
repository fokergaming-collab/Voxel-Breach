import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {createEnemies} from '../src/enemies.js'
import {factions} from '../src/bestiary.js'
import {vanguards} from '../src/vanguards.js'

function encounter(stage){
  const player=new Vector3(0,1.65,7)
  const arena={spawn:player,obstacles:[],bounds:{minX:-30,maxX:30,minZ:-30,maxZ:30},
    enemySpawns:Array.from({length:16},(_,i)=>({x:i%4*4,z:-Math.floor(i/4)*4}))}
  const hits=[],sounds=[]
  const units=createEnemies(new Scene(),arena,stage,{onDamage:n=>hits.push(n),onSound:key=>sounds.push(key)})
  const advance=frames=>{for(let i=0;i<frames;i++)units.update(.02,player)}
  return {units,player,hits,sounds,advance}
}

test('60 different silhouettes, stats, actual firing patterns and weak points under charge',()=>{
  const geometry=new Set(),stats=new Set(),patterns=new Set(),names=new Set()
  for(let stage=9;stage<=99;stage+=10){
    for(const [index,slot] of [1,4,6,5,2,0].entries()){
      const {units,player,hits,sounds,advance}=encounter(index===4?stage-6:stage)
      const e=units.list[slot]
      const {hp,speed,range,xp,signature}=e.cfg
      assert.equal(e.kind,vanguards[Math.floor(stage/10)][index].kind)
      names.add(e.name)
      stats.add([hp,speed,range,xp].join('/'))
      geometry.add(JSON.stringify(e.rig.targets.map(m=>Array.from(m.geometry.attributes.position.array))))
      patterns.add(JSON.stringify([signature.beats,signature.zones]))
      units.list.splice(0,units.list.length,e)
      e.position.set(0,e.cfg.fly||0,0)
      e.model.rotation.y=0
      e.timer=0
      advance(1)
      assert.equal(e.attack,signature.move)
      assert.equal(units.frame().zones.length,signature.zones?.length??0,e.name)
      const initial=e.rig.arms[0].quaternion.clone()
      advance(Math.floor(e.duration*40))
      assert.deepEqual(hits,[],e.name)
      assert.ok(initial.angleTo(e.rig.arms[0].quaternion)>.001,e.name)
      const dir=e.rig.weak.getWorldPosition(new Vector3()).sub(player).normalize()
      assert.equal(units.shoot(player,dir,12,0)?.headshot,true,e.name)
      advance(81)
      assert.ok(hits.length,e.name)
      if(index>=4)assert.deepEqual(sounds,[signature.sound],e.name)
      units.dispose()
    }
  }
  for(const set of [names,stats,patterns,geometry])assert.equal(set.size,60)
})

test('constellation attacks keep their caster and timed salvo through restore and replication',()=>{
  const {units,advance}=encounter(97)
  const guest=encounter(97).units
  const prior={...units.snapshot(),expanded:2}
  for(const e of units.list)e.timer=e.id===0?0:10
  advance(21)
  const current=units.snapshot()
  assert.equal(current.expanded,3)
  assert.equal(units.list[0].kind,'sickle')
  assert.equal(units.list[0].attack,'reap')
  units.restore(prior)
  assert.equal(units.list[0].kind,'archon-1')
  guest.applyFrame(units.frame())
  assert.equal(guest.list[0].kind,units.list[0].kind)
  units.restore(current)
  advance(28)
  const volley=units.snapshot()
  assert.ok(volley.rounds.length)
  assert.ok(volley.units[0].volley>0)
  guest.applyFrame(units.frame())
  assert.equal(guest.list[0].kind,'sickle')
  assert.equal(guest.list[0].volley,units.list[0].volley)
  advance(10)
  const shots=units.frame().rounds
  units.restore(volley)
  advance(10)
  assert.deepEqual(units.frame().rounds,shots)
  units.dispose()
  guest.dispose()
})

test('old saves keep the original actors, new saves and guests retain individual attacks',()=>{
  const {units,advance}=encounter(99)
  const guest=encounter(99).units
  const old=units.snapshot()
  delete old.expanded
  for(const e of units.list)e.timer=e.id===6?0:10
  advance(9)
  const current=units.snapshot()
  assert.equal(current.zones.length,3)
  units.restore(old)
  assert.ok(units.list.every(e=>!e.cfg.signature))
  assert.equal(units.list[1].kind,factions[9].front[0].kind)
  units.restore({...old,expanded:true})
  assert.equal(units.list[5].kind,factions[9].front[1].kind)
  assert.equal(units.list[6].kind,'gate')
  guest.applyFrame(units.frame())
  assert.deepEqual(guest.list.map(e=>e.kind),units.list.map(e=>e.kind))
  units.restore(current)
  assert.equal(units.list[5].kind,'bat')
  guest.applyFrame(units.frame())
  assert.deepEqual(guest.list.map(e=>e.kind),units.list.map(e=>e.kind))
  assert.equal(guest.list[6].attack,'breach')
  assert.equal(guest.frame().zones.length,3)
  units.dispose()
  guest.dispose()
})

test('frost halves walking speed and is visible independently of nearby support on guest models',()=>{
  const normal=encounter(1),cold=encounter(1),guest=encounter(1)
  normal.player.z=cold.player.z=19
  const unit=cold.units.list[0],replica=guest.units.list[0]
  unit.chill=1.6
  normal.advance(20)
  cold.advance(20)
  assert.ok(Math.abs(unit.position.z*2-normal.units.list[0].position.z)<.001)
  for(const boosted of [false,true]){
    unit.boosted=boosted
    guest.units.applyFrame(cold.units.frame())
    assert.equal(replica.boosted,boosted)
    assert.equal(replica.chill,1.2)
    assert.ok(replica.material.emissive.b>.2)
  }
  cold.advance(61)
  guest.units.applyFrame(cold.units.frame())
  assert.equal(replica.chill,0)
  for(const fight of [normal,cold,guest])fight.units.dispose()
})
