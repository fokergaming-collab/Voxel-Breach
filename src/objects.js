import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {createWeaponModel} from './weapons.js'
import {colors} from './progression.js'

export function lighting(scene){
  const sun=new T.DirectionalLight(0xfff4e4,2.25)
  sun.position.set(-4,7,2)
  scene.add(sun,new T.HemisphereLight(0xfffaff,0xffc7a6,1.53))
}
function release(root,shared=[]){
  root.removeFromParent()
  const resources=new Set()
  root.traverse(o=>{
    if(o.isInstancedMesh)o.dispose()
    if(o.isMesh){
      resources.add(o.geometry)
      resources.add(o.material)
      if(o.material.map)resources.add(o.material.map)
    }
  })
  resources.forEach(o=>{if(!shared.includes(o))o.dispose()})
}
function model(item,mods,length){
  const gun=createWeaponModel(item.id,item.rarity,mods)
  const bounds=new T.Box3().setFromObject(gun)
  gun.position.sub(bounds.getCenter(new T.Vector3()))
  const holder=new T.Group()
  holder.add(gun)
  holder.scale.setScalar(length/Math.max(...bounds.getSize(new T.Vector3()).toArray()))
  holder.rotation.y=Math.PI/2
  return holder
}

export function previewer(){
  let renderer, gun, canvas, fit, heightFit
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.05,30)
  lighting(scene)
  const rim=new T.DirectionalLight(0x9abbee,3)
  rim.position.set(1,2,-4)
  const fill=new T.DirectionalLight(0xfff8ef,1.3)
  fill.position.set(3,1,6)
  scene.add(rim,fill)
  function stop(){
    if(!gun)return
    release(gun)
    gun=null
  }
  function show(target,item,mods={}){
    stop()
    if(!renderer) renderer=new T.WebGLRenderer({alpha:true,antialias:true})
    gun=model(item,mods,2)
    rim.color.set(target.closest('.drop-panel')?colors[item.rarity]:0x9abbee)
    heightFit=2.16*new T.Box3().setFromObject(gun).getSize(new T.Vector3()).y
    scene.add(gun)
    canvas=renderer.domElement
    target.replaceWith(canvas)
    canvas.id='preview'
    fit=true
    draw(0)
  }
  function draw(t){
    if(!gun||!canvas.isConnected)return
    const width=canvas.clientWidth,height=canvas.clientHeight
    if(!width||!height)return
    const ratio=Math.min(2,window.devicePixelRatio)
    if(fit||canvas.width!==Math.floor(width*ratio)||canvas.height!==Math.floor(height*ratio)){
      fit=false
      renderer.setSize(width*ratio,height*ratio,false)
      camera.aspect=width/height
      camera.updateProjectionMatrix()
      camera.position.z=Math.max(2.02,4.35/camera.aspect,heightFit)
    }
    gun.rotation.set(.16,Math.PI*.5+.34*Math.sin(t*.75),-.09,'ZXY')
    renderer.render(scene,camera)
  }
  return {show,stop,draw}
}

