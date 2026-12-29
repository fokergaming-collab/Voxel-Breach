import {MathUtils,Vector3,Ray} from 'three'
import {createTeammate,TEAM_COLORS} from './teammate.js'
import {weaponStats,freshRun} from './progression.js'
import {arsenalById} from './arsenal.js'
import {SLASH_DURATION} from './weapons.js'
import {message,pulse,gainHealth,gainXP,damageText} from './hud.js'
import {sfx} from './audio.js'
import {isBossLevel} from './campaign.js'
import {$} from './ui.js'

const {damp}=MathUtils
const cues=['bossKill','kill','bossShot','enemyShot','melee','bossCharge']
const baseRun=freshRun()
const numericFields=Object.keys(baseRun).filter(k=>typeof baseRun[k]==='number')
const round=n=>Math.round(n*1000)/1000
const spawn=(g,id)=>new Vector3(g.arena.spawn.x+[0,1.8,-1.8,3.6][id],1.65,g.arena.spawn.z)
const vec=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)
function pose(g){
  const m=g.motion
  return {x:round(g.pos.x),y:round(g.pos.y),z:round(g.pos.z),yaw:round(g.yaw),pitch:round(g.pitch),
    feet:round(m.feet),vy:round(m.vy),moving:!!g.moving,sprinting:!!g.sprinting,weapon:g.item.id,
    crouch:round(m.crouch),slide:round(m.tilt),aim:round(g.aim),reload:g.reloading?round(1-g.reloading/g.gun.reload):0,
    slash:round(g.slash/SLASH_DURATION),shot:g.coop.shot}
}
function validPose(p,g){
  const b=g.arena.bounds
  return p&&['x','y','z','yaw','pitch','feet','vy','crouch','slide','aim','reload','slash','shot'].every(k=>Number.isFinite(p[k]))&&
    p.x>=b.minX&&p.x<=b.maxX&&p.z>=b.minZ&&p.z<=b.maxZ&&p.feet>=0&&p.feet<15&&
    p.y-p.feet>.6&&p.y-p.feet<1.8&&Math.abs(p.pitch)<1.6&&g.run.inventory.some(i=>i.id===p.weapon)
}
function validWeapon(w){
  return arsenalById.has(w?.id)&&Number.isInteger(w.rarity)&&w.rarity>=0&&w.rarity<=4&&
    (w.mk===undefined||Number.isSafeInteger(w.mk)&&w.mk>=0)
}
function validRun(r){
  return Number.isInteger(r?.stage)&&r.stage>=1&&r.stage<=100&&!r.sandbox&&
    numericFields.every(k=>Number.isFinite(r[k]))&&r.mods&&Object.keys(baseRun.mods).every(k=>
      Number.isInteger(r.mods[k])&&r.mods[k]>=0&&r.mods[k]<=3)&&r.bonuses&&
    Array.isArray(r.inventory)&&r.inventory.length<=30&&Number.isInteger(r.active)&&r.inventory[r.active]&&
    r.inventory.every(w=>validWeapon(w)&&Number.isSafeInteger(w.ammo)&&w.ammo>=0)
}

