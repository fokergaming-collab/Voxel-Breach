import {Ray,Vector3 as V} from 'three'
import {classFor,active,cooldown} from './classes.js'
import {pivotHeight,firingLine} from './sentry.js'

function clearShot(g,p,q){
  const ray=new Ray(p,q.clone().sub(p).normalize()),hit=new V()
  const distance=p.distanceToSquared(q)
  return !g.walls.some(box=>ray.intersectBox(box,hit)&&p.distanceToSquared(hit)<distance-.001)
}

// Sweep the whole player's footprint, so a blink cannot cross a thin wall.
export function destination(g,unit,limit){
  const {x,z}=unit.pos,yaw=unit===g?g.yaw:unit.pose.yaw
  const feet=unit===g?g.motion.feet:unit.feet,b=g.arena.bounds
  const p=new V(x,feet,z),dx=-Math.sin(yaw)*.2,dz=-Math.cos(yaw)*.2
  for(let i=0;i<Math.round(limit*5);i++){
    const u=p.x+dx,v=p.z+dz
    if(u<b.minX+.36||u>b.maxX-.36||v<b.minZ+.36||v>b.maxZ-.36)break
    if(g.walls.some(box=>feet<box.max.y-.001&&feet+1.86>box.min.y&&u>box.min.x-.36&&u<box.max.x+.36&&v>box.min.z-.36&&v<box.max.z+.36))break
    p.x=u
    p.z=v
  }
  return p
}
function riftCenter(g,unit){
  const {yaw,pitch}=unit===g?g:unit.pose
  const dir=new V(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))
  const p=unit.pos,ray=new Ray(p,dir),hit=new V(),b=g.arena.bounds
  let d=dir.y<0?Math.min(24,(.25-p.y)/dir.y):24
  for(const box of g.walls)if(ray.intersectBox(box,hit))d=Math.min(d,p.distanceTo(hit))
  for(const e of g.enemies.list){
    hit.copy(e.position).y+=e.aimHeight
    const t=hit.clone().sub(p).dot(dir)
    if(t>0&&t<d&&ray.distanceToPoint(hit)<e.radius+.9)d=t
  }
  const q=ray.at(Math.max(0,d-.25),new V())
  q.x=Math.max(b.minX,Math.min(q.x,b.maxX))
  q.z=Math.max(b.minZ,Math.min(q.z,b.maxZ))
  q.y=Math.max(.65,Math.min(q.y,2.4))
  return q
}
export function cast(g,unit=g){
  const r=unit.run,a=r.ability,c=classFor(r.classId)
  if(!a||a.cd>0||r.hp<=0||g.clear||g.transition||g.opening||g.coop?.waiting)return false
  let point=destination(g,unit,c.id==='ghost'?10:c.id==='engineer'?1.65:0)
  if(c.id==='ghost'){
    if(Math.hypot(unit.pos.x-point.x,unit.pos.z-point.z)<.5)return false
    unit.pos.x=point.x
    unit.pos.z=point.z
    if(unit!==g)Object.assign(unit.pose,{x:point.x,z:point.z})
  }
  if(c.id==='rift')point=riftCenter(g,unit)
  if(c.id==='medic'||c.id==='engineer'){
    const feet=point.y
    point.y=0
    for(const box of g.walls)if(box.min.y<=feet&&point.x>=box.min.x&&point.x<=box.max.x&&point.z>=box.min.z&&point.z<=box.max.z)point.y=Math.max(point.y,box.max.y)
  }
  Object.assign(a,{cd:cooldown(r,c),left:c.duration,tick:0,point:point.toArray(),yaw:unit===g?g.yaw:unit.pose.yaw})
  if(c.id==='engineer')Object.assign(a,{pitch:0,range:22,volley:0,firedAt:0})
  return true
}
function sentry(g,unit,p,a){
  p.y+=pivotHeight
  let best=22,target,aim,from
  const q=new V()
  for(const e of g.enemies.list){
    q.copy(e.position).y+=e.aimHeight
    const d=p.distanceTo(q)
    if(d>=best||!clearShot(g,p,q))continue
    const shot={point:a.point,range:d,volley:(a.volley??0)+1,firedAt:a.left,
      yaw:Math.atan2(p.x-q.x,p.z-q.z),pitch:Math.atan2(q.y-p.y,Math.hypot(p.x-q.x,p.z-q.z))}
    const {mount,muzzle}=firingLine(shot)
    if(!clearShot(g,p,mount)||!clearShot(g,mount,q))continue
    best=d
    target=e
    aim=shot
    from=muzzle
  }
  if(!target)return
  q.copy(target.position).y+=target.aimHeight
  Object.assign(a,aim)
  const hit=g.enemies.injure(target,from,q,Math.round((27+unit.run.stage*.85)*unit.run.damage),false,unit.run)
  g.reportHits(unit.id??0,[hit])
}
function vortex(g,unit,p,dt,pulse){
  const hits=[],q=new V(),r=unit.run
  for(const e of [...g.enemies.list]){
    q.copy(e.position).y+=e.aimHeight
    const d=q.distanceTo(p)
    if(d>8||!clearShot(g,p,q))continue
    if(!e.boss&&!e.dash&&!(e.charge&&e.attack==='dash')&&d>.25){
      const k=Math.min(1,dt*8/d)*(e.elite?.38:1)
      g.enemies.nudge(e,(p.x-q.x)*k,(p.z-q.z)*k)
    }
    if(pulse)hits.push(g.enemies.injure(e,p,q,Math.round((16+r.stage*.56)*r.damage),false,r))
  }
  if(hits.length)g.reportHits(unit.id??0,hits)
}
export function tickAbilities(g,dt,heal){
  const units=g.coop?[g,...g.coop.others]:[g]
  for(const unit of units){
    const r=unit.run,a=r.ability
    if(!a)continue
    a.cd=Math.max(0,a.cd-dt)
    if(r.hp<=0)a.left=0
    if(unit!==g)unit.stealth=active(r,'assassin')&&a.left>dt
    if(a.left<=0)continue
    const step=Math.min(a.left,dt)
    a.left=Math.max(0,a.left-dt)
    if(g.coop?.guest)continue
    a.tick-=step
    const pulse=a.tick<-.00001
    if(pulse)a.tick+=r.classId==='engineer'?.28:r.classId==='medic'?1:.5
    if(active(r,'medic')&&pulse){
      const p=new V().fromArray(a.point)
      for(const player of units){
        const ally=player.run
        if(ally.hp<=0||ally.hp>=ally.maxHp||Math.hypot(player.pos.x-p.x,player.pos.z-p.z)>5)continue
        const n=Math.min(4,ally.maxHp-ally.hp)
        ally.hp+=n
        if(player===g)heal(n)
      }
    }else if(r.classId==='engineer'&&pulse)sentry(g,unit,new V().fromArray(a.point),a)
    else if(r.classId==='rift')vortex(g,unit,new V().fromArray(a.point),step,pulse)
  }
  g.classEffects?.update(units)
}
