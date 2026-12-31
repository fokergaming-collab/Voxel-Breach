import assert from 'node:assert/strict'
import test from 'node:test'
import {PerspectiveCamera,Scene,Vector3} from 'three'
import {createEnemies} from '../src/enemies.js'
import {healthDrops} from '../src/healthDrops.js'
import {movement} from '../src/motion.js'
import {advanceClock,earn,nextArena,freshRun,equipDrop} from '../src/progression.js'
import {WEAPONS} from '../src/arsenal.js'
import {saveMode,fitsMode,snapshotGame,restoreGame,saveSlot,readSlot,eraseSlot,slotsPage,resetPage} from '../src/saves.js'

const arena={
  spawn:{x:0,z:30},exit:{x:0,z:-32},obstacles:[],bounds:{minX:-33,maxX:33,minZ:-36,maxZ:36},
  enemySpawns:Array.from({length:32},(_,i)=>({x:(i%8)*6-18,z:12-Math.floor(i/8)*10}))
}
const json=obj=>JSON.parse(JSON.stringify(obj))
function setup(stage=6){
  const game={
    seed:233,run:freshRun(),camera:new PerspectiveCamera(),pos:new Vector3(0,1.65,26),clear:false,
    motion:movement(),time:1,sceneryTime:1,world:new Scene(),actions:[],
    get item(){return this.run.inventory[this.run.active]},
    landChest(){this.actions.push('land')},
    claimChest(){this.actions.push('claim')},
    load(restoring){
      assert.equal(restoring,true)
      this.enemies?.dispose()
      this.health?.dispose()
      this.enemies=createEnemies(this.world,arena,this.run.stage,{timed:true})
      this.health=healthDrops(this.world,arena.bounds,[],this.run,()=>{})
      this.objects={clear:item=>this.actions.push(item.id),dropChest:()=>this.actions.push('drop'),update(){}}
    }
  }
  game.run.stage=stage
  game.load(true)
  return game
}
function killOne(enemies){
  const e=enemies.list[0],origin=e.rig.weak.getWorldPosition(new Vector3())
  origin.z+=3
  assert.ok(enemies.shoot(origin,new Vector3(0,0,-1),5,99999)?.killed)
}

test('a save preserves the remaining streak across rewards and the portal',()=>{
  const g=setup()
  earn(g.run,{xp:100})
  earn(g.run,{xp:30})
  advanceClock(g.run,.5,false)
  advanceClock(g.run,80,true)
  nextArena(g.run)
  advanceClock(g.run,4,false)
  const restored=setup()
  restoreGame(restored,json(snapshotGame(g)))
  assert.equal(restored.run.streakSpan,5.5)
  assert.equal(restored.run.streakUntil-restored.run.elapsed,1.5)
  assert.equal(restored.run.streakXPCarry,30)
  assert.equal(earn(restored.run,{xp:70}),71)
  assert.equal(restored.run.streakXPCarry,0)
})

test('arena 50 is locked to the original mode before loading a scene or awarding points',()=>{
  const game=setup(50)
  const modes=['solo','duo','trio','quad']
  for(const mode of modes){
    game.matchMode=mode
    const saved=json(snapshotGame(game))
    assert.equal(saved.mode,mode)
    for(const requested of modes){
      assert.equal(fitsMode(null,requested),true)
      assert.equal(fitsMode(saved,requested),mode===requested)
      if(mode===requested)continue
      const other={matchMode:requested}
      assert.throws(()=>restoreGame(other,saved),/Tryb zapisu/)
      assert.equal(other.run,undefined)
    }
  }
  const invalid=snapshotGame(game)
  delete invalid.mode
  assert.throws(()=>restoreGame(game,invalid),/odczytać/)
})

test('old saves keep solo or a known team size, unknown team saves cannot enter solo',()=>{
  const legacy={format:1,run:{stage:50}}
  const stats={solo:{best:50},duo:{best:3},trio:{best:50}}
  assert.equal(saveMode(legacy,stats),'solo')
  assert.equal(saveMode(legacy,{duo:{best:50}}),'solo')
  legacy.run.teamStreak=true
  assert.equal(saveMode(legacy,stats),'trio')
  assert.equal(saveMode(legacy,{}),'team')
  assert.equal(fitsMode({mode:saveMode(legacy,{})},'solo'),false)
})

test('a mid-fight save restores the elite case without activating the portal',()=>{
  const game=setup(5)
  assert.ok(game.enemies.list[0].elite)
  killOne(game.enemies)
  for(const time of [.28,0]){
    game.chestLanding=time
    const restored=setup()
    restoreGame(restored,json(snapshotGame(game)))
    assert.ok(restored.enemies.remaining)
    assert.equal(restored.drop,null)
    assert.equal(restored.chestLanding,time)
    assert.deepEqual(restored.actions,time?['drop']:['drop','land'])
  }
})

