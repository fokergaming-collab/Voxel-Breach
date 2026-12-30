import * as T from 'three'
import {arsenalById} from './arsenal.js'
import {EVOLUTIONS} from './evolutions.js'
import {createImpacts} from './impacts.js'

// Tracer tint, width at the muzzle, exposure time in seconds.
const loads={
  sentry:   [0xffae19,.014,.132],
  tesla:    [0x56deff,.018,.142],
  mortar:   [0xff9142,.021,.163],
  saw:      [0xd4ff46,.017,.127],
  vortex:   [0xb879ff,.024,.185],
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
  rook:     [0xffe6bc,.006,.097],
  jackal:   [0xffad59,.006,.118],
  talon:    [0xb6f558,.004,.119],
  spark:    [0x7ae1ee,.008,.137],
  phantom:  [0xb693ff,.012,.159],
  trident:  [0x3cffe2,.009,.181],
  dragon:   [0xff6a30,.006,.126],
  aurora:   [0x65ffe3,.008,.141],
  reaper:   [0xff315f,.009,.103],
  quasar:   [0xff67e4,.019,.182],
  seraph:   [0xffc942,.017,.19],
  judgement:[0x74f4ff,.025,.22],
  rivet:    [0xff9b32,.008,.102],
  coach:    [0xe9aa58,.005,.089],
  compass:  [0x47daca,.007,.13],
  spear:    [0xbaed5c,.014,.144],
  scorpion: [0x95ff22,.006,.087],
  bell:     [0xfbb575,.015,.151],
  lotus:    [0xff89d2,.008,.133],
  icicle:   [0x55cbff,.017,.19],
  kraken:   [0x25ffbf,.008,.11],
  phoenix:  [0xff7022,.006,.134],
  nebula:   [0xcb85ff,.017,.215],
  tempest:  [0x48aaff,.013,.139],
  chronos:  [0xffdf65,.022,.184],
  abyss:    [0xff2059,.029,.223],
}
const V=T.Vector3, forward=new V(0,0,1)
const hot=new T.Color(0xfff6c6), white=new T.Color(0xffffff)
const amber=new T.Color(0xffab22),fire=new T.Color(0xff5311),soot=new T.Color(0x413837)
const smoke=new T.Color(0xc3b9ab),iron=new T.Color(0x31403c)
const sun=new T.Color(0xffc942),sky=new T.Color(0x74f4ff)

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
  const blocks=batch(root,false,440), halos=batch(root,true,48)
  const obj=new T.Object3D()
  const dir=new V(),end=new V(),normal=new V(),tmp=new V()
  const tangent=new V(),bitangent=new V()
  const tint=new T.Color(),core=new T.Color()
  const dust=new T.Color(arena.mapColors?.high||0xd8bc9c).lerp(white,.16)
  const pool=Array.from({length:320},()=>({p:new V(),v:new V(),color:new T.Color(),life:0}))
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

  // Two strands of motes wind around the shot's own axis. Leave the first
  // metre clear of the player's sights, even for long, near-vertical rays.
  function starlight(distance,orbital){
    tangent.set(0,1,0)
    if(Math.abs(dir.y)>.95)tangent.set(1,0,0)
    tangent.cross(dir).normalize()
    bitangent.crossVectors(tangent,dir)
    const count=Math.min(orbital&&dir.y<-.999?14:20,Math.floor(distance*1.6))
    for(let i=0;i<count;i++){
      const progress=i/count
      const a=i*.65
      const radius=Math.min(.42,.09+distance*(1-progress)*.042)
      const f=emit('mote',end,i%2?sun:sky,.032+radius*.16,.17+.05*progress)
      f.p.addScaledVector(dir,-i*(distance-1)/count)
      f.v.copy(tangent).multiplyScalar(Math.cos(a)).addScaledVector(bitangent,Math.sin(a))
        .multiplyScalar((i%2?-1:1)*radius*(orbital?1.22:.86))
    }
    if(orbital&&dir.y<-.999)emit('crown',end,sun,.84,.225)
    emit('bloom',end,orbital?sky:sun,1.84,.19)
    for(let i=0;i<(orbital?11:5);i++){
      const f=emit('spark',end,i%2?tint:hot,.043,.15+Math.random()*.07)
      f.v.randomDirection().multiplyScalar(5+Math.random()*5)
      f.v.y+=3
    }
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
    if(gunId==='sentry'){
      const beam=emit('beam',start,tint,width,duration)
      beam.length=d
      beam.v.copy(dir)
      const bolt=emit('flash',start,hot,.083,.086)
      bolt.length=Math.min(.48,d)
      bolt.v.copy(dir)
      emit('bloom',start,tint,.83,.09)
      emit('bloom',end,tint,1.43,.164)
      for(let i=0;i<9;i++){
        const spark=emit('spark',end,i%2?tint:hot,.034,.136+.093*Math.random())
        spark.v.randomDirection().multiplyScalar(3+Math.random()*4).addScaledVector(dir,-2)
        spark.v.y+=1.55
      }
      return
    }
    if(d>.22&&(!wall||dir.dot(normal)<0)){
      const beam=emit('beam',start,tint,width,duration)
      beam.length=d
      beam.v.copy(dir)
      if(gunId==='judgement'&&dir.y<-.999)beam.size=.073
      if(gunId==='seraph'&&hitEnemy&&d<7)beam.size=.038
      if((gunId==='seraph'||gunId==='judgement')&&(hitEnemy||wall))
        starlight(d,gunId==='judgement')
      if(hitEnemy&&['nebula','icicle','tempest','lotus','kraken','phoenix'].includes(gunId)){
        const star=gunId==='nebula'
        emit('bloom',end,tint,star?2.45:.85,.145)
        for(let i=0;i<(star?8:3);i++){
          const spark=emit('spark',end,i%2?tint:core,star?.065:.042,.18)
          if(star)spark.v.set(Math.sin(i*Math.PI/4),Math.cos(i*Math.PI/4),0).multiplyScalar(i%2?3:6)
          else spark.v.randomDirection().multiplyScalar(5)
        }
      }
      if(hitEnemy&&(gunId==='dragon'||gunId==='reaper')){
        for(let i=0;i<3;i++){
          const spark=emit('spark',end,i?tint:hot,.028,.13+Math.random()*.08)
          spark.v.randomDirection().multiplyScalar(5).addScaledVector(dir,-2)
        }
      }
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

  const last=new V(),corner=new V(),pulseColor=new T.Color()
  let moving=[],clock=0
  function arc(start,target){
    last.copy(start)
    const n=T.MathUtils.clamp(Math.ceil(start.distanceTo(target)*2),4,20)
    for(let i=1;i<=n;i++){
      corner.lerpVectors(start,target,i/n)
      if(i<n){
        corner.x+=(Math.random()-.5)*.4
        corner.y+=(Math.random()-.5)*.36
        corner.z+=(Math.random()-.5)*.4
      }
      const beam=emit('beam',last,tint.setHex(0x20bafa),.042,.149)
      beam.v.subVectors(corner,last)
      beam.length=beam.v.length()
      beam.v.normalize()
      last.copy(corner)
    }
    emit('bloom',target,tint,1.15,.19)
    for(let i=0;i<5;i++){
      const spark=emit('spark',target,i%2?tint:white,.026,.13+Math.random()*.11)
      spark.v.randomDirection().multiplyScalar(5)
    }
  }
  function launch(start,direction){
    if(disposed)return
    const tip=tmp.copy(start).addScaledVector(direction,.19)
    emit('bloom',tip,amber,.92,.122)
    for(let i=0;i<10;i++){
      const gas=emit('dust',tip,smoke,.12+Math.random()*.12,.24+Math.random()*.19)
      gas.v.randomDirection().multiplyScalar(1.7).addScaledVector(direction,2+Math.random()*4)
      gas.v.y+=.76
      const spark=emit('spark',tip,i%2?hot:amber,.012,.08+Math.random()*.09)
      spark.v.randomDirection().multiplyScalar(3.2).addScaledVector(direction,6+Math.random()*6)
    }
  }
  function detonate(p,radius){
    // The smoke starts behind the incandescent core, carrying on after the
    // flash has faded. The shell's pressure front spreads to the damage radius.
    for(let i=0;i<15;i++){
      const cloud=emit('smoke',p,i%2?soot:dust,.72+Math.random()*.68,.66+Math.random()*.46)
      cloud.v.randomDirection().multiplyScalar(1.2+Math.random()*2.9)
      cloud.v.y=Math.abs(cloud.v.y)+1.55
    }
    const wave=emit('wave',p,amber,radius,.34)
    wave.inward=false
    for(let i=0;i<20;i++){
      const plume=emit('flame',p,i%3?fire:amber,.68+Math.random()*.78,.24+Math.random()*.2)
      plume.v.randomDirection().multiplyScalar(.7+Math.random()*1.23)
      if(p.y<1)plume.v.y=Math.abs(plume.v.y)
    }
    // A few long, bright jets carry fragments beyond the short-lived fireball.
    for(let i=0;i<11;i++){
      dir.randomDirection().multiplyScalar(8+Math.random()*9)
      dir.y=Math.abs(dir.y)*.77+1
      for(let j=0;j<3;j++){
        const spark=emit('spark',p,j?amber:hot,.069-j*.018,.32+Math.random()*.37)
        spark.v.randomDirection().multiplyScalar(j*.94).addScaledVector(dir,1-j*.19)
      }
    }
    emit('bloom',p,fire,7,.49)
    emit('bloom',p,hot,5,.18)
    if(p.y<.13&&arena.impact){
      tmp.copy(p).y+=.27
      end.copy(p).y=-.12
      if(arena.impact(tmp,end,normal,surfaceColor)&&normal.y>.98)
        craters.add(end,normal,.32,surfaceColor.multiplyScalar(.47))
    }
  }
  function field(id,p,origin,evolved){
    const clockFace=id==='chronos',rift=id==='abyss'
    const radius=clockFace?(evolved?8:5):rift?(evolved?14:9):(evolved?7:4)
    tint.setHex(evolved?EVOLUTIONS[id].color:loads[id][0])
    emit('bloom',p,tint,rift?6:3,.32)
    emit('wave',p,tint,radius,rift?.42:.32).inward=rift
    if(clockFace||rift){
      const shape=emit(clockFace?'dial':'rift',p,tint,evolved?1.8:1.21,clockFace?.56:.45)
      shape.angle=Math.atan2(origin.x-p.x,origin.z-p.z)
    }
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12
      const spark=emit('spark',p,i%3?tint:white,.065,.37)
      spark.v.set(Math.cos(a),Math.sin(a*3)*.52+.22,Math.sin(a)).multiplyScalar(rift?-12:8)
      if(rift)spark.p.addScaledVector(spark.v,-.36)
    }
  }
  function blast(id,p,origin=p){
    if(disposed)return
    if(id==='chronos'||id==='abyss'||id==='bell')return field(id,p,origin,false)
    if(id==='seraph'||id==='judgement'){
      const orbital=id==='judgement'
      const color=orbital?sky:sun
      if(orbital){
        const pillar=emit('beam',p,sky,.143,.43)
        pillar.length=19
        pillar.v.set(0,1,0)
        emit('crown',p,sun,1.5,.51)
      }else{
        const wings=emit('wings',p,sun,1.94,.27)
        wings.angle=origin?Math.atan2(origin.x-p.x,origin.z-p.z):0
      }
      // Alternating rings collapse onto the central column as the outer
      // shockwave expands. Everything shares the standard instance pool.
      for(let i=0;i<2;i++){
        tmp.copy(p)
        tmp.y+=i*(orbital?1.78:.53)
        const wave=emit('wave',tmp,i?hot:color,(orbital?4.8:1.75)*(i?.51:1),orbital?.53:.31)
        wave.inward=!!i
      }
      emit('bloom',p,color,orbital?4:2.5,.29)
      emit('bloom',p,hot,orbital?3:1.5,.17)
      const n=orbital?24:12
      for(let i=0;i<n;i++){
        const a=i*Math.PI*2/n
        const f=emit('spark',p,i%2?color:hot,.055,.23+Math.random()*.18)
        f.v.set(Math.sin(a),i%2?.28:1,Math.cos(a)).multiplyScalar(orbital?11:6)
      }
      return
    }
    const radius={mortar:5,vortex:6,anvil:4,plasma:2.8,ember:.45,saw:.83,quasar:3.5,aurora:3}[id]
    if(!radius)return
    if(id==='mortar')return detonate(p,radius)
    tint.setHex(loads[id][0])
    emit('bloom',p,tint,radius*1.14,.24)
    if(radius>1){
      const ring=emit('wave',p,tint,radius,id==='vortex'?.32:id==='aurora'?.16:.27)
      ring.inward=id==='vortex'
      if(id==='quasar')emit('wave',p,hot,1.8,.33).inward=true
    }
    for(let i=0;i<Math.ceil(4*radius);i++){
      const s=emit('spark',p,i%3?tint:hot,.058,.22+Math.random()*.22)
      s.v.randomDirection().multiplyScalar(5+radius*Math.random()*3)
      s.v.y+=4
    }
  }
  function evolution(id,p,origin=p){
    if(disposed||!EVOLUTIONS[id])return
    tint.setHex(EVOLUTIONS[id].color)
    if(id==='chronos'||id==='abyss'||id==='bell')return field(id,p,origin,true)
    if(id==='viper'||id==='revolver'||id==='scorpion'){
      emit('bloom',p,tint,1.35,.24)
      for(let i=0;i<5;i++){
        const mote=emit('mote',p,tint,.085,.29)
        mote.v.set(Math.sin(i*2.39),i*.25,Math.cos(i*2.39)).multiplyScalar(.36)
      }
      return
    }
    if(id==='ember'){
      // Arcing tongue of fire between the two enemies.
      for(let i=1;i<=8;i++){
        tmp.lerpVectors(origin,p,i/8)
        tmp.y+=.36*Math.sin(i*Math.PI/8)
        const flame=emit('flame',tmp,i%2?fire:amber,.12+i*.014,.15+i*.02)
        flame.v.set(0,.15*Math.random(),0)
      }
      emit('bloom',p,amber,1.7,.32)
      return
    }
    if(id==='frost'&&!origin.equals(p)){
      const shard=emit('shard',origin,tint,.16,.17)
      shard.v.subVectors(p,origin)
      emit('bloom',p,sky,1.5,.22)
      return
    }
    const radius={pistol:4,mortar:3.2,vortex:6,tesla:6,frost:2.1}[id]
    if(!radius)return
    const implosion=id==='vortex'
    emit('bloom',p,tint,radius,.41)
    emit('bloom',p,white,radius*.57,.15)
    emit('wave',p,tint,radius,implosion?.43:.3).inward=id==='tesla'
    if(implosion)emit('wave',p,hot,radius*.66,.32).inward=true
    for(let i=0;i<14;i++){
      const a=i*Math.PI/7
      const f=emit('spark',p,i%3?tint:white,id==='frost'?.145:.065,.28+Math.random()*.17)
      f.v.set(Math.sin(a),Math.random()-.23,Math.cos(a)).multiplyScalar(radius*(1.9+Math.random()*1.7))
      if(i<6&&(id==='mortar'||id==='pistol')){
        const flame=emit('flame',p,i%2?tint:amber,.54,.24+Math.random()*.09)
        flame.v.randomDirection().multiplyScalar(.82)
      }
    }
  }
  function ring(p,r,color,alpha,spin,teeth=false,n=teeth?12:24,tilt=teeth?.39:0){
    for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n+spin
      obj.position.set(p.x+Math.sin(a)*r,p.y-Math.cos(a)*r*Math.sin(tilt),p.z+Math.cos(a)*r*Math.cos(tilt))
      obj.rotation.set(tilt,a+(teeth?.39:0),0)
      obj.scale.set(r*6.45/n,teeth?.046:.055,teeth?.16:.053)
      blocks.draw(obj,color,alpha,teeth?.32:1)
    }
  }
  const projectilePos=new V()
  function projectile({id,p:position,pulses,age,v,offset,returning,orbit,evolved,small,hidden}){
    if(hidden)return
    pulseColor.setHex(evolved||orbit||small?EVOLUTIONS[id].color:loads[id][0])
    // Interpolate the visible projectile from the weapon into the camera ray.
    const p=projectilePos.copy(position)
    if(offset&&!pulses&&!returning)p.addScaledVector(offset,1-T.MathUtils.smoothstep(age,0,.24))
    if(id==='tesla'){
      // The storm hangs over the initial contact, even after the
      // original target has died or escaped the field.
      p.y+=4.2
      ring(p,1.43,sky,.69,clock*5,false,12,.18)
      for(let i=0;i<9;i++){
        const a=i*2.39+clock*2
        obj.position.set(p.x+Math.sin(a),p.y+.26*Math.cos(a*2),p.z+Math.cos(a))
        obj.rotation.set(.16,a,.23)
        obj.scale.set(.93,.48,.72)
        blocks.draw(obj,tint.setHex(i%3?0x253c72:0x449eff),.86)
      }
      obj.position.copy(p)
      obj.scale.setScalar(4.4)
      halos.draw(obj,sky,.7+.21*Math.sin(30*clock))
      return
    }
    if(v&&!pulses&&!orbit){
      const grenade=id==='mortar'
      for(let i=1;i<=(grenade&&!small?13:5);i++){
        const lag=i*(grenade?.014:.012)
        if(age<lag+(grenade?.02:0))break
        obj.position.copy(position).addScaledVector(v,-lag)
        // Reconstruct the parabolic trail backwards, even from a co-op frame.
        if(grenade)obj.position.y-=8*lag*lag
        if(offset&&!returning)obj.position.addScaledVector(offset,1-T.MathUtils.smoothstep(age-lag,0,.24))
        if(grenade&&!small){
          obj.rotation.set(clock*6+i,clock*7+i,i)
          obj.scale.setScalar(.119+i*.014)
          blocks.draw(obj,i<3?amber:smoke,(14-i)*.028)
          if(i<6){
            obj.quaternion.setFromUnitVectors(forward,tmp.copy(v).normalize())
            obj.scale.set(.041,.041,.44)
            blocks.draw(obj,i<3?hot:fire,(6-i)*.17,.54)
          }
        }else{
          obj.rotation.set(clock*6+i,clock*9+i,0)
          obj.scale.setScalar((6-i)*.024)
          blocks.draw(obj,pulseColor,(6-i)*.115)
        }
      }
    }
    obj.position.copy(p)
    obj.rotation.set(clock*5,clock*13,0)
    if(id==='saw'){
      obj.rotation.set(.39,clock*18,0)
      obj.scale.set(orbit?.68:.54,.083,orbit?.68:.54)
      blocks.draw(obj,tint.setHex(0x456080),1)
      obj.scale.set(.21,.12,.21)
      blocks.draw(obj,pulseColor,1)
      ring(p,orbit?.42:.34,pulseColor,1,clock*18,true)
      if(orbit)ring(p,.29,hot,.88,clock*18,false,10,.39)
    }else if(id==='vortex'){
      const r=pulses?(evolved?1.06:.61)+.09*Math.sin(clock*20):.24
      obj.scale.setScalar(r)
      blocks.draw(obj,tint.setHex(evolved?0x070314:0x240e48),1)
      ring(p,r*.94,pulseColor,.98,clock*5)
      if(evolved&&pulses){
        ring(p,r*1.67,tint.setHex(0xff5dde),.79,-clock*5,false,22,.58)
        ring(p,r*1.54,white,.84,clock*7,false,19,.58)
      }
      for(let i=0;i<11;i++){
        const a=i*2.39+clock*7
        obj.position.set(p.x+Math.sin(a)*r*1.3,p.y+Math.sin(a*2)*r,p.z+Math.cos(a)*r*1.3)
        obj.scale.set(.081,.081,.19)
        blocks.draw(obj,i%2?white:pulseColor,.93)
      }
    }else if(small){
      obj.scale.setScalar(.175)
      blocks.draw(obj,fire,1)
      obj.scale.set(.148,.224,.148)
      blocks.draw(obj,hot,1)
    }else{
      if(v)obj.quaternion.setFromUnitVectors(forward,tmp.copy(v).normalize())
      obj.rotateZ(clock*13)
      obj.scale.set(.195,.195,.34)
      blocks.draw(obj,iron,1,.75)
      obj.translateZ(.13)
      obj.scale.set(.191,.191,.11)
      blocks.draw(obj,amber,1,.58)
      obj.translateZ(-.28)
      obj.scale.set(.22,.22,.076)
      blocks.draw(obj,fire,1)
      obj.translateZ(-.05)
      obj.scale.set(.133,.133,.05)
      blocks.draw(obj,hot,1)
    }
    obj.position.copy(p)
    obj.scale.setScalar(pulses?2.75:.91)
    halos.draw(obj,pulseColor,.6)
  }
  function flights(list){
    moving=list
    active=true
  }
  function update(dt){
    if(disposed||!active)return
    clock+=dt
    muzzle=false
    blocks.mesh.count=halos.mesh.count=0
    active=moving.length>0
    for(const f of moving)projectile(f)
    for(const f of pool){
      if(!f.life)continue
      // A new hit must appear at the surface even on a slow rendering frame.
      f.age+=!f.age&&dt<.1?Math.min(dt,.012):dt
      if(f.age>=f.life){f.life=0;continue}
      active=true
      const age=f.age,t=age/f.life
      obj.position.copy(f.p)
      if(f.type==='wave'){
        const s=f.inward?1-t:1-(1-t)**3
        ring(f.p,f.size*s,f.color,(1-t)*.83,0)
      }else if(f.type==='dial'||f.type==='rift'){
        // Face the impact glyph towards the shooter, even for remote shots.
        const dial=f.type==='dial',r=f.size*Math.min(1,t*7,(1-t)*4)
        const n=dial?12:24
        for(let i=0;i<n;i++){
          obj.position.copy(f.p)
          obj.rotation.set(0,f.angle,0)
          obj.rotateZ(i*2*Math.PI/n+(dial?0:t*4))
          obj.translateY(r)
          if(!dial)obj.rotateZ(.61)
          obj.scale.set(.09,r*(dial?(i%3?.18:.37):.94),.09)
          blocks.draw(obj,i%3?f.color:white,1-t*t,.35)
        }
        for(let i=0;i<2;i++){
          obj.position.copy(f.p)
          obj.rotation.set(0,f.angle,0)
          obj.rotateZ(dial?(i?1.15+t*5:-t*1.6):t*5+i*1.57)
          const length=r*(dial?(i?.52:.79):1.55)
          obj.translateY(length/2)
          obj.scale.set(dial?.062:.15,length,.09)
          blocks.draw(obj,i?f.color:white,1-t*t,.24)
        }
      }else if(f.type==='crown'){
        const r=f.size*(.65+.35*Math.sin(t*Math.PI))
        tmp.copy(f.p)
        tmp.y+=1.34+t*3.1
        ring(tmp,r,f.color,1-t,t*2,false,12)
        for(let i=0;i<6;i++){
          const a=t*2+Math.PI*i/3
          obj.position.copy(tmp)
          obj.position.x+=Math.sin(a)*r
          obj.position.z+=Math.cos(a)*r
          obj.rotation.set(0,a,.74)
          obj.scale.setScalar(.146*f.size)
          blocks.draw(obj,f.color,1-t*t)
        }
      }else if(f.type==='wings'){
        // Twin fans of tapered feathers echo the pistol's ivory vanes.
        // Face the shooter even when looking down on a short target.
        for(let i=0;i<6;i++){
          const side=i<3?-1:1,rank=i%3
          const span=f.size*(.9-rank*.14)*(1-(1-t)**6)
          obj.position.copy(f.p)
          obj.rotation.set(0,f.angle,0)
          obj.translateX(side*(.21+span*.54))
          obj.translateY(.15+span*(.75-rank*.28)+t*.85)
          obj.rotateZ(side*(.72-rank*.22+t*.25))
          obj.rotateY(side*Math.PI*.5)
          obj.scale.set(.12,.22,span*1.38)
          blocks.draw(obj,f.color,.75*(1-t*t),.15)
          obj.scale.set(.15,.11,span*1.32)
          blocks.draw(obj,hot,.96*(1-t*t),.13)
        }
      }else if(f.type==='flame'){
        const burst=1-(1-t)**4
        obj.position.addScaledVector(f.v,burst)
        obj.position.y+=age*1.78
        obj.rotation.set(f.size*7+age*4,f.size*14,age*5)
        const s=f.size*(.4+burst)*(1-t*t)
        obj.scale.set(s,s*1.14,s)
        blocks.draw(obj,f.color,.92*(1-t*t))
        obj.scale.multiplyScalar(.84-t*.2)
        blocks.draw(obj,core.copy(hot).lerp(amber,Math.min(1,t*1.6)),.95*(1-t))
      }else if(f.type==='smoke'){
        obj.position.addScaledVector(f.v,age*(1-t*.54))
        obj.position.y+=age*.8
        obj.rotation.set(f.size*19+age*1.8,age*2,f.size*8)
        obj.scale.setScalar(f.size*(.37+t*1.15))
        blocks.draw(obj,f.color,.52*Math.sin(Math.PI*t)*(1-t))
      }else if(f.type==='shard'){
        obj.position.addScaledVector(f.v,1-(1-t)**3)
        obj.quaternion.setFromUnitVectors(forward,tmp.copy(f.v).normalize())
        obj.scale.set(f.size,f.size,.86)
        blocks.draw(obj,f.color,1-t*t,.05)
        obj.scale.set(.095,.095,.99)
        blocks.draw(obj,white,1-t*t,.05)
      }else if(f.type==='beam'){
        trace(f,t)
      }else if(f.type==='mote'){
        obj.position.addScaledVector(f.v,.5+2*t)
        obj.rotation.set(t*5,t*8,t*3)
        obj.scale.setScalar(f.size*(1-t*t))
        blocks.draw(obj,f.color,1-t*t)
      }else if(f.type==='flash'){
        const depth=f.length*(1-t*t)
        obj.quaternion.setFromUnitVectors(forward,f.v)
        obj.position.addScaledVector(f.v,depth*.5)
        obj.scale.set(f.size,f.size,depth)
        blocks.draw(obj,f.color,1-t,.17)
        obj.scale.set(.24*(1-t),.03,depth*.46)
        blocks.draw(obj,f.color,.92*(1-t),.14)
        obj.rotateZ(Math.PI/2)
        blocks.draw(obj,f.color,.92*(1-t),.14)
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
  return {shot,arc,launch,blast,evolution,flights,update,dispose}
}
