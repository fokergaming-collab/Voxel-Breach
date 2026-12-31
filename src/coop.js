import {setClass,classFor,validAbility,active,firingDelay,adjustedDamage} from './classes.js'
import {cast} from './abilities.js'
import {winRevenge} from './revenge.js'
import {equippedSkin,receiveMastery} from './mastery.js'
import {MathUtils,Vector3} from 'three'
import {createTeammate,TEAM_COLORS} from './teammate.js'
import {randomSource} from './random.js'
import {meteorState} from './arenaEvents.js'
import {weaponStats,freshRun,deal,loot,equipDrop,nextArena,stageHasChest,WEAPON_LIMIT,STREAK_WINDOW} from './progression.js'
import {arsenalById} from './arsenal.js'
import {isEvolved} from './evolutions.js'
import {SLASH_DURATION} from './weapons.js'
import {message,pulse,gainHealth,gainXP,damageText} from './hud.js'
import {sfx} from './audio.js'
import {attackSounds} from './vanguards.js'
import {$} from './ui.js'

const {damp}=MathUtils
const cues=['bossKill','kill','bossShot','enemyShot',...attackSounds.keys(),'melee','bossCharge','bossImpact']
function progress({level,kills,xp,goal,bosses,elapsed,streak=0,streakUntil=0,streakSpan=STREAK_WINDOW,streakXPCarry=0}){
  return {level,kills,xp,goal,bosses,elapsed,streak,streakUntil,streakSpan,streakXPCarry}
}
// A level grants every player one choice. Spending it is private.
function syncProgress(run,team){
  const gained=team.level-run.level
  if(gained>0)run.pending+=gained
  Object.assign(run,progress(team))
  return gained
}
const baseRun=freshRun()
const numericFields=Object.keys(baseRun).filter(k=>typeof baseRun[k]==='number')
const round=n=>Math.round(n*1000)/1000
const spawn=(g,id)=>new Vector3(g.arena.spawn.x+[0,1.8,-1.8,3.6][id],1.65,g.arena.spawn.z)
const vec=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)
function pose(g){
  const m=g.motion
  const p=g.opening?g.startView:g.pos
  return {skin:equippedSkin(g.item.id),sliding:!!m.slide,x:round(p.x),y:round(p.y),z:round(p.z),yaw:round(g.opening?p.yaw:g.yaw),pitch:round(g.opening?p.pitch:g.pitch),
    feet:round(m.feet),vy:round(m.vy),moving:!!g.moving,sprinting:!!g.sprinting,weapon:g.item.id,rarity:g.item.rarity,mods:{...g.run.mods,evolved:isEvolved(g.run,g.item.id)},
    crouch:round(m.crouch),slide:round(m.tilt),aim:round(g.aim),reload:g.reloading?round(1-g.reloading/g.gun.reload):0,
    slash:round(g.slash/SLASH_DURATION),shot:g.coop.shot}
}
function validPose(p,g,run){
  const b=g.arena.bounds
  return p&&(!p.skin||Number.isInteger(p.skin)&&p.skin>0&&p.skin<=6)&&['x','y','z','yaw','pitch','feet','vy','crouch','slide','aim','reload','slash','shot'].every(k=>Number.isFinite(p[k]))&&
    p.x>=b.minX&&p.x<=b.maxX&&p.z>=b.minZ&&p.z<=b.maxZ&&p.feet>=0&&p.feet<15&&
    p.y-p.feet>.6&&p.y-p.feet<1.8&&Math.abs(p.pitch)<1.6&&validWeapon({id:p.weapon,rarity:p.rarity})&&
    (!run||run.inventory.some(i=>i.id===p.weapon&&i.rarity===p.rarity))
}
function validWeapon(w){
  return arsenalById.has(w?.id)&&Number.isInteger(w.rarity)&&w.rarity>=0&&w.rarity<=6&&
    (w.mk===undefined||Number.isSafeInteger(w.mk)&&w.mk>=0)
}
function validRun(r){
  return Number.isInteger(r?.stage)&&r.stage>=1&&r.stage<=100&&!r.sandbox&&
    numericFields.every(k=>Number.isFinite(r[k]))&&r.mods&&Object.keys(baseRun.mods).every(k=>
      Number.isInteger(r.mods[k])&&r.mods[k]>=0&&r.mods[k]<=3)&&r.bonuses&&
    Array.isArray(r.inventory)&&r.inventory.length<=WEAPON_LIMIT&&Number.isInteger(r.active)&&r.inventory[r.active]&&
    (r.retired===undefined||Array.isArray(r.retired)&&r.retired.length<=arsenalById.size&&r.retired.every(id=>arsenalById.has(id)))&&
    r.inventory.every(w=>validWeapon(w)&&Number.isSafeInteger(w.ammo)&&w.ammo>=0)
}

