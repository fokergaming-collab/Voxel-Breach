import * as T from 'three'
import {arsenalById} from './arsenal.js'
import {createImpacts} from './impacts.js'

// Tracer tint, width at the muzzle, exposure time in seconds.
const loads={
  pistol:   [0xffaa49,.007,.112],
  smg:      [0xff8640,.005,.079],
  shotgun:  [0xff9833,.003,.091],
  rifle:    [0xff7642,.006,.093],
  revolver: [0xffc239,.009,.128],
  marksman: [0xafffac,.008,.132],
  minigun:  [0xffde55,.005,.072],
  plasma:   [0x1af6ff,.013,.141],
  railgun:  [0xab74ff,.015,.174],
  echo:     [0x79daba,.004,.067],
  hydra:    [0xff733b,.006,.118],
  wasp:     [0xffda23,.004,.081],
  razor:    [0xff5251,.004,.104],
  thunder:  [0x7bbaff,.004,.099],
  lynx:     [0xffdfa8,.007,.117],
  bison:    [0xffd871,.005,.089],
  harpoon:  [0x35eda5,.014,.165],
  orion:    [0xff9f58,.006,.134],
  viper:    [0xa6f139,.004,.068],
  cyclone:  [0xff863b,.005,.105],
  nova:     [0xff45e2,.006,.152],
  prism:    [0x53acff,.009,.169],
  ember:    [0xff4a11,.007,.106],
  pulsar:   [0xdb63ff,.012,.124],
  samum:    [0xffc96a,.007,.123],
  mantis:   [0x52ee9a,.004,.079],
  anvil:    [0xff6231,.018,.178],
  frost:    [0x88dcff,.005,.126],
  shuriken: [0xff9ecf,.006,.105],
  eclipse:  [0xff254f,.01,.159],
}
const V=T.Vector3, forward=new V(0,0,1)
const hot=new T.Color(0xfff6c6), white=new T.Color(0xffffff)

// One batch of blocks and one of soft, additive halos. Per-instance alpha
// lets a dozen overlapping impacts fade independently in just two draws.
function batch(root,halo,capacity) {
  const geometry=halo?new T.PlaneGeometry():new T.BoxGeometry()
  const tint=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
  tint.setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('tint',tint)
  const attributes=[tint]
  if(!halo){
    const taper=new T.InstancedBufferAttribute(new Float32Array(capacity),1)
    geometry.setAttribute('taper',taper.setUsage(T.DynamicDrawUsage))
    attributes.push(taper)
  }
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    blending:halo?T.AdditiveBlending:T.NormalBlending,
    defines:halo?{HALO:1}:{},
    vertexShader:`
      attribute vec4 tint;
      #ifndef HALO
        attribute float taper;
      #endif
      varying vec4 shade;
      varying vec2 coords;
      void main(){
        shade=tint;
        coords=uv*2.-1.;
        #ifdef HALO
          vec4 p=modelViewMatrix*instanceMatrix[3];
          p.xy+=position.xy*instanceMatrix[0].x;
        #else
          vec3 point=position;
          point.xy*=mix(1.,taper,position.z+.5);
          vec4 p=modelViewMatrix*instanceMatrix*vec4(point,1.);
          vec3 n=normalize(mat3(instanceMatrix)*normal);
          shade.rgb*=.87+.13*n.y;
        #endif
        gl_Position=projectionMatrix*p;
      }
    `,
    fragmentShader:`
      varying vec4 shade;
      varying vec2 coords;
      void main(){
        gl_FragColor=shade;
        #ifdef HALO
          float radial=max(0.,1.-dot(coords,coords));
          gl_FragColor.a*=radial*radial*radial;
        #endif
        #include <colorspace_fragment>
      }
    `,
  })
  const mesh=new T.InstancedMesh(geometry,material,capacity)
  mesh.name=halo?'Poświata':'Smugi i odłamki'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  attributes.push(mesh.instanceMatrix)
  mesh.frustumCulled=false
  mesh.renderOrder=halo?3:2
  mesh.count=0
  root.add(mesh)
  return {
    mesh,
    draw(object,color,alpha,taper=1){
      if(mesh.count>=capacity||alpha<.005)return
      object.updateMatrix()
      mesh.setMatrixAt(mesh.count,object.matrix)
      if(!halo)geometry.attributes.taper.setX(mesh.count,taper)
      tint.setXYZW(mesh.count++,color.r,color.g,color.b,alpha)
    },
    commit(){
      mesh.visible=mesh.count>0
      if(!mesh.visible)return
      for(const attr of attributes){
        attr.clearUpdateRanges()
        attr.addUpdateRange(0,mesh.count*attr.itemSize)
        attr.needsUpdate=true
      }
    },
    dispose(){mesh.dispose();geometry.dispose();material.dispose()},
  }
}

