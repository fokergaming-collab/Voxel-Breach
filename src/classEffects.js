import * as T from 'three'
import {classFor} from './classes.js'
import {sentryModel} from './sentry.js'

const tau=Math.PI*2
export function classEffects(g){
  const effects=new Map(),assets=new Set()
  function keep(res){assets.add(res);return res}
  let cube
  function build(c,local){
    const root=new T.Group(),id=c.id
    root.name=c.skill
    g.world.add(root)
    const glow=keep(new T.MeshBasicMaterial({color:c.color,side:T.DoubleSide}))
    const haze=keep(new T.MeshBasicMaterial({color:c.color,transparent:true,opacity:.18,depthWrite:false,side:T.DoubleSide}))
    function mesh(geo,mat,y=0){
      const o=new T.Mesh(keep(geo),mat)
      root.add(o)
      o.position.y=y
      return o
    }
    function ring(r,y,w,mat=glow){
      const o=mesh(new T.RingGeometry(r-w,r,48),mat,y)
      o.rotation.x=-Math.PI/2
      return o
    }
    if(id==='engineer'){
      const aim=sentryModel(root,keep)
      ring(.737,.029,.022)
      ring(.739,.022,.738,haze)
      return {root,id,animate:(t,a)=>aim(g,a)}
    }
    // One dynamic batch for each ability, including all the fragments,
    // rotating runes and healing crosses. The perimeter is independent.
    cube??=keep(new T.BoxGeometry())
    const motes=keep(new T.InstancedMesh(cube,keep(new T.MeshBasicMaterial()),168))
    motes.instanceMatrix.setUsage(T.DynamicDrawUsage)
    motes.boundingSphere=new T.Sphere(new T.Vector3(),9)
    root.add(motes)
    const transform=new T.Object3D(),color=new T.Color()
    const block=(tint,x,y,z,w,h,d,yaw=0,roll=0,pitch=0)=>{
      transform.position.set(x,y,z)
      transform.rotation.set(pitch,yaw,roll,'YXZ')
      transform.scale.set(w,h,d)
      transform.updateMatrix()
      motes.setMatrixAt(motes.count,transform.matrix)
      motes.setColorAt(motes.count++,color.set(tint))
    }
    const white=0xedffff
    let pulse,sphere,orbits
    if(id==='medic'){
      ring(5,.04,.055)
      ring(4.84,.041,.016)
      ring(5,.025,5,haze)
      ring(.65,.05,.058)
      pulse=ring(1,.044,.024)
      haze.opacity=.12
    }else if(id==='rift'){
      sphere=mesh(new T.IcosahedronGeometry(.485,1),keep(new T.MeshBasicMaterial({color:0x100420})))
      orbits=[ring(.592,0,.053),ring(.69,0,.11,haze),ring(.96,0,.024)]
      haze.opacity=.44
    }else if(id==='titan'){
      // Only show the outside of the dome so it never tints the owner's view.
      haze.side=T.FrontSide
      if(!local){
        const geo=new T.IcosahedronGeometry(1.19,1)
        mesh(geo,haze,1)
        mesh(geo,keep(new T.MeshBasicMaterial({wireframe:true,color:c.color,transparent:true,opacity:.32,depthWrite:false})),1)
      }
      pulse=ring(.69,.045,.032)
    }else pulse=ring(.68,.045,.041,id==='assassin'?haze:glow)
    function animate(t,a){
      root.scale.setScalar(Math.min(1,.3+t*6,a.left*8))
      motes.count=0
      if(id==='medic'){
        const y=.79+.08*Math.sin(t*4)
        pulse.scale.setScalar(.68+4.32*(t%1))
        block(c.color,0,y,0,.181,.688,.18,t)
        block(c.color,0,y,0,.688,.181,.18,t)
        block(white,0,y,0,.104,.612,.192,t)
        block(white,0,y,0,.612,.104,.192,t)
        for(let i=0;i<24;i++){
          const theta=i*tau/24+t*.42
          block(i%3?c.color:white,Math.sin(theta)*.514,.067,Math.cos(theta)*.514,.09,.062,.105,theta)
          const u=(i*.618+t*.66)%1,rad=4.2+.49*Math.sin(i*9)
          const x=Math.sin(theta)*rad,z=Math.cos(theta)*rad,k=.066*Math.sin(u*Math.PI)
          block(c.color,x,1.53*u,z,k,k*3,k,theta)
          block(white,x,1.53*u,z,k*3,k,k,theta)
        }
      }else if(id==='rift'){
        const phase=1+.088*Math.sin(t*4*Math.PI)
        sphere.scale.setScalar(phase)
        orbits.forEach((o,i)=>{
          o.rotation.set(.7+i*.82,t+i,t*1.36+i)
          o.scale.setScalar(phase)
        })
        for(let i=0;i<84;i++){
          const u=(i*.618+t*.65)%1,r=.6+4.44*(1-u)**1.85
          const a=t*3+i%3*tau/3+u*5.7
          const size=(.07+.075*(i%3))*Math.sin(u*Math.PI)
          const y=Math.sin(a*1.6+i%3)*(.29+.8*(1-u))
          block(i%5?i%2?c.color:0x7d45ed:white,Math.sin(a)*r,y,Math.cos(a)*r,size*1.7,size*.5,size,a,u*4)
        }
      }else if(id==='titan'){
        for(let i=0;i<12;i++){
          const theta=i*tau/12+t*.98,y=.24+.076*Math.sin(theta*3)
          const r=.97
          for(let j=0;j<3;j++){
            block(j===1?white:c.color,r*Math.sin(theta),y+j*.105,r*Math.cos(theta),.125+j*.072,.062,.033,theta)
          }
          if(!local)block(c.color,r*Math.sin(theta),1.74-y,r*Math.cos(theta),.19,.049,.043,theta)
        }
      }else if(id==='ghost'){
        const k=t/c.duration
        pulse.scale.setScalar(.6+k*2.7)
        for(let i=0;i<44;i++){
          const theta=i*2.39,r=.72+.3*Math.sin(i)
          const z=(1-k)*(1+i%9)*.95
          const x=r*Math.cos(theta),thickness=.027*(1-k)
          block(i%3?c.color:white,x*Math.cos(a.yaw)+z*Math.sin(a.yaw),.95+r*Math.sin(theta),
            z*Math.cos(a.yaw)-x*Math.sin(a.yaw),thickness,thickness,.82*(1-k),a.yaw)
        }
      }else if(id==='berserker'){
        for(let i=0;i<43;i++){
          const u=(i*.618+t*1.69)%1,theta=i*2.39+.65*t
          const r=.7+.21*u,size=.068*Math.sin(Math.PI*u)
          block(u>.66?0xff4031:u>.34?0xff9426:0xffdf71,
            Math.sin(theta)*r,u*(local?.88:1.9),Math.cos(theta)*r,size,size*3,size,theta,-.23)
        }
      }else{
        for(let i=0;i<22;i++){
          const theta=i*2.39+t*2.86,u=(i*.618+t*.95)%1,r=.71+.23*u
          block(i%4?c.color:0x9622aa,Math.sin(theta)*r,u*(local?.72:1.53),Math.cos(theta)*r,
            .13*Math.sin(u*Math.PI),.025,.035,theta,.43)
        }
      }
      motes.instanceMatrix.needsUpdate=true
      motes.instanceColor.needsUpdate=true
    }
    return {root,id,animate}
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
      const {root,animate}=effects.get(unit)
      root.visible=true
      if(['medic','engineer','rift'].includes(id))root.position.fromArray(a.point)
      else root.position.set(unit.pos.x,unit===g?g.motion.feet:unit.feet,unit.pos.z)
      animate(t,a)
    }
  }
  return {update,dispose(){
    for(const fx of effects.values())fx.root.removeFromParent()
    for(const asset of assets)asset.dispose()
  }}
}