// All game-changing decisions (including ray hits and pickups) happen once,
// on the host. Guests predict their own movement, tracers and gun animation.
export class Coop {
  constructor(game,room,classId,unlocked){
    this.classId=classFor(classId).id
    this.g=game
    this.room=room
    this.guest=!room.host
    // Guests skip Game.start and restoreGame. Their own slot survives each
    // arena's replacement of the run with the host's authoritative snapshot.
    if(this.guest)game.discovered=new Set(unlocked)
    this.others=[]
    this.shot=this.cooldown=this.down=0
    this.waiting=''
    this.sounds=new Set()
    this.tracers=[]
    room.playing=true
  }
  dispose(){
    clearTimeout(this.loadingTimer)
    for(const p of this.others)p.model.dispose()
    this.others=[]
    $('team').replaceChildren()
    $('teamNotice').textContent=''
  }
  roster(){
    const {g,room}=this
    for(const p of this.others)if(!room.members.includes(p.id))p.model.dispose()
    this.others=this.others.filter(p=>room.members.includes(p.id))
    if(this.loading&&!this.others.some(p=>!p.ready))this.ready()
    for(const id of room.members){
      if(id===room.id||this.others.some(p=>p.id===id))continue
      const pos=spawn(g,id),run=structuredClone(g.run)
      setClass(run,'titan',true)
      this.others.push({id,pos,feet:0,run,model:createTeammate(g.world,id,{classId:run.classId}),
        pose:{...pose(g),x:pos.x,y:pos.y,z:pos.z,feet:0},color:TEAM_COLORS[id],down:0,fireAt:0,knifeAt:0})
    }
    if(!this.guest)g.enemies.setPlayers(room.members.length)
    this.labels=''
    this.hud()
  }
  begin(restored=false){
    const {g,room}=this
    this.tracers.length=0
    this.sounds.clear()
    this.roster()
    for(const p of this.others){
      p.ready=false
      p.lastPos=p.velocity=null
      p.pos.copy(spawn(g,p.id))
      p.feet=p.down=p.immunity=0
      if(!this.guest){
        p.run.revenge=g.run.revenge
        p.run.ability.left=0
        if(p.run.stage!==g.run.stage){
          nextArena(p.run)
          p.run.stage=g.run.stage
        }
        // The host has already applied the one-time portal grace.
        syncProgress(p.run,g.run)
      }
      const item=p.run.inventory[p.run.active]
      p.pose={...pose(g),weapon:item.id,rarity:item.rarity,x:p.pos.x,y:p.pos.y,z:p.pos.z,feet:0,shot:p.pose.shot,
        mods:{...p.run.mods,evolved:isEvolved(p.run,item.id)}}
      p.rendered=null
      p.model.root.visible=false
      if(p.run.hp<=0)p.run.hp=Math.ceil(p.run.maxHp/2)
    }
    this.cooldown=this.down=0
    this.waiting='Oczekiwanie na drużynę…'
    if(!this.guest){
      this.restored=restored
      this.loading=true
      clearTimeout(this.loadingTimer)
      for(const p of this.others)room.send({type:'begin',run:p.run,seed:g.seed,mode:g.matchMode,arenaEvent:g.arenaEvent,
        legacyPlan:g.arena.legacyPlan,cover:g.arena.breakables?.snapshot(),sites:g.arena.mechanics?.snapshot()},p.id)
      this.broadcast()
      if(this.others.length)this.loadingTimer=setTimeout(()=>this.ready(),12000)
      else this.ready()
    }else{
      const {stage}=g.run
      const discovered=stageHasChest(stage)?[...g.discovered]:undefined
      room.send({type:'ready',stage,classId:this.classId,discovered},0)
    }
    this.hud()
    if(this.waiting)g.draw()
  }
  ready(){
    clearTimeout(this.loadingTimer)
    this.loading=false
    // A resumed save may already have a chest. Wait for guest collections
    // before rolling their offers, without rerolling the host's saved prize.
    if(this.g.clear)this.rewards()
    this.room.send({type:'start',stage:this.g.run.stage,restored:this.restored})
    this.present(this.restored)
  }
  present(restored){
    this.waiting=''
    if(!restored)this.g.present()
    this.hud()
  }
  endIntro(){
    if(!this.guest)this.room.send({type:'fight',stage:this.g.run.stage})
    else if(!this.released){
      this.waiting='Oczekiwanie na drużynę…'
      this.hud()
    }
  }
  load(packet){
    if(packet.mode!==this.g.matchMode)throw Error('Niezgodny tryb zapisu gospodarza')
    if(!validRun(packet.run)||!Number.isSafeInteger(packet.seed))throw Error('Nieprawidłowa arena')
    const {g,room}=this
    const active=this.started?packet.run.inventory.findIndex(w=>w.id===g.item.id):-1
    const previous=this.started?g.run.previous:undefined
    g.run=packet.run
    setClass(g.run,this.classId,!this.started)
    if(active>=0){
      g.run.active=active
      g.run.previous=previous
    }
    g.events.teamStage?.(g.run.stage)
    this.started=true
    this.released=false
    g.seed=packet.seed
    g.load(true,packet.arenaEvent,null,packet.legacyPlan===true)
    if(packet.cover)g.arena.breakables.restore(packet.cover)
    if(packet.sites)g.arena.mechanics.restore(packet.sites)
    g.pos.copy(spawn(g,room.id))
    this.begin()
  }
  cards(run=this.g.run,id=this.room.id,active=run.active){
    // Rebuild the offer from the host's inventory, including the slot
    // the guest was using when the arena ended.
    return deal(run,randomSource([this.g.seed,run.stage,id,run.level-run.pending]),active)
  }
  choose(index){
    const {stage,pending,active}=this.g.run
    if(this.guest)this.room.send({type:'card',stage,pending,index,active},0)
  }
  rewards(){
    const {g,room}=this
    const offered=new Set(g.drop?[g.drop.id]:[])
    for(const p of this.others){
      syncProgress(p.run,g.run)
      p.drop=g.drop?loot(p.run,p.discovered,offered):null
      if(p.drop)offered.add(p.drop.id)
      room.send({type:'rewards',stage:g.run.stage,progress:progress(g.run),drop:p.drop},p.id)
    }
  }
  resolveChest(take,slot){
    if(this.guest)this.room.send({type:'chest',stage:this.g.run.stage,take,slot},0)
  }
  get choosing(){
    return this.others.filter(p=>p.run.pending||p.drop).map(p=>'P'+(p.id+1)).join(', ')
  }
  get survivors(){return this.others.some(p=>p.run.hp>0)}
  tick(dt){
    const {g,guest,room}=this
    for(const p of this.others){
      const a=p.pose,b=p.rendered??={...a}
      for(const key of ['x','z','feet','yaw','pitch'])b[key]=damp(b[key],a[key],26,dt)
      p.model.root.visible=!g.opening&&Math.hypot(b.x-g.pos.x,b.z-g.pos.z)>.62
      p.model.update(dt,{...a,classId:p.run.classId,stealth:active(p.run,'assassin'),x:b.x,z:b.z,feet:b.feet,yaw:b.yaw,pitch:b.pitch,hp:p.run.hp})
    }
    if(!guest&&(g.run.hp>0||this.survivors)){
      // A team wipe ends the run. A survivor can hold the arena until
      // teammates recover, or clear the room to bring them back at once.
      for(const unit of [this,...this.others]){
        const r=unit===this?g.run:unit.run
        if(r.hp>0)continue
        unit.down=(unit.down||8)-dt
        if(unit.down<=0||g.clear){
          unit.down=0
          r.hp=Math.ceil(r.maxHp/2)
          if(unit===this)sfx('heal')
          else unit.immunity=1
        }
      }
    }
    this.cooldown-=dt
    if(this.cooldown<=0){
      this.cooldown=.05
      if(guest)room.send({type:'move',stage:g.run.stage,pose:pose(g)},0,true)
      else this.broadcast()
      this.hud()
    }
  }
  hud(){
    const {room}=this
    const labels=room.members.length+'|'+this.others.map(p=>p.run.classId+p.run.hp).join('/')
    if(this.labels!==labels){
      this.labels=labels
      $('team').innerHTML='<b>CO-OP ×'+room.members.length+'</b>'+this.others.map(p=>
        '<span style="color:'+p.color+'">P'+(p.id+1)+' '+classFor(p.run.classId).name+' <i>♥ '+Number(p.run.hp)+'</i></span>').join('')
    }
    $('teamNotice').textContent=this.waiting||(this.down?'Powrót do walki za '+Math.ceil(this.down)+' s':'')
  }
  trace(id,origin,end,weapon,hit){
    if(this.tracers.length<40)this.tracers.push([id,origin.toArray().map(round),end.toArray().map(round),weapon,hit])
  }
  broadcast(){
    const {g,room}=this
    const {stage,hp}=g.run
    const info=r=>({classId:r.classId,ability:r.ability})
    const players=[{id:0,pose:pose(g),hp,...info(g.run)},...this.others.map(p=>({id:p.id,pose:p.pose,hp:p.run.hp,...info(p.run),down:p.down,direction:p.direction}))]
    room.send({type:'frame',stage,players,enemies:g.enemies.frame(),health:g.health.snapshot(),progress:progress(g.run),shower:g.shower??undefined,
      cover:g.arena.breakables?.snapshot(),sites:g.arena.mechanics?.snapshot(),
      sounds:[...this.sounds],tracers:this.tracers,flights:g.ordnance.frame()},null,true)
    this.sounds.clear()
    this.tracers.length=0
  }
  frame(m){
    const {g,room}=this
    if(m.stage!==g.run.stage||!Array.isArray(m.players)||m.players.length>4)return
    const members=m.players.map(p=>p.id)
    if(!members.includes(room.id)||members.some(id=>![0,1,2,3].includes(id)))return
    if(members.join()!==room.members.join()){
      room.members=members
      this.roster()
    }
    for(const p of m.players){
      if(!Number.isFinite(p.hp))continue
      if(p.id===room.id){
        if(validAbility(p.ability)&&g.run.classId===p.classId)g.run.ability=p.ability
        const delta=p.hp-g.run.hp
        if(delta<0){
          g.direction=p.direction||0
          g.injury=.48
          sfx('hurt')
        }
        if(delta>0){gainHealth(delta);sfx('heal')}
        this.down=p.down
        g.run.hp=p.hp
      }else{
        const unit=this.others.find(u=>u.id===p.id)
        if(unit&&validPose(p.pose,g)){
          this.move(unit,p.pose)
          unit.run.hp=p.hp
          if(validAbility(p.ability)){
            unit.run.classId=classFor(p.classId).id
            unit.run.ability=p.ability
          }
        }
      }
    }
    const now=performance.now()
    g.enemies.applyFrame(m.enemies,(now-(this.lastFrame??now-50))*.001,room.id)
    this.lastFrame=now
    g.boss=g.enemies.list.find(e=>e.boss||e.elite)
    g.health.applyFrame(m.health)
    if(m.cover)g.arena.breakables.restore(m.cover,true)
    if(m.sites)g.arena.mechanics.restore(m.sites,true)
    if(g.shower)g.shower=meteorState(m.shower)
    if(Array.isArray(m.sounds))for(const cue of cues)if(m.sounds.includes(cue))sfx(cue)
    g.ordnance.display(m.flights)
    if(Array.isArray(m.tracers)&&m.tracers.length<=40){
      for(const [id,origin,end,weapon,hit] of m.tracers){
        if(!vec(origin)||!vec(end)||!arsenalById.has(weapon))continue
        const a=new Vector3().fromArray(origin),b=new Vector3().fromArray(end)
        if(id===-3)g.traces.evolution(weapon,b,a)
        else if(id===-1){
          g.traces.blast(weapon,b,a)
          g.impactSound(weapon,b)
        }else if(weapon==='tesla')g.traces.arc(a,b)
        else if(id!==room.id)g.traces.shot(a,b,weapon,!!hit)
      }
    }
    this.progress(m.progress)
    this.hud()
  }
  progress(team){
    const r=this.g.run
    if(!team||!Object.values(progress(team)).every(Number.isFinite))return
    const gained=team.level-r.level
    if(team.kills>r.kills)this.g.events.teamProgress?.(team)
    if(team.kills>r.kills)gainXP(team.xp-r.xp+gained*(r.goal+team.goal-70)/2)
    if(syncProgress(r,team)>0)message('Awans! Wybór po walce')
  }
  move(unit,p){
    if(!this.guest){p.mods={...unit.run.mods,evolved:isEvolved(unit.run,p.weapon)};p.sliding=!!p.sliding}
    if(unit.pose.shot!==p.shot&&p.shot>0)sfx('fire',p.weapon,Math.max(1,this.g.pos.distanceTo(unit.pos)),p.mods?.evolved)
    unit.pose=p
    unit.pos.set(p.x,p.y,p.z)
    unit.feet=p.feet
  }
  useAbility(){
    const g=this.g
    if(!this.waiting&&!g.clear&&!g.transition&&!g.opening&&g.run.hp>0&&!g.run.ability.cd){
      this.room.send({type:'cast',stage:g.run.stage,pose:pose(g)},0)
    }
  }
  attack(rays,knife=false){
    this.room.send({type:'attack',stage:this.g.run.stage,pose:pose(this.g),knife,rays},0)
    return []
  }
  hitTest(unit,{rays,knife}){
    const {g}=this
    const r=unit.run,item=r.inventory.find(i=>i.id===unit.pose.weapon)
    const w=adjustedDamage(r,weaponStats(r,item),g.run)
    if(!Array.isArray(rays)||rays.length!==(knife?1:w.pellets)||!rays.every(vec))return
    const key=knife?'knifeAt':'fireAt',now=performance.now()
    if(now<unit[key])return
    unit[key]=now+(knife?.78*(1-(r.skills?.edge||0)/100):firingDelay(r,w))*800
    if(!knife&&active(r,'assassin'))r.ability.left=0
    const hits=[]
    for(const a of rays){
      const dir=new Vector3().fromArray(a)
      if(Math.abs(dir.lengthSq()-1)>.01)continue
      dir.normalize()
      if(knife)hits.push(...g.strike(unit.pos,dir,r))
      else g.ordnance.fire(unit,w,dir,unit.pos,hits)
    }
    if(hits.length)g.reportHits(unit.id,hits,knife)
  }
  receive(id,m){
    const {g}=this
    if(!this.guest){
      const unit=this.others.find(p=>p.id===id)
      if(!unit||m.stage!==g.run.stage)return
      if(m.type==='ready'&&this.loading){
        if(unit.ready)return
        if(stageHasChest(m.stage)&&Array.isArray(m.discovered)&&m.discovered.length<=arsenalById.size&&
           m.discovered.every(id=>arsenalById.has(id)))unit.discovered=new Set(m.discovered)
        if(!unit.classChosen){setClass(unit.run,m.classId,true);unit.classChosen=true}
        unit.ready=true
        if(this.others.every(p=>p.ready))this.ready()
        return
      }
      if(this.loading||g.transition)return
      const r=unit.run
      if(m.type==='card'&&g.clear&&r.pending>0&&m.pending===r.pending&&Number.isInteger(m.index)){
        if(m.active!==undefined&&(!Number.isInteger(m.active)||!r.inventory[m.active]))return
        this.cards(r,id,m.active)[m.index]?.select()
        return
      }
      if(m.type==='chest'&&g.clear&&!r.pending&&unit.drop&&typeof m.take==='boolean'){
        if(m.take&&!equipDrop(r,unit.drop,m.slot))return
        unit.drop=null
        return
      }
      if(r.hp<=0||!validPose(m.pose,g,r))return
      this.move(unit,m.pose)
      if(m.type==='cast'&&cast(g,unit)){
        this.room.send({type:'cast',stage:r.stage,ability:r.ability},id)
      }
      if(m.type==='attack'&&!g.clear)this.hitTest(unit,m)
      return
    }
    if(m.type!=='begin'&&m.stage!==g.run.stage)return
    switch(m.type){
      case 'begin':this.load(m);break
      case 'crystals':if(g.crystals&&vec(m.position))g.crystals.collect(m.id,new Vector3().fromArray(m.position));break
      case 'revenge':if(g.run.revenge&&g.run.revenge.id===m.revenge?.id)winRevenge(m.revenge);break
      case 'mastery':receiveMastery(m);break
      case 'cast':
        if(!validAbility(m.ability))return
        g.run.ability=m.ability
        if(g.run.classId==='ghost'){
          const [x,,z]=m.ability.point
          g.pos.x=x
          g.pos.z=z
        }
        sfx(g.run.classId==='medic'?'heal':'warp')
        break
      case 'start':this.present(m.restored);break
      case 'fight':
        this.released=true
        this.waiting=''
        if(g.transition)g.transition.skipped=true
        this.hud()
        break
      case 'depart':g.depart();break
      case 'rewards':
        if(g.clear||m.drop&&!validWeapon(m.drop))return
        this.progress(m.progress)
        g.clearArena(m.drop)
        if(stageHasChest(g.run.stage)&&!m.drop){
          g.objects.clear(g.item,g.run.mods)
          g.landChest()
          g.claimChest()
        }
        break
      case 'frame':this.frame(m);break
      case 'hit':
        if(!Array.isArray(m.hits)||!m.hits.length||m.hits.length>64)return
        for(const [id,amount,,critical] of m.hits){
          const enemy=g.enemies.list.find(e=>e.id===id)
          if(enemy&&Number.isFinite(amount))damageText(enemy,{amount,critical})
        }
        pulse(m.hits.some(h=>h[2]),m.hits.some(h=>h[3]))
        sfx(m.hits.some(h=>h[3])?'crit':m.knife?'knifeHit':'hit')
        break
    }
  }
}