test('three independent slots, confirmation, damaged data and unavailable storage',t=>{
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const store=new Map()
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)
  }})
  t.after(()=>{
    if(previous)Object.defineProperty(globalThis,'localStorage',previous)
    else delete globalThis.localStorage
  })
  const g=setup()
  assert.equal(saveSlot(0,g),false)
  assert.equal(saveSlot(4,g),false)
  assert.equal((slotsPage().match(/data-action="slot\d"/g)||[]).length,3)
  for(let n=1;n<=3;n++){
    g.run.hp=n*10
    assert.ok(saveSlot(n,g))
  }
  assert.match(slotsPage(2),/data-action="reset2"/)
  assert.match(resetPage(2),/data-action="erase2"/)
  assert.ok(eraseSlot(2))
  assert.equal(readSlot(2),null)
  assert.equal(readSlot(1).run.hp,10)
  assert.equal(readSlot(3).run.hp,30)
  g.run.hp=0
  assert.equal(saveSlot(3,g),false)
  assert.equal(readSlot(3).run.hp,30)
  store.set('vb1.slot1','{invalid JSON')
  assert.equal(readSlot(1),null)
  assert.match(slotsPage(),/Błąd odczytu/)
  Object.defineProperty(globalThis,'localStorage',{get(){throw Error('disabled')}})
  assert.equal(readSlot(1),null)
  assert.doesNotThrow(()=>slotsPage())
  assert.equal(saveSlot(1,g),false)
  assert.equal(eraseSlot(1),false)
})

test('legacy saves keep the active gun, quick swap and rarest backup with ammo',()=>{
  const g=setup()
  g.run.inventory.push({id:'smg',rarity:1,ammo:2},{id:'judgement',rarity:6,ammo:1},
    {id:'mortar',rarity:3,ammo:1},{id:'vortex',rarity:4,ammo:5})
  g.run.active=4
  g.run.previous=1
  const data=json(snapshotGame(g)),copy=setup()
  restoreGame(copy,data)
  assert.deepEqual(copy.run.inventory,[1,2,4].map(i=>g.run.inventory[i]))
  assert.equal(copy.run.active,2)
  assert.equal(copy.run.previous,0)
  assert.deepEqual(copy.run.retired.sort(),['mortar','pistol'])
  const resumed=setup()
  restoreGame(resumed,json(snapshotGame(copy)))
  assert.deepEqual(resumed.run,copy.run)
})

test('reload preserves active weapon, upgrades, jumping, pickups, waves and timers',()=>{
  const g=setup()
  Object.assign(g.run,{pending:2,level:3,hp:79,elapsed:73,xp:332,precision:.9,sandbox:true})
  g.run.mods.scope=1
  g.run.bonuses={charge:7,boost:2,magnet:35,momentum:11,guard:12,gyro:20}
  for(const w of WEAPONS)equipDrop(g.run,{id:w.id,rarity:3},undefined,true)
  g.item.ammo=1
  Object.assign(g.motion,{feet:.4,vy:1,grounded:false})
  Object.assign(g,{reloading:.71,yaw:.33,pitch:.4})
  g.pos.set(4,2.05,23)
  const {enemies}=g
  g.health.spawn(enemies.list[0],0)
  g.health.update(.62,g.pos,0)
  while(enemies.list.length)killOne(enemies)
  for(let i=0;i<38;i++)enemies.update(.04,g.pos)
  assert.equal(enemies.snapshot().wave,2)
  killOne(enemies)
  enemies.list[0].hp-=11
  const state=json(snapshotGame(g)),copy=setup(1)
  g.item.ammo=0
  restoreGame(copy,state,['pistol'])
  assert.deepEqual(copy.run,state.run)
  assert.equal(copy.run.inventory.length,WEAPONS.length)
  assert.deepEqual(copy.motion,g.motion)
  assert.deepEqual(copy.pos,g.pos)
  assert.equal(copy.reloading,.71)
  assert.deepEqual(copy.health.snapshot(),state.health)
  assert.deepEqual(json(copy.enemies.snapshot()),state.enemies)
  assert.equal(copy.enemies.remaining,enemies.remaining)
  while(copy.enemies.list.length)killOne(copy.enemies)
  for(let i=0;i<31;i++)copy.enemies.update(.04,g.pos)
  assert.equal(copy.enemies.snapshot().wave,3)
  assert.equal(copy.enemies.remaining,copy.enemies.list.length)
})

test('remote players pick up health exactly once, client models are reused, and guests cannot claim locally',()=>{
  const g=setup(),guest=setup(),remote={pos:g.enemies.list[0].position,feet:0,run:{hp:72,maxHp:100}}
  g.health.spawn(g.enemies.list[0],0)
  guest.health.applyFrame(g.health.snapshot())
  const group=guest.health.items[0].group
  guest.run.hp=35
  guest.health.update(.9,remote.pos,999)
  assert.equal(guest.run.hp,35)
  g.health.update(.5,g.pos,0,[remote,remote])
  g.health.update(.2,g.pos,0,[remote,remote])
  assert.equal(remote.run.hp,77)
  assert.equal(g.run.hp,100)
  guest.health.applyFrame(g.health.snapshot())
  assert.equal(guest.health.items[0].group,group)
  assert.ok(guest.health.items[0].taken)
  g.health.update(.45,g.pos,0,[remote])
  guest.health.applyFrame(g.health.snapshot())
  assert.equal(guest.health.items.length,0)
  assert.equal(group.parent,null)
})

