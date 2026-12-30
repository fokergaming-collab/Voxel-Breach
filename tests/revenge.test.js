import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {createEnemies} from '../src/enemies.js'
import {factions,loadouts} from '../src/bestiary.js'
import {vanguards} from '../src/vanguards.js'
import {beginRevenge,winRevenge,loseRevenge,revengeEnd,diamonds,purchaseClass,ownedClasses} from '../src/revenge.js'

const player=new Vector3(0,1.65,7)
function battle(stage,options={},count=3){
  return createEnemies(new Scene(),{
    spawn:player,obstacles:[],bounds:{minX:-25,maxX:25,minZ:-28,maxZ:28},
    enemySpawns:Array.from({length:count},(_,i)=>({x:i*6,z:0})),
  },stage,options)
}
const contract=(key,stage=2)=>({key,mark:0,stage,id:'a1'})

test('a projectile saved after its shooter died still identifies the previous killer',()=>{
  const first=battle(1)
  first.list[0].timer=0
  for(let i=0;i<14;i++)first.update(.04,player)
  const target=first.list[0]
  first.injure(target,player,target.position,500,false)
  const data=first.snapshot()
  assert.equal(data.rounds[0].owner,target.id)
  first.dispose()
  let killer
  const restored=battle(1,{onDamage:(damage,from,unit,source)=>killer=source})
  restored.restore(JSON.parse(JSON.stringify(data)))
  for(let i=0;i<20;i++)restored.update(.04,player)
  assert.equal(killer.key,target.kind)
  restored.dispose()
})

test('a nemesis keeps its identity and active cross attack through a save and network frame',()=>{
  const run={revenge:contract('sultan',10)}
  const host=battle(4,{run}),guest=battle(4,{run}),resume=battle(4,{run})
  host.setPlayers(2)
  for(let i=0;i<20;i++)host.update(.04,player)
  resume.restore(host.snapshot())
  guest.applyFrame(host.frame())
  for(const fight of [host,guest,resume]){
    const e=fight.list[0]
    assert.equal(e.name,"Khar'Zul")
    assert.equal(e.kind,'sultan')
    assert.equal(e.boss,false)
    assert.ok(e.elite&&e.rig.crown)
    assert.equal(e.attack,'vendetta')
    assert.equal(fight.snapshot().zones.length,5)
    fight.dispose()
  }
  for(const options of [{run:{...run,sandbox:true}},{run:{revenge:contract('sultan',2)}}]){
    const fight=battle(4,options)
    assert.ok(!fight.list.some(e=>e.revenge))
    fight.dispose()
  }
})

test('the 290 killer templates can all fight as a crowned elite',()=>{
  const keys=factions.flatMap(({front,special,guardian,captain},chapter)=>[
    ...[...front,...special].flatMap(cfg=>loadouts.get(cfg)).map(u=>u.kind),
    guardian.kind,...vanguards[chapter].map(u=>u.kind),captain.kind,
    'standard-'+['fanLamp','sunBloom','caldera','manta','snowStar','paperCrane','uplink','scarab','bellCap','rift'][chapter],
    ['sultan','jade','furnace','admiral','frost','ronin','matrix','ra','spore','abyss'][chapter],
  ])
  assert.equal(new Set(keys).size,290)
  for(const key of keys){
    const fight=battle(2,{run:{revenge:contract(key)}},1)
    const e=fight.list[0]
    assert.ok(e?.revenge,key)
    for(let i=0;i<200;i++)fight.update(.04,player)
    assert.ok(e.pattern>=2&&Number.isFinite(e.position.x),key)
    fight.dispose()
  }
})

test('a returning local killer never meets a duplicate in its own arena',()=>{
  for(const key of ['carpet','djinn','drone-2','beast-1']){
    const fight=battle(2,{run:{revenge:contract(key)}},16)
    assert.ok(fight.list[0].revenge)
    assert.equal(new Set(fight.list.map(e=>e.kind)).size,fight.list.length)
    fight.dispose()
  }
})

test('a bounty pays only once across saves, can be spent, and renews after a fresh defeat',t=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const saved=new Map()
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v),
  }})
  t.after(()=>old?Object.defineProperty(globalThis,'localStorage',old):delete globalThis.localStorage)
  assert.equal(loseRevenge({key:'sentry',mark:0},1),true)
  assert.match(revengeEnd(),/Khar'Zul/)
  const run={}
  beginRevenge(run)
  assert.equal(winRevenge(run.revenge),true)
  assert.equal(winRevenge(run.revenge),false)
  assert.equal(diamonds(),250)
  assert.equal(revengeEnd(),'')
  assert.equal(purchaseClass('ghost',{}),false)
  assert.equal(loseRevenge({key:'beast'},3),true)
  beginRevenge(run)
  assert.equal(winRevenge(run.revenge),true)
  assert.equal(purchaseClass('ghost',{}),true)
  assert.equal(diamonds(),0)
  assert.equal(purchaseClass('ghost',{}),false)
  assert.equal(purchaseClass('titan',{}),false)
})

test('purchases preserve old unlocks and never debit duplicates or failed writes',t=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  t.after(()=>old?Object.defineProperty(globalThis,'localStorage',old):delete globalThis.localStorage)
  let data=JSON.stringify({balance:3000,claimed:[]}),blocked=true
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:()=>data,setItem:(key,value)=>{if(blocked)throw Error('Storage full');data=value}
  }})
  const stats={classes:['medic']}
  assert.equal(purchaseClass('engineer',stats),false)
  assert.deepEqual(ownedClasses(stats),['medic'])
  blocked=false
  for(const id of ['titan','medic','unknown'])assert.equal(purchaseClass(id,stats),false)
  assert.equal(diamonds(),3000)
  for(const id of ['engineer','ghost','berserker','assassin','rift']){
    assert.equal(purchaseClass(id,stats),true)
    assert.equal(purchaseClass(id,{}),false)
  }
  assert.equal(diamonds(),500)
  assert.deepEqual(ownedClasses({}),['ghost','berserker','medic','engineer','assassin','rift'])
})

test('invisible players drop out of target selection, assassin melee has two bonuses',()=>{
  const fight=battle(1,{},1)
  const ally={id:1,run:{hp:30},pos:new Vector3(0,1.65,2),stealth:true,feet:0}
  const e=fight.list[0]
  e.timer=0
  fight.update(.04,player,0,[ally],false)
  assert.equal(e.attack,'')
  fight.update(.04,player,0,[ally],true)
  assert.equal(e.target.z,player.z)
  fight.dispose()
  for(const [left,fraction] of [[0,.625],[5,1]]){
    const battle2=battle(1,{},1)
    const unit=battle2.list[0]
    const [hit]=battle2.melee(new Vector3(0,.6,1.8),new Vector3(0,0,-1),2.35,{classId:'assassin',ability:{left}})
    assert.equal(hit.damage,unit.maxHp*fraction)
    battle2.dispose()
  }
})