// Hitscan supplies the exact enemy or obstacle point. Shots that missed may
// still meet the floor or a solid perimeter. Never put a spark in open sky.
function surface(arena,start,end,normal) {
  const {obstacles,bounds:b,theme}=arena
  const eps=.002
  for(const o of obstacles){
    const x=end.x-o.x,z=end.z-o.z
    const dx=Math.abs(x)-o.w/2,dz=Math.abs(z)-o.d/2
    if(dx>eps||dz>eps||end.y<0||end.y>o.h+eps)continue
    if(Math.abs(end.y-o.h)<eps)return normal.set(0,1,0)
    if(dx>-eps)return normal.set(Math.sign(x),0,0)
    if(dz>-eps)return normal.set(0,0,Math.sign(z))
  }
  if(end.y<=0&&start.y>0){
    const t=start.y/(start.y-end.y)
    const x=start.x+(end.x-start.x)*t,z=start.z+(end.z-start.z)*t
    if(x>=b.minX&&x<=b.maxX&&z>=b.minZ&&z<=b.maxZ){
      end.set(x,0,z)
      return normal.set(0,1,0)
    }
  }
  if(theme==='harbor')return null // open water beyond the dock railing
  const dx=end.x-start.x,dz=end.z-start.z
  const tx=dx?((dx<0?b.minX:b.maxX)-start.x)/dx:Infinity
  const tz=dz?((dz<0?b.minZ:b.maxZ)-start.z)/dz:Infinity
  const t=Math.min(tx,tz)
  const height=start.y+(end.y-start.y)*t
  if(t<0||t>1||height<0||height>2)return null
  end.set(start.x+dx*t,height,start.z+dz*t)
  return tx<tz?normal.set(-Math.sign(dx),0,0):normal.set(0,0,-Math.sign(dz))
}

