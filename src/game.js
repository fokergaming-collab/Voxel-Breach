import * as T from 'three'
import {createArena} from './arena.js'
import {createEnemies} from './enemies.js'
import {createBallistics} from './ballistics.js'
import {healthDrops} from './healthDrops.js'
import {createViewmodel,shotPattern,SLASH_HIT,SLASH_DURATION} from './weapons.js'
import {createObjects,lighting} from './objects.js'
import {earn,loot,weaponStats,freshRun,nextArena} from './progression.js'
import {isBossLevel,startsChapter,chapterIndex} from './campaign.js'
import {beginTransition,updateTransition,endTransition} from './transition.js'
import {movement,movePlayer} from './motion.js'
import {fireCone} from './accuracy.js'
import {sfx,melee as knifeSound,stage as stageSound,playScore,stopScore} from './audio.js'
import {display,message,pulse,stageIntro,damageText,gainXP,gainHealth} from './hud.js'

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
    this.enemies?.dispose()
    this.health?.dispose()
    this.traces?.dispose()
    this.objects?.dispose()
    this.arena?.dispose()
    this.vm.dispose()
    this.enemies=this.arena=this.objects=this.traces=this.health=null
  }
  start(discovered=[]){
    this.run=freshRun()
    this.discovered=new Set(discovered)
    this.seed=Math.floor(Math.random()*2147483647)
    this.load()
  }
  load(restoring=false){
    this.cleanup()
    const {stage}=this.run
    this.arena=createArena(this.world,stage,this.seed)
    this.walls=this.arena.obstacles.concat(this.arena.upperCover??[]).map(({x,z,w,d,h})=>new T.Box3(
      new T.Vector3(x-w/2,0,z-d/2),new T.Vector3(x+w/2,h,z+d/2)))
    this.chestBox=null
    this.objects=createObjects(this.world,this.arena)
    this.traces=createBallistics(this.world,this.arena)
    this.health=healthDrops(this.world,this.arena.bounds,this.walls,this.run,gain=>{
      gainHealth(gain)
      sfx('heal')
    })
    this.enemies=createEnemies(this.world,this.arena,stage,{
      timed:true,
      onWave:(n,total,priority)=>message('Fala '+n+'/'+total+(priority?' • '+priority+' wzmacnia oddział!':'')),
      onKill:e=>{
        const before=this.run.pending
        earn(this.run,e)
        this.health.spawn(e)
        if(this.run.pending>before)message('Awans! Wybór po walce')
        gainXP(e.xp)
        this.events.kill(e)
      },
      onDamage:(amount,from,victim)=>{
        if(this.clear)return
        const stats=victim?.run??this.run
        stats.hp=Math.max(0,stats.hp-Math.max(1,Math.round(amount*(1-this.run.resistance))))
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
    this.equip(this.run.active)
    stageIntro(this)
    if(restoring)return
    if(this.coop){
      this.events.stage()
      return
    }
    if(startsChapter(stage)){
      beginTransition(this)
      stageSound()
    }else if(this.boss?.boss)beginTransition(this)
    else {
      sfx('warp')
      // Short excerpts accompany the level banner without delaying combat.
      this.stinger={short:true,chapter:chapterIndex(stage)+1,elapsed:0,
        offset:((stage%10)*3%8)*.5,duration:this.boss?2.36:1.43}
      playScore(this.stinger)
    }
    this.events.stage()
  }
  get item(){return this.run.inventory[this.run.active]}
  get choosingSoon(){return this.clear&&this.run.pending>0}
  equip(index){
    if(!this.run.inventory[index]||this.opening||this.transition||this.slash||this.choosingSoon)return
    this.run.active=index
    this.applyWeapon()
  }
  applyWeapon(){
    this.gun=weaponStats(this.run)
    this.vm.equip(this.item.id,this.item.rarity,this.run.mods)
    this.events.cancelFire?.()
    this.cooldown=.17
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
    this.knifeCooldown=.78
    this.slash=.001
  }
  swing(dt){
    const before=this.slash
    this.slash+=dt
    if(before<SLASH_HIT&&this.slash>=SLASH_HIT){
      this.camera.getWorldDirection(this.ray.direction)
      const hits=this.coop?.guest?this.coop.attack([this.ray.direction.toArray()],true):
        this.enemies.melee(this.pos,this.ray.direction,2.35,Math.round(56*this.run.damage))
      knifeSound(hits.length>0)
      if(hits.length){
        this.kick=.027
        pulse(hits.some(h=>h.killed),false)
        for(const hit of hits)damageText(hit.enemy,{amount:hit.damage})
      }
    }
    if(this.slash>=SLASH_DURATION)this.slash=0
  }
  shoot(){
    const w=this.gun
    this.item.ammo--
    this.cooldown=w.interval
    this.vm.fire()
    this.vm.muzzle(this.muzzle,this.camera,this.handsCam)
    sfx('fire',w.id)
    let hit=false,kill=false,crit=false,wall
    const impacts=new Map()
    const rays=this.coop?.guest?[]:null
    if(this.coop)this.coop.shot++
    const cone=fireCone(this)
    for(let i=0;i<w.pellets;i++){
      this.ray.origin.copy(this.pos)
      shotPattern(this.ray.direction,w,i,this.aim,w.mag-this.item.ammo-1,cone).applyQuaternion(this.camera.quaternion)
      let limit=125
      for(const box of this.walls){
        if(this.ray.intersectBox(box,this.point))limit=Math.min(limit,this.pos.distanceTo(this.point))
      }
      const lucky=Math.random()<this.run.crit
      rays?.push(this.ray.direction.toArray())
      const result=this.enemies.shoot(this.pos,this.ray.direction,limit,w.damage*(lucky?2:1),this.run.weakBonus,!!rays)
      this.ray.at(result?.distance??limit,this.point)
      const contact=this.traces.shot(this.muzzle,this.point,w.id,!!result,this.pos)
      if(this.coop&&!rays)this.coop.trace(0,this.muzzle,this.point,w.id,!!result)
      if(contact&&(!wall||contact.distance<wall.distance))wall=contact
      if(result&&!result.preview){
        const total=impacts.get(result.enemy) || {amount:0,critical:false}
        total.amount+=result.damage
        total.critical ||= lucky||result.headshot
        impacts.set(result.enemy,total)
        hit=true
        kill ||= result.killed
        crit ||= lucky||result.headshot
      }
    }
    if(rays)this.coop.attack(rays)
    this.kick=Math.min(.036,this.kick+.009*(w.pellets>1?2:1))
    if(hit){
      for(const [enemy,total] of impacts)damageText(enemy,total)
      pulse(kill,crit)
      sfx(crit?'crit':'hit')
    }else if(wall)sfx(wall.cue,undefined,wall.distance)
  }
  get nearExit(){return this.clear&&distance(this.pos,this.arena.exit)<3.15}
  get target(){return this.drop&&!this.nearExit?this.arena.chest:this.arena.exit}
  get nearby(){return this.clear&&!this.choosingSoon&&distance(this.pos,this.target)<3.15}
  landChest(){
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
    if(this.coop?.guest||this.run.hp<=0)return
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
    }else if(isBossLevel(this.run.stage)&&!this.coop){
      beginTransition(this,true)
      sfx('warp')
    }else this.advance()
  }
  advance(){
    if(nextArena(this.run))this.load()
    else this.events.won()
  }
  update(dt,input){
    const r=this.run
    if(this.coop?.waiting){
      input.tap=input.fire=input.slide=input.jump=false
      return
    }
    if(this.coop&&r.hp<=0){
      input={keys:new Set(),x:0,z:0}
      this.events.cancelFire()
      this.slash=0
    }
    if(this.transition){
      const leaving=this.transition.leaving
      input.fire=input.tap=input.aim=input.jump=input.slide=false
      if(updateTransition(this,dt)){
        if(leaving)this.advance()
        else display(this,input)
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
    r.elapsed+=dt
    this.kick=damp(this.kick,0,20,dt)
    this.injury=Math.max(0,this.injury-dt)
    const aiming=input.aim&&!this.opening&&!this.reloading&&!this.slash&&!this.choosingSoon
    if(aiming&&!this.aiming)sfx('aim',this.gun.id)
    this.aiming=aiming
    this.aim=damp(this.aim,aiming?1:0,16,dt)
    if(this.opening){
      this.opening+=dt
      const a=T.MathUtils.smoothstep(this.opening,0,.4)
      const b=this.startView
      this.pos.x=T.MathUtils.lerp(b.x,this.arena.chest.x,a)
      this.pos.y=T.MathUtils.lerp(b.y,1.65,a)
      const offset=clamp(2.85/this.camera.aspect,2.85,4.85)
      this.pos.z=T.MathUtils.lerp(b.z,this.arena.chest.z+offset,a)
      this.yaw=b.yaw-a*Math.atan2(Math.sin(b.yaw),Math.cos(b.yaw))
      this.pitch=T.MathUtils.lerp(b.pitch,-.09,a)
      if(this.opening>=2.45){this.events.loot();return}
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
        else if(tapped||input.fire&&(this.gun.auto||input.touch)){
          this.shoot()
        }
      }
      if(!this.coop?.guest&&!this.clear&&!this.enemies.remaining){
        this.clear=true
        if(r.pending)this.events.cancelFire()
        this.drop=loot(r,this.discovered)
        this.objects.clear(this.drop,r.mods)
        message(this.drop?'Skrzynia z bronią!':'Portal otwarty!')
        if(this.drop)this.chestLanding=.58
        else sfx('warp')
      }
      if(this.clear)this.clearTime+=dt
      if(this.chestLanding>0){
        this.chestLanding-=dt
        if(this.chestLanding<=0){
          this.landChest()
          sfx('chestDrop')
        }
      }
      if(!this.coop?.guest){
        this.enemies.update(dt,this.pos,this.motion.feet,this.coop?.others,r.hp>0)
        this.health.update(dt,this.pos,this.motion.feet,this.coop?.others)
      }else this.health.update(dt,this.pos,999)
    }
    this.coop?.tick(dt)
    this.objects.update(dt,this.time,!!this.opening||!!this.coop?.caseOpening)
    this.traces.update(dt)
    this.sceneryTime+=dt
    this.arena.update(dt,this.sceneryTime)
    this.vm.update(dt,{slash:this.slash,slide:this.motion.tilt,crouch:this.motion.crouch,vertical:this.motion.vy,moving:this.moving,sprinting:this.sprinting,aim:this.aim,aspect:this.camera.aspect,reload:this.reloading?1-this.reloading/this.gun.reload:0})
    display(this,input)
    this.draw()
    if(this.coop?.guest)return
    if(r.hp<=0&&!this.coop?.survivors)this.events.dead()
    // Let the last hit land before unlocking the cursor. An arena can bank
    // several upgrades, but it can never display a choice during a fight.
    else if(r.hp>0&&this.choosingSoon&&this.clearTime>=.48&&!this.slash)this.events.level()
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
