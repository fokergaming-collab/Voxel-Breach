import {bonus} from './skills.js'
import * as T from 'three'

const {clamp,smoothstep}=T.MathUtils
const tau=2*Math.PI

export function healthChance(run,enemy){
  return (enemy.boss?.8:enemy.elite?.5:.16)+bonus(run,'regen')/100
}

// All pickups in this arena share the same bevels, lighting and particles.
export function healthDrops(world,bounds,walls,run,onPickup){
  const items=[]
  let serial=0
  const outline=new T.Shape()
  const corners=[[-1,3],[1,3],[1,1],[3,1],[3,-1],[1,-1],[1,-3],[-1,-3],[-1,-1],[-3,-1],[-3,1],[-1,1]]
  for(const [i,[x,y]] of corners.entries())outline[i?'lineTo':'moveTo'](x*.072,y*.072)
  outline.closePath()
  const cross=new T.ExtrudeGeometry(outline,{depth:.077,bevelSize:.014,bevelThickness:.016,bevelSegments:1}).center()
  const cube=new T.BoxGeometry()
  const ring=new T.RingGeometry(.27,.294,24)
  const glow=new T.PlaneGeometry(1.38,1.38)
  const mint=new T.MeshBasicMaterial({color:0x9bffbe})
  const green=new T.MeshBasicMaterial({color:0x12f469})
  const edge=new T.MeshBasicMaterial({color:0x046333})
  const halo=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;void main(){float a=max(0.,1.-length(v)*2.);gl_FragColor=vec4(.04,1.,.32,a*a*.8);}'
  })
  const ray=new T.Ray(),hit=new T.Vector3(),eye=new T.Vector3()
  function visible(a,b){
    ray.origin.copy(a)
    ray.direction.subVectors(b,a).normalize()
    const d=a.distanceToSquared(b)
    return !walls.some(box=>ray.intersectBox(box,hit)&&hit.distanceToSquared(a)<d)
  }
  function spawn(enemy,roll=Math.random(),killer=run){
    if(roll>=healthChance(killer,enemy))return
    const from=enemy.position.clone()
    from.y+=Math.min(enemy.aimHeight,1.6)
    const to=from.clone(),phase=Math.random()*tau
    for(let i=0;i<9;i++){
      const radius=i===8?0:.84
      to.set(clamp(from.x+Math.sin(phase+i*2.4)*radius,bounds.minX+.45,bounds.maxX-.45),
        .56,clamp(from.z+Math.cos(phase+i*2.4)*radius,bounds.minZ+.45,bounds.maxZ-.45))
      if(visible(from,to)&&walls.every(box=>box.distanceToPoint(to)>.28))break
    }
    add(++serial,from,to,phase)
  }
  function add(id,from,to,phase){
    const group=new T.Group(),face=new T.Group()
    const base=new T.Mesh(cross,[green,edge]),inlay=new T.Mesh(cross,mint)
    inlay.position.z=.042
    inlay.scale.set(.74,.74,.36)
    face.add(base,inlay,new T.Mesh(glow,halo))
    const pool=new T.Mesh(glow,halo),rim=new T.Mesh(ring,green)
    rim.rotation.x=pool.rotation.x=-Math.PI/2
    pool.position.y=.044
    rim.position.y=.05
    group.add(face,pool,rim)
    const sparks=Array.from({length:7},(_,i)=>{
      const m=new T.Mesh(cube,i%2?mint:green)
      group.add(m)
      return m
    })
    world.add(group)
    group.position.copy(from)
    group.scale.setScalar(.01)
    const item={id,from,to,phase,group,face,rim,pool,sparks,time:0,taken:0}
    items.push(item)
    return item
  }
  // Keep the drop ID across saves and network frames. Once collected, it
  // remains in the list for the burst only and can never heal a second time.
  function snapshot(){
    return items.map(({id,from,to,phase,time,taken})=>[id,from.toArray(),to.toArray(),phase,time,taken])
  }
  function applyFrame(data){
    if(!Array.isArray(data)||data.length>64)return
    const missing=new Set(items)
    for(const entry of data){
      if(!Array.isArray(entry))continue
      const [id,from,to,phase,time,taken]=entry
      if(!Number.isSafeInteger(id)||!Array.isArray(from)||!Array.isArray(to)||
        from.length!==3||to.length!==3||!from.every(Number.isFinite)||!to.every(Number.isFinite)||
        !Number.isFinite(phase+time+taken))continue
      serial=Math.max(id,serial)
      const item=items.find(p=>p.id===id)??add(id,new T.Vector3().fromArray(from),new T.Vector3().fromArray(to),phase)
      missing.delete(item)
      item.from.fromArray(from)
      item.to.fromArray(to)
      item.phase=phase
      item.time=time
      item.taken=taken
    }
    for(const item of missing){
      item.group.removeFromParent()
      items.splice(items.indexOf(item),1)
    }
  }
  function take(p,pos,height,recipient){
    const {to}=p
    const reach=1.36*(1+bonus(recipient,'magnet')/100)
    if(recipient.hp<=0||recipient.hp>=recipient.maxHp||height>=1.32||
      Math.hypot(pos.x-to.x,pos.z-to.z)>=reach||!visible(eye.set(pos.x,.56,pos.z),to))return false
    const amount=(recipient.classId==='medic'?8:5)+bonus(recipient,'boost')+
      (recipient.hp<recipient.maxHp/2?recipient.skills?.stim||0:0)
    const gain=Math.min(amount,recipient.maxHp-recipient.hp)
    recipient.hp+=gain
    p.taken=.001
    if(recipient===run)onPickup(gain)
    return true
  }
  function update(dt,player,feet,others=[]){
    for(let i=items.length-1;i>=0;i--){
      const p=items[i],{from,to,phase,group,face,rim,pool,sparks}=p
      const t=p.time+=dt,u=Math.min(1,t/.53)
      group.scale.setScalar(1)
      group.position.lerpVectors(from,to,u)
      const y=group.position.y+3.45*u*(1-u)+.065*Math.sin(t*3.4+phase)
      group.position.y=0
      face.position.y=y
      face.rotation.y=Math.atan2(player.x-group.position.x,player.z-group.position.z)+.37*Math.sin(t*3+phase)+tau*(1-u)
      face.scale.setScalar(.22+.78*smoothstep(u,0,.4))
      const pulse=1+.09*Math.sin(t*4+phase)
      if(!p.taken&&u===1&&!take(p,player,feet,run)){
        for(const other of others)if(take(p,other.pos,other.feet,other.run))break
      }
      const burst=p.taken?smoothstep(p.taken+=dt,0,.39):0
      if(burst>=1){
        group.removeFromParent()
        items.splice(i,1)
        continue
      }
      face.position.y+=burst*.85
      face.scale.multiplyScalar(1-burst)
      rim.scale.setScalar(pulse*u*(1+burst*2.6))
      rim.visible=burst<.6
      pool.scale.setScalar(u*(1-burst))
      sparks.forEach((s,j)=>{
        const a=t*1.65+j*tau/7, life=(j*.618+t*1.12)%1
        const r=.31+.55*burst
        s.position.set(Math.sin(a)*r,y-.38+.78*life+burst*.8,Math.cos(a)*r)
        s.rotation.set(a,t,a)
        s.scale.setScalar((.032+.025*burst)*Math.sin(life*Math.PI)*(1-burst))
      })
    }
  }
  return {items,spawn,update,snapshot,restore:applyFrame,applyFrame,dispose(){
    for(const p of items)p.group.removeFromParent()
    items.length=0
    for(const res of [cross,cube,ring,glow,mint,green,edge,halo])res.dispose()
  }}
}