// All game-changing decisions (including ray hits and pickups) happen once,
// on the host. Guests predict their own movement, tracers and gun animation.
export class Coop {
  constructor(game,room){
    this.g=game
    this.room=room
    this.guest=!room.host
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
    $('pauseHint').lastChild.textContent=' Pauza'
  }
  roster(){
    const {g,room}=this
    for(const p of this.others)if(!room.members.includes(p.id))p.model.dispose()
    this.others=this.others.filter(p=>room.members.includes(p.id))
    if(this.loading&&!this.others.some(p=>!p.ready))this.ready()
    for(const id of room.members){
      if(id===room.id||this.others.some(p=>p.id===id))continue
      const pos=spawn(g,id)
      this.others.push({id,pos,feet:0,run:{hp:g.run.hp,maxHp:g.run.maxHp},model:createTeammate(g.world,id),
        pose:{...pose(g),x:pos.x,y:pos.y,z:pos.z,feet:0},color:TEAM_COLORS[id],down:0,fireAt:0,knifeAt:0})
    }
    if(!this.guest)g.enemies.setPlayers(room.members.length)
    this.labels=''
    this.hud()
  }
  begin(){
    const {g,room}=this
    $('pauseHint').lastChild.textContent=this.guest?' Menu':' Pauza'
    this.tracers.length=0
    this.sounds.clear()
    this.caseOpening=false
    this.roster()
    for(const p of this.others){
      p.ready=false
      p.lastPos=p.velocity=null
      p.pos.copy(spawn(g,p.id))
      p.feet=p.down=p.immunity=0
      p.pose={...pose(g),x:p.pos.x,y:p.pos.y,z:p.pos.z,feet:0,shot:p.pose.shot}
      p.rendered=null
      p.run.maxHp=g.run.maxHp
      if(p.run.hp<=0)p.run.hp=Math.ceil(g.run.maxHp/2)
    }
    this.cooldown=this.down=0
    if(!this.guest){
      this.loading=this.others.length>0
      this.waiting=this.loading?'Oczekiwanie na drużynę…':''
      clearTimeout(this.loadingTimer)
      if(this.loading)this.loadingTimer=setTimeout(()=>this.ready(),12000)
      room.send({type:'begin',run:g.run,seed:g.seed})
      this.broadcast()
      if(this.loading){
        this.pause('')
        g.draw()
      }
    }else room.send({type:'ready',stage:g.run.stage},0)
    this.hud()
    message('Drużyna ×'+room.members.length+' • '+g.arena.name)
  }
  ready(){
    clearTimeout(this.loadingTimer)
    this.loading=false
    this.waiting=''
    this.pause(this.paused||'')
    this.hud()
  }
  load(packet){
    if(!validRun(packet.run)||!Number.isSafeInteger(packet.seed))throw Error('Nieprawidłowa arena')
    const {g,room}=this
    const active=this.started?packet.run.inventory.findIndex(w=>w.id===g.item.id):-1
    g.run=packet.run
    if(active>=0)g.run.active=active
    this.started=true
    g.seed=packet.seed
    g.discovered=new Set()
    g.load(true)
    g.pos.copy(spawn(g,room.id))
    this.begin()
  }
  updateGear(){
    if(!this.guest){
      for(const p of this.others)p.run.maxHp=this.g.run.maxHp
      this.room.send({type:'gear',run:this.g.run})
    }
  }
  pause(reason){
    if(this.guest)return
    this.paused=reason
    this.room.send({type:'pause',reason:reason||this.waiting})
  }
  get survivors(){return this.others.some(p=>p.run.hp>0)}
  tick(dt){
    const {g,guest,room}=this
    for(const p of this.others){
      const a=p.pose,b=p.rendered??={...a}
      for(const key of ['x','z','feet','yaw','pitch'])b[key]=damp(b[key],a[key],26,dt)
      p.model.root.visible=Math.hypot(b.x-g.pos.x,b.z-g.pos.z)>.62
      p.model.update(dt,{...a,x:b.x,z:b.z,feet:b.feet,yaw:b.yaw,pitch:b.pitch,hp:p.run.hp})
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
    const labels=room.members.length+'|'+this.others.map(p=>p.run.hp).join('/')
    if(this.labels!==labels){
      this.labels=labels
      $('team').innerHTML='<b>CO-OP ×'+room.members.length+'</b>'+this.others.map(p=>
        '<span style="color:'+p.color+'">P'+(p.id+1)+' <i>♥ '+Number(p.run.hp)+'</i></span>').join('')
    }
    $('teamNotice').textContent=this.waiting||(this.down?'Powrót do walki za '+Math.ceil(this.down)+' s':'')
  }
  trace(id,origin,end,weapon,hit){
    if(this.tracers.length<40)this.tracers.push([id,origin.toArray().map(round),end.toArray().map(round),weapon,hit])
  }
  broadcast(){
    const {g,room}=this
    const {stage,level,kills,xp,goal,bosses,elapsed,pending,hp}=g.run
    const players=[{id:0,pose:pose(g),hp},...this.others.map(p=>({id:p.id,pose:p.pose,hp:p.run.hp,down:p.down,direction:p.direction}))]
    room.send({type:'frame',stage,players,enemies:g.enemies.frame(),health:g.health.snapshot(),clear:g.clear,
      drop:g.drop,opening:!!g.opening,progress:{level,kills,xp,goal,bosses,elapsed,pending},
      sounds:[...this.sounds],tracers:this.tracers},null,true)
    this.sounds.clear()
    this.tracers.length=0
  }
  frame(m){
    const {g,room}=this
    if(m.stage!==g.run.stage||!Array.isArray(m.players)||m.players.length>4||m.drop&&!validWeapon(m.drop))return
    const members=m.players.map(p=>p.id)
    if(!members.includes(room.id)||members.some(id=>![0,1,2,3].includes(id)))return
    if(members.join()!==room.members.join()){
      room.members=members
      this.roster()
    }
    for(const p of m.players){
      if(!Number.isFinite(p.hp))continue
      if(p.id===room.id){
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
        }
      }
    }
    const now=performance.now()
    g.enemies.applyFrame(m.enemies,(now-(this.lastFrame??now-50))*.001,room.id)
    this.lastFrame=now
    g.boss=g.enemies.list.find(e=>e.boss||e.elite)
    g.health.applyFrame(m.health)
    this.caseOpening=!!m.opening
    if(Array.isArray(m.sounds))for(const cue of cues)if(m.sounds.includes(cue))sfx(cue)
    if(Array.isArray(m.tracers)&&m.tracers.length<=40){
      for(const [id,origin,end,weapon,hit] of m.tracers){
        if(id===room.id||!vec(origin)||!vec(end)||!arsenalById.has(weapon))continue
        g.traces.shot(new Vector3().fromArray(origin),new Vector3().fromArray(end),weapon,!!hit)
      }
    }
    if(m.progress.kills>g.run.kills){
      gainXP(m.progress.xp-g.run.xp+(m.progress.level-g.run.level)*g.run.goal)
    }
    for(const key of ['xp','level','pending','goal','elapsed','kills','bosses']){
      if(Number.isFinite(m.progress[key]))g.run[key]=m.progress[key]
    }
    if(m.clear&&!g.clear){
      g.clear=true
      g.drop=m.drop
      const claimed=isBossLevel(g.run.stage)&&!m.drop
      g.objects.clear(claimed?g.item:m.drop,g.run.mods)
      if(claimed||m.drop)g.landChest()
      if(claimed)g.claimChest()
      message('Arena oczyszczona!')
    }else if(g.drop&&!m.drop){
      g.drop=null
      g.claimChest()
    }
    this.hud()
  }
  move(unit,p){
    if(unit.pose.shot!==p.shot&&p.shot>0)sfx('fire',p.weapon,Math.max(1,this.g.pos.distanceTo(unit.pos)))
    unit.pose=p
    unit.pos.set(p.x,p.y,p.z)
    unit.feet=p.feet
  }
  attack(rays,knife=false){
    this.room.send({type:'attack',stage:this.g.run.stage,pose:pose(this.g),knife,rays},0)
    return []
  }
  hitTest(unit,{rays,knife}){
    const {g}=this
    const item=g.run.inventory.find(i=>i.id===unit.pose.weapon)
    const w=weaponStats(g.run,item)
    if(!Array.isArray(rays)||rays.length!==(knife?1:w.pellets)||!rays.every(vec))return
    const key=knife?'knifeAt':'fireAt',now=performance.now()
    if(now<unit[key])return
    unit[key]=now+(knife?.78:w.interval)*800
    const hits=[],ray=new Ray(unit.pos.clone()),point=new Vector3()
    for(const a of rays){
      ray.direction.fromArray(a)
      if(Math.abs(ray.direction.lengthSq()-1)>.01)continue
      ray.direction.normalize()
      if(knife){
        hits.push(...g.enemies.melee(unit.pos,ray.direction,2.35,Math.round(56*g.run.damage)))
        break
      }
      let limit=125
      for(const box of g.walls){
        if(ray.intersectBox(box,point))limit=Math.min(limit,ray.origin.distanceTo(point))
      }
      const lucky=Math.random()<g.run.crit
      const h=g.enemies.shoot(unit.pos,ray.direction,limit,w.damage*(lucky?2:1),g.run.weakBonus)
      if(h)hits.push({...h,headshot:h.headshot||lucky})
      ray.at(h?.distance??limit,point)
      g.traces.shot(unit.pos,point,w.id,!!h,unit.pos)
      this.trace(unit.id,unit.pos,point,w.id,!!h)
    }
    if(hits.length)this.room.send({type:'hit',hits:hits.map(h=>[h.enemy.id,h.damage,h.killed,!!h.headshot])},unit.id)
  }
  receive(id,m){
    const {g}=this
    if(!this.guest){
      const unit=this.others.find(p=>p.id===id)
      if(!unit||m.stage!==g.run.stage)return
      if(m.type==='ready'&&this.loading){
        unit.ready=true
        if(this.others.every(p=>p.ready))this.ready()
        return
      }
      if(this.loading||this.paused||unit.run.hp<=0||!validPose(m.pose,g))return
      this.move(unit,m.pose)
      if(m.type==='attack'&&!g.clear)this.hitTest(unit,m)
      return
    }
    switch(m.type){
      case 'begin':this.load(m);break
      case 'pause':
        this.waiting=typeof m.reason==='string'?m.reason.slice(0,55):''
        this.hud()
        break
      case 'frame':this.frame(m);break
      case 'hit':
        if(!Array.isArray(m.hits)||!m.hits.length||m.hits.length>16)return
        for(const [id,amount,,critical] of m.hits){
          const enemy=g.enemies.list.find(e=>e.id===id)
          if(enemy&&Number.isFinite(amount))damageText(enemy,{amount,critical})
        }
        pulse(m.hits.some(h=>h[2]),m.hits.some(h=>h[3]))
        sfx(m.hits.some(h=>h[3])?'crit':'hit')
        break
      case 'gear':{
        if(!validRun(m.run)||m.run.stage!==g.run.stage||m.run.inventory.length<g.run.inventory.length)return
        const {hp,active,inventory,capacity}=g.run
        const changed=m.run.inventory.length!==inventory.length
        if(m.run.capacity===capacity){
          for(let i=0;i<inventory.length;i++)m.run.inventory[i].ammo=inventory[i].ammo
        }
        g.run={...m.run,hp}
        g.slash=0
        g.equip(changed?m.run.active:active)
        message(changed?'Nowa broń • '+g.gun.name:'Drużyna gotowa')
        break
      }
    }
  }
}