export function createObjects(scene,arena){
  const root=new T.Group(),portal=new T.Group()
  root.add(portal)
  scene.add(root)
  const geometry=new T.BoxGeometry()
  const palette=new Map()
  function box(parent,x,y,z,w,h,d,color,lit=false){
    const key=color+'-'+lit
    if(!palette.has(key))palette.set(key,lit?new T.MeshBasicMaterial({color}):new T.MeshLambertMaterial({color}))
    const mesh=new T.Mesh(geometry,palette.get(key))
    mesh.position.set(x,y,z)
    mesh.scale.set(w,h,d)
    mesh.receiveShadow=!lit
    parent.add(mesh)
    return mesh
  }
  portal.position.set(arena.exit.x,0,arena.exit.z)
  const dark=0x202935,gray=0x4c5869
  box(portal,0,.09,0,4,.18,2.3,dark)
  box(portal,0,3.8,0,3.9,.45,.82,dark)
  const stripes=[]
  for(const s of [-1,1]){
    box(portal,1.65*s,2,0,.46,3.8,.72,dark)
    for(const y of [.5,3.35])box(portal,1.65*s,y,0,.66,.68,.94,gray)
    for(const y of [1.32,1.9,2.48])stripes.push(box(portal,1.65*s,y,.376,.12,.43,.04,0x546776,true))
    stripes.push(box(portal,1.39*s,1.85,0,.09,3.5,.51,0x546776,true))
  }
  box(portal,0,3.84,.46,1.36,.33,.15,gray)
  stripes.push(box(portal,0,3.84,.55,.92,.16,.03,0x546776,true))
  const field=box(portal,0,1.89,0,2.8,3.46,.1,0x09dee9,true)
  field.material.transparent=true
  field.material.depthWrite=false
  field.visible=false
  const beams=[]
  for(let i=0;i<18;i++)beams.push(box(portal,(Math.random()-.5)*2.65,0,.12,.045,.36,.04,0x98ffff,true))
  beams.forEach(b=>b.visible=false)
  let chest
  function clear(item,mods){
    if(item&&!chest)chest=createChest(root,arena.chest,item,mods)
    field.visible=true
    stripes[0].material.color.set(0x70ffff)
    beams.forEach(b=>b.visible=true)
  }
  function update(dt,t,opening){
    field.material.opacity=.5+.16*Math.sin(t*3)
    beams.forEach((b,i)=>b.position.y=.35+(t*1.7+i*.7)%3.05)
    chest?.update(dt,opening)
  }
  return {clear,update,claim(){chest?.claim()},dispose:()=>release(root)}
}

const PI=Math.PI
const progress=(t,start,end)=>T.MathUtils.clamp((t-start)/(end-start),0,1)
const easeOut=x=>1-(1-x)**3

// Each independently moving piece is one batch, including the trim and rivets.
function makePart(parent,build){
  const all=[]
  function slab(color,x,y,z,w,h,d,r=.035,angle=0,yaw=0){
    const shape=new RoundedBoxGeometry(w,h,d,1,r)
    if(angle)shape.rotateZ(angle)
    if(yaw)shape.rotateY(yaw)
    shape.translate(x,y,z)
    const tint=new T.Color(color)
    const rgb=new Float32Array(shape.attributes.position.count*3)
    for(let i=0;i<rgb.length;i+=3)tint.toArray(rgb,i)
    shape.setAttribute('color',new T.BufferAttribute(rgb,3))
    all.push(shape)
  }
  build(slab)
  const skin=new T.MeshPhongMaterial({vertexColors:true,shininess:18,specular:0x343238})
  const mesh=new T.Mesh(mergeGeometries(all),skin)
  mesh.receiveShadow=true
  for(const g of all)g.dispose()
  parent.add(mesh)
  return mesh
}

