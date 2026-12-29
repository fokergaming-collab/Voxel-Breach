import * as T from 'three'
import {buildFrame,center} from './portalFrames.js'

// Lobes, signed spiral pitch and deformation of the throat. Straight rays
// read as the sun and snowflake, curved arms as waves, petals and embers.
const flows = {
  market:[3,1,.012], jungle:[4,-.53,.042], crater:[7,.34,.028],
  harbor:[2,-1.64,.014], alpine:[6,.025,.065], sakura:[5,-.17,.064],
  neon:[8,-.24,.037], desert:[12,.046,.023], fungus:[3,-1.23,.038], void:[2,1.24,.083],
}

// Use the same vertices as the inner edge of the frame. The interpolated
// radius reaches 1 exactly at its silhouette, including non-circular gates.
function vortex(outline,hue,glow,flow) {
  const pos = [0,center,0], index = []
  outline.forEach(([x,y],i)=>{
    pos.push(x,y,0)
    index.push(0,i+1,1+(i+1)%outline.length)
  })
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('radius',new T.Float32BufferAttribute([0,...outline.map(()=>1)],1))
  geometry.setIndex(index)
  const material = new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{hue:{value:hue},glow:{value:glow},flow:{value:flow},time:{value:0},opening:{value:0}},
    vertexShader:`
      attribute float radius;
      varying float edge;
      varying vec2 uvGate, viewOffset;
      void main(){
        edge=radius;
        vec3 eye=cameraPosition-(modelMatrix*vec4(0.,2.,0.,1.)).xyz;
        viewOffset=eye.xy/max(length(eye),.01);
        uvGate=(position.xy-vec2(0.,2.))/1.68;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform vec3 hue,glow,flow;
      uniform float time,opening;
      varying float edge;
      varying vec2 uvGate,viewOffset;

      // Sparse lights in the tunnel. Fade subpixel dots in distant views.
      float stars(vec2 p){
        vec2 cell=floor(p);
        vec3 h=fract(cell.xyx*vec3(.1031,.1030,.0973));
        h+=dot(h,h.yzx+33.33);
        vec3 seed=fract((h.xxy+h.yzz)*h.zyx);
        float d=length(fract(p)-.2-.6*seed.xy);
        float px=max(fwidth(p.x),fwidth(p.y));
        return smoothstep(.7,1.,seed.z)*(1.-smoothstep(.03,.07+px,d))/(1.+px*6.);
      }
      void main(){
        // A small view-dependent shift makes the vanishing point recede
        // while the rim stays anchored to the masonry.
        vec2 p=uvGate+viewOffset*(1.-edge)*.55;
        float r=length(p);
        float a=atan(p.y,p.x+.00001);
        float depth=log(.09+r);
        float phase=a-2.36*time/flow.x;
        float twist=phase+flow.y*(2.65*r+1.06*depth);
        float ripple=.23*sin(7.*twist+time)+.37*sin(5.*twist-.96*time);
        float swirl=flow.x*twist+ripple*(.25+.75*abs(flow.y));
        float arc=.5+.5*cos(swirl);
        float filament=.5+.5*cos(3.*swirl+2.1*sin(4.*r+time));
        // Moving caustics compress as they approach the far end of the
        // tunnel. Use a second, slower current under the bright ridges.
        float waves=.5+.5*sin(14.*depth+4.4*time+.6*ripple);
        float sheet=.5+.5*sin(2.*a-9.*depth-2.8*time+.53*sin(swirl));
        float stream=pow(sheet,9.)*smoothstep(.1,.45,r)*(1.-edge);
        float rim=pow(edge,4.);
        vec3 lit=mix(glow,hue,smoothstep(.15,.94,edge+.17*sin(swirl)));
        vec3 color=vec3(.004,.006,.026)
          +lit*(.025+arc*arc*(.23+.87*filament*filament)+.19*waves*waves)*smoothstep(.07,.6,r)
          +mix(glow,hue,.44)*stream*.64
          +hue*rim*(.85+.28*waves)
          +vec3(.4,.99,1.)*pow(edge,34.);
        vec2 rot=vec2(cos(.23*time),sin(.23*time));
        vec2 layer=mat2(rot.x,-rot.y,rot.y,rot.x)*p;
        float spark=stars(layer*12.)+stars(p*22.-.3*time);
        color+=mix(hue,vec3(1.),.65)*spark*(1.15+.72*waves);
        float ring=abs(r-.165-flow.z*(.5+cos(phase*flow.x)));
        color+=glow*(.013/(.012+ring))+hue*(.011/(.003+ring));
        color+=vec3(.84,1.,1.)*pow(max(0.,1.-r*5.6),6.)*(1.3+.38*sin(time*2.7));
        // The vortex ignites at the center and expands to meet the frame.
        if(edge>opening)discard;
        color+=vec3(.6,1.,1.)*(1.-opening)*smoothstep(opening-.09,opening,edge);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  return new T.Mesh(geometry,material)
}

// Only the ground picks up the gate's glow. No point lights or shadow passes.
function pool(hue) {
  const geometry = new T.CircleGeometry(3.43,32)
  const rgb = new Float32Array(geometry.attributes.position.count*3)
  hue.toArray(rgb)
  geometry.setAttribute('color',new T.BufferAttribute(rgb,3))
  const mesh = new T.Mesh(geometry,new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  }))
  mesh.rotation.x=-Math.PI/2
  mesh.position.y=.029
  return mesh
}

function sparks(parent,theme,hue,glow,reduced) {
  const petals=theme==='sakura', embers=theme==='crater', ice=theme==='alpine'
  const shape=petals||ice?new T.OctahedronGeometry():new T.BoxGeometry()
  const mesh=new T.InstancedMesh(shape,new T.MeshBasicMaterial(),reduced?14:52)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,center,0),3.3)
  const pale=hue.clone().lerp(new T.Color(0xffffff),.67)
  const part=new T.Object3D()
  for(let i=0;i<mesh.count;i++)mesh.setColorAt(i,i%3===0?pale:i%2?hue:glow)
  parent.add(mesh)
  return (time,opening)=>{
    for(let i=0;i<mesh.count;i++) {
      const t=(time*(.19+.13*(i%3))+i*.618034)%1, a=i*2.39996+time*.83
      const r=opening*(.4+1.66*t), y=embers?4.1*t-2:ice||petals?2-4*t:Math.sin(a)*r
      const size=(.026+.014*(i%4))*Math.sin(Math.PI*t)*opening
      part.position.set(Math.cos(a)*r,center+y,(i%4?1:-1)*(.12+1.62*t))
      part.rotation.set(a,i+time,-a)
      part.scale.set(size,size*(embers||ice?3:petals?1.67:1.28),size*.63)
      part.updateMatrix()
      mesh.setMatrixAt(i,part.matrix)
    }
    mesh.instanceMatrix.needsUpdate=true
  }
}

export function createPortal(root,{theme,exit}) {
  const gate=new T.Group()
  gate.name='Portal'
  gate.position.set(exit.x,0,exit.z)
  root.add(gate)
  const {outline,hue,glow,inlay}=buildFrame(gate,theme)
  const fx=new T.Group()
  fx.visible=false
  gate.add(fx)
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const field=vortex(outline,hue,glow,flows[theme]), pad=pool(hue)
  fx.add(field,pad)
  const animate=sparks(fx,theme,hue,glow,reduced)
  const power=hue.clone().lerp(new T.Color(0xffffff),.36)
  let age=0
  function update(dt) {
    if(!fx.visible)return
    age+=dt
    // Keep the doorway visibly active even with OS motion reduction.
    // Skip the flash and use a slower current with gentler illumination.
    const t=reduced?age*.35:age, opening=reduced?1:T.MathUtils.smoothstep(age,0,.53)
    const pulse=Math.sin(3*t)*(reduced?.3:1)
    inlay.material.color.copy(power).multiplyScalar(.92+.08*pulse)
    field.material.uniforms.time.value=t
    field.material.uniforms.opening.value=opening
    pad.material.opacity=opening*(.47+.09*pulse)
    animate(t,opening)
  }
  return {open(){fx.visible=true;update(0)},update}
}
