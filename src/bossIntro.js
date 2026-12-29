import * as T from 'three'

const {lerp,clamp,smoothstep}=T.MathUtils
const tau=2*Math.PI
export const BOSS_TIME=4.8
export const REVEAL=1.82

// Orbit direction, starting elevation, orbit arc, fragments, crest rays.
// Materials and geometry exist only during the encounter reveal.
const styles={
  sultan:  [ 1,.40,.96,'coin',12],
  jade:    [-1,.25,.93,'fang',7],
  furnace: [-1,.23,.82,'cinder',8],
  admiral: [ 1,.61,.90,'tide',6],
  frost:   [ 1,.22,.93,'ice',6],
  ronin:   [-1,.64,.94,'petal',5],
  matrix:  [ 1,.81,1.08,'pixel',4],
  ra:      [-1,.21,1.20,'sun',16],
  spore:   [ 1,.28,.97,'spore',9],
  abyss:   [-1,.92,1.32,'shard',10]
}

// A rotating crest in world space, occluded by the boss. The divisions
// follow each boss's motif, from six ice crystals to sixteen sun rays.
function crest(color,rays){
  return new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    uniforms:{ink:{value:color},teeth:{value:rays},time:{value:0},energy:{value:0}},
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      varying vec2 p;
      void main(){
        p=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      uniform vec3 ink;
      uniform float teeth,time,energy;
      float line(float d,float w){
        float aa=max(.001,fwidth(d));
        return 1.-smoothstep(w,w+aa,abs(d));
      }
      void main(){
        float r=length(p),a=atan(p.y,p.x);
        float arc=(a+.21*time)*teeth;
        float rune=abs(fract(arc/6.283185+.5)-.5);
        float cut=abs(r-.546)+rune*.31;
        float glyph=line(cut-.054,.004)+line(cut,.014);
        float ticks=line(r-.539,.015)*smoothstep(.85,.96,cos((a-.34*time)*teeth*6.));
        float rings=line(r-.48,.009)+line(r-.616,.003)+line(r-.637,.006)*smoothstep(-.8,-.4,cos(arc));
        float corona=pow(max(0.,cos(arc)),16.)*exp(-abs(r-.64)*9.);
        float rim=exp(-19.*abs(r-.615))+.6*exp(-28.*abs(r-.48));
        float halo=1.-smoothstep(.46,.79,r);
        float gold=max(rings,max(glyph,ticks));
        vec3 col=mix(vec3(.009,.013,.046),ink,.18+.14*sin(time*2.+r*22.));
        col+=ink*(.65*rim+1.24*corona)+gold*(ink*1.35+vec3(.48));
        gl_FragColor=vec4(col,energy*min(1.,.79*halo+gold+.6*rim+corona));
        #include <colorspace_fragment>
      }`
  }))
}

export function bossScene(g){
  const e=g.boss, [sign,elevation,arc,kind,rays]=styles[e.kind]
  const root=new T.Group()
  root.position.set(e.position.x,0,e.position.z)
  root.rotation.y=e.model.rotation.y
  const size=new T.Box3().setFromObject(e.model,true).getSize(new T.Vector3())
  const height=Math.max(size.y,e.height)
  const center=e.position.y+height*(e.kind==='admiral'?.32:.52)
  const color=new T.Color(e.cfg.color), white=new T.Color(0xfff9eb)
  const seal=crest(color,rays)
  seal.position.set(0,center+.14*height,-Math.max(size.z*.47,1.42))
  root.add(seal)
  const cube=new T.BoxGeometry()
  const material=new T.MeshBasicMaterial({transparent:true,depthWrite:false})
  const count=114
  const motes=new T.InstancedMesh(cube,material,count+rays*3)
  motes.frustumCulled=false
  motes.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const obj=new T.Object3D()
  for(let i=0;i<motes.count;i++){
    motes.setColorAt(i,i%5===1?white:color.clone().lerp(white,i%4*.11))
  }
  root.add(motes)
  // Two expanding ripples on the floor, plus a segmented crown behind the silhouette.
  const wave=new T.RingGeometry(.963,1,48)
  const rings=[0,1].map(i=>{
    const mesh=new T.Mesh(wave,new T.MeshBasicMaterial({color:i?white:color,transparent:true,depthWrite:false,side:T.DoubleSide}))
    mesh.rotation.x=-Math.PI/2
    mesh.position.y=.07+i*.01
    root.add(mesh)
    return mesh
  })
  const rim=new T.PointLight(color,0,13,1.5)
  rim.position.set(0,center+.5,-1.7)
  root.add(rim)
  g.world.add(root)
  const target=new T.Vector3()
  const wideTarget=new T.Vector3(e.position.x,center-.095*height,e.position.z)
  const pose=(i,x,y,z,w,h,d,rx,ry,rz)=>{
    obj.position.set(x,y,z)
    obj.rotation.set(rx,ry,rz)
    obj.scale.set(w,h,d)
    obj.updateMatrix()
    motes.setMatrixAt(i,obj.matrix)
  }
  function effects(t,gentle){
    const kick=smoothstep(t,REVEAL-.36,REVEAL+.08)
    const blast=1-(1-smoothstep(t,REVEAL-.08,REVEAL+1.55))**2
    rim.intensity=10+59*kick-40*blast
    const power=smoothstep(t,.12,1.63)*(1-smoothstep(t,4.14,4.57))
    seal.material.uniforms.energy.value=power
    seal.material.uniforms.time.value=sign*(gentle?.42*t:t+blast*1.1)
    seal.scale.setScalar(height*(gentle?2.36:1.55+1.08*kick-.25*blast))
    material.opacity=.95*(1-smoothstep(t,3.98,4.52))
    rings.forEach((mesh,i)=>{
      const u=clamp((t-REVEAL-i*.15)/1.14,0,1)
      mesh.scale.setScalar(1.3+7*(1-(1-u)**3))
      mesh.material.opacity=u>0?(1-u)*.85:0
    })
    for(let i=0;i<rays*3;i++){
      const a=i*tau/(rays*3)+sign*(t*.11+blast*.19)
      const r=height*(.48+.38*kick+.034*Math.cos(a*rays))
      const length=(i%3===0?.34:.068)*height*(1.15-.6*blast)
      pose(count+i,Math.sin(a)*r,center+Math.cos(a)*r,-2.16,
        i%3===0?.094:.057,length*kick,.07,0,0,-a)
    }
    for(let i=0;i<count;i++){
      const seed=i*137%101/101
      const u=(i*.618+t*(.16+.16*seed))%1
      const a=tau*i/count+sign*(t*(.44+seed*.33)+blast*.57)
      let r=1.85+1.78*seed+blast*(.9+seed*3)
      let y=u*(height+2)+1.55*Math.sin(blast*Math.PI)
      const scale=(.04+seed*.085)*Math.sin(u*Math.PI)
      let w=scale,h=scale,d=scale,spin=a*3+t*4
      switch(kind){
        case 'coin': w*=1.33;d*=.24;break
        case 'fang': h*=3.7;spin=.66*Math.sin(a);break
        case 'cinder': y+=Math.sin(a*7)*.8;h*=1.65;break
        case 'tide': w*=3.6;y=center+Math.sin(a*3+t)*1.3+seed*1.6;spin=0;break
        case 'ice': h*=4.1;y=height+1-y*.82;spin=-.31;break
        case 'petal': w*=1.8;d*=.18;y=height+2-y;break
        case 'pixel': h*=i%4?1:6;spin=0;r+=Math.floor(u*6)*.12;break
        case 'sun': h*=3;spin=-a;y=center+r*Math.cos(a);break
        case 'spore': r+=Math.sin(u*9)*.54;w*=1.35;h*=1.35;break
        case 'shard': h*=3.3;spin=-a+t;r+=1.3*(1-u);break
      }
      // Keep foreground streaks away from the face, even in the close-up.
      const x=Math.sin(a)*r
      const z=kind==='sun'?-1.35:Math.cos(a)*r*.69
      pose(i,x,y,Math.abs(x)<height*.32?-Math.abs(z)-1:z,w,h,d,spin*.5,spin*.7,spin)
    }
    motes.instanceMatrix.needsUpdate=true
  }
  function frame(dt,seconds,reduced,gentle){
    const t=reduced?2.77:seconds
    const u=t/BOSS_TIME
    g.enemies.previewBoss(reduced?0:dt,u)
    const release=smoothstep(t,1.19,1.97)
    const focus=smoothstep(t,2.1,4.4)
    const angle=e.model.rotation.y+sign*(gentle?.18-.31*u:arc*(1-u)-.52*release-.18)
    const camera=g.camera
    const reach=Math.max(height*1.62,size.x*1.07/camera.aspect)
    const close=Math.max(height,size.x*.81)*(1.12-.25*smoothstep(t,0,1.32))
    const wide=Math.min(10.3,reach)*(1-.09*focus)
    const dist=gentle?wide*(.9+.1*release):lerp(close,wide,release)
    const y=lerp(gentle?center*.62:height*elevation+e.position.y,center*.41,release)
    g.pos.set(e.position.x+dist*Math.sin(angle),Math.max(.34,y),e.position.z+dist*Math.cos(angle))
    e.glint.getWorldPosition(target)
    target.y+=.13*height*(smoothstep(t,0,1.5)-1)
    target.lerp(wideTarget,gentle?.86+.14*release:release)
    camera.lookAt(target)
    const kick=g.prefs.shake&&!reduced?Math.sin(46*t)*.018*(1-smoothstep(Math.abs(t-REVEAL),0,.26)):0
    if(!gentle)camera.rotateZ(kick+sign*(.065*(1-release)-.026*Math.sin(Math.PI*focus)))
    const widthFov=T.MathUtils.radToDeg(2*Math.atan(size.x*.62/(dist*camera.aspect)))
    camera.fov=lerp(40,Math.max(53,widthFov),gentle?1:release)+Math.max(0,1-camera.aspect)*9
    effects(t,gentle||reduced)
  }
  return {frame,dispose(){
    root.removeFromParent()
    motes.dispose()
    seal.geometry.dispose()
    seal.material.dispose()
    cube.dispose()
    material.dispose()
    wave.dispose()
    for(const mesh of rings)mesh.material.dispose()
    rim.dispose()
  }}
}