function treasureCase(parent){
  const ink=0x20243c,steel=0x465373,edge=0x8899b7,amber=0xf6851c,gold=0xffbb39
  const rig=new T.Group()
  parent.add(rig)
  makePart(rig,part=>{
    part(ink,0,.4,0,1.96,.72,1.13,.09)
    part(steel,0,.14,0,2.01,.17,1.2,.06)
    part(amber,0,.45,0,1.975,.52,1.16,.06)
    part(ink,0,.75,0,2.03,.12,1.2)
    part(steel,0,.79,0,1.86,.06,1.04)
    part(0x161b30,0,.812,0,1.67,.04,.89)
    for(const s of [-1,1]){
      part(ink,0,.46,.58*s,1.32,.37,.09,.04)
      part(0x313853,0,.46,.615*s,1.19,.25,.05)
      part(ink,.71*s,.43,0,.25,.75,1.27,.064)
      part(steel,.71*s,.45,0,.174,.67,1.31)
      part(ink,.71*s,.44,.665,.113,.36,.025)
      part(ink,.93*s,.12,0,.21,.23,1.23,.055)
      part(ink,.99*s,.51,0,.08,.28,.66)
      part(edge,1.05*s,.52,0,.09,.1,.56)
      for(const y of [.216,.667])part(edge,.71*s,y,.656,.077,.077,.04)
      for(let i=0;i<3;i++)part(gold,s*(.283+i*.115),.46,.65,.065,.185,.033,.015,-.42)
    }
  })
  const lid=makePart(rig,part=>{
    part(ink,0,.084,.59,2.05,.132,1.24,.043)
    part(gold,0,.232,.59,2.025,.267,1.19,.077)
    part(amber,0,.338,.59,1.89,.137,1.018,.06)
    part(steel,0,.012,.59,1.86,.057,1.031)
    part(ink,0,-.015,.59,1.72,.055,.84)
    for(const s of [-1,1]){
      part(ink,.71*s,.24,.59,.25,.41,1.27,.053)
      part(steel,.71*s,.27,.59,.174,.381,1.31,.048)
      part(edge,.71*s,.237,1.252,.08,.08,.036)
      part(amber,.932*s,.19,.59,.13,.115,1.212)
    }
    part(ink,0,.408,.59,.5,.067,.5,.033,0,PI/4)
    part(gold,0,.445,.59,.27,.05,.27,.02,0,PI/4)
  })
  lid.position.set(0,.807,-.59)
  const lock=makePart(rig,part=>{
    part(ink,0,0,0,.52,.52,.15,.07,PI/4)
    part(gold,0,0,.078,.405,.405,.089,.056,PI/4)
    part(ink,0,0,.115,.275,.275,.079,.049,PI/4)
  })
  lock.position.set(0,.753,.663)
  return {rig,lid,lock}
}

// A radial alpha texture doubles as a soft contact shadow and the bloom halo.
function falloff(){
  const n=96,rgba=new Uint8Array(n*n*4).fill(255)
  for(let i=0;i<n*n;i++){
    const d=Math.hypot((i%n+.5)*2/n-1,(Math.floor(i/n)+.5)*2/n-1)
    rgba[4*i+3]=255*Math.max(0,1-d*d)**3
  }
  const texture=new T.DataTexture(rgba,n,n)
  texture.needsUpdate=true
  texture.magFilter=T.LinearFilter
  return texture
}

