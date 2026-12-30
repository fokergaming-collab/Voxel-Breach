import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {Box3,Scene,Vector3} from 'three'
import {deal,earn,freshRun,weaponStats} from '../src/progression.js'
import {randomSource} from '../src/random.js'
import {adjustedDamage,classes,damageTaken,setClass} from '../src/classes.js'
import {cast} from '../src/abilities.js'
import {healthDrops} from '../src/healthDrops.js'
import {spreadCone} from '../src/accuracy.js'
import {movement} from '../src/motion.js'
import {perkIcon} from '../src/perkArt.js'

const caps={charge:21,boost:5,magnet:90,momentum:30,guard:36,gyro:60}
function offer(run,key){
  const rng=randomSource(key)
  for(let n=0;n<150;n++){
    const card=deal(run,rng).find(c=>c.key===key)
    if(card)return card
  }
}

test('new perks offer distinct artwork, signed gains and stop exactly at the displayed cap',()=>{
  const art=new Set()
  for(const [key,cap] of Object.entries(caps)){
    const run=freshRun()
    const icon=perkIcon(key)
    assert.match(icon,/<path /)
    art.add(icon)
    for(let i=0;i<4&&(run.bonuses[key]||0)<cap;i++){
      run.pending=1
      const card=offer(run,key)
      const before=run.bonuses[key]||0
      assert.equal(card.bonus[0],['gyro','guard','charge'].includes(key)?'−':'+')
      assert.ok(card.bonus.endsWith(key==='boost'?' PZ':'%'))
      card.select()
      assert.equal(run.pending,0)
      assert.equal(run.bonuses[key]-before,parseInt(card.bonus.slice(1)))
    }
    assert.equal(run.bonuses[key],cap)
    assert.equal(offer(run,key),undefined)
  }
  assert.equal(art.size,6)
})

test('class recharge cuts the time between casts without changing their duration',()=>{
  for(const c of classes){
    const run=freshRun()
    setClass(run,c.id)
    run.bonuses.charge=21
    const g={run,pos:new Vector3(),motion:movement(),yaw:0,pitch:0,walls:[],enemies:{list:[]},
      arena:{bounds:{minX:-30,maxX:30,minZ:-30,maxZ:30}}}
    assert.ok(cast(g))
    assert.equal(run.ability.left,c.duration)
    assert.equal(run.ability.cd,c.cd*.79)
    assert.ok(run.ability.cd>c.duration)
  }
})

test('team streak powers only an upgraded shooter until the simulation deadline',()=>{
  const team=freshRun(),shooter=freshRun(),gun={damage:100}
  setClass(shooter,'berserker')
  shooter.hp=30
  shooter.bonuses.momentum=10
  earn(team,{xp:1})
  assert.equal(adjustedDamage(shooter,gun,team).damage,120)
  earn(team,{xp:1})
  assert.equal(adjustedDamage(shooter,gun,team).damage,132)
  assert.equal(adjustedDamage(team,gun),gun)
  team.elapsed=team.streakUntil
  assert.equal(adjustedDamage(shooter,gun,team).damage,120)
})

test('co-op host rebuilds each guest perk and applies the same choice exactly once',async t=>{
  const styles=registerHooks({load(url,context,next){
    return url.endsWith('.css')?{format:'module',source:'',shortCircuit:true}:next(url,context)
  }})
  t.after(()=>styles.deregister())
  const {Coop}=await import('../src/coop.js')
  const game={run:freshRun(),seed:0,clear:true,arena:{bounds:{}}}
  const guestGame={run:freshRun(),seed:0}
  const host=new Coop(game,{host:true,id:0})
  const guest=new Coop(guestGame,{host:false,id:1,send:m=>host.receive(1,m)})
  const unit={id:1,run:freshRun()}
  host.others=[unit]
  for(const key of Object.keys(caps)){
    const level=++game.run.level
    for(const run of [unit.run,guestGame.run])Object.assign(run,{level,pending:1})
    for(let seed=1;seed<=150;seed++){
      game.seed=guestGame.seed=seed
      const offered=guest.cards(),index=offered.findIndex(c=>c.key===key)
      if(index<0)continue
      guest.choose(index)
      guest.choose(index)
      offered[index].select()
      break
    }
    assert.ok(unit.run.bonuses[key]>0)
    assert.deepEqual(unit.run,guestGame.run)
    assert.equal(unit.run.pending,0)
  }
  assert.deepEqual(game.run.bonuses,{})
})

test('last stand stacks with armor and titan only at a quarter of current max HP or lower',()=>{
  const run={...freshRun(),classId:'titan',resistance:.2,maxHp:160,hp:41}
  run.bonuses.guard=25
  assert.equal(damageTaken(run,100),72)
  run.hp=40
  assert.equal(damageTaken(run,100),54)
  assert.equal(damageTaken(run,1),1)
})

test('medkit perks use the receiving player and still respect cover, capacity and single use',()=>{
  const walls=[],run=freshRun()
  const drops=healthDrops(new Scene(),{minX:-10,maxX:10,minZ:-10,maxZ:10},walls,run,assert.fail)
  const remote={pos:new Vector3(2,0,0),feet:0,run:{...freshRun(),classId:'medic',hp:70}}
  const origin=new Vector3()
  const spawn=()=>drops.restore([[1,origin.toArray(),origin.toArray(),0,1,0]])
  const tick=()=>drops.update(.02,origin,0,[remote])
  spawn()
  tick()
  assert.equal(remote.run.hp,70)
  remote.run.bonuses={boost:3,magnet:60}
  walls.push(new Box3(new Vector3(.9,0,-1),new Vector3(1.1,2,1)))
  tick()
  assert.equal(remote.run.hp,70)
  walls.length=0
  tick()
  tick()
  assert.equal(remote.run.hp,81)
  remote.run.hp=98
  spawn()
  tick()
  assert.equal(remote.run.hp,100)
  drops.dispose()
})

test('gyro scales only movement and airborne error, preserving burst and weapon spread',()=>{
  const run=freshRun(),motion=movement(),gun=weaponStats(run)
  const cone=()=>spreadCone({run,motion,gun,aim:0})
  motion.bloom=.5
  const base=cone()
  for(const grounded of [true,false]){
    motion.grounded=grounded
    motion.speed=5
    run.bonuses.gyro=0
    const before=cone()
    run.bonuses.gyro=60
    const after=cone()
    assert.equal(after.radius,base.radius)
    assert.ok(after.drift>base.drift)
    assert.ok(Math.abs((after.drift-base.drift)/(before.drift-base.drift)-.4)<1e-8)
  }
})
