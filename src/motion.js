import {MathUtils} from 'three'

const {damp,clamp}=MathUtils
const RADIUS=.36, EYE=1.65, HEIGHT=1.86, GRAVITY=24
const STEP=.28
export const SLIDE_DURATION=.64
export const SLIDE_RECOVERY=3.25

// Collect relative deltas only while the canvas has the pointer. Reject warps
// (window re-centering, focus or lock changes) before summing a frame.
export class MouseLook {
  constructor(){this.reset()}
  reset(){
    this.dx=this.dy=0
    this.lockedAt=-Infinity
  }
  acquired(time){
    this.reset()
    this.lockedAt=time
  }
  add(dx,dy,time){
    if(time-this.lockedAt<35||!Number.isFinite(dx+dy))return
    const magnitude=Math.hypot(dx,dy)
    if(magnitude>460)return
    const factor=Math.min(1,175/(magnitude||1))
    this.dx+=dx*factor
    this.dy+=dy*factor
  }
  apply(game,dt){
    const {dx,dy}=this
    this.dx=this.dy=0
    if(!dx&&!dy)return
    const maxTurn=clamp(dt*18,.18,.72)
    game.look(dx,dy,maxTurn)
  }
}

export function movement(){
  return {feet:0,vy:0,grounded:true,eye:EYE,slide:0,cd:0,dx:0,dz:0,tilt:0,land:0,stride:0,
    crouch:0,speed:0,bloom:0,stairOffset:0,onStairs:false}
}
function above(p,b){
  return p.x>b.min.x-RADIUS&&p.x<b.max.x+RADIUS&&p.z>b.min.z-RADIUS&&p.z<b.max.z+RADIUS
}
function ascend(m,height){
  m.stairOffset=clamp((m.stairOffset||0)+m.feet-height,-.3,.3)
  m.feet=height
}
function translate(g,dx,dz){
  const p=g.pos,b=g.arena.bounds,m=g.motion
  for(const [a,diff] of [['x',dx],['z',dz]]){
    if(!diff)continue
    const old=p[a]
    p[a]+=diff
    let up=m.feet
    for(const box of g.walls){
      if(m.feet>=box.max.y-.001||m.feet+HEIGHT<=box.min.y+.001||!above(p,box))continue
      if(m.grounded&&box.source?.part==='stair'&&box.max.y-m.feet<=STEP){
        up=Math.max(up,box.max.y)
        continue
      }
      p[a]=diff>0?box.min[a]-RADIUS:box.max[a]+RADIUS
    }
    if(up>m.feet){
      // Do not step up sideways into an overhang, or climb a tread which
      // was left behind after the player was pushed back from a corner.
      if(g.walls.some(b=>b.min.y>=m.feet+HEIGHT-.001&&b.min.y<up+HEIGHT&&above(p,b)))p[a]=old
      else if(g.walls.some(b=>b.max.y===up&&above(p,b)))ascend(m,up)
    }
  }
  p.x=clamp(p.x,b.minX+RADIUS,b.maxX-RADIUS)
  p.z=clamp(p.z,b.minZ+RADIUS,b.maxZ-RADIUS)
}
export function movePlayer(g,dt,input,sound){
  const m=g.motion,r=g.run,p=g.pos
  const gravity=g.arenaEvent==='gravity'?GRAVITY/4:GRAVITY
  const down=code=>Number(input.keys.has(code))
  const x=down('KeyD')-down('KeyA')+input.x
  const z=down('KeyS')-down('KeyW')+input.z
  const amount=Math.hypot(x,z)
  const cos=Math.cos(g.yaw),sin=Math.sin(g.yaw)
  const dx=(cos*x+sin*z)/Math.max(1,amount),dz=(-sin*x+cos*z)/Math.max(1,amount)
  m.cd=Math.max(0,m.cd-dt)
  if(input.slide&&m.grounded&&m.cd===0){
    m.slide=SLIDE_DURATION
    m.cd=SLIDE_RECOVERY*r.slideRecovery
    const inv=1/Math.max(.001,Math.hypot(dx,dz))
    m.dx=amount>.05?dx*inv:-sin
    m.dz=amount>.05?dz*inv:-cos
    sound('slide')
  }
  if(input.jump&&m.grounded){
    m.slide=0
    m.vy=Math.sqrt(2*GRAVITY*r.jumpHeight)
    m.grounded=false
    sound('jump')
  }
  input.slide=input.jump=false
  const walking=amount>.02
  const crouching=(down('KeyX')||input.crouch)&&m.grounded&&!m.slide
  g.sprinting=!!(walking&&!crouching&&!m.slide&&!input.aim&&!input.fire&&!input.tap&&
    (down('ShiftLeft')||down('ShiftRight')||Math.hypot(input.x,input.z)>.92))
  const speed=(g.sprinting?8.8*r.sprint:input.aim?3.5*(1+(r.skills?.strafe||0)/100):5.9)*r.speed*(r.classId==='ghost'?1.12:1)*(crouching ? .44*(1+(r.skills?.crouch||0)/100) : 1)
  // Small substeps prevent tunnelling past corners and low cover.
  const steps=Math.max(1,Math.ceil(dt*100)), step=dt/steps
  const oldX=p.x,oldZ=p.z
  let surface,indoors,ceiling
  for(let i=0;i<steps;i++){
    if(m.slide>0){
      const v=(6.2+11.8*m.slide/SLIDE_DURATION)*r.speed*(1+(r.skills?.glide||0)/100)
      translate(g,m.dx*v*step,m.dz*v*step)
      m.slide=Math.max(0,m.slide-step)
    }else translate(g,dx*speed*step,dz*speed*step)
    let ground=0
    ceiling=Infinity
    surface=null
    indoors=false
    for(const box of g.walls){
      if(!above(p,box))continue
      if(m.feet>=box.max.y-.001&&ground<box.max.y){
        ground=box.max.y
        surface=box.source?.part
      }else if(box.min.y>=m.feet+HEIGHT-.001){
        ceiling=Math.min(ceiling,box.min.y-HEIGHT)
        if(box.source?.part==='roof')indoors=true
      }
    }
    if(m.grounded&&m.onStairs&&m.feet>ground&&m.feet-ground<=STEP)ascend(m,ground)
    m.onStairs=surface==='stair'||surface==='landing'
    m.feet+=m.vy*step-.5*gravity*step**2
    m.vy-=gravity*step
    if(m.feet>ceiling){
      m.feet=ceiling
      m.vy=Math.min(0,m.vy)
      m.stairOffset=0
    }
    if(m.feet<=ground){
      if(!m.grounded&&m.vy<-4){
        m.land=.07*clamp(-m.vy/8.6,.5,1.3)
        sound('land')
        if(surface==='roof'||m.onStairs)sound('deckBoot')
      }
      m.feet=ground
      m.vy=0
      m.grounded=true
    }else m.grounded=false
  }
  const travelled=Math.hypot(p.x-oldX,p.z-oldZ)
  // Measure actual movement, so pushing against cover never spoils accuracy.
  const velocity=dt>0?travelled/dt:0
  m.speed=damp(m.speed,velocity,velocity>m.speed?22:12,dt)
  m.bloom=damp(m.bloom,0,3.25,dt)
  m.crouch=damp(m.crouch,crouching?1:0,16,dt)
  g.moving=m.grounded&&!m.slide&&travelled>.0001
  // Integrate the actual stride, including partial stick input and wall sliding.
  if(g.moving){
    m.stride-=travelled
    if(m.stride<=0){
      sound('step',g.sprinting?'sprint':'walk')
      if(m.onStairs)sound('stairBoot')
      else if(surface==='roof')sound('deckBoot')
      else if(indoors)sound('hallBoot')
      m.stride+=g.sprinting?2.36:input.aim?1.77:2.16
    }
  }else m.stride=0
  m.tilt=damp(m.tilt,m.slide>0?1:0,18,dt)
  m.land=damp(m.land,0,13,dt)
  m.stairOffset=damp(m.stairOffset||0,0,20,dt)
  // The head bob eases down after a step. Keep it below any ceiling even
  // when a jump follows immediately after descending the final tread.
  m.stairOffset=Math.min(m.stairOffset,Math.max(0,ceiling-m.feet))
  // Keep the eye within the same standing/sliding bounds as network poses.
  m.eye=clamp(EYE-.82*m.tilt-.6*m.crouch*(1-m.tilt)-(g.prefs.shake?m.land:0)+m.stairOffset,.62,1.78)
  p.y=m.feet+m.eye
}
