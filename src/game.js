import {beginRevenge,winRevenge} from './revenge.js'
import {setClass,active,firingDelay,adjustedDamage,damageTaken} from './classes.js'
import {cast,tickAbilities} from './abilities.js'
import {classEffects} from './classEffects.js'
import * as T from 'three'
import {createArena} from './arena.js'
import {arenaEvent,events as eventTypes,meteorState,meteorShower} from './arenaEvents.js'
import {crystals} from './crystals.js'
import {createEnemies} from './enemies.js'
import {createOrdnance} from './ordnance.js'
import {createBallistics} from './ballistics.js'
import {healthDrops} from './healthDrops.js'
import {createViewmodel,shotPattern,SLASH_HIT,SLASH_DURATION} from './weapons.js'
import {createObjects,lighting} from './objects.js'
import {heal,mitigateFatal} from './skills.js'
import {applySkills,advanceClock,earn,loot,weaponStats,freshRun,nextArena,selectWeapon,isStarterChest} from './progression.js'
import {isBossLevel,startsChapter,chapterIndex} from './campaign.js'
import {beginTransition,updateTransition,endTransition} from './transition.js'
import {movement,movePlayer} from './motion.js'
import {fireCone} from './accuracy.js'
import {sfx,melee as knifeSound,stage as stageSound,playScore,stopScore} from './audio.js'
import {display,message,pulse,prepareStage,stageIntro,damageText,gainXP,gainHealth} from './hud.js'