// Fade ray tips in vertex alpha so the reveal needs no fullscreen postprocessing.
function fan(count,arc=PI*2){
  const positions=[],rgba=[]
  function corner(angle,r,alpha){
    positions.push(Math.sin(angle)*r,Math.cos(angle)*r,0)
    rgba.push(1,1,1,alpha)
  }
  for(let i=0;i<count;i++){
    const angle=(i/count-.5)*arc
    const width=arc/count*(.15+.18*Math.sin(i*1.68)**2)
    const length=.68+.32*Math.sin(i*3.93)**2
    corner(angle,0,1)
    corner(angle-width,length,0)
    corner(angle+width,length,0)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
  return g
}

function createChest(root,position,item,mods){
  const pedestal=new T.Group(),fx=new T.Group()
  pedestal.position.set(position.x,0,position.z)
  root.add(pedestal)
  pedestal.add(fx)
  const {rig,lid,lock}=treasureCase(pedestal)
  const hue=new T.Color(colors[item.rarity])
  const white=hue.clone().lerp(new T.Color(0xffffff),.74)
  const texture=falloff()
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  function decal(parent,g,color,x,y,z,extra={}){
    const mat=new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,side:T.DoubleSide,...extra})
    mat.forceSinglePass=true
    const o=new T.Mesh(g,mat)
    o.position.set(x,y,z)
    parent.add(o)
    return o
  }
  const plane=new T.PlaneGeometry()
  const glow={map:texture,blending:T.AdditiveBlending}
  const shadow=decal(pedestal,plane,0x151227,0,.024,0,{map:texture})
  shadow.rotation.x=-PI/2
  shadow.scale.set(4.4,2.93,1)
  const pad=decal(fx,plane,hue,0,.032,0,glow)
  pad.rotation.x=-PI/2
  pad.scale.setScalar(5.7)
  const groundRing=decal(fx,new T.RingGeometry(.972,1,16),hue,0,.045,0)
  const wave=decal(fx,new T.RingGeometry(.941,1,32),white,0,.056,0)
  groundRing.rotation.x=wave.rotation.x=-PI/2
  const seam=decal(rig,new T.BoxGeometry(2.013,.071,1.19),hue,0,.832,0)
  const jewel=decal(lock,new T.BoxGeometry(.172,.172,.037),hue,0,0,.167)
  jewel.rotation.z=PI/4
  const aura=decal(lock,plane,hue,0,0,.22,glow)
  const beacon=decal(fx,new T.CylinderGeometry(.13,.25,14,8,1,true),hue,0,7,0)
  const core=decal(fx,new T.CylinderGeometry(.026,.06,14,8,1,true),white,0,7,0)
  const marker=decal(fx,new T.OctahedronGeometry(.198),hue,0,2.23,0)
  const halo=decal(fx,plane,hue,0,2.23,.03,glow)
  halo.scale.setScalar(1.47)
  const inner=decal(fx,new T.BoxGeometry(1.67,.034,.89),white,0,.834,0)
  const sun=decal(fx,plane,hue,0,1.89,-.29,glow)
  const burst=decal(fx,fan(22),hue,0,1.92,-.31,{vertexColors:true,blending:T.AdditiveBlending})
  const shafts=decal(fx,fan(13,1.81),hue,0,.84,-.09,{vertexColors:true,blending:T.AdditiveBlending})
  const heart=decal(fx,plane,white,0,1.26,.12,glow)
  const gun=model(item,mods,1.72)
  const height=new T.Box3().setFromObject(gun).getSize(new T.Vector3()).y
  const base=gun.scale.x*Math.min(1,1.01/height)
  fx.add(gun)
  const dots=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),100)
  dots.frustumCulled=false
  dots.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const particle=new T.Object3D()
  const total=64+9*item.rarity
  const fleck=new T.Color(0xffbe42)
  const seeds=Array.from({length:total},(_,i)=>{
    dots.setColorAt(i,i%3===0?white:i%5===0?fleck:hue)
    return {angle:i*2.39996,phase:Math.sin(i*42.13)**2,speed:.83+.35*(i*.43227%1)}
  })
  fx.add(dots)

  // The airborne fragments follow ballistic arcs. Smaller motes spiral up
  // while the player approaches and again after the weapon settles.
  function animateParticles(t,scatter,charge,out){
    dots.count=0
    const n=reduced?10:scatter>0?total:26
    for(let i=0;i<n;i++){
      const {phase,speed,angle}=seeds[i]
      let a,r,h,size
      if(i<26){
        const k=(phase+t*speed*.44)%1
        a=angle+t*.92+charge*2.3
        r=(.88+.34*Math.sin(angle))*(1-charge*.56)+out*.36
        h=.19+(1.84+out*.8)*k
        size=(.025+phase*.032)*Math.sin(PI*k)
      }else{
        const u=(scatter-phase*.09)*speed
        if(u<=0||u>=1)continue
        a=angle
        r=.16+u*(1.25+phase*2.15)
        h=.92+u*((4+5*phase)-8.12*u)
        size=.036*(1+phase)*Math.pow(1-u,.48)
      }
      if(h<0)continue
      particle.position.set(Math.cos(a)*r,h,Math.sin(a)*r*.58-.06)
      particle.scale.set(size,size*(i%4?1:2.34),size)
      particle.rotation.set(t*3+phase,t*3.12,a+t*6)
      particle.updateMatrix()
      dots.setMatrixAt(dots.count++,particle.matrix)
    }
    dots.instanceMatrix.needsUpdate=true
  }

  let age=0,opened=0,claimed=false
  function update(dt,opening){
    if(claimed)return
    age+=dt
    if(opening)opened+=dt
    const t=opened
    const landing=age-.58
    const bounce=Math.max(0,landing)
    const pulse=.5+.5*Math.sin(age*4)
    const focus=progress(t,0,.4)
    const charge=progress(t,.37,.8)
    const unlock=easeOut(progress(t,.46,.79))
    const pop=progress(t,.79,1.19)
    const out=easeOut(progress(t,.85,1.66))
    const flash=Math.sin(PI*progress(t,.78,1.21))
    const recoil=1+.13*Math.sin(pop*PI*2)
    const squash=reduced?0:(.19*Math.cos(bounce*38)*Math.exp(-bounce*6)*(landing>=0?1:0)+charge*.068*(1-pop))
    rig.position.y=reduced?0:(1-focus)*(landing<0?8*(1-(age/.58)**2):Math.abs(Math.sin(bounce*11))*.47*Math.exp(-bounce*5))
    rig.scale.set(1+.36*squash,1-squash,1+.36*squash)
    rig.rotation.z=reduced?0:Math.sin(t*76)*.017*charge*(1-pop)
    shadow.material.opacity=.65/(1+rig.position.y)
    lid.rotation.x=-2.25*easeOut(pop)*(reduced?1:recoil)
    lock.position.y=.753+.32*unlock
    lock.rotation.z=unlock*PI/4
    lock.scale.setScalar(1+.15*Math.sin(unlock*PI)-unlock**4)
    lock.visible=unlock<1
    aura.scale.setScalar(.91+.24*pulse+charge*.76)
    aura.material.opacity=.46+.22*pulse+.3*charge
    seam.visible=!pop
    const idle=1-focus
    marker.visible=beacon.visible=core.visible=halo.visible=idle>0
    beacon.material.opacity=.24*idle
    core.material.opacity=(.54+.38*pulse)*idle
    marker.position.y=halo.position.y=rig.position.y+2.17+.18*pulse
    marker.rotation.y=age*2.4
    marker.scale.set(1,1.55,1).multiplyScalar(idle)
    halo.material.opacity=.7*idle
    groundRing.scale.setScalar(1.52+.09*pulse)
    groundRing.rotation.z=age*.36
    groundRing.material.opacity=.7+.28*pulse
    const waves=t>.79?progress(t,.79,1.37):progress(landing,0,.54)
    wave.scale.setScalar(.8+easeOut(waves)*2.65)
    wave.material.opacity=waves>0?1-waves:0
    pad.material.opacity=.37+.18*pulse+flash*.36
    inner.visible=shafts.visible=sun.visible=burst.visible=heart.visible=pop>0
    heart.position.y=1.09+out*.54
    heart.scale.setScalar(1.92+flash*1.45)
    heart.material.opacity=flash*.8+.15
    sun.scale.setScalar(3.37*out+.67*flash)
    sun.material.opacity=.72+.08*pulse
    burst.scale.setScalar(4.2*out)
    burst.rotation.z=t*.37
    burst.material.opacity=.41+flash*.37
    shafts.scale.set(2.25,2.88+.23*pulse,1).multiplyScalar(easeOut(pop))
    shafts.material.opacity=.64
    gun.visible=out>0
    gun.scale.setScalar(base*(.24+.76*out+.13*Math.sin(PI*out)))
    gun.position.set(0,.94+1.02*out+.042*Math.sin(t*5)*out,.015+.07*out)
    gun.rotation.set(.16* out,PI/2+(reduced?0:4.7*(1-out))+.16*Math.sin(t*3),-.12*out,'ZXY')
    animateParticles(age,t-.81,charge,out)
  }
  function claim(){
    if(claimed)return
    claimed=true
    lock.visible=seam.visible=false
    lid.rotation.x=-2.25
    // Keep the shared falloff texture and plane for the case's ground shadow.
    release(fx,[texture,plane])
  }
  update(0,false)
  return {update,claim}
}
