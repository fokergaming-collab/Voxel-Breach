import * as T from 'three'
import {classFor} from './classes.js'

export function classEffects(g){
  const effects=new Map(),assets=new Set()
  function keep(res){assets.add(res);return res}
  let cube
  function build(c,local){
    const root=new T.Group(),head=new T.Group(),particles=[]
    g.world.add(root)
    root.add(head)
    const glow=keep(new T.MeshBasicMaterial({color:c.color}))
    const haze=keep(new T.MeshBasicMaterial({color:c.color,transparent:true,opacity:.22,depthWrite:false,side:T.DoubleSide}))
    function mesh(parent,geo,mat,x,y,z){
      const o=new T.Mesh(geo,mat)
      parent.add(o)
      o.position.set(x,y,z)
      return o
    }
    function box(parent,mat,x,y,z,w,h,d){
      cube??=keep(new T.BoxGeometry())
      const o=mesh(parent,cube,mat,x,y,z)
      o.scale.set(w,h,d)
      return o
    }
    function ring(r,y,w,mat=glow){
      const o=mesh(root,keep(new T.RingGeometry(r-w,r,40)),mat,0,y,0)
      o.rotation.x=-Math.PI/2
      return o
    }
    const id=c.id
    if(id==='engineer'){
      const steel=keep(new T.MeshLambertMaterial({color:0x344055}))
      const trim=keep(new T.MeshLambertMaterial({color:0xf8a124}))
      ring(.57,.03,.045)
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2
        box(root,steel,.31*Math.cos(a),.18,.31*Math.sin(a),.18,.48,.18).rotation.z=i%2?0:Math.cos(a)*.52
      }
      box(root,trim,0,.4,0,.6,.16,.6)
      box(root,steel,0,.62,0,.28,.45,.28)
      box(head,steel,0,.94,0,.64,.41,.61)
      box(head,trim,0,1.15,0,.72,.14,.67)
      box(head,glow,0,1.04,-.32,.21,.08,.05)
      for(const x of [-.24,.24]){
        box(head,steel,x,.94,-.49,.14,.16,.67)
        box(head,glow,x,.94,-.82,.15,.15,.04)
        box(head,trim,x*1.42,.96,.04,.12,.28,.38)
      }
    }else if(id==='medic'){
      ring(5,.04,.08)
      ring(5,.025,5,haze)
      ring(.65,.05,.1)
      box(head,glow,0,.7,0,.17,.57,.17)
      box(head,glow,0,.7,0,.57,.17,.17)
      box(head,glow,0,.7,0,.17,.17,.57)
    }else if(id==='rift'){
      mesh(root,keep(new T.IcosahedronGeometry(.57,1)),keep(new T.MeshBasicMaterial({color:0x180827})),0,0,0)
      for(let i=0;i<3;i++){
        const o=ring(.8+.34*i,0,.09,i===1?haze:glow)
        o.rotation.set(.55+i*.8,.4,i)
      }
    }else if(id==='titan'&&!local){
      const geo=keep(new T.IcosahedronGeometry(1.19,1))
      mesh(root,geo,haze,0,1,0)
      mesh(root,geo,keep(new T.MeshBasicMaterial({wireframe:true,color:c.color,transparent:true,opacity:.44})),0,1,0)
    }else ring(.68,.045,.055)
    if(id!=='engineer')for(let i=0;i<18;i++)particles.push(box(root,glow,0,0,0,.05,.05,.05))
    return {root,head,particles,id}
  }
  function update(units){
    for(const [unit,fx] of effects)if(!units.includes(unit)||unit.run.ability?.left<=0)fx.root.visible=false
    for(const unit of units){
      const r=unit.run,a=r.ability
      if(!a?.left)continue
      const c=classFor(r.classId),t=c.duration-a.left,id=c.id
      if(effects.get(unit)?.id!==id){
        effects.get(unit)?.root.removeFromParent()
        effects.set(unit,build(c,unit===g))
      }
      const {root,head,particles}=effects.get(unit)
      root.visible=true
      if(['medic','engineer','rift'].includes(id))root.position.fromArray(a.point)
      else root.position.set(unit.pos.x,unit===g?g.motion.feet:unit.feet,unit.pos.z)
      head.rotation.y=id==='engineer'?a.yaw:2*t
      if(id==='rift')root.rotation.y=t*2
      const scale=Math.min(1,.3+t*6,a.left*8)
      root.scale.setScalar(scale)
      particles.forEach((o,i)=>{
        const u=(i*.618+t*(id==='medic'?.52:1.28))%1
        const angle=i*2.39+t,radius=id==='rift'?5*(1-u):id==='medic'?4.8:.95
        const y=id==='rift'?Math.sin(i*9)*u:1.9*u
        o.position.set(radius*Math.sin(angle),y,radius*Math.cos(angle))
        o.rotation.set(angle,u*6,angle)
        o.scale.setScalar(Math.sin(Math.PI*u)*(id==='rift'?.17:.065))
      })
    }
  }
  return {update,dispose(){
    for(const fx of effects.values())fx.root.removeFromParent()
    for(const asset of assets)asset.dispose()
  }}
}
