import * as THREE from 'three'

// Compare the 16 PCF taps at the receiver plane's depth at each tap. A
// constant centre depth produces repeated triangles on sloping receivers.
// The smooth weights go to zero at the edges as the kernel crosses texels.
const softShadows = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
  /#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \)[\s\S]*?(?=#elif defined\( SHADOWMAP_TYPE_VSM \))/,
  `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
    vec3 n = cross(dFdx(shadowCoord.xyz), dFdy(shadowCoord.xyz));
    vec2 slope = abs(n.z) > 1e-14 ? clamp(-n.xy/n.z, -3., 3.) : vec2(0.);
    vec2 st = shadowCoord.xy * shadowMapSize;
    vec2 base = floor(st - .5) + .5;
    float visibility = 0., norm = 0.;
    for (int j=-1; j<=2; j++) for (int i=-1; i<=2; i++) {
      vec2 texel = base + vec2(i,j);
      vec2 offset = texel - st;
      vec2 w = 1. - smoothstep(vec2(0.), vec2(2.), abs(offset));
      float weight = w.x * w.y;
      float depth = shadowCoord.z + dot(slope, offset / shadowMapSize);
      visibility += weight * texture2DCompare(shadowMap, texel / shadowMapSize, depth);
      norm += weight;
    }
    shadow = visibility / norm;
  `)

export function softSurface(material) {
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmap_pars_fragment>', softShadows)
  }
  return material
}

// Clamp the reconstruction filter to a screen pixel at close range. Nearest
// magnification disables anisotropy in Three, which blurs distant roads.
export function crispSurface(material) {
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmap_pars_fragment>', softShadows)
      .replace('#include <map_fragment>', `
      vec2 dim = vec2(textureSize(map,0));
      vec2 texel = vMapUv * dim;
      vec2 width = clamp(fwidth(texel),vec2(.02),vec2(1.));
      vec2 center = floor(texel)+.5;
      vec2 nearest = center + clamp((abs(texel-center)-.5)/width+.5,0.,.5)*sign(texel-center);
      diffuseColor *= textureGrad(map,nearest/dim,dFdx(vMapUv),dFdy(vMapUv));
    `)
  }
  return material
}

// One tiling normal map adds relief at walking distance without increasing
// the resolution of the baked road layout or changing the collision plane.
export function detailedFloor(map, theme, x, z, random) {
  const size = 128
  const heights = new Float32Array(size * size)
  const pixels = new Uint8Array(size * size * 4)
  const panels = ['neon', 'void', 'market'].includes(theme)
  const grain = panels ? .045 : theme === 'alpine' ? .062 : .14
  const cell = (i,j) => (j & (size - 1)) * size + (i & (size - 1))
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    let h = random() * grain
    // Grout and plank edges already follow the world-space paving. A second
    // unrelated grid in tangent space used to stripe the roads and carpets.
    if (theme === 'harbor') h += Math.sin(i*Math.PI/12.8 + j*2) * .04
    if (theme === 'desert') h += .1 * Math.sin((j + 3 * Math.sin(i*Math.PI/32)) * Math.PI/8)
    if (theme === 'neon') h += .045 * Math.sin((i + j*3)*Math.PI/8)
    heights[cell(i,j)] = h
  }
  const v = new THREE.Vector3()
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    v.set(heights[cell(i-1,j)] - heights[cell(i+1,j)],
      heights[cell(i,j-1)] - heights[cell(i,j+1)], 1).normalize()
    const n = cell(i,j) * 4
    pixels[n] = (1 + v.x) * 127.5
    pixels[n+1] = (1 + v.y) * 127.5
    pixels[n+2] = (1 + v.z) * 127.5
    pixels[n+3] = 255
  }
  const normalMap = new THREE.DataTexture(pixels, size, size)
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping
  normalMap.repeat.set(x / 2, z / 2)
  normalMap.magFilter = THREE.LinearFilter
  normalMap.anisotropy = 8
  normalMap.minFilter = THREE.LinearMipmapLinearFilter
  normalMap.generateMipmaps = true
  normalMap.needsUpdate = true
  const shine = { neon: 0x7f9ad1, alpine: 0x7387a2, void: 0x502f52, harbor: 0x514b44 }
  return crispSurface(new THREE.MeshPhongMaterial({ map, normalMap, specular: shine[theme] ?? 0x222020, shininess: 28 }))
}

