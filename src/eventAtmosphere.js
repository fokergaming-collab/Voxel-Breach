import * as T from 'three'
import { randomSource } from './random.js'

// Keep the world's original materials. Re-light them with the same colours
// as the sky and its reflected light, including the underside of overhangs.
const direction = [.5, .39, -1]
export const eventSkies = {
  blood: {
    zenith: 0x21071f, horizon: 0xeb3442, sun: 0xff5443, sky: 0xee768c, groundLight: 0xea3948,
    light: 4.65, ambient: 1.94, direction, night: true, fog: .021, motes: [810, .67, .084, 0xff6345],
  },
  meteors: {
    zenith: 0x1d1b40, horizon: 0xff7141, sun: 0xff993e, sky: 0xafc3ff, groundLight: 0xfc7045,
    light: 5.2, ambient: 2, direction, night: true, fog: .018, motes: [880, -1.32, .088, 0xffbf55],
  },
  gravity: {
    zenith: 0x161645, horizon: 0x42c8ee, sun: 0x9befff, sky: 0xc3acff, groundLight: 0x49afff,
    light: 4.2, ambient: 2.45, direction, night: true, fog: .014, motes: [660, 1.44, .092, 0xb5ffff],
  },
  gold: {
    zenith: 0xfa8935, horizon: 0xffea81, sun: 0xffdc73, sky: 0xffe6af, groundLight: 0xff9623,
    light: 5.4, ambient: 2.24, direction, night: false, fog: .019, motes: [990, -.76, .13, 0xffff87],
  },
  invasion: {
    zenith: 0x06102a, horizon: 0x35d195, sun: 0x73ff9a, sky: 0x96ddff, groundLight: 0x56da8f,
    light: 4.5, ambient: 2, direction, night: true, fog: .021, motes: [825, -2.54, .086, 0x72ff7e],
  },
  hunter: {
    zenith: 0x190e2d, horizon: 0xe34973, sun: 0xff7954, sky: 0xbd99ff, groundLight: 0xfb6a48,
    light: 4.26, ambient: 2, direction, night: true, fog: .022, motes: [390, -.38, .074, 0xffad5c],
  },
  rift: {
    zenith: 0x2d0b60, horizon: 0xdb58ee, sun: 0xff84e5, sky: 0x68f7ff, groundLight: 0xa455ff,
    light: 4.35, ambient: 2.5, direction, night: true, fog: .017, motes: [720, .28, .122, 0x48fff7],
  },
  ammo: {
    zenith: 0x1035a5, horizon: 0x50e2fb, sun: 0xffff91, sky: 0x96ecff, groundLight: 0x4681ff,
    light: 4.36, ambient: 2.41, direction, night: true, fog: .015, motes: [615, 2.53, .078, 0xffed51],
  },
}

