import * as T from 'three'
import {EVOLUTIONS} from './evolutions.js'

const electric=new Set(['tesla','thunder','plasma','spark','railgun','trident','smg','judgement','tempest','spear'])
const orbital=new Set(['vortex','nova','quasar','pulsar','cyclone','minigun','shuriken','echo','orion','saw','seraph',
  'compass','kraken','lotus','nebula','chronos','abyss','bell'])
const crystal=new Set(['frost','prism','aurora','eclipse','phantom','icicle'])
const axis=new T.Vector3(1,0,0)
const tau=Math.PI*2

// Each instance is a luminous voxel or a segment between two voxels.
// Face its wide side towards the camera, so even a discharge running along
// the barrel is legible from behind. Depth testing keeps the far side hidden.
function particles(group,color,firstPerson){
  const geometry=new T.PlaneGeometry(2,2)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{tint:{value:new T.Color(color)},opacity:{value:1},firstPerson:{value:firstPerson}},
    vertexShader:`
      varying vec2 coord, lens;
      varying float extent, haze;
      void main(){
        mat4 m=modelViewMatrix*instanceMatrix;
        float radius=length(m[1].xyz);
        float span=length(m[0].xy);
        vec2 along=span>0.000001 ? m[0].xy/span : vec2(1.,0.);
        extent=max(0.,span/radius-1.);
        // The first two instances carry diffuse light from the receiver.
        haze=gl_InstanceID<2 ? 1. : 0.;
        coord=position.xy*vec2(extent+4.,4.);
        vec4 p=m[3];
        p.xy+=mat2(along,vec2(-along.y,along.x))*coord*radius;
        p.z+=position.x*m[0].z;
        lens=p.xy/max(.001,-p.z);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform vec3 tint;
      uniform float opacity;
      uniform bool firstPerson;
      varying vec2 coord, lens;
      varying float extent, haze;
      void main(){
        vec2 d=vec2(max(0.,abs(coord.x)-extent),abs(coord.y));
        float edge=max(d.x,d.y);
        float glow=max(0.,1.-length(d)*.25);
        float core=(1.-haze)*(1.-smoothstep(.88,1.08,edge));
        float white=core*(1.-smoothstep(.42,.63,edge));
        float alpha=max(core,glow*glow*mix(.79,.43,haze));
        // Even a wide orbit stays clear of the reticle in portrait mode.
        if(firstPerson)alpha*=smoothstep(.045,.09,length(lens));
        gl_FragColor=vec4(mix(tint,vec3(1.,.98,.88),white),alpha*opacity);
        #include <colorspace_fragment>
      }`,
  })
  const mesh=new T.InstancedMesh(geometry,material,36)
  mesh.name='Aura'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false
  group.add(mesh)
  return mesh
}

// Positions are in receiver-local millimetres, shared by first-person
// hands and the co-op rig. No particle objects are allocated during play.
export function evolutionAura({group,weapon:{id},small,front,energy},firstPerson=false){
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const mesh=particles(group,EVOLUTIONS[id].color,firstPerson)
  const lights=group.getObjectByName('Ogniwa')
  const pose=new T.Object3D(),delta=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3()
  const width=small?85:121
  function point(x,y,z,r,angle=0){
    if(r<.4)return
    pose.position.set(x,y,z)
    pose.rotation.set(0,0,angle)
    pose.scale.setScalar(r)
    pose.updateMatrix()
    mesh.setMatrixAt(mesh.count++,pose.matrix)
  }
  function segment(r){
    delta.subVectors(b,a)
    pose.position.lerpVectors(a,b,.5)
    pose.scale.set(delta.length()*.5+r,r,r)
    pose.quaternion.setFromUnitVectors(axis,delta.normalize())
    pose.updateMatrix()
    mesh.setMatrixAt(mesh.count++,pose.matrix)
    a.copy(b)
  }
  function arcs(t,power){
    for(let side=-1;side<=1;side+=2){
      a.set(side*63,41,front*.16)
      for(let i=1;i<=9;i++){
        const f=i/9,k=Math.sin(Math.PI*f)
        const flicker=Math.sin(t*19+side*i*5.2)*Math.cos(t*7+i)
        b.set(side*(63+k*(78+31*flicker)),41+k*(80+34*Math.sin(i*9+t*16)),front*(.16+.72*f))
        segment((3.2+.65*Math.sin(i+t*8))*power)
      }
    }
  }
  function comets(t,power){
    for(let j=0;j<3;j++){
      for(let i=0;i<8;i++){
        const angle=t*2.35+j*tau/3-i*.135
        const r=width*(1.43+.12*Math.cos(2*angle))
        point(r*Math.cos(angle),47+r*.84*Math.sin(angle),front*(.57+.19*Math.sin(angle+j)),
          (11-i*1.22)*power,angle)
      }
    }
  }
  function sparks(t,power,count){
    const ice=crystal.has(id)
    for(let i=0;i<count;i++){
      const age=(t*(ice?.53:.84)+i*.618)%1
      const x=(i%2?1:-1)*(width*(.72+.53*age)+22*Math.sin(5*age+i*3.7))
      const y=ice?209-155*age:18+157*age
      const z=front*(.18+.68*((i*.414)%1))
      const size=(5+i%4*1.65)*Math.sin(age*Math.PI)**.62*power
      point(x,y,z,size,ice?Math.PI/4:age*2.8+i)
      if(i%3===0)point(x*.95,y+(ice?21:-21),z,size*.48,Math.PI/4)
    }
  }
  return (time,aim,shot)=>{
    const t=reduced?time*.18:time
    const pulse=1+.18*Math.sin(t*3.6)
    if(lights){
      if(firstPerson&&energy)lights.material.color.multiplyScalar(pulse)
      else lights.material.color.setScalar(pulse+1.5*Math.max(0,1-shot*7))
    }
    mesh.visible=aim<.85
    if(!mesh.visible)return
    const power=1+(reduced?0:.53*(1-T.MathUtils.smoothstep(shot,0,.24)))
    mesh.material.uniforms.opacity.value=1-T.MathUtils.smoothstep(aim,.04,.85)
    mesh.count=0
    point(-width*.79,44,front*.42,32*pulse*power)
    point(width*.69,74,front*.69,29*pulse*power)
    if(electric.has(id)){
      arcs(t,power)
      sparks(t,power,9)
    }else if(orbital.has(id)){
      comets(t,power)
      sparks(t,power,6)
    }else sparks(t,power,18)
    mesh.instanceMatrix.needsUpdate=true
  }
}