test('boss projectiles and hazard warnings survive a save and stream to a guest without running AI',()=>{
  const host=setup(10),guest=setup(10),copy=setup(10)
  host.enemies.setPlayers(3)
  host.enemies.list[0].hp*=.75
  const boss=host.enemies.list[0]
  host.pos.set(boss.position.x,1.65,boss.position.z+7)
  const model=guest.enemies.list[0].model
  let projectiles=false,warnings=false
  for(let i=0;i<260;i++){
    host.enemies.update(.04,host.pos)
    const data=json(host.enemies.frame())
    guest.enemies.applyFrame(data,.04)
    assert.equal(guest.enemies.list[0].model,model)
    assert.equal(guest.enemies.list[0].maxHp,boss.maxHp)
    assert.equal(guest.enemies.remaining,host.enemies.remaining)
    if(!projectiles&&data.rounds.length||!warnings&&data.zones.length){
      restoreGame(copy,json(snapshotGame(host)))
      assert.equal(Math.round(copy.boss.maxHp*2.4),boss.maxHp)
      assert.equal(copy.boss.hp/copy.boss.maxHp,boss.hp/boss.maxHp)
      assert.deepEqual(copy.enemies.frame().rounds,data.rounds)
      assert.deepEqual(copy.enemies.frame().zones,data.zones)
      if(data.rounds.length)projectiles=true
      if(data.zones.length){
        warnings=true
        assert.equal(guest.enemies.threat(host.pos)?.kind,host.enemies.threat(host.pos)?.kind)
      }
      if(projectiles&&warnings)break
    }
  }
  assert.ok(projectiles&&warnings)
  killOne(host.enemies)
  guest.enemies.applyFrame(host.enemies.frame())
  assert.equal(model.parent,null)
})

test('a shockwave that hit the host still warns the next player in its path',()=>{
  const host=setup(30),guest=setup(30)
  host.pos.set(0,1.65,1)
  const state=host.enemies.snapshot()
  state.zones=[[0,'wave',0,0,1,true,0,0,0]]
  host.enemies.restore(state)
  const player=(id,z)=>({id,pos:new Vector3(0,1.65,z),feet:0,run:{hp:100}})
  const team=[player(1,1.2),player(2,7),player(3,1.5)]
  host.enemies.update(.01,host.pos,0,team)
  const shot=host.enemies.frame()
  assert.equal(shot.zones[0].at(-1),0b1011)
  assert.equal(host.enemies.snapshot().zones[0].at(-1),1)
  for(const id of [1,2,3]){
    guest.enemies.applyFrame(shot,.05,id)
    assert.equal(guest.enemies.threat(team[id-1].pos)?.kind,id===2?'wave':undefined)
  }
})

test('an old cleared arena 5 grants its missing reward once, even across saves',()=>{
  const g=setup(5),copy=setup()
  g.clear=true
  g.clearTime=1
  const legacy=json(snapshotGame(g))
  delete legacy.chestClaimed
  restoreGame(copy,legacy)
  assert.ok(copy.drop)
  assert.notEqual(copy.drop.id,'pistol')
  const offered=json(snapshotGame(copy))
  restoreGame(g,offered)
  assert.deepEqual(g.drop,copy.drop)
  for(const take of [true,false]){
    restoreGame(g,offered)
    if(take)equipDrop(g.run,g.drop)
    g.drop=null
    g.chestLanding=0
    copy.actions.length=0
    restoreGame(copy,json(snapshotGame(g)))
    assert.equal(copy.drop,null)
    assert.equal(copy.run.inventory.length,take?2:1)
    assert.deepEqual(copy.actions,[copy.item.id,'land','claim'])
  }
})

test('camera returns to playable ground, and unclaimed versus claimed chests restore separately',()=>{
  const g=setup(10),copy=setup()
  g.transition={from:g.pos.clone()}
  g.pos.set(0,54,22)
  restoreGame(copy,snapshotGame(g))
  assert.deepEqual(copy.pos,g.transition.from)
  g.transition=null
  g.clear=true
  g.clearTime=1
  g.drop={id:'smg',rarity:3}
  g.opening=.4
  g.startView={x:0,y:1.65,z:-26,yaw:0,pitch:.18}
  restoreGame(copy,snapshotGame(g))
  assert.deepEqual(copy.actions,['smg','land'])
  assert.equal(copy.opening,g.opening)
  assert.deepEqual(copy.drop,g.drop)
  g.opening=0
  g.drop=null
  copy.actions.length=0
  restoreGame(copy,snapshotGame(g))
  assert.deepEqual(copy.actions,['pistol','land','claim'])
  assert.equal(copy.drop,null)
})