// One sky pass per arena. The intro approaches the celestial body from
// spawn; the tangent plane keeps it round as the player looks around.
const celestial = {
  blood: `
    // A stepped, backlit lunar limb, maria and overlapping impact craters.
    float pulse = .9+.1*sin(elapsed*1.65);
    color += vec3(.92,.032,.006)*pulse*exp(-abs(r-1.)*3.);
    if (r <= 1.) {
      float rock = billows(q*3.4) + .17*noise(q*22.);
      float shade = floor(rock*6.)/6.;
      vec3 moon = mix(vec3(.34,.001,.012),vec3(1.27,.079,.053),
                      clamp(1.31*shade + q.y*.35 - q.x*.24,0.,1.));
      for (int i=0; i<17; ++i) {
        vec2 center = vec2(hash(vec2(i,4)),hash(vec2(i,8)))*1.84-.92;
        float size = .045+.17*pow(hash(vec2(i,14)),1.6);
        float d = length((q-center)*vec2(1.,1.14))/size;
        if (d<1.) moon *= d>.77 && q.y<center.y ? 1.45 : .62;
      }
      moon += vec3(.85,.24,.14)*pow(r,12.);
      if (r>.947) moon += vec3(.66,.28,.13);
      color = moon;
    }`,
  gravity: `
    // An ice giant with a rotating cloud deck, a gap in its rings and
    // the front half of the rings crossing the planet's shadow.
    vec2 k = mat2(.925,-.38,.38,.925)*q;
    float orbit = length(k*vec2(1.,4.5));
    if (r<.96) {
      float z = sqrt(.96-r*r);
      float bands = noise(vec2(k.x+elapsed*.025, (k.y+.19*z)*18.));
      float sun = clamp(.64*z+.45*k.y-.61*k.x,.04,1.);
      color = mix(vec3(.22,.15,1.),vec3(.21,1.,1.),bands)*sun + vec3(.18,.48,.91)*pow(r,11.);
    }
    if ((r>.96 || k.y<0.) && orbit>1.17 && orbit<1.97 && abs(orbit-1.68)>.056) {
      color = mix(color, vec3(.76,.88,1.),.43+.4*sin(orbit*33.+.18*elapsed));
    }
    vec2 satellite = vec2(1.93*cos(elapsed*.29),.72*sin(elapsed*.29));
    if (length(q-satellite)<.091) color = vec3(.94,.77,1.);`,
  gold: `
    float rays = .74+.16*cos(a*12.+elapsed*.72)+.1*cos(a*36.-elapsed*.58);
    color += vec3(1.,.52,.04)*rays*exp(-r*.7);
    float d = abs(q.x)+abs(q.y)*.86;
    if (d<.94) {
      float facet = step(.55,d);
      color = mix(vec3(1.,.38,.008),vec3(1.,.97,.45),.48+.38*sign(q.y)*sign(q.x)*facet+.14*sign(q.y));
      if (d>.86 || facet==0.) color = vec3(1.,1.,.75);
    }
    if (abs(d-1.14)<.027) color = vec3(1.,.92,.28);`,
  invasion: `
    float spin = a*5. + elapsed*1.7 + 4.*r;
    float rim = .84+.05*sin(spin)+.035*sin(9.*a-elapsed*1.1);
    color += vec3(.08,.69,.32)*exp(-abs(r-rim)*3.);
    if (r < rim) {
      color = vec3(.002,.016,.034) + vec3(.018,.19,.16)*pow(r/rim,3.)*(1.+sin(spin+6.*r));
    }
    if (abs(r-rim)<.05 || (abs(r-1.13)<.024 && cos(9.*a+elapsed)>.1)
                        || (abs(r-1.32)<.04 && sin(18.*a-elapsed)>.46)) color = vec3(.52,1.,.58);
    color += vec3(.24,1.,.51)*exp(-abs(r-rim)*19.);`,
  hunter: `
    float blink = smoothstep(.96,1.,cos(elapsed*1.23));
    float eye = abs(q.y)*1.44 + q.x*q.x*.62 + blink*.83;
    color += vec3(.86,.06,.025)*exp(-abs(eye-.7)*4.);
    if (eye<.7) {
      float pupil = abs(q.x-.14*sin(elapsed*.81))+.27*abs(q.y);
      color = vec3(1.,.31,.04)*(.69+.19*cos(a*33.)+.27*noise(q*8.));
      color += vec3(.78,.58,.21)*exp(-abs(pupil-.17)*8.);
      if (pupil<.16) color = vec3(.021,.002,.013);
    }
    if (abs(r-1.17)<.028 && cos(4.*a+elapsed)>.17) color = vec3(1.,.5,.18);`,
}

// Wider sky effects continue across the horizon behind the player.
const horizon = {
  meteors: `
    color += sunlight*(.11*pow(angle,8.)+.7*pow(angle,180.));
    // Offset the streaks per column, so there is no synchronised reset.
    vec2 trail = vec2(dir.x+.67*dir.y+dir.z*.34,dir.y)*9.;
    float lane = floor(trail.x);
    float seed = hash(vec2(lane,1.));
    float t = fract(trail.y*.134+seed+elapsed*(.11+.17*seed));
    float w = abs(fract(trail.x)-.24-.5*seed);
    float core = length(vec2(w,t*6.));
    float fire = (1.-smoothstep(.0,.24,t))*(1.-smoothstep(.015,.071,w));
    float haze = exp(-w*8.)*(1.-smoothstep(.0,.31,t));
    color += (vec3(1.,.24,.027)*(fire+.44*haze)+vec3(1.,.85,.57)*(1.-smoothstep(.023,.081,core)))
               * smoothstep(.02,.16,dir.y);`,
  rift: `
    float crack = dir.x*.86+dir.z*.36+.09*sin(dir.y*18.+.4*elapsed);
    float glint = noise(vec2(floor(dir.y*51.),floor(elapsed*4.)));
    crack += .21*(noise(vec2(dir.y*45.,elapsed*.21))-.5);
    crack += step(.78,glint)*.15*(glint-.89)*8.;
    if (crack<0.) color = color.grb*vec3(.35,.68,1.32);
    color += vec3(.1,.76,1.)*exp(-abs(crack)*11.);
    if (abs(crack)<.009 || abs(crack+.045)<.003) color = vec3(.92,1.,1.);
    if (abs(crack-.082)<.005) color = vec3(1.,.09,.77);
    color += vec3(.67,.02,.56)*step(.89,glint)*exp(-abs(crack)*4.);`,
  ammo: `
    // Electric cartridge trails on a looping figure-eight orbit.
    vec2 orbit = vec2(dir.x+.45*dir.z,dir.y-.38);
    float field = orbit.y - .087*sin(orbit.x*9.);
    for (int i=0; i<2; ++i) {
      float side = float(i)*2.-1.;
      float delta = abs(i==0 ? field : orbit.y+.087*sin(orbit.x*9.));
      float phase = fract(.74*elapsed+side*orbit.x*1.37);
      vec3 tint = i==0 ? vec3(1.,.73,.02) : vec3(.09,1.,.57);
      float glow = min(phase,1.-phase);
      color += tint*exp(-delta*53.)*(.44+1.53*exp(-glow*11.));
      if (delta<.003 || (phase<.062 && delta<.011)) color = tint+vec3(.48,.48,.28);
    }`,
}

