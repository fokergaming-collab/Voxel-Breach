import test from 'node:test'
import assert from 'node:assert/strict'
import {MathUtils,Scene,Vector3} from 'three'
import {arenaLayout} from '../src/arenaLayout.js'
import {createEnemies} from '../src/enemies.js'
import {normalizeCode,roomCode} from '../src/room.js'

test('friendly room codes tolerate case, separators and whitespace',()=>{
  for(let i=0;i<100;i++){
    const code=roomCode()
    assert.match(code,/^[A-HJ-NP-Z2-9]{7}$/)
    assert.equal(normalizeCode(' '+code.slice(0,3)+'-'+code.slice(3).toLowerCase()),code)
  }
  for(const s of ['','0000000','abc','abcdefg8','A!BFGHT'])assert.equal(normalizeCode(s),'')
})

test('co-op scales regular, elite and boss health while retaining previous damage',()=>{
  for(const stage of [1,5,10,50,100]){
    MathUtils.seededRandom(5196)
    const arena=arenaLayout(()=>MathUtils.seededRandom(),stage)
    const fight=createEnemies(new Scene(),arena,stage,{timed:true})
    for(const enemy of fight.list)enemy.hp*=.75
    for(const count of [2,3,4,5,2,1]){
      fight.setPlayers(count)
      for(const enemy of fight.list){
        assert.equal(enemy.maxHp,Math.round(enemy.baseHp*[0,1,1.7,2.4,3.1][Math.min(count,4)]))
        assert.equal(enemy.hp,enemy.maxHp*.75)
      }
    }
    fight.setPlayers(3)
    const origin=new Vector3()
    const target=fight.list[0]
    target.rig.weak.getWorldPosition(origin)
    origin.z+=4
    const saved=target.hp
    const preview=fight.shoot(origin,new Vector3(0,0,-1),10,999999,0,true)
    assert.ok(preview.preview)
    assert.equal(target.hp,saved)
    const serial=fight.snapshot().serial
    // Reserves only deploy once four or fewer enemies are left.
    while(fight.list.length>4){
      fight.list.at(-1).rig.weak.getWorldPosition(origin)
      origin.z+=3
      assert.ok(fight.shoot(origin,new Vector3(0,0,-1),6,999999)?.killed)
    }
    for(let i=0;i<190;i++)fight.update(.04,new Vector3(0,1.65,30))
    assert.ok(fight.list.some(e=>e.id>=serial))
    for(const e of fight.list)assert.equal(e.maxHp,Math.round(2.4*e.baseHp))
    fight.dispose()
  }
})

test('when the host is down, enemies fight the surviving teammate',()=>{
  MathUtils.seededRandom(82)
  const arena=arenaLayout(()=>MathUtils.seededRandom(),1)
  const guest={id:1,feet:0,pos:new Vector3(0,1.65,16),run:{hp:100}}
  const victims=[]
  const fight=createEnemies(new Scene(),arena,1,{timed:true,onDamage:(amount,from,target)=>victims.push(target)})
  fight.setPlayers(2)
  for(let i=0;i<180;i++)fight.update(.04,new Vector3(0,1.65,30),0,[guest],false)
  assert.ok(victims.length)
  assert.ok(victims.every(v=>v===guest))
  fight.dispose()
})

test('shorter co-op reserves survive saves and replication without changing enemy IDs',()=>{
  for(const stage of [1,2,10,42,99,100]){
    MathUtils.seededRandom(221)
    const arena=arenaLayout(()=>MathUtils.seededRandom(),stage)
    const fight=coop=>createEnemies(new Scene(),arena,stage,{timed:true,coop})
    const solo=fight(false),host=fight(true),guest=fight(false)
    assert.equal(host.remaining,solo.remaining-Math.round(solo.remaining*.1))
    guest.applyFrame(host.frame())
    assert.equal(guest.remaining,host.remaining)
    const old=solo.snapshot()
    delete old.total
    solo.restore(host.snapshot())
    assert.equal(solo.remaining,host.remaining)
    host.restore(old)
    assert.ok(host.remaining>solo.remaining)
    for(const f of [solo,host,guest])f.dispose()
  }
})
