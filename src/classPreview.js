import * as T from 'three'
import {classArmor} from './classArmor.js'
import {createTeammate} from './teammate.js'

// Keep a single GL context when switching cards. The destination canvas
// can be replaced freely by the menu, including while resizing on mobile.
let renderer
export function classPreview(canvas,classId,slot=0){
  renderer??=new T.WebGLRenderer({alpha:true,antialias:true})
  const ctx=canvas.getContext('2d')
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.05,30)
  const tint=classArmor(classId)?.light??0x4caaff
  const actor=createTeammate(scene,slot,{marker:false,classId})
  const key=new T.DirectionalLight(0xfff3e5,2.25)
  key.position.set(-4,6,3)
  const rim=new T.DirectionalLight(tint,4.4)
  rim.position.set(1,2,-3)
  const fill=new T.DirectionalLight(0xe4eeff,1.25)
  fill.position.set(3,1,6)
  scene.add(key,rim,fill,new T.HemisphereLight(0xfafaff,0xacc7ff,1.24))

  const platform=new T.Group()
  scene.add(platform)
  function ring(r1,r2,color,opacity,start=0,length=Math.PI*2){
    const mesh=new T.Mesh(new T.RingGeometry(r1,r2,48,1,start,length),
      new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false}))
    mesh.rotation.x=-Math.PI/2
    platform.add(mesh)
  }
  ring(0,.69,0x050b1a,.68)
  ring(.37,.68,tint,.09)
  ring(.536,.55,tint,.57)
  ring(.677,.689,tint,.48)
  for(let i=0;i<4;i++)ring(.614,.659,tint,.91,i*Math.PI/2,.77)

  let yaw=2.68,dragX,moved=false,frame,previous=0,time=0,lastYaw
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const down=e=>{
    canvas.setPointerCapture(e.pointerId)
    dragX=e.clientX
  }
  const move=e=>{
    if(!canvas.hasPointerCapture(e.pointerId))return
    yaw+=(e.clientX-dragX)*.013
    dragX=e.clientX
    moved=true
  }
  canvas.addEventListener('pointerdown',down)
  canvas.addEventListener('pointermove',move)
  function draw(now){
    frame=requestAnimationFrame(draw)
    if(previous&&now-previous<31)return
    const dt=reduced?0:Math.min(.075,(now-previous)/1000)
    previous=now
    const ratio=Math.min(2,devicePixelRatio)
    const w=Math.floor(canvas.clientWidth*ratio),h=Math.floor(canvas.clientHeight*ratio)
    if(!w||!h)return
    if(reduced&&lastYaw===yaw&&w===canvas.width&&h===canvas.height)return
    lastYaw=yaw
    if(w!==canvas.width||h!==canvas.height){
      canvas.width=w
      canvas.height=h
    }
    if(renderer.domElement.width!==w||renderer.domElement.height!==h)renderer.setSize(w,h,false)
    time+=dt
    camera.aspect=w/h
    camera.position.set(0,1.61,Math.max(4.99,3.2/camera.aspect))
    camera.lookAt(0,1.04,0)
    camera.updateProjectionMatrix()
    platform.rotation.y=time*.44
    actor.update(dt,{yaw:yaw+(moved?0:.22*Math.sin(time*.81)),pitch:-.19+.012*Math.sin(time*1.65)})
    renderer.render(scene,camera)
    ctx.clearRect(0,0,w,h)
    ctx.drawImage(renderer.domElement,0,0)
  }
  draw(performance.now())
  return ()=>{
    cancelAnimationFrame(frame)
    canvas.removeEventListener('pointerdown',down)
    canvas.removeEventListener('pointermove',move)
    actor.dispose()
    platform.children.forEach(m=>{m.geometry.dispose();m.material.dispose()})
    renderer.renderLists.dispose()
  }
}