export function eventSkyLight(eventId) {
  if (horizon[eventId]) return horizon[eventId]
  return `
    color += sunlight*(.13*pow(angle,11.)+.35*pow(angle,81.));
    if (angle>.90) {
      vec3 right = normalize(cross(sunDir, vec3(0.,1.,0.)));
      vec3 up = cross(right, sunDir);
      vec2 q = vec2(dot(dir,right),dot(dir,up)) / .118;
      // Compensate for radial stretching away from the screen centre.
      vec3 view = vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
      vec2 tilt = vec2(dot(right,view),dot(up,view));
      float facing = max(.44,-dot(sunDir,view));
      q += tilt * dot(q,tilt) / (facing*(1.+facing));
      q = (floor(q*36.)+.5)/36.;
      float r = length(q);
      float a = atan(q.y,q.x);
      ${celestial[eventId]}
    }`
}

// Keep moving decorations in a separate group: they cannot enter the
// arena's static bullet-impact index. The arena owns all GPU resources.
export function eventEffects(root, eventId, elapsed) {
  if (eventId === 'meteors') return meteorShower(root)
  if (eventId === 'gravity') return levitatingRocks(root, elapsed)
  if (eventId === 'hunter') return hunterAura(root, elapsed)
}

function cubes(parent, count, lit = false) {
  const material = lit ? new T.MeshLambertMaterial() : new T.MeshBasicMaterial({fog:false})
  const batch = new T.InstancedMesh(new T.BoxGeometry(), material, count)
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  batch.frustumCulled = false
  parent.add(batch)
  return batch
}

function levitatingRocks(root, elapsed) {
  const group = new T.Group()
  root.add(group)
  const random = randomSource('orbit')
  const rocks = cubes(group, 124, true)
  const prism = new T.Object3D()
  const orbit = Array.from({length:rocks.count}, (_, i) => {
    const distance = 14 + random()*29, angle = random()*Math.PI*2
    const shard = i%4===0
    rocks.setColorAt(i, new T.Color(shard ? 0x7affff : i%2 ? 0x6a69a6 : 0x413b7a))
    return {x:Math.cos(angle)*distance, z:Math.sin(angle)*distance,
      y:11+random()*11, size:shard ? .24 : .22+random()**3*1.72, speed:.07+random()*.19}
  })
  return () => {
    const t = elapsed.value
    group.rotation.y = t*.024
    orbit.forEach(({x,y,z,size,speed},i) => {
      prism.position.set(x, y+1.6*Math.sin(t*.6+i), z)
      prism.scale.set(size,.82*size,1.14*size)
      prism.rotation.set(t*speed, i-t*speed, i+speed*t)
      prism.updateMatrix()
      rocks.setMatrixAt(i,prism.matrix)
    })
    rocks.instanceMatrix.needsUpdate = true
  }
}