const {clamp,damp}=T.MathUtils
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export class Game {
  constructor(canvas,settings,events){
    this.render=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
    this.render.autoClear=false
    this.render.shadowMap.type=T.PCFSoftShadowMap
    this.prefs=settings
    this.events=events
    this.world=new T.Scene()
    this.hands=new T.Scene()
    lighting(this.hands)
    this.camera=new T.PerspectiveCamera(settings.fov,1,.055,320)
    this.handsCam=new T.PerspectiveCamera(60,1,.01,10)
    this.vm=createViewmodel(this.hands)
    this.pos=this.camera.position
    this.ray=new T.Ray()
    this.point=new T.Vector3()
    this.muzzle=new T.Vector3()
    this.resize()
  }
  resize(){
    this.render.setPixelRatio(Math.min(1.75,devicePixelRatio,Math.sqrt(2950000/(innerWidth*innerHeight))))
    this.render.setSize(innerWidth,innerHeight,false)
    for(const c of [this.camera,this.handsCam]){
      c.aspect=innerWidth/innerHeight
      c.updateProjectionMatrix()
    }
  }
  cleanup(){
    if(this.transition)endTransition(this)
    if(this.stinger)stopScore()
    this.stinger=null
    this.classEffects?.dispose()
    this.crystals?.dispose()
    this.enemies?.dispose()
    this.health?.dispose()
    this.traces?.dispose()
    this.objects?.dispose()
    this.arena?.dispose()
    this.vm.dispose()
    this.ordnance=this.enemies=this.arena=this.objects=this.traces=this.health=null
  }
  start(discovered=[],classId,skills={}){
    this.run=freshRun()
    applySkills(this.run,skills)
    setClass(this.run,classId)
    beginRevenge(this.run)
    this.discovered=new Set(discovered)
    this.seed=Math.floor(Math.random()*2147483647)
    this.load()
  }
  load(restoring=false,savedEvent=null,shower=null,legacyPlan=false){
    this.cleanup()
    setClass(this.run,this.run.classId)
    if(!restoring)this.run.ability.left=0
    this.classEffects=classEffects(this)
    this.lastKiller=null
    const {stage}=this.run
    const preview=this.run.sandbox&&!startsChapter(stage)&&Object.hasOwn(eventTypes,savedEvent)
    const rolled=preview?savedEvent:arenaEvent(this.seed,this.run,restoring?savedEvent:null)
    this.arenaEvent=restoring&&savedEvent!==rolled?null:rolled
    if(this.arenaEvent==='ammo')for(const item of this.run.inventory)item.ammo=weaponStats(this.run,item).mag
    this.shower=this.arenaEvent==='meteors'?meteorState(shower):null
    this.meteorDanger=false
    this.lastSecond=null
    this.crystals=this.arenaEvent==='gold'?crystals(this):null
    this.arena=createArena(this.world,stage,this.seed,this.arenaEvent,legacyPlan)
    this.walls=this.arena.obstacles.concat(this.arena.upperCover??[]).map(source=>{
      const {x,z,w,d,h,bottom=0}=source
      const box=new T.Box3(new T.Vector3(x-w/2,bottom,z-d/2),new T.Vector3(x+w/2,h,z+d/2))
      box.source=source
      return box
    })
    this.chestBox=null
    this.objects=createObjects(this.world,this.arena,this.prefs)
    this.traces=createBallistics(this.world,this.arena)
    this.health=healthDrops(this.world,this.arena.bounds,this.walls,this.run,gain=>{
      gainHealth(gain)
      sfx('heal')
    })
    this.enemies=createEnemies(this.world,this.arena,stage,{
      timed:true,run:this.run,coop:!!this.coop,event:this.arenaEvent,
      onWave:(n,total,priority)=>message('Fala '+n+(total?'/'+total:'')+(priority?' • '+priority+' wzmacnia oddział!':'')),
      onKill:(e,attacker)=>{
        const before=this.run.pending
        const xp=earn(this.run,e,this.arenaEvent==='blood'?2:1)
        if(this.crystals){
          this.crystals.collect(e.id,e.position)
          this.coop?.room.send({type:'crystals',stage,id:e.id,position:e.position.toArray()})
        }
        const owner=attacker??this.run
        const beforeHp=owner.hp
        heal(owner,e.boss?owner.skills?.feast:e.elite?owner.skills?.vamp:0)
        if(owner===this.run&&owner.hp>beforeHp)gainHealth(owner.hp-beforeHp)
        this.run.teamStreak=!!this.coop
        this.health.spawn(e,undefined,attacker)
        if(this.run.pending>before)message('Awans! Wybór po walce')
        gainXP(xp)
        if(e.revenge&&!this.run.sandbox){
          winRevenge(e.revenge)
          this.coop?.room.send({type:'revenge',stage:this.run.stage,revenge:e.revenge})
        }
        this.events.kill(e)
      },
      onDamage:(amount,from,victim,killer)=>{
        if(this.clear)return
        const stats=victim?.run??this.run
        if(stats.hp<=0||active(stats,'titan'))return
        const revived=stats.revived
        stats.hp=mitigateFatal(stats,damageTaken(stats,amount))
        if(!victim&&!revived&&stats.revived){message('Drugie życie!');sfx('heal')}
        if(!stats.hp)this.lastKiller=killer
        if(victim){
          victim.direction=Math.atan2(from.x-victim.pos.x,victim.pos.z-from.z)
          return
        }
        this.injury=.48
        this.direction=Math.atan2(from.x-this.pos.x,this.pos.z-from.z)
        sfx('hurt')
      },
      onSound:name=>{
        sfx(name)
        this.coop?.sounds.add(name)
      }
    })
    this.ordnance=createOrdnance(this)
    this.boss=this.enemies.list.find(e=>e.boss||e.elite)
    this.pos.set(this.arena.spawn.x,1.65,this.arena.spawn.z)
    this.yaw=this.pitch=this.aim=this.injury=this.kick=this.time=this.sceneryTime=0
    this.camera.rotation.set(0,0,0,'YXZ')
    this.camera.fov=this.prefs.fov
    this.camera.updateProjectionMatrix()
    this.sprinting=this.moving=false
    this.motion=movement()
    this.transition=null
    this.knifeCooldown=this.slash=0
    this.chestLanding=0
    this.opening=0
    this.clear=false
    this.clearTime=0
    this.drop=null
    this.arena.breakables.bind(this)
    this.equip(this.run.active)
    prepareStage(this)
    if(restoring){
      if(!this.coop&&!this.boss?.revenge)stageIntro(this)
      return
    }
    if(!this.coop)this.present()
    this.events.stage()
  }
  removeObstacle(source){
    const index=this.arena.obstacles.indexOf(source)
    if(index<0)return
    this.arena.obstacles.splice(index,1)
    const wall=this.walls.findIndex(box=>box.source===source)
    if(wall>=0)this.walls.splice(wall,1)
    this.enemies.removeObstacle(source)
  }
  strike(origin,dir,run){
    const range=2.35*(1+(run.skills?.lunge||0)/100)
    const hits=this.enemies.melee(origin,dir,range,run)
    return hits.concat(this.arena.breakables.melee(origin,dir,range,run))
  }
  present(){
    const {stage}=this.run
    stageIntro(this)
    if(this.arenaEvent)beginTransition(this)
    else if(startsChapter(stage)){
      beginTransition(this)
      stageSound()
    }else if(this.boss?.boss)beginTransition(this)
    else {
      sfx('warp')
      const {district}=this.arena.mapDetails
      if(['citadel','maze','colosseum','barricades'].includes(district))sfx(district)
      // Short excerpts accompany the level banner without delaying combat.
      this.stinger={short:true,chapter:chapterIndex(stage)+1,elapsed:0,
        offset:((stage%10)*3%8)*.5,duration:this.boss?2.36:1.43}
      playScore(this.stinger)
    }
  }
  get item(){return this.run.inventory[this.run.active]}
  get choosingSoon(){return this.clear&&this.run.pending>0}
  equip(index){
    if(!this.run.inventory[index]||this.opening||this.transition||this.slash||this.choosingSoon)return
    selectWeapon(this.run,index)
    this.applyWeapon()
  }
  swapWeapon(){
    const {inventory,active,previous}=this.run
    if(inventory.length<2)return
    const valid=Number.isInteger(previous)&&inventory[previous]&&previous!==active
    this.equip(valid?previous:(active+inventory.length-1)%inventory.length)
  }
  applyWeapon(){
    this.gun=weaponStats(this.run)
    this.vm.equip(this.item.id,this.item.rarity,{...this.run.mods,evolved:this.gun.evolved},this.run.classId)
    this.events.cancelFire?.()
    this.cooldown=.17*(1-(this.run.skills?.swap||0)/100)
    this.reloading=0
    this.aim=0
    this.aiming=false
  }
  look(dx,dy,maxTurn=.72){
    if(this.opening||this.transition)return
    const scale=.000026*this.prefs.sensitivity*(1-this.aim*(1-this.prefs.adsSensitivity/100))
    const turn=Math.min(scale,maxTurn/(Math.hypot(dx,dy)||1))
    this.yaw-=dx*turn
    this.pitch=clamp(this.pitch-dy*turn,-1.47,1.47)
  }
  reload(){
    if(this.arenaEvent==='ammo')return
    if(!this.reloading&&this.item.ammo<this.gun.mag&&!this.opening&&!this.transition&&!this.slash&&!this.choosingSoon){
      this.events.cancelFire?.()
      this.reloading=this.gun.reload
      sfx('reload',this.gun.id)
    }
  }
  melee(){
    if(this.transition||this.opening||this.knifeCooldown||this.choosingSoon)return
    this.events.cancelFire()
    this.reloading=0
    this.knifeCooldown=.78*(1-(this.run.skills?.edge||0)/100)
    this.slash=.001
  }
  swing(dt){
    const before=this.slash
    this.slash+=dt
    if(before<SLASH_HIT&&this.slash>=SLASH_HIT){
      this.camera.getWorldDirection(this.ray.direction)
      const hits=this.coop?.guest?this.coop.attack([this.ray.direction.toArray()],true):
        this.strike(this.pos,this.ray.direction,this.run)
      knifeSound(hits.length>0)
      if(hits.length){
        this.kick=.027
        this.reportHits(0,hits,true)
      }
    }
    if(this.slash>=SLASH_DURATION)this.slash=0
  }
  useAbility(){
    if(this.coop?.guest)return this.coop.useAbility()
    if(cast(this))sfx(this.run.classId==='medic'?'heal':'warp')
    else if(this.run.classId==='ghost'&&!this.run.ability.cd&&this.run.hp>0&&!this.clear&&!this.transition)message('Brak miejsca na przeskok')
  }
  shoot(){
    const w=adjustedDamage(this.run,this.gun)
    if(active(this.run,'assassin'))this.run.ability.left=0
    if(this.arenaEvent!=='ammo')this.item.ammo--
    this.cooldown=firingDelay(this.run,w)
    this.vm.fire()
    this.vm.muzzle(this.muzzle,this.camera,this.handsCam)
    sfx('fire',w.id,0,w.evolved)
    const hits=[],rays=this.coop?.guest?[]:null
    if(this.coop)this.coop.shot++
    const cone=fireCone(this)
    let wall
    for(let i=0;i<w.pellets;i++){
      const dir=shotPattern(this.ray.direction,w,i,this.aim,Math.max(0,w.mag-this.item.ammo-1),cone).applyQuaternion(this.camera.quaternion)
      if(rays)rays.push(dir.toArray())
      const contact=this.ordnance.fire(this,w,dir,this.muzzle,hits)
      if(contact&&(!wall||contact.distance<wall.distance))wall=contact
    }
    if(rays)this.coop.attack(rays)
    this.kick=Math.min(.036,this.kick+.009*(w.pellets>1?2:1))
    if(hits.length)this.reportHits(0,hits)
    else if(wall)sfx(wall.cue,undefined,wall.distance)
  }
  impactSound(id,p){
    if(['mortar','saw','vortex','judgement'].includes(id))sfx('impact',id,p.distanceTo(this.pos))
  }
  reportHits(owner,hits,knife=false){
    const impacts=new Map()
    for(const h of hits){
      const total=impacts.get(h.enemy)??{amount:0,critical:false,killed:false}
      total.amount+=h.damage
      total.critical ||= h.headshot
      total.killed ||= h.killed
      impacts.set(h.enemy,total)
    }
    if(owner){
      this.coop.room.send({type:'hit',stage:this.run.stage,knife,hits:[...impacts].map(([e,t])=>[e.id,t.amount,t.killed,!!t.critical])},owner)
      return
    }
    for(const [enemy,total] of impacts)damageText(enemy,total)
    const crit=hits.some(h=>h.headshot)
    pulse(hits.some(h=>h.killed),crit)
    if(!knife||crit)sfx(crit?'crit':'hit')
  }
  get nearExit(){return this.clear&&distance(this.pos,this.arena.exit)<3.15}
  get lockedChest(){return !this.clear&&isStarterChest(this.run.stage)&&(!this.boss||this.boss.hp<=0)}
  get target(){return this.drop&&!this.nearExit?this.arena.chest:this.arena.exit}
  get nearby(){return this.clear&&!this.choosingSoon&&distance(this.pos,this.target)<3.15}
  landChest(){
    if(this.chestBox)return
    const {x,z}=this.arena.chest
    const box=new T.Box3(new T.Vector3(x-1.03,0,z-.65),new T.Vector3(x+1.03,1.22,z+.65))
    this.chestBox=box
    this.walls.push(box)
    // The last kill can happen right under the falling case.
    if(Math.abs(this.pos.x-x)<1.39&&Math.abs(this.pos.z-z)<1.01&&this.motion.feet<box.max.y){
      this.motion.feet=box.max.y
      this.motion.vy=Math.max(0,this.motion.vy)
    }
  }
  claimChest(){
    this.objects.claim()
    const {x,z}=this.arena.chest
    this.chestBox.max.y=.83
    // The raised lid leans back past the case hinge.
    this.walls.push(new T.Box3(new T.Vector3(x-1.03,0,z-1.39),new T.Vector3(x+1.03,1.79,z-.52)))
  }
  interact(){
    if(this.coop?.waiting||this.run.hp<=0)return
    if(!this.nearby||this.opening||this.transition||this.slash)return
    if(this.drop&&!this.nearExit){
      this.events.cancelFire?.()
      if(this.chestLanding>0)this.landChest()
      this.opening=.001
      this.chestLanding=0
      this.reloading=0
      this.moving=this.sprinting=false
      this.startView={yaw:this.yaw,pitch:this.pitch,x:this.pos.x,y:this.pos.y,z:this.pos.z}
      sfx('open')
    }else if(this.coop?.guest){
      if(this.drop){
        this.coop.resolveChest(false)
        if(this.chestLanding>0)this.landChest()
        this.chestLanding=0
        this.claimChest()
        this.drop=null
      }
    }else if(this.coop?.choosing){
      message('Wybór nagród • '+this.coop.choosing)
    }else if(isBossLevel(this.run.stage)){
      this.coop?.room.send({type:'depart',stage:this.run.stage})
      this.depart()
    }else this.advance()
  }
  depart(){
    beginTransition(this,true)
    sfx('warp')
  }
  clearArena(drop){
    this.clear=true
    if(this.run.pending)this.events.cancelFire()
    this.drop=drop
    this.objects.clear(drop,this.run.mods)
    message(drop?'Skrzynia z bronią!':'Portal otwarty!')
    if(drop&&!this.chestBox&&this.chestLanding<=0)this.chestLanding=.58
    else sfx('warp')
  }
  advance(){
    if(nextArena(this.run))this.load()
    else this.events.won()
  }
  update(dt,input,menu=false){
    const r=this.run
    if(this.coop?.waiting){
      input.tap=input.fire=input.slide=input.jump=false
      return
    }
    if(this.coop&&r.hp<=0){
      input={keys:new Set(),x:0,z:0,touch:input.touch}
      this.events.cancelFire()
      this.slash=0
    }
    if(this.transition){
      const leaving=this.transition.leaving
      input.fire=input.tap=input.aim=input.jump=input.slide=false
      if(updateTransition(this,dt)){
        if(leaving){
          if(this.coop?.guest)this.coop.waiting='Oczekiwanie na drużynę…'
          else this.advance()
        }else{
          this.coop?.endIntro()
          display(this,input)
        }
      }
      return
    }
    // A click lives for one frame only. Never replay a tap after reloading,
    // a weapon switch, a sprint or an overlay.
    const tapped=input.tap
    input.tap=false
    this.time+=dt
    if(this.stinger){
      this.stinger.elapsed=this.time
      if(this.time>=this.stinger.duration){
        stopScore()
        this.stinger=null
      }
    }
    advanceClock(r,dt,this.clear)
    this.kick=damp(this.kick,0,20,dt)
    this.injury=Math.max(0,this.injury-dt)
    const aiming=input.aim&&!this.opening&&!this.reloading&&!this.slash&&!this.choosingSoon
    if(aiming&&!this.aiming)sfx('aim',this.gun.id)
    this.aiming=aiming
    this.aim=damp(this.aim,aiming?1:0,16*(1+(r.skills?.focus||0)/100),dt)
    if(this.opening){
      this.opening=Math.min(1.24,this.opening+dt)
      const a=T.MathUtils.smoothstep(this.opening,0,.4)
      const b=this.startView
      this.pos.x=T.MathUtils.lerp(b.x,this.arena.chest.x,a)
      this.pos.y=T.MathUtils.lerp(b.y,1.65,a)
      const offset=clamp(2.85/this.camera.aspect,2.85,4.85)
      this.pos.z=T.MathUtils.lerp(b.z,this.arena.chest.z+offset,a)
      this.yaw=b.yaw-a*Math.atan2(Math.sin(b.yaw),Math.cos(b.yaw))
      this.pitch=T.MathUtils.lerp(b.pitch,-.09,a)
      if(this.opening>=1.24&&!menu){this.events.loot();return}
    }else movePlayer(this,dt,input,sfx)
    const shake=this.prefs.shake?(this.kick+Math.sin(this.time*46)*this.injury*.010):0
    this.camera.rotation.set(this.pitch+shake,this.yaw,0,'YXZ')
    const fov=this.prefs.fov-this.aim*(this.run.mods.scope?24:15)+this.motion.tilt*4*(1-this.aim)
    this.camera.fov=T.MathUtils.lerp(fov,64,T.MathUtils.smoothstep(this.opening,0,.4))
    this.camera.updateProjectionMatrix()
    this.cooldown=Math.max(0,this.cooldown-dt)
    this.knifeCooldown=Math.max(0,this.knifeCooldown-dt)
    if(!this.opening){
      if(this.slash)this.swing(dt)
      else if(this.reloading){
        input.fire=false
        const insert=this.gun.reload*.28
        if(this.reloading>insert&&this.reloading-dt<=insert)sfx('insert',this.gun.id)
        this.reloading=Math.max(0,this.reloading-dt)
        if(!this.reloading){
          this.item.ammo=this.gun.mag
          sfx('ready',this.gun.id)
        }
      }else if(!this.cooldown&&!this.choosingSoon){
        if(!this.item.ammo)this.reload()
        else if(tapped||input.fire&&(this.gun.auto||input.touch||active(r,'berserker'))){
          this.shoot()
        }
      }
      tickAbilities(this,dt,gainHealth)
      this.ordnance.update(dt)
      this.arena.mechanics.update(this,dt)
      if(this.shower)meteorShower(this,dt)
      // Guest frames and restored saves both carry the surviving enemy list.
      // The case lands on the elite kill. Only the host rolls loot on clear.
      if(this.lockedChest&&!this.chestBox&&this.chestLanding<=0&&this.enemies.remaining){
        this.objects.dropChest()
        this.chestLanding=.58
        message('Zrzut broni! Pokonaj resztę wrogów')
      }
      if(!this.coop?.guest&&!this.clear&&!this.enemies.remaining){
        this.clearArena(loot(r,this.discovered))
        this.coop?.rewards()
      }
      if(this.clear)this.clearTime+=dt
      if(this.chestLanding>0){
        this.chestLanding=Math.max(0,this.chestLanding-dt)
        if(!this.chestLanding){
          this.landChest()
          sfx('chestDrop')
        }
      }
      if(!this.coop?.guest){
        this.enemies.update(dt,this.pos,this.motion.feet,this.coop?.others,r.hp>0&&!active(r,'assassin'))
      }
    }
    if(this.coop?.guest)this.health.update(dt,this.pos,999)
    else if(!this.opening||this.coop){
      // A chest moves the camera, so it must not collect health along its path.
      this.health.update(dt,this.pos,this.opening?999:this.motion.feet,this.coop?.others)
    }
    this.coop?.tick(dt)
    if(this.shower){
      const danger=this.shower.strikes.some(m=>distance(m,this.pos)<m.radius)
      if(danger&&!this.meteorDanger)sfx('incoming')
      this.meteorDanger=danger
    }
    if(this.arenaEvent==='invasion'&&!this.clear){
      const seconds=this.enemies.secondsLeft
      if(seconds>0&&seconds<=5&&seconds!==this.lastSecond)sfx('countdown')
      this.lastSecond=seconds
    }
    this.objects.update(dt,this.time,!!this.opening)
    this.enemies.updateFragments(dt)
    this.traces.update(dt)
    this.sceneryTime+=dt
    this.crystals?.update(dt)
    this.arena.update(dt,this.sceneryTime,this.shower?.strikes,this.boss?.hp>0?this.boss.position:null)
    this.vm.update(dt,{slash:this.slash,slide:this.motion.tilt,crouch:this.motion.crouch,vertical:this.motion.vy,moving:this.moving,sprinting:this.sprinting,aim:this.aim,aspect:this.camera.aspect,reload:this.reloading?1-this.reloading/this.gun.reload:0})
    if(!menu){
      display(this,input)
      this.draw()
    }
    if(!this.coop?.guest&&r.hp<=0&&!this.coop?.survivors)this.events.dead()
    // Let the last hit land before unlocking the cursor. An arena can bank
    // several upgrades, but it can never display a choice during a fight.
    else if(!menu&&r.hp>0&&this.choosingSoon&&this.clearTime>=.48&&!this.slash)this.events.level()
  }
  draw(){
    const renderer=this.render
    renderer.shadowMap.enabled=this.prefs.shadows
    renderer.clear()
    renderer.render(this.world,this.camera)
    if(!this.opening&&!this.transition){
      renderer.clearDepth()
      renderer.render(this.hands,this.handsCam)
    }
  }
}