// Depth-tested light halos share one draw, including in the flyover.
export function lampGlows(root, elapsed, lights) {
  if (!lights.length) return
  const geometry = new THREE.InstancedBufferGeometry()
  const positions = [], colors = [], diameters = []
  for (const [pos, color, size] of lights) {
    positions.push(pos.x, pos.y, pos.z)
    const c = new THREE.Color(color)
    colors.push(c.r, c.g, c.b)
    diameters.push(size)
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3))
  geometry.setIndex([0,1,2,0,2,3])
  geometry.instanceCount = lights.length
  geometry.setAttribute('anchor', new THREE.InstancedBufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(colors), 3))
  geometry.setAttribute('diameter', new THREE.InstancedBufferAttribute(new Float32Array(diameters), 1))
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { elapsed },
    vertexShader: `
      attribute vec3 anchor, tint;
      attribute float diameter;
      uniform float elapsed;
      varying vec4 vTint;
      varying vec2 offset;
      void main() {
        vec4 mv = modelViewMatrix * vec4(anchor,1.);
        offset = position.xy * 2.;
        mv.xy += position.xy * diameter;
        float distanceToLight = max(.01, -mv.z);
        gl_Position = projectionMatrix * mv;
        float pulse = .24 + .036 * sin(elapsed*3.1 + anchor.z*2.7 + anchor.x);
        vTint = vec4(tint, pulse * smoothstep(.7, 2.5, distanceToLight)
                  * (1. - smoothstep(25., 70., distanceToLight)));
      }`,
    fragmentShader: `
      varying vec4 vTint;
      varying vec2 offset;
      void main() {
        float glow = max(0., 1. - length(offset));
        gl_FragColor = vec4(vTint.rgb, glow * glow * vTint.a);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new THREE.Mesh(geometry,material)
  mesh.frustumCulled = false
  root.add(mesh)
}

const signs = [-1,1]

export function streetDetails(p, tools) {
  const { obstacles, wall, rod, glow, random } = tools
  if (p.theme === 'market') bazaar(tools)
  for (const o of obstacles) {
    const w = Math.max(o.w, o.d), d = Math.min(o.w, o.d), h = o.h
    const { box, local } = wall(o.x, o.z, o.w < o.d ? Math.PI/2 : 0)
    if (h < 3) {
      // Recessed lids and corner hardware on climbable supply crates.
      for (const s of signs) {
        box(0, h + .006, d * s * .32, w * .79, .012, .038, p.base)
        for (const t of signs) {
          box(s * w * .425,h + .009,t * d * .38,.12,.018,.12,p.base)
          box(s * w * .425,h + .023,t * d * .38,.059,.013,.059,p.trim)
        }
      }
      if (p.theme === 'harbor' || p.theme === 'neon') {
        for (let j = -2; j <= 2; j++) box(.14*j, h + .01, 0, .068, .02, .38, p.accent)
      }
      continue
    }
    if (p.theme === 'harbor') {
      for (let x = .28 - w/2; x < w/2; x += .43) box(x,h+.013,0,.1,.036,d-.2,p.base)
      for (const s of signs) {
        const x = w*.5*s
        for (const t of signs) {
          const z = t*d*.28
          box(x,1.56,z,.14,2.52,.072,0xb6ccd1)
          box(x+s*.09,1,z,.11,.08,.42,p.base)
          box(x+s*.1,.89,z,.08,.13,.09,p.trim)
        }
        box(x+s*.05,2.6,0,.12,.23,.55,0xf5c345)
        const z = s*(d/2+.065)
        box(w*.25,1.36,z,1.11,1.06,.08,0x354968)
        box(w*.25,1.36,z+s*.05,.87,.82,.046,0xeccd88)
        for (let k=-1;k<=1;k++) {
          box(w*.25+.16*k,1.36-.18*Math.abs(k),z+s*.09,.14,.23,.035,p.shutter)
          if (k) box(w*.25+.16*k,1.54,z+s*.09,.14,.23,.035,p.shutter)
        }
      }
    }
    if (p.theme === 'alpine') {
      for (const s of signs) {
        for (let j = 0; j < 5; j++) {
          const x = (random()-.5) * w
          box(x,.08,s*d*.5,.34+random()*.6,.1+random()*.32,.24,p.trim)
        }
        if (h > 4) {
          for (const t of signs) glow(local(t*w*.24,1.84,s*(d/2+.18)),0xffaa44,2.4)
        } else {
          box(0,1.81,s*d/2,w*.56,.41,.13,0x354971)
          box(0,1.81,s*(d/2+.07),w*.52,.31,.05,0xb52c22)
          for (let j=-1;j<=1;j++) box(j*.34,1.81,s*(d/2+.11),.13,.32,.053,p.trim)
        }
      }
    }
    if (p.theme === 'crater' || p.theme === 'jungle') {
      for (const s of signs) {
        const x = s * w/2
        const jungle = p.theme === 'jungle'
        for (const j of signs) {
          const z = j * d * .26
          box(x,.5*h,z,.16,h-.81,.29,p.base)
          box(x+s*.09,.5*h,z,.04,h-.95,.087,p.accent,true)
          box(x+s*.04,1.53,z,.22,.52,.36,0x35384c)
          box(x+s*.18,1.53,z,.12,.22,.21,p.accent,true)
          glow(local(x+s*.27,1.53,z),p.accent,2.3)
        }
        for (let j = -2; j <= 2; j++) {
          const y = h*.54 + j*.24
          box(x,y,0,.12,.136,d*(.29-.055*Math.abs(j)),jungle?p.trim:p.base)
        }
        if (!jungle) {
          for (const t of signs) {
            const u = t * (w * .5 - .43), z = s * (d/2+.16)
            box(u,1.31,z,.25,.19,.12,0xff9837,true)
            glow(local(u,1.31,z+s*.12),0xff6725,2.64)
          }
        } else {
          const start = local(0,h,s*d/2)
          for (let j = 0; j < 6; j++) {
            const end = local(w*.12*(j-2.5),h*.74-random()*.68,s*(d/2+.16))
            rod(start,end,.055,0x4d7131)
            box((j-2.5)*w*.12,end.y,s*(d/2+.16),.14,.36,.1,0x97ba39)
          }
        }
      }
    }
  }
}

function bazaar({ X, wall, rod, quad, obstacles, random, profile, glow }) {
  const gold = 0xffc15e, teal = 0x167f86, ivory = 0xffe7b0, red = 0xca4935
  const cedar = 0x6a4437, wood = 0xa8683c, bright = 0xffe78d
  const dye = [teal, 0xd98927, red, 0x29638a]
  function lantern({ box, local }, x, y, z) {
    box(x,y,z,.22,.46,.22,bright,true)
    for (const s of signs) box(x,y+.24*s,z,.32,.09,.32,cedar)
    box(x,y-.33,z,.13,.14,.13,gold)
    glow(local(x,y,z+.13),0xffbd4d,1.78)
  }
  function stall(frame, w, z, color) {
    const { box, local } = frame
    // Keep counters shallow, with the fabric high enough to sprint under.
    box(0,1.53,z,w*.82,2.13,.09,0x48363a)
    box(0,.64,z+.11,w*.88,1.03,.25,cedar)
    box(0,1.09,z+.13,w*.91,.15,.37,wood)
    box(0,.59,z+.23,w*.78,.61,.045,color)
    for (const s of signs) {
      box(0,.59+s*.19,z+.26,w*.78,.046,.026,gold)
      box(s*w*.42,1.36,z+.086,.13,2.55,.18,cedar)
      rod(local(s*w*.42,2.04,z+.12),local(s*w*.42,2.52,z+.95),.038,cedar)
      lantern(frame,s*w*.42,2.08,z+.39)
    }
    for (let i=0; i<11; i++) {
      const step = w*.94/11, x = (i-5.5)*step, fabric = i%2 ? ivory : color
      quad(local(x,2.93,z),local(x,2.48,z+.95),
        local(x+step,2.48,z+.95),local(x+step,2.93,z),fabric)
      box(x+step/2,2.39,z+.95,step,.2,.04,fabric)
      box(x+step/2,2.27,z+.95,step*.74,.08,.04,fabric)
    }
    const produce = [0xff852b,0x9eca46,0xd95636,0xffd552]
    for (let i=0; i<4; i++) {
      const x = (i-1.5)*w*.19, width = w*.17
      box(x,1.21,z+.17,width,.14,.25,0xdb9955)
      for (let j=-1; j<=1; j++) {
        const r = Math.min(.17,width*.27)
        box(x+j*width*.29,1.32+(1-Math.abs(j))*.072,z+.177,r,r+.035,r,produce[i])
        box(x+j*width*.29,1.79,z+.12,r,.25+r*random(),r,produce[3-i])
      }
    }
    box(0,1.64,z+.12,w*.7,.073,.24,wood)
  }
  for (const [index,o] of obstacles.entries()) {
    if (o.h < 3) continue
    const w = Math.max(o.w,o.d), d = Math.min(o.w,o.d), h = o.h
    const frame = wall(o.x,o.z,o.w<o.d ? (o.x>0?-1:1)*Math.PI/2 : 0)
    const { box, local } = frame
    const color = dye[index%dye.length]
    const front = d/2
    if (h < 4) {
      stall(frame,w,front,color)
      box(0,h+.036,0,w*.88,.06,d*.83,0xc39872)
    } else {
      for (const s of signs) {
        lantern(frame,1.33*s,2.12,front+.23)
        box(1.33*s,2.48,front+.1,.12,.12,.42,cedar)
      }
    }
    // Turquoise tile borders and woven kilims on previously blank walls.
    for (const s of signs) {
      box(s*(w/2-.14),h*.5,0,.2,h-.05,d+.012,0xd1a678)
      const x = s*(w/2-.035)
      if (h > 4 && s > 0) continue
      box(x,1.72,0,.091,1.87,d*.44,color)
      for (const t of signs) {
        box(x,1.72,t*d*.17,.104,1.83,.083,gold)
        box(x,1.72+t*.76,0,.107,.094,d*.36,ivory)
      }
      // Extend the identically coloured faces just past their neighbours.
      // This also hides subpixel gaps after the instance matrices round.
      const row=.135
      for (let j=-3;j<=3;j++) {
        box(x,1.72+j*row,0,.115,row+.001,(4-Math.abs(j))*d*.061,gold)
      }
      box(x,1.72,0,.126,.31,.31,teal)
      box(x,2.71,0,.17,.12,d*.56,wood)
    }
    box(0,.51,0,w+.022,.15,d+.022,teal)
    if (index !== 0) continue
    // Carved gold crowns and a ribbed dome above the central trading hall.
    box(0,5.51,front+.011,w-.48,.26,.09,teal)
    for (let j=-8;j<=8;j++) {
      box(j*(w-.94)/17,5.51,front+.068,.13,.13,.058,j%2 ? gold : ivory)
    }
    for (const s of signs) {
      const x = (w/2-.42)*s
      box(s*1.14,1.37,front+.09,.15,2.77,.16,teal)
      box(s*1.14,.42,front+.09,.21,.78,.18,gold)
      box(s*1.14,2.73,front+.09,.25,.23,.2,gold)
      for (let j=0;j<5;j++) box(s*(1.12-.242*j),2.85+.097*j,front+.1,.26,.17,.19,teal)
      profile(local(x,h,0),[[0,.46],[1.68,.46,ivory],[1.69,.55,gold],
        [1.95,.55,teal],[2.28,.34,teal],[2.68,0,gold]],8)
      box(x,h+.22,0,1,.43,1,teal)
    }
    for (let k=0;k<14;k++) {
      const a = k*Math.PI/7
      const edge = (r,y)=>local(r*Math.sin(a),h+y,r*Math.cos(a))
      rod(edge(1.98,.73),edge(1.81,1.34),.043,gold)
      rod(edge(1.81,1.34),edge(1.29,1.97),.042,gold)
      rod(edge(1.29,1.97),edge(0,2.43),.034,gold)
    }
  }
  const frame = wall(0,0,0)
  for (const z of [10,-12]) {
    const position = t=>frame.local((t-.5)*2*X,6.12+12*(t-.5)**2,z+(t-.5)*6)
    for (const t of [0,1]) {
      const high = position(t)
      rod(high,frame.local(high.x,0,high.z),.094,cedar)
      frame.box(high.x,high.y+.11,high.z,.22,.25,.22,gold)
    }
    for (let i=0;i<40;i++) {
      const a = position(i/40), b = position((i+1)/40)
      rod(a,b,.026,cedar)
      if (i%6 === 1) {
        const mid = a.clone().lerp(b,.5)
        lantern(frame,mid.x,mid.y-.27,mid.z)
      } else {
        const tip = a.clone().lerp(b,.5)
        tip.y -= .61 + .22 * random()
        tip.z += .14
        quad(a.clone().lerp(b,.14),a.clone().lerp(b,.86),tip,tip,dye[i%dye.length])
      }
    }
  }
}