function groundMark(group, uniforms, fragment) {
  const mesh = new T.Mesh(new T.PlaneGeometry(2,2), new T.ShaderMaterial({
    transparent:true, depthWrite:false, uniforms,
    vertexShader:`
      varying vec2 offset;
      void main(){
        offset=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 offset;
      uniform float progress, flash;
      void main(){
        float r=length(offset);
        float a=atan(offset.y,offset.x);
        ${fragment}
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }))
  mesh.rotation.x = -Math.PI/2
  mesh.position.y = .042
  group.add(mesh)
  return mesh
}

function hunterAura(root, elapsed) {
  const group = new T.Group()
  root.add(group)
  group.visible = false
  const halo = groundMark(group, {progress:elapsed}, `
    float blade = fract((a+progress*.65)*1.90986);
    float teeth = step(.67+blade*.19,r)*step(r,.9);
    float inner = 1.-smoothstep(.0,.029,abs(r-.61));
    gl_FragColor = vec4(vec3(1.,.04+.48*inner,.03), .82*max(inner,teeth)+.33*(1.-r));
  `)
  halo.scale.setScalar(1.48)
  const sparks = cubes(group, 28)
  const prism = new T.Object3D()
  for (let i=0; i<sparks.count; i++) sparks.setColorAt(i, new T.Color(i%3 ? 0xff5322 : 0xffb636))
  return (dt, meteors, target) => {
    group.visible = !!target
    if (!target) return
    group.position.copy(target)
    for (let i=0; i<sparks.count; i++) {
      const age = (elapsed.value*.82+i*.618)%1, a = i*4.48-age*2.7
      prism.position.set(Math.sin(a), .15+age*2.5, Math.cos(a))
      prism.rotation.set(.28, a, .31)
      prism.scale.set(.055, .27, .055).multiplyScalar(Math.sin(Math.PI*age))
      prism.updateMatrix()
      sparks.setMatrixAt(i,prism.matrix)
    }
    sparks.instanceMatrix.needsUpdate = true
  }
}

function meteorShower(root) {
  // Match by position across co-op snapshots, even when each snapshot
  // replaces all entries. Reuse an expired strike for each new target.
  const pool = []
  return (dt, meteors) => {
    for (const strike of pool) strike.seen = false
    if (meteors) for (const {x,z,radius,left,duration} of meteors) {
      const strike = pool.find(s => s.active && s.x===x && s.z===z)
        ?? pool.find(s => !s.group.visible) ?? createStrike(root, pool)
      strike.x=x
      strike.z=z
      strike.seen=strike.active=strike.group.visible=true
      strike.group.position.set(x,0,z)
      strike.radius=radius
      strike.left=left
      strike.progress=T.MathUtils.clamp(1-left/duration,0,1)
      strike.age=0
    }
    for (const strike of pool) {
      if (!strike.group.visible) continue
      if (!strike.seen) {
        // Early cancellation on arena clear must not fake an impact.
        if (strike.left>.32) {strike.active=strike.group.visible=false; continue}
        strike.active=false
        strike.age+=dt
        if (strike.age>.58) {strike.group.visible=false; continue}
      }
      strike.draw()
    }
  }
}

function createStrike(root, pool) {
  const group = new T.Group()
  root.add(group)
  const uniforms = { progress:{value:0}, flash:{value:0} }
  const ring = groundMark(group, uniforms, `
    if (r>1.) discard;
    if (flash>0.) {
      float ripple=exp(-abs(r-sqrt(flash))*21.);
      gl_FragColor=vec4(1.,.22+.58*ripple,.075,(1.-flash)*(.48+ripple));
    } else {
      float wave=1.-smoothstep(.012,.036,abs(r-1.+progress));
      float edge=smoothstep(.935,.956,r);
      float stripe=step(.803,r)*step(.25,cos(18.*a+progress*5.+r*13.));
      float glow=max(wave,max(edge,stripe));
      float pulse=.5+.5*cos(progress*progress*18.);
      gl_FragColor=vec4(1.,.019+.21*glow+.44*progress*edge,.012,
                         .19+.18*pulse+.18*progress+.63*glow);
    }`)
  const embers=cubes(group,48)
  const prism=new T.Object3D(), tint=new T.Color()
  const strike={ group, draw() {
    const {progress,age,radius} = strike
    uniforms.progress.value = progress
    uniforms.flash.value = age/.58
    ring.scale.setScalar(radius)
    const y = .4+28*(1-progress**1.43)
    for(let i=0;i<embers.count;i++){
      const a=i*2.4, k=(i*.41421)%1, f=1-age/.58
      if(age>0) {
        const dist=(1-f**3)*radius*(.37+k*.64)
        prism.position.set(Math.sin(a)*dist,.11+Math.max(0,age*(4.+(i%7)-age*15.)),Math.cos(a)*dist)
        prism.scale.setScalar((.19+.44*k)*f)
        tint.setHex(i%4===0 ? 0x371428 : i%2 ? 0xff6330 : 0xffca38)
      } else if (i<17) {
        const turn=a+progress*5.
        prism.position.set(Math.sin(turn)*.48,y+.44*Math.cos(a*2.6),Math.cos(turn)*.48)
        prism.scale.setScalar(.52+.28*k)
        tint.setHex(i%3 ? 0x471927 : 0xff9421)
      } else {
        const trail=(k+progress*2.)%1
        const width=.66*(1-trail)
        prism.position.set(Math.sin(a)*width,y+.62+trail*5.,Math.cos(a)*width)
        prism.scale.set(width*.56,width*1.57,width*.56)
        tint.setHex(trail<.2 ? 0xffff84 : trail<.54 ? 0xff921b : 0xff3911)
      }
      prism.rotation.set(i>=17 && !age ? 0 : a+age*7.+progress*6., a, age*6.)
      prism.updateMatrix()
      embers.setMatrixAt(i,prism.matrix)
      embers.setColorAt(i,tint)
    }
    embers.instanceMatrix.needsUpdate = embers.instanceColor.needsUpdate = true
  }}
  pool.push(strike)
  return strike
}