export function createBallistics(scene,arena) {
  const root=new T.Group()
  root.name='Efekty strzałów'
  root.visible=false
  scene.add(root)
  const craters=createImpacts(scene),surfaceColor=new T.Color()
  const blocks=batch(root,false,224), halos=batch(root,true,24)
  const obj=new T.Object3D()
  const dir=new V(),end=new V(),normal=new V(),tmp=new V()
  const tangent=new V(),bitangent=new V()
  const tint=new T.Color(),core=new T.Color()
  const dust=new T.Color(arena.mapColors?.high||0xd8bc9c).lerp(white,.16)
  const pool=Array.from({length:192},()=>({p:new V(),v:new V(),color:new T.Color(),life:0}))
  let cursor=0,active=false,disposed=false,muzzle=false

  function emit(type,p,color,size,life){
    const f=pool[cursor++%pool.length]
    f.p.copy(p)
    f.color.copy(color)
    f.type=type
    f.age=0
    f.life=life
    f.size=size
    active=true
    return f
  }

  function shot(start,target,gunId,hitEnemy,origin=start){
    if(disposed)return
    end.copy(target)
    surfaceColor.copy(dust)
    const wall=!hitEnemy&&(arena.impact?arena.impact(origin,end,normal,surfaceColor):surface(arena,origin,end,normal))
    dir.subVectors(end,start)
    const d=dir.length()
    if(d<.001)return
    dir.divideScalar(d)
    const [color,width,duration]=loads[gunId]||loads.pistol
    const pellet=arsenalById.get(gunId)?.pellets>1
    tint.setHex(color)
    core.copy(tint).lerp(white,.59)
    if(d>.22&&(!wall||dir.dot(normal)<0)){
      const beam=emit('beam',start,tint,width,duration)
      beam.length=d
      beam.v.copy(dir)
      // Share one soft muzzle bloom across an entire shotgun blast. The
      // sharply faceted inner flame is already attached to the viewmodel.
      if(!muzzle){
        muzzle=true
        emit('bloom',tmp.copy(start).addScaledVector(dir,.09),tint,.29,.059)
      }
    }
    if(!wall)return
    const scale=T.MathUtils.clamp(d*.26,.23,1)*(pellet?.67:1)
    craters.add(end,normal,pellet?.053:.063+width*2.7,surfaceColor)
    end.addScaledVector(normal,.022)
    emit('bloom',end,tint,.94*scale,.109)
    // Distribute fragments around the plane of the surface. Vary their
    // speed and angle while keeping the burst on the exposed side.
    if(normal.y)tangent.set(1,0,0)
    else tangent.set(0,1,0)
    bitangent.crossVectors(normal,tangent)
    const count=pellet?3:9,offset=Math.random()*Math.PI*2
    for(let i=0;i<count;i++){
      const a=offset+(i+Math.random()*.6)*Math.PI*2/count
      const speed=(3.1+Math.random()*6.2)*scale
      const f=emit('spark',end,i%2?tint:core,(.022+Math.random()*.018)*scale,.11+Math.random()*.14)
      f.v.copy(tangent).multiplyScalar(Math.cos(a)*speed)
        .addScaledVector(bitangent,Math.sin(a)*speed)
        .addScaledVector(normal,(1+Math.random()*4.5)*scale)
      f.v.y+=1.3*scale
    }
    const glancing=!pellet&&dir.dot(normal)<0&&dir.dot(normal)>-.8
    if(glancing){
      // Glancing hits throw a longer spark at the reflected angle.
      const ric=emit('spark',end,hot,.026*scale,.17)
      ric.v.copy(dir).reflect(normal).multiplyScalar(15)
    }
    for(let i=0;i<(pellet?2:6);i++){
      const f=emit('dust',end,dust,(.065+Math.random()*.11)*scale,.27+Math.random()*.21)
      f.v.randomDirection().addScaledVector(normal,1.08).multiplyScalar((.6+Math.random())*scale)
      f.v.y+=.74*scale
    }
    return {distance:d,cue:glancing?'ricochet':'masonry'}
  }

  function trace(f,t){
    // Narrow the near end to compensate for perspective. As the hot tail
    // recedes towards the hit, the outer tint lingers for a few more frames.
    const tail=f.length*t*t*t
    obj.quaternion.setFromUnitVectors(forward,f.v)
    core.copy(f.color).lerp(white,.56)
    const width=f.size*(1+Math.min(3,tail*.34))
    const taper=f.size*(1+Math.min(3,f.length*.34))/width
    obj.position.copy(f.p).addScaledVector(f.v,(tail+f.length)*.5)
    obj.scale.set(width*2.35,width*2.35,f.length-tail)
    blocks.draw(obj,f.color,.33*(1-t),taper)
    obj.scale.set(width,width,f.length-tail)
    blocks.draw(obj,core,.87*(1-t)**1.5,taper)
  }

  function update(dt){
    if(disposed||!active)return
    muzzle=false
    blocks.mesh.count=halos.mesh.count=0
    active=false
    for(const f of pool){
      if(!f.life)continue
      // A new hit must appear at the surface even on a slow rendering frame.
      f.age+=!f.age&&dt<.1?Math.min(dt,.012):dt
      if(f.age>=f.life){f.life=0;continue}
      active=true
      const age=f.age,t=age/f.life
      obj.position.copy(f.p)
      if(f.type==='beam'){
        trace(f,t)
      }else if(f.type==='bloom'){
        obj.quaternion.identity()
        obj.scale.setScalar(f.size*(1+t*.37))
        halos.draw(obj,f.color,.51*(1-t)**2)
      }else if(f.type==='spark'){
        obj.position.addScaledVector(f.v,age)
        obj.position.y-=8*age*age
        if(obj.position.y<0){f.life=0;continue}
        tmp.copy(f.v)
        tmp.y-=16*age
        const width=f.size*(1-t*.68)
        obj.scale.set(width,width,Math.min(.042,age)*tmp.length()*(1-t))
        obj.quaternion.setFromUnitVectors(forward,tmp.normalize())
        blocks.draw(obj,f.color,1-t*t)
      }else{
        obj.position.addScaledVector(f.v,age*(1-t*.44))
        obj.position.y+=age*.31
        obj.rotation.set(age*4,f.size*24+age*7,age*5)
        obj.scale.setScalar(f.size*(.42+t*1.14))
        blocks.draw(obj,f.color,.58*(1-t)**1.6)
      }
    }
    root.visible=active
    blocks.commit()
    halos.commit()
  }
  function dispose(){
    if(disposed)return
    disposed=true
    scene.remove(root)
    blocks.dispose()
    halos.dispose()
    craters.dispose()
    pool.length=0
  }
  return {shot,update,dispose}
}
