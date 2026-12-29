// node tests/balance.mjs
// Repeatable combat benchmark. The bot tracks visible targets, strafes on
// the approach lane and ignores death/pickups to measure total damage taken.
// After 15 seconds without a current target it follows the road to the exit.
import assert from 'node:assert/strict'
import {Box3, Quaternion, Ray, Scene, Vector3} from 'three'
import {arenaLayout} from '../src/arenaLayout.js'
import {createEnemies} from '../src/enemies.js'
import {freshRun, deal, weaponStats} from '../src/progression.js'
import {shotPattern} from '../src/arsenal.js'
import {fireCone} from '../src/accuracy.js'
import {movement, movePlayer} from '../src/motion.js'

function random(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}

// Draw real upgrade cards in a fixed order for every weapon.
function loadout(stage,id,upgrades,build='attack'){
  const run=freshRun()
  run.stage=stage
  run.inventory=[{id,rarity:id==='pistol'?0:2}]
  Math.random=random(247)
  for(let i=0;i<upgrades;i++){
    run.level++
    run.pending++
    const cards=deal(run)
    const order=build==='defense'?['armor','hp','speed','sprint','regen','mag']:
      ['barrel','grip','mag','power','reload','weak','crit','scope','armor']
    const preferred=order.map(key=>cards.find(c=>c.key===key)).find(Boolean)
    const selected=preferred??cards[0]
    selected.select()
  }
  return run
}

function trial(stage,id,upgrades,moving,seed,build){
  const run=loadout(stage,id,upgrades,build)
  const gun=weaponStats(run)
  const arena=arenaLayout(random(seed),stage)
  const walls=arena.obstacles.map(({x,z,w,h,d})=>
    new Box3(new Vector3(x-w/2,0,z-d/2),new Vector3(x+w/2,h,z+d/2)))
  const player=new Vector3(arena.spawn.x,1.65,arena.spawn.z)
  const game={pos:player,run,gun,aim:1,arena,walls,prefs:{shake:false},motion:movement(),yaw:0}
  const input={keys:new Set(),aim:true,x:0,z:0}
  let damage=0,kills=0,waves=1,shots=0,oneShots=0
  Math.random=random(seed+71)
  const units=createEnemies(new Scene(),arena,stage,{
    timed:true,
    onDamage:n=>damage+=Math.max(1,Math.round(n*(1-run.resistance))),
    onKill:()=>kills++,onWave:()=>waves++,
  })
  const total=units.remaining
  const ray=new Ray(player), point=new Vector3(), rotation=new Quaternion()
  const forward=new Vector3(0,0,-1), target=new Vector3()
  function range(){
    let d=125
    for(const box of walls)if(ray.intersectBox(box,point))d=Math.min(d,player.distanceTo(point))
    return d
  }
  const [exitRoad,entryRoad]=arena.mapDetails.roads
  const route=[...entryRoad.points.slice(1),...exitRoad.points.slice(1,-1),[arena.exit.x,arena.exit.z]]
  let time=0,delay=0,ammo=gun.mag,side=1,lastContact=0,waypoint=0,advancing=false
  const dt=1/60
  try{
    while(units.remaining&&time<180){
      time+=dt
      if(moving){
        if(time>15&&time-lastContact>.35)advancing=true
        if(advancing){
          const [x,z]=route[waypoint]
          const dx=x-player.x,dz=z-player.z
          const distance=Math.hypot(dx,dz)
          if(distance<.45&&waypoint<route.length-1)waypoint++
          input.aim=time-lastContact<=.35
          input.x=dx/Math.max(.5,distance)
          input.z=dz/Math.max(.5,distance)
        }else{
          if(Math.abs(player.x)>3.4)side=-Math.sign(player.x)
          input.x=side
          input.z=player.z>18?-.55:0
        }
      }
      movePlayer(game,dt,input,()=>{})
      units.update(dt,player)
      delay-=dt
      if(delay>0&&(time<14.5||!moving))continue
      const score=e=>e.position.distanceTo(player)-(e.cfg.standard?12:0)
      const candidates=[...units.list].sort((a,b)=>score(a)-score(b))
      const enemy=candidates.find(e=>{
        target.copy(e.position)
        target.y+=e.aimHeight
        ray.direction.subVectors(target,player).normalize()
        return range()>=target.distanceTo(player)
      })
      if(enemy)lastContact=time
      if(delay>0)continue
      if(!ammo){
        delay=gun.reload
        ammo=gun.mag
        continue
      }
      if(!enemy)continue
      if(shots%4===0)enemy.rig.weak.getWorldPosition(target)
      rotation.setFromUnitVectors(forward,ray.direction.subVectors(target,player).normalize())
      const fresh=enemy.hp===enemy.maxHp
      const cone=fireCone(game)
      for(let i=0;i<gun.pellets;i++){
        shotPattern(ray.direction,gun,i,1,gun.mag-ammo,cone).applyQuaternion(rotation)
        units.shoot(player,ray.direction,range(),gun.damage*(Math.random()<run.crit?2:1),run.weakBonus)
      }
      if(fresh&&enemy.hp===0)oneShots++
      ammo--
      shots++
      delay=gun.interval
    }
    assert.equal(kills,total,'Unfinished stage '+stage+' / '+id+' / seed '+seed)
    assert.ok(waves>=2)
    return {kills,waves,time,shots,oneShots,damage,maxHp:run.maxHp}
  }finally{
    units.dispose()
  }
}

const original=Math.random
try{
  const results=[]
  function benchmark(stage,id,cards,moving=true,build='attack'){
    const trials=[17,93,461].map(seed=>trial(stage,id,cards,moving,seed,build))
    const mean=k=>+(trials.reduce((sum,t)=>sum+t[k],0)/trials.length).toFixed(1)
    results.push({stage,id,cards,build,moving,waves:mean('waves'),kills:mean('kills'),seconds:mean('time'),
      shots:mean('shots'),oneShots:mean('oneShots'),damage:mean('damage'),maxHp:mean('maxHp')})
  }
  benchmark(1,'pistol',0)
  benchmark(5,'pistol',2)
  benchmark(10,'pistol',4)
  for(const id of ['pistol','shotgun','rifle','hydra','railgun','minigun']){
    benchmark(22,id,0)
    benchmark(22,id,8)
  }
  benchmark(22,'rifle',8,false)
  benchmark(22,'rifle',8,true,'defense')
  for(const stage of [50,99,100]){
    for(const id of ['rifle','hydra','minigun'])benchmark(stage,id,stage===50?16:27)
    benchmark(stage,'rifle',stage===50?16:27,true,'defense')
  }
  console.table(results)
  for(const cards of [2,4,8,16,27])console.log(cards,loadout(22,'rifle',cards).bonuses)
  for(const cards of [8,16,27])console.log('defense',cards,loadout(22,'rifle',cards,'defense').bonuses)
}finally{
  Math.random=original
}
