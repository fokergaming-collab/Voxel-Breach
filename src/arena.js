import {randomSource} from './random.js'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { chapterIndex } from './campaign.js'
import { impactQuery } from './impacts.js'
import { arenaLayout, X, Z } from './arenaLayout.js'
import { placeBreakables, createBreakables } from './breakables.js'
import { placeBuildings, createBuildings } from './buildings.js'
import { createWorldMechanics } from './worldMechanics.js'
import { dressDistrict } from './districts.js'
import { regions, decorateRegion } from './regions.js'
import { crispSurface, softSurface, detailedFloor, lampGlows, streetDetails } from './arenaDetails.js'
import { eventSkies, eventSkyLight, eventEffects } from './eventAtmosphere.js'

const TAU = Math.PI * 2
const V = (x, y, z) => new THREE.Vector3(x, y, z)
export const palettes = [
  {
    name: 'Złoty Bazar', theme: 'market', fog: 0.012, light: 4.3, ambient: 2.45,
    mapColors: { floor: '#41352f', wall: '#966f50', high: '#c19e79', edge: '#ecdfc3', accent: '#5fcfc4' },
    zenith: 0x409ff7, horizon: 0xd4f2ff, sun: 0xffefcb, sky: 0xb9cfff,
    walls: [0xecd7af, 0xf2e5cb, 0xdbc29a, 0xe9cea4, 0xe7d9c0],
    trim: 0xffedcd, base: 0xb9aa81, shutter: 0x376970, accent: 0x168994,
    stone: 0xdbc6a7, asphalt: 0x98837a, curb: 0xbc684f, groundLight: 0xf6d8ae,
    direction: [-1.12, 1, -0.85],
  },
  {
    name: 'Dżungla Jadeitu', theme: 'jungle', fog: 0.021, light: 4.7, ambient: 2.23,
    mapColors: { floor: '#1e3934', wall: '#537765', high: '#a3b87c', edge: '#b5dbc9', accent: '#8bf4d2' },
    zenith: 0x47bfef, horizon: 0xc3f6c8, sun: 0xffecb2, sky: 0xb9f9ee,
    walls: [0x707c6a, 0x70827a, 0x84917d, 0x526962, 0x6a7266],
    trim: 0xd3c988, base: 0x454e45, shutter: 0x8cad48, accent: 0x43feda,
    stone: 0x769749, asphalt: 0xc2a96e, curb: 0x718264, groundLight: 0xabe7b6,
    direction: [0.68, 1, -0.94],
  },
  {
    name: 'Krater Żaru', theme: 'crater', fog: 0.017, light: 5.3, ambient: 2.2,
    mapColors: { floor: '#392939', wall: '#865568', high: '#b78377', edge: '#eebd8b', accent: '#ffac62' },
    zenith: 0x483959, horizon: 0xff9863, sun: 0xffb966, sky: 0xb1b5f5,
    walls: [0x53475a, 0x685361, 0x554052, 0x895455, 0x744855],
    trim: 0xbb7862, base: 0x372d40, shutter: 0x382e44, accent: 0xff9f40,
    stone: 0x84666c, asphalt: 0x5e4955, curb: 0xe09b70, groundLight: 0xff9269,
    direction: [-0.59, 0.72, -1.44],
  },
  {
    name: 'Zatoka Mgieł', theme: 'harbor', fog: 0.014, light: 4, ambient: 2.35,
    mapColors: { floor: '#1b354c', wall: '#547899', high: '#91b5cd', edge: '#cfebf3', accent: '#43dbea' },
    zenith: 0x3784d9, horizon: 0xffe2bf, sun: 0xffdeac, sky: 0xabcff9,
    walls: [0x4c879e, 0x4f7390, 0xe0aa54, 0xbc6650, 0x4ba399],
    trim: 0xf1ecd6, base: 0x535e6e, shutter: 0x347698, accent: 0x267dca,
    stone: 0xb1967d, asphalt: 0x938f8c, curb: 0xd9a339, groundLight: 0xffdfae,
    direction: [1.31, 1, -1.18],
  },
  {
    name: 'Lodowa Przełęcz', theme: 'alpine', fog: 0.015, light: 3.65, ambient: 2.5,
    mapColors: { floor: '#2c374d', wall: '#7185a6', high: '#abc0d5', edge: '#d8eaff', accent: '#78d6ff' },
    zenith: 0x647fd7, horizon: 0xd8efff, sun: 0xffefcb, sky: 0xa7c6f4,
    walls: [0x8a99ae, 0x8394ae, 0x657894, 0x728199, 0x7d8ca6],
    trim: 0xeaf9ff, base: 0x464d65, shutter: 0x677497, accent: 0x69d5ff,
    stone: 0xd7e9f4, asphalt: 0xa4c5dc, curb: 0xcfedf5, groundLight: 0xaccfe8,
    direction: [-1.17, 1, -0.25],
  },
  ...regions,
]

function createGround(root, palette, { obstacles, mapDetails }, random) {
  const scale = 12, width = 2 * X * scale, height = 2 * Z * scale
  const pixels = new Uint8Array(width * height * 4)
  const occlusion = new Float32Array(width * height)
  // Rasterise the same lane paths shown on the minimap. Restrict distance
  // calculations to the bounding rectangle of each segment.
  const distances = new Float32Array(width * height).fill(100)
  for (const lane of mapDetails.roads) {
    for (let k = 1; k < lane.points.length; k++) {
      const [x0, z0] = lane.points[k - 1], [x1, z1] = lane.points[k]
      const dx = x1 - x0, dz = z1 - z0, denom = dx * dx + dz * dz
      const minI = Math.max(0, Math.floor((X + Math.min(x0, x1) - 5) * scale))
      const minJ = Math.max(0, Math.floor((Z - Math.max(z0, z1) - 5) * scale))
      const maxI = Math.min(width, (X + Math.max(x0, x1) + 5) * scale)
      const maxJ = Math.min(height, (Z - Math.min(z0, z1) + 5) * scale)
      for (let j = minJ; j < maxJ; j++) {
        const v = Z - (j + 0.5) / scale - z0
        for (let i = minI; i < maxI; i++) {
          const u = (i + 0.5) / scale - X - x0
          const t = Math.min(1, Math.max(0, (u * dx + v * dz) / denom))
          const l = u - dx * t, m = v - dz * t, idx = j * width + i
          distances[idx] = Math.min(distances[idx], Math.sqrt(l * l + m * m) - lane.width / 2)
        }
      }
    }
  }
  // Keep the darkest contact when the soft edges of adjacent shadows meet.
  for (const o of obstacles) {
    if (o.bottom || o.kind === 'crate' || o.kind === 'barrel') continue
    const x0 = (X + o.x) * scale, z0 = (Z - o.z) * scale
    const w = o.w * scale / 2, d = o.d * scale / 2
    for (let i = Math.floor(x0 - w - scale); i <= x0 + w + scale; i++) {
      for (let j = Math.floor(z0 - d - scale); j <= z0 + d + scale; j++) {
        const dx = Math.max(0, Math.abs(i + 0.5 - x0) - w)
        const dz = Math.max(0, Math.abs(j + 0.5 - z0) - d)
        const index = j * width + i
        occlusion[index] = Math.max(occlusion[index], .39 * Math.exp(-Math.sqrt(dx * dx + dz * dz) * .25))
      }
    }
  }
  const tileNoise = Float32Array.from({ length: 4096 }, () => random() - 0.5)
  const edgeDarkening = Float32Array.from({ length: width / 2 + 1 },
    (_, i) => 0.33 * Math.exp(-(i + 0.5) * 1.85 / scale))
  const noise = (i, j) => tileNoise[((i * 571) ^ (j * 1637)) & 4095]
  const { theme } = palette
  const port = theme === 'harbor', neon = theme === 'neon', citadel = theme === 'void'
  const wild = !port && !neon && !citadel && theme !== 'market'
  for (let j = 0; j < height; j++) {
    const z = Math.abs((j + 0.5) / scale - Z)
    const row = Math.floor(j / 10)
    for (let i = 0; i < width; i++) {
      const x = Math.abs((i + 0.5) / scale - X)
      const idx = j * width + i
      const edge = Math.min(i, j, width - i - 1, height - j - 1)
      const road = distances[idx]
      const kerb = road >= 0 && road < 0.25
      const u = i + (row % 2) * 7
      let color = palette.stone
      let k = 1 - occlusion[idx] - edgeDarkening[edge]
      if (neon || citadel) {
        const grid = citadel ? 18 : 28
        const tileX = i + (citadel ? ((j / grid | 0) % 2) * 9 : 0)
        k += noise(Math.floor(tileX / grid), Math.floor(j / grid)) * 0.19
        if (road < 0) color = palette.asphalt
        if (tileX % grid === 0 || j % grid === 0) k *= 0.67
        if (kerb) color = palette.curb
        if (road < -0.07 && road > -0.19 && (!neon || (i + j) % 28 < 20)) color = palette.accent
        if (neon && tileX % grid < 4 && j % grid === 3) color = palette.trim
        if (neon && i % 28 >= 19 && i % 28 < 25 && j % 28 > 16 && j % 2 === 0) k *= .51
        if (citadel && road > .32 && road < .73) {
          const diamond = Math.abs(i%8-4) + Math.abs(j%8-4)
          if (diamond === 4) color = palette.trim
        }
      } else if (wild) {
        const patch = noise(i >> 4, j >> 4) + noise(i >> 2, j >> 2) * 0.41
        const trail = theme === 'crater' ? road : road + patch * 1.13 + noise(i, j) * 0.21
        if (trail < 0) color = palette.asphalt
        else if (trail < 0.3) color = palette.curb
        k += patch * 0.15 + noise(i >> 5, j >> 5) * 0.06
        if (theme === 'sakura') {
          if (trail < 0 && ((i + (row % 2) * 8) % 16 === 0 || j % 10 === 0)) k *= 0.85
          if (noise(i, j) + patch * 0.12 > 0.54) color = 0xffc7d7
        }
        if (theme === 'desert') {
          k += 0.058 * Math.sin((i + j * 0.41) * 0.28 + patch * 2)
          if (road < -.4 && patch < .24 && (j%18 === 0 || (i + 11 * Math.floor(j/18))%26 === 0)) k *= .79
        }
        if (theme === 'jungle' || theme === 'fungus') {
          const slab = (i + Math.floor(j/9) * 6) % 14
          if (road < -.33 && noise((i + Math.floor(j/9) * 6)/14|0, j/9|0) > -.24) {
            if (slab === 0 || j%9 === 0) k *= .77
            else k += .12
          }
          if (road > 0 && patch > .12 && noise(i,j) > .27) color = palette.curb
        }
        if (theme === 'alpine' && road < 0) {
          const track = Math.abs(x - .83 + patch * .1)
          if (track < .16 && z > 7 && j%5 !== 0) k *= .88
          if (noise(i>>2, j>>2) > .41) k += .09
        }
        if (theme === 'crater' && trail < 0) {
          const a = i + ((j >> 4) % 2) * 10
          if (a % 20 === 0 || j % 16 === 0) k *= 0.81
          if (road > -0.36 && road < -0.15) color = palette.curb
        }
        if (theme === 'crater' && trail > .2 && Math.abs(patch) < .024 && noise(i>>5,j>>5) > .12) {
          color = 0xff7728
        }
      } else if (road < 0) {
        color = palette.asphalt
        k += 0.028 * noise(i >> 3, j >> 3) - 0.23 * Math.exp(road * 8)
        if (road < -0.19 && road > -0.29) { color = palette.trim; k *= 0.79 }
        if (port) {
          if (road > -.55 && (i+j)%12 < 5) color = 0xe9aa31
          if (x < .11 && j%24 < 12) color = palette.trim
        } else {
          // Hand-laid paving, double borders and a woven entry runner.
          const a = i + Math.floor(j / 7) * 6
          k += .14 * noise(a/12|0, j/7|0)
          if (a % 12 === 0 || j % 7 === 0) k *= .8
          if (road > -.57 && road < -.35) color = (i+j)%8 < 4 ? palette.accent : palette.trim
          const u = Math.abs(i-width/2), v = Math.abs(j-120)
          if (u <= 18 && v <= 43) {
            const r = Math.min(18-u, 43-v), diamond = u + Math.abs((v + 12)%24-12)
            color = r < 2 || r === 5 || diamond === 11 ? 0xf8c670 :
              diamond < 5 || r === 3 ? 0x27747d : diamond < 10 ? 0xeea451 : 0xac4938
            k = .97 + noise(i,j) * .1
          }
        }
      } else if (kerb) {
        const along = x < z ? j : i
        color = (along >> 4) % 2 ? palette.trim : palette.curb
        if (along % 16 === 0 || road < 0.07) k *= 0.82
      } else if (port) {
        k += 0.16 * noise(row, u >> 6)
        if (j % 5 === 0 || (i + (j - j % 5) * 5) % 67 === 0) k *= 0.82
      } else {
        k += 0.074 * noise(Math.floor(u / 15), row)
        if (u % 15 === 0 || j % 10 === 0) k -= 0.105
      }
      if (theme === 'crater' && x < 4 && z < 4 && x + z < 4 * Math.SQRT2) {
        const octagon = Math.max(x, z, (x + z) / Math.SQRT2)
        const star = Math.min(Math.max(x, z), (x + z) / Math.SQRT2)
        const border = Math.min(Math.abs(star - 3.58), Math.abs(star - 3.24))
        color = octagon > 3.82 ? palette.trim : palette.stone
        if (border < 0.09 || octagon > 3.92) color = palette.shutter
        if (octagon < 2.4) color = palette.trim
        if (star < 1.48 || Math.abs(octagon - 2.34) < 0.08) color = palette.accent
        k += 0.055 * noise(i >> 3, j >> 3)
      }
      k += noise(i, j) * 0.032
      k = Math.max(0, k)
      pixels[idx * 4] = Math.min(255, ((color >> 16) & 255) * k)
      pixels[idx * 4 + 1] = Math.min(255, ((color >> 8) & 255) * k)
      pixels[idx * 4 + 2] = Math.min(255, (color & 255) * k)
      pixels[idx * 4 + 3] = 255
    }
  }
  const map = new THREE.DataTexture(pixels, width, height)
  map.colorSpace = THREE.SRGBColorSpace
  map.generateMipmaps = true
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.magFilter = THREE.LinearFilter
  map.anisotropy = 16
  map.needsUpdate = true
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(X * 2, Z * 2),
    detailedFloor(map, theme, X, Z, randomSource(theme)))
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  root.add(ground)
}

function createSky(root, p, elapsed) {
  const direction = V(...p.direction).normalize()
  const light = new THREE.DirectionalLight(p.sun, p.light)
  light.position.copy(direction).multiplyScalar(66)
  light.castShadow = true
  light.shadow.mapSize.set(2048, 2048)
  const radius = Math.ceil(Math.hypot(X, Z)) + 1
  Object.assign(light.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: 1, far: 125 })
  light.shadow.camera.updateProjectionMatrix()
  light.shadow.bias = -0.000072
  light.shadow.normalBias = 0.012
  light.shadow.intensity = .9
  light.shadow.autoUpdate = false
  light.shadow.needsUpdate = true
  const bounce = new THREE.DirectionalLight(p.sky, 0.68)
  bounce.position.set(-direction.x, 0.28, -direction.z)
  root.add(light, bounce, new THREE.HemisphereLight(p.sky, p.groundLight, p.ambient))
  const sky = new THREE.Mesh(new THREE.SphereGeometry(130, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {
      horizon: { value: new THREE.Color(p.horizon) }, zenith: { value: new THREE.Color(p.zenith) },
      sunlight: { value: new THREE.Color(p.sun) }, sunDir: { value: direction },
      elapsed, night: { value: p.night ?? ['neon','void','fungus'].includes(p.theme) },
      eclipse: { value: p.theme === 'void' && !p.eventSky },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position.z = gl_Position.w;
      }`,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 zenith, horizon, sunlight, sunDir;
      uniform float elapsed;
      uniform bool night, eclipse;
      float hash(vec2 p) {
        vec3 a = fract(p.xyx * vec3(.1031, .1030, .0973));
        a += dot(a, a.yzx + 33.33);
        return fract((a.x + a.y) * a.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * f * (f * (f * 6. - 15.) + 10.);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)), f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)), f.x), f.y);
      }
      // Rotate successive octaves to break the noise lattice. The offset
      // sample towards the sun gives each bank a lit crest and shaded base.
      float billows(vec2 p) {
        mat2 turn = mat2(1.61,1.23,-1.23,1.61);
        float n = .52 * noise(p);
        p = turn*p+13.8; n += .25 * noise(p);
        p = turn*p+4.31; n += .13 * noise(p);
        p = turn*p+23.7; n += .065 * noise(p);
        return n + .035 * noise(turn*p);
      }
      void main() {
        vec3 dir = normalize(vDir);
        float u = pow(clamp(dir.y, 0., 1.), .68);
        vec3 color = mix(horizon, zenith, smoothstep(0., .78, u));
        float angle = max(0., dot(dir, sunDir));
        vec2 sky = dir.xz / (.16 + max(dir.y, 0.));
        if (night) {
          float star = hash(floor(sky * 350.));
          color += smoothstep(.9991, 1., star) * (.5 + .35 * sin(elapsed*1.6 + star*9300.)) * smoothstep(.19, .62, dir.y);
        }
        ${p.eventSky ? eventSkyLight(p.eventSky) : `
          color += sunlight * (.23 * pow(angle, 13.) + .55 * pow(angle, 140.)
               + 2. * smoothstep(.9976, .9981, angle));`}
        if (dir.y>.015) {
          vec2 uv = sky*vec2(1.65,2.14) + vec2(elapsed*.011,0.);
          float shape = billows(uv);
          float fringe = billows(uv*5.2 + vec2(0.,elapsed*.019))-.5;
          float density = shape + .19*fringe;
          float alpha = smoothstep(.502,.556,density) * smoothstep(.015,.31,dir.y);
          vec2 offset = (sunDir.xz - sky*sunDir.y) * .093;
          float cover = billows(uv+offset);
          float light = clamp(.54 + 4.1*(density-cover) + .36*fringe,0.,1.);
          float rim = (1.-smoothstep(.525,.69,density)) * pow(angle,5.);
          vec3 shade = mix(zenith,horizon,.56) * (night?.49:.68);
          vec3 crest = mix(vec3(1.),sunlight,.49) + .22*rim;
          if (night) crest = mix(horizon,sunlight,.38)*.7;
          ${p.eventSky ? 'alpha *= .78 - .57*smoothstep(.954,.995,angle);' : ''}
          color = mix(color, mix(shade,crest,light), alpha * (night?.54:.95));
        }
        if (eclipse) color = mix(color, vec3(.044,.009,.057), smoothstep(.99815,.99838,angle));
        gl_FragColor = vec4(color, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }))
  sky.frustumCulled = false
  sky.renderOrder = 5
  root.add(sky)
}

// The weather is animated in one GPU pass. The motes fade near the camera
// so they cannot conceal the reticle, even during a sprint or a slide.
function atmosphere(root, palette, random, elapsed) {
  const { theme } = palette
  const settings = {
    alpine: [940, -1.32, 0.073, 0xf9fcff],
    jungle: [285, 0.19, 0.061, 0xfff89e],
    crater: [475, 0.79, 0.074, 0xff9538],
    harbor: [165, -0.21, 0.045, 0xefffff],
    market: [175, 0.15, 0.037, 0xffefb5],
    sakura: [760, -0.83, 0.122, 0xffc3e3],
    neon: [1600, -8.7, 0.19, 0xb5dcff],
    desert: [495, 0.14, 0.065, 0xffe6a1],
    fungus: [550, 0.42, 0.082, 0x7dffdc],
    void: [430, 1.16, 0.067, 0xffb0ef],
  }
  const [count, speed, size, color] = palette.motes ?? settings[theme]
  const geometry = new THREE.BufferGeometry()
  const points = new Float32Array(count * 3)
  for (let k = 0; k < count; k++) {
    points[k * 3] = random() * 2 * X - X
    points[k * 3 + 1] = random() * 12
    points[k * 3 + 2] = random() * 2 * Z - Z
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(points, 3))
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    defines: !palette.motes && ['desert','neon','sakura'].includes(theme) ? { [theme.toUpperCase() + '_WEATHER']: 1 } : {},
    uniforms: {
      elapsed, speed: { value: speed }, size: { value: size }, tint: { value: new THREE.Color(color) },
    },
    vertexShader: `
      uniform float elapsed, speed, size;
      varying float opacity;
      void main() {
        vec3 pos = position;
        float phase = elapsed * .95 + pos.z;
        pos.y = mod(pos.y + speed * elapsed + sin(phase) * .19, 12.);
        #ifdef DESERT_WEATHER
          pos.x = mod(pos.x + ${X}. + 4.5 * elapsed, ${2*X}.) - ${X}.;
          pos.y *= .36;
        #else
          pos.x += sin(phase + pos.x) * .95;
        #endif
        vec4 mv = modelViewMatrix * vec4(pos, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(size * 550. / max(.1, -mv.z), 1., size > .1 ? 10. : 6.);
        opacity = (.59 + .23 * cos(phase)) * smoothstep(.5, 3., -mv.z) *
                  (1. - smoothstep(13., 28., -mv.z)) * smoothstep(0., .45, pos.y);
      }`,
    fragmentShader: `
      uniform vec3 tint;
      varying float opacity;
      void main() {
        #ifdef NEON_WEATHER
          if (abs(gl_PointCoord.x - .5 + .13 * (gl_PointCoord.y - .5)) > .085) discard;
        #elif defined(SAKURA_WEATHER)
          vec2 uv = gl_PointCoord - .5;
          if (length(vec2(uv.x + .55 * uv.y, 1.4 * uv.y)) > .42) discard;
        #endif
        vec2 d = abs(gl_PointCoord - .5);
        gl_FragColor = vec4(tint, opacity * (1. - smoothstep(.18,.58,max(d.x,d.y))));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  root.add(new THREE.Points(geometry, material))
}

// Subtle batches of sandstone and darker mortar on the larger wall faces.
function masonry() {
  const rng = randomSource('limestone')
  const width = 480, height = 256
  const data = new Uint8Array(width * height * 4)
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 10; col++) {
      const tone = 255 - rng() * 16
      for (let y = row * 32; y < (row + 1) * 32; y++) {
        const shade = Math.pow(1 - y / height, 6) * 27 + Math.pow(y / height, 14) * 15
        for (let x = 0; x < 48; x++) {
          const i = (y * width + (x + col*48 + (row % 2)*24) % width) * 4
          const seam = x === 0 || y%32 === 0 ? 26 : x === 1 || y%32 === 1 ? 10 : y%32 === 31 ? -7 : 0
          const grain = Math.min(255, tone - shade + rng()*9 - seam - (rng() < .022 ? 14 : 0))
          data[i] = data[i + 1] = grain
          data[i + 2] = grain - rng() * 2
          data[i + 3] = 255
        }
      }
    }
  }
  const map = new THREE.DataTexture(data, width, height)
  map.colorSpace = THREE.SRGBColorSpace
  map.generateMipmaps = true
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.magFilter = THREE.LinearFilter
  map.anisotropy = 16
  map.needsUpdate = true
  return map
}

// Keep draw calls independent of the number of houses, bricks, wires and
// trees. In wall coordinates +z points out of the facade and x runs along it.
function geometryBatch(root) {
  const boxes = [], walls = [], tubes = [], triangles = [], shades = []
  const glows = [], crowns = [], blocks = []
  const up = V(0, 1, 0)
  function wall(x, z, angle) {
    const q = new THREE.Quaternion().setFromAxisAngle(up, angle)
    const local = (u, y, v) => V(u, y, v).applyQuaternion(q).add(V(x, 0, z))
    function box(u, y, v, w, h, d, color, lit = false) {
      const parts = lit ? glows : h >= 2.85 && Math.max(w, d) > 2.6 ? walls
        : Math.min(w, h, d) >= 0.39 ? blocks : boxes
      parts.push([new THREE.Matrix4().compose(local(u, y, v), q, V(w, h, d)), color])
    }
    return { box, local }
  }
  function boulder(pos, w, h, d, color) {
    const q = new THREE.Quaternion().setFromAxisAngle(up, pos.x * 2.7 + pos.z * 1.3)
    crowns.push([new THREE.Matrix4().compose(pos, q, V(w, h, d)), color])
  }
  function rod(a, b, radius, color) {
    const axis = b.clone().sub(a)
    const scale = V(radius, axis.length(), radius)
    const q = new THREE.Quaternion().setFromUnitVectors(up, axis.normalize())
    tubes.push([new THREE.Matrix4().compose(a.clone().lerp(b, 0.5), q, scale), color])
  }
  function quad(a, b, c, d, color) {
    const tint = new THREE.Color(color)
    for (const point of [a, b, c, c, d, a]) {
      triangles.push(point.x, point.y, point.z)
      shades.push(tint.r, tint.g, tint.b)
    }
  }
  function add(mesh, lit = false) {
    mesh.castShadow = mesh.receiveShadow = !lit
    root.add(mesh)
  }
  function finish() {
    const matter = softSurface(new THREE.MeshLambertMaterial())
    function batch(parts, geometry, material = matter) {
      const mesh = new THREE.InstancedMesh(geometry, material, parts.length)
      const tint = new THREE.Color()
      parts.forEach(([matrix, color], i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, tint.set(color))
      })
      add(mesh, parts === glows)
    }
    if (boxes.length) batch(boxes, new THREE.BoxGeometry())
    if (tubes.length) batch(tubes, new THREE.CylinderGeometry(1, 1, 1, 7))
    if (crowns.length) batch(crowns, new THREE.IcosahedronGeometry(1))
    if (glows.length) batch(glows, new THREE.BoxGeometry(), new THREE.MeshBasicMaterial())
    if (blocks.length) batch(blocks, new RoundedBoxGeometry(1, 1, 1, 1, 0.037))
    if (walls.length) {
      batch(walls, new RoundedBoxGeometry(1, 1, 1, 1, 0.021), crispSurface(new THREE.MeshLambertMaterial({ map: masonry() })))
    }
    const leaves = new THREE.BufferGeometry()
    leaves.setAttribute('position', new THREE.Float32BufferAttribute(triangles, 3))
    leaves.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3))
    leaves.computeVertexNormals()
    add(new THREE.Mesh(leaves, softSurface(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: true }))))
  }
  return { wall, rod, quad, boulder, finish }
}

function furnish(root, p, { obstacles: allCover, mapDetails, upperCover }, random, glow) {
  const { wall, rod, quad, boulder, finish } = geometryBatch(root)
  const pick = list => list[Math.floor(random() * list.length)]
  const wood = 0x73543e, iron = 0x48515a, recess = 0x414248
  const market = p.theme === 'market', jungle = p.theme === 'jungle', port = p.theme === 'harbor'
  const alpine = p.theme === 'alpine', crater = p.theme === 'crater'
  const stone = () => pick(p.walls)
  const world = wall(0, 0, 0)
  const obstacles = allCover.filter(o => !o.kind)
  dressDistrict(p, { obstacles: allCover, mapDetails, wall, rod, quad, boulder, profile, glow, upperCover })
  streetDetails(p, { X, obstacles, wall, rod, quad, boulder, profile, glow, random: randomSource(random()) })

  // The detailed floor stops at the playable boundary. Continue below the
  // scenery out to the fog horizon, without stretching the paving or adding
  // a draw call. A slight overlap under the walls hides rounded lower edges.
  const outside = port ? 0x2499b6 : p.stone
  for (let side = 0; side < 4; side++) {
    const { local } = wall(0, 0, side * Math.PI / 2)
    const span = (side % 2 ? Z : X) - 1
    const depth = (side % 2 ? X : Z) - 1
    const level = port ? -.72 : -.055
    quad(local(-span, level, -depth), local(span, level, -depth),
      local(230, level, -230), local(-230, level, -230), outside)
  }

  function markTree({ x, y, z }, r, diameter, height) {
    if (Math.abs(x) >= X || Math.abs(z) >= Z) return
    mapDetails.trees.push({ x, z, r })
    // Trunks are solid. Leave the canopy permeable so it never blocks
    // the ground below an overhanging branch.
    upperCover.push({x,z,w:diameter,d:diameter,h:y+height})
  }

  function palm(base, h) {
    const head = base.clone().add(V(random() * 0.9 - 0.45, h, random() * 0.9 - 0.45))
    markTree(base, 1.65, .49, h)
    rod(base, head, 0.16, 0x916547)
    for (let i = 0; i < h; i++) {
      const pos = base.clone().lerp(head, i / h)
      rod(pos, pos.clone().add(V(0, 0.26, 0)), 0.2, 0xa57a52)
    }
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4 + random() * 0.15
      const direction = V(Math.cos(a), 0, Math.sin(a))
      const side = V(-direction.z, 0, direction.x)
      const high = i >= 8
      const length = (high ? 1.65 : 2.3) + random() * 0.7
      const bend = high ? 0.75 : 0.75 - i * 0.36
      const color = jungle ? pick([0x4ca443, 0x3f9250, 0x60b445]) :
        pick(high ? [0x93aa4c, 0xa3b654, 0x8da648] : [0x677a33, 0x718936, 0x83943c])
      let end = head, left = head, right = head
      for (let j = 1; j <= 5; j++) {
        const t = j / 5
        const mid = head.clone().addScaledVector(direction, t * length)
        mid.y += 4.7 * t * (1 - t) + bend * t
        const width = Math.sin(Math.PI * t) * 0.32
        const l = mid.clone().addScaledVector(side, width)
        const r = mid.clone().addScaledVector(side, -width)
        l.y -= width * 0.55
        r.y -= width * 0.55
        quad(end, mid, l, left, color)
        quad(right, r, mid, end, color)
        end = mid
        left = l
        right = r
      }
    }
  }

  // Successive polygon rings form simple, faceted silhouettes. Sharing the
  // vertices across material changes keeps snow caps and peaks watertight.
  function profile(center, rings, sides = 8, ripple = 0) {
    function point([y, radius], i) {
      const a = i * TAU / sides
      const r = radius * (1 + ripple * Math.sin(3 * a + center.x))
      return V(center.x + r * Math.sin(a), center.y + y, center.z + r * Math.cos(a))
    }
    for (let k = 1; k < rings.length; k++) {
      const low = rings[k - 1], high = rings[k]
      for (let i = 0; i < sides; i++) {
        quad(point(low, i), point(low, i + 1), point(high, i + 1), point(high, i), high[2])
      }
    }
  }

  function pine(base, h) {
    markTree(base, Math.min(1.7, h * 0.21), .46, h)
    rod(base, base.clone().add(V(0, h * 0.74, 0)), 0.15, wood)
    for (let j = 0; j < 3; j++) {
      const r = h * (0.23 - j * 0.037), y = h * (0.18 + j * 0.22)
      profile(base, [[y, r], [y + h * 0.061, r * 0.83, j === 0 ? 0x134253 : 0x28616a],
        [y + h * 0.062, r * 0.99, p.trim], [y + h * 0.43, 0, p.trim]], 7, 0.075)
    }
  }

  function hardwood(base, h) {
    markTree(base, 2.2, h*.14, h)
    const tip = base.clone().add(V(0, h, 0)), s = h * 0.35
    rod(base, tip, h * 0.07, 0x634532)
    for (let j = 0; j < 5; j++) {
      const a = j * TAU / 5
      const end = tip.clone().add(V(s * Math.sin(a), -h * 0.19, s * Math.cos(a)))
      rod(base.clone().lerp(tip, 0.58), end, h * 0.035, wood)
      boulder(end, s, 0.61 * s, s, pick([0x28854b, 0x479c4b, 0x378057, 0x346d38]))
    }
    boulder(tip, 1.38 * s, 0.77 * s, 1.42 * s, pick([0x85bc36, 0x77b442, 0x509142]))
  }

  function ridge(a, distance, height) {
    const pos = V(Math.sin(a) * distance, -3, -Math.cos(a) * distance)
    const r = height * (0.51 + random() * 0.36)
    if (crater) {
      profile(pos, [[0, r], [height * 0.6, r * 0.52, 0x4a3651], [height, r * 0.26, 0x4e3d52],
        [height, r * 0.18, 0xff973a]], 10, 0.15)
    } else {
      const color = alpine ? 0x637b9d : 0x3c777b
      profile(pos, [[0, r], [height * 0.48, r * 0.68, color], [height * 0.69, r * 0.36, color],
        [height, 0, alpine ? p.trim : 0x5d9774]], 8, 0.25)
    }
  }

  function lighthouse(base, h) {
    const r = h * 0.143
    profile(base, [[0, r], [h * 0.3, r * 0.9, p.trim], [h * 0.47, r * 0.84, 0xbf503c],
      [h * 0.64, r * 0.77, p.trim], [h * 0.81, r * 0.69, 0xbf503c], [h, r * 0.62, p.trim],
      [h, r * 0.88, iron], [h + 0.27, r * 0.88, iron], [h + 0.27, 0, iron]], 12)
    const top = base.clone().add(V(0, h + 0.27, 0))
    const { box } = wall(base.x, base.z, 0)
    box(0, base.y + h + 1.07, 0, r * 0.84, 1.56, r * 0.84, 0xffde87, true)
    glow(top.clone().add(V(0, .8, r*.52)),0xffca5a,10.6)
    for (let i = 0; i < 8; i++) {
      const foot = top.clone().add(V(r * 0.59 * Math.sin(i * TAU / 8), 0, r * 0.59 * Math.cos(i * TAU / 8)))
      rod(foot, foot.clone().add(V(0, 1.62, 0)), 0.065, iron)
    }
    profile(top, [[1.55, r * 0.76], [3.1, 0, 0xb64c38]], 8)
  }

  function boat(base) {
    const { box, local } = wall(base.x, base.z, random() * 0.94 - 0.47)
    box(0, -0.07, 0, 8, 1.4, 2.5, 0x3f5069)
    box(0, 0.52, 0, 8.44, 0.32, 2.81, 0xe7d8bc)
    rod(local(0, 0.64, 0), local(0, 10.1, 0), 0.09, wood)
    for (const sign of [-1, 1]) {
      const high = sign > 0 ? 7.3 : 9.7
      quad(local(sign * 0.19, 1.8, 0), local(sign * 4.1, 1.47, 0.48),
        local(sign * 0.28, high, 0), local(sign * 0.19, high, 0), sign > 0 ? 0xf0cd88 : p.trim)
    }
  }

  function outdoors() {
    const { box } = world
    for (let k = 0; k < 18; k++) {
      const h = (alpine ? 21 : port ? 6 : 12) + random() * (alpine ? 24 : 15)
      ridge(k * TAU / 18, 78 + random() * 12, h)
    }
    if (port) {
      for (let i = 0; i < 190; i++) {
        const x = (random() - 0.5) * 112, z = (random() - 0.5) * 112
        if (Math.abs(x) > X || Math.abs(z) > Z) box(x, -0.68, z, 0.6 + random() * 3, 0.04, 0.25, 0x83dce2)
      }
      lighthouse(V(-14, -1, -Z-7), 16)
      lighthouse(V(X+11, -1, 12), 21)
      for (const [x, z] of [[11,-Z-5], [22,-Z-12], [16,Z+11], [-X-13,5], [-X-9,-11], [X+7,-21]]) boat(V(x,0,z))
    }
    if (crater) {
      const mount = V(-15, 0, -Z-24)
      profile(mount, [[0, 22], [15, 11, 0x4b3847], [24, 6, 0x50354a], [24.6, 4, 0xff7a19]], 11, 0.09)
      for (let k = 0; k < 4; k++) {
        const v = k * 1.2 - 2
        rod(mount.clone().add(V(v, 24.5, 6)), mount.clone().add(V(v * 2, 10, 16)), 0.25, 0xff8a30)
      }
      for (let j = 0; j < 7; j++) boulder(mount.clone().add(V(j * 1.38, 27 + j * 2.62, 0)),
        3 + j * 0.64, 3.2, 3.2, 0x685262)
    }
    for (let side = 0; side < 4; side++) {
      const angle = side * Math.PI / 2
      const end = side % 2 ? Z : X, depth = side % 2 ? X : Z
      const frame = wall(0, 0, angle)
      const n = port ? 12 : 16, size = 2 * end / n
      for (let i = 0; i < n; i++) {
        const edge = frame.local((i + 0.5) * size - end, 0, -depth)
        const { box, local } = wall(edge.x, edge.z, angle)
        if (port) {
          box(0, -0.65, -0.7, size, 1.4, 1.48, wood)
          box(-size * 0.5, 0.55, -0.15, 0.37, 1.25, 0.36, iron)
          box(0, 0.95, -0.15, size, 0.09, 0.08, iron)
          box(0, 0.46, -0.15, size, 0.065, 0.08, iron)
          if (i%2 === 0) {
            const x = -size*.5
            box(x,1.31,-.15,.22,.33,.22,0xffcf5a,true)
            box(x,1.53,-.15,.29,.097,.29,iron)
            glow(local(x,1.32,.004),0xffbd36,2.4)
          }
          if (i%3 === 1) {
            const point = k => local(.42*Math.cos(k*TAU/12),.89+.42*Math.sin(k*TAU/12),.07)
            for(let k=0;k<12;k++) rod(point(k),point(k+1),.093,k%3 === 0?p.trim:0xe7561b)
          }
          if (side >= 1 && i % 4 === 1) {
            const tower = 10 + random() * 7
            box(0, -.54, -2.35, 2.45, 1.36, 2.45, iron)
            box(0, tower / 2, -2.35, 1.1, tower, 1.1, 0xe4a135)
            box(0, tower, -2.35, 13, 0.6, 1.26, 0xe7aa3c)
            box(-1.36, tower - 1.15, -2.35, 1.7, 1.7, 1.6, 0x395b67)
            box(-1.36, tower - 1.15, -1.52, 1.34, 1.16, 0.08, 0x6593a5)
            rod(local(0, tower + 2.6,-2.35), local(0,tower,-2.35),0.11,iron)
            box(0,tower+2.7,-2.35,.27,.25,.27,0xff573b,true)
            glow(local(0,tower+2.79,-2.17),0xff4a29,4.7)
            for (const s of [-1,1]) rod(local(0,tower+2.6,-2.35),local(s*5.8,tower,-2.35),0.063,iron)
            rod(local(5.85,tower,-2.35),local(5.85,tower-4.5,-2.35),0.054,iron)
            box(5.85, tower - 4.6, -2.35, 0.59, 0.8, 0.52, 0xdf8c26)
          }
          continue
        }
        const h = (alpine ? 2 : 3.2) + random() * (alpine ? 3.1 : 5.3)
        box(0, h / 2, -1.82, size + 0.04, h, 3.64, stone())
        box(0, h - 0.16, -1.82, size + 0.1, 0.44, 3.72, crater ? stone() : jungle ? p.shutter : p.trim)
        if (alpine) {
          pine(local(0, 0, -5), 6 + random() * 8)
          pine(local(1.25, 0, -10), 8 + random() * 9)
          if (random() < 0.51) pine(local(0, h, -1.2), 3 + random() * 4.5)
        } else if (jungle) {
          hardwood(local(0, 0, -5), 8 + random() * 7)
          if (random() < 0.44) palm(local(0, h, -0.5), 2.5 + random() * 3)
        } else {
          const height = 6 + random() * 10
          profile(local(0, 0, -6.4), [[0, 3.9], [height, 3.1, stone()], [height, 0, p.base]], 6)
        }
        if ((jungle || crater) && i % 5 === 2) {
          const face = crater ? 0xff671d : 0x5bd6e9
          glow(local(0,h*.4,.26),face,6.52)
          box(0, h * 0.5, -0.02, 2.28, h + 0.13, 0.22, face, true)
          for (let j = 0; j < 7; j++) {
            const len = 0.95 + random() * (h - 1.2)
            box(-0.96 + j * 0.32, h - len * 0.5 + 0.06, 0.086,
              0.1 + random() * 0.22, len, 0.04, crater ? 0xffba39 : 0xc3fff4, true)
            boulder(local(-1.3 + j * 0.42, 0.1, 0), 0.54, 0.46, 0.3, crater ? p.base : p.trim)
          }
        }
      }
    }
  }

  function windows(box, w, y, z, count, screens) {
    for (let i = 0; i < count; i++) {
      const x = w * ((i + 0.5) / count - 0.5)
      box(x, y, z, 0.85, 1.3, 0.09, recess)
      box(x, y - 0.645, z + 0.05, 1.06, 0.11, 0.22, p.trim)
      box(x, y + 0.68, z + 0.05, 1.06, 0.11, 0.22, p.trim)
      for (const s of [-1, 1]) {
        box(x + s * (screens ? 0.21 : 0.14), y, z + 0.06, screens ? 0.37 : 0.046, 1.22, 0.062, p.shutter)
      }
      if (screens) for (const s of [-1, 1]) box(x, y + s * 0.39, z + 0.1, 0.83, 0.055, 0.04, p.base)
    }
  }

  function doorway(box, x) {
    box(x, 1.25, 0.01, 1.72, 2.5, 0.07, recess)
    for (const s of [-1, 1]) {
      box(x + s * 0.4, 1.2, 0.045, 0.77, 2.42, 0.085, p.shutter)
      box(x + s * 0.93, 1.25, 0.04, 0.17, 2.5, 0.19, p.trim)
      box(x + s * 0.12, 1.15, 0.1, 0.065, 0.18, 0.065, 0xdaaf64)
      box(x, 1.2 + s * 0.89, 0.1, 1.57, 0.085, 0.04, iron)
    }
    box(x, 2.55, 0.08, 2.21, 0.2, 0.35, p.trim)
  }

  function awning(box, local, x, width) {
    // Striped, shallow fabric canopy with wooden supports.
    for (let i = 0; i < 9; i++) {
      const u = x + width * (i / 9 - 0.5), v = u + width / 9
      const color = i % 2 ? p.trim : p.accent
      quad(local(u, 3.02, 0.1), local(u, 2.6, 1.1), local(v, 2.6, 1.1), local(v, 3.02, 0.1), color)
      box((u + v) / 2, 2.5, 1.1, width / 9, 0.21, 0.035, color)
    }
    for (const s of [-1, 1]) {
      const u = x + s * (width / 2 - 0.06)
      rod(local(u, 2.27, 0), local(u, 2.54, 1.05), 0.043, wood)
    }
  }

  function rooftopTower(box, local, y) {
    box(0, y + 1.65, -12, 3.4, 3.6, 3.4, p.walls[1])
    windows(box, 3.2, y + 1.55, -10.3, 2, false)
    box(0, y + 3.45, -12, 3.74, 0.24, 3.74, p.trim)
    // Faceted turquoise roof with a finial.
    const point = (i, j) => {
      const a = i * TAU / 12, v = j * Math.PI / 10
      return local(1.7 * Math.cos(v) * Math.sin(a), y + 3.48 + 1.9 * Math.sin(v),
        -12 + 1.7 * Math.cos(v) * Math.cos(a))
    }
    for (let i = 0; i < 12; i++) {
      for (let j = 0; j < 5; j++) quad(point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1), p.accent)
    }
    rod(local(0, y + 5.2, -12), local(0, y + 6.3, -12), 0.045, 0xce9b39)
  }

  function drainpipe(box, local, x, h) {
    rod(local(x, 0, 0.12), local(x, h, 0.12), 0.073, 0x806d5d)
    for (let j = 0.45; j < h; j += 1.44) {
      box(x, j, 0.12, 0.21, 0.09, 0.18, iron)
    }
  }

  function balcony(box, z, y, w) {
    box(0, y + 0.95, z + 0.54, w, 0.18, 1.1, p.trim)
    box(0, y + 1.69, z + 1.05, w, 0.07, 0.07, wood)
    for (const s of [-1, 1]) box((w / 2 - 0.035) * s, y + 1.69, z + 0.5, 0.07, 0.07, 1.08, wood)
    for (let i = 0; i <= 14; i++) {
      box((i / 14 - 0.5) * (w - 0.07), y + 1.34, z + 1.05, 0.063, 0.7, 0.063, wood)
    }
  }

  if (p.decorate) {
    decorateRegion(p, { X, Z, wall, rod, quad, boulder, profile, palm, random, pick, obstacles, mapDetails, glow })
    return finish()
  }
  if (!market) outdoors()
  if (market) {
    // Close the four corner lots between the old walls. Rows of flat roofs
    // beyond them dissolve into the haze during the wide opening shot.
    const city = randomSource('bazaar skyline')
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const { box, local } = wall(x * (X + 8), z * (Z + 8), 0)
      const h = 6 + city() * 4
      box(0, h / 2, 0, 13, h, 13, p.walls[2])
      box(0, h, 0, 13.3, .32, 13.3, p.trim)
      box(0, h + 1, 0, 8, 2, 8, p.walls[1])
      profile(local(0, h + 2, 0), [[0, 3.8], [.4, 3.8, 0xd79c46], [2, 3.1, p.accent],
        [3.1, 1.9, p.accent], [3.8, .36, p.accent], [5, 0, 0xf0af32]], 12)
      for (const s of [-1, 1]) {
        box(5 * s, h + 1.8, 5 * s, 1.3, 3.6, 1.3, p.trim)
        box(5 * s, h + 3.6, 5 * s, 1.55, .4, 1.55, p.accent)
      }
    }
    for (let side = 0; side < 4; side++) {
      const { box } = wall(0, 0, side * Math.PI / 2)
      for (const depth of [60, 74, 91]) {
        for (let x = 6 - depth; x < depth; x += 12) {
          const w = 8 + city() * 3, h = 4 + city() * 10
          const z = -depth + city() * 2 - 1
          box(x, h / 2, z, w, h, 10, p.walls[Math.floor(city() * p.walls.length)])
          box(x, h, z, w + .3, .36, 10.3, p.trim)
          if (city() < .48) box(x + 1, h + 1.3, z, 5, 2.6, 5, p.walls[0])
          if (depth === 60) for (const u of [-2.4, 0, 2.4]) {
            box(x + u, h - 1.85, z + 5, 1, 1.48, .1, p.shutter)
          }
        }
      }
    }
  }
  // The perimeter is made of contiguous terraced houses, with taller
  // rooftop rooms set back from the street. No false passage between them.
  for (let side = 0; market && side < 4; side++) {
    const angle = side * Math.PI / 2
    const extent = side % 2 ? Z : X
    const edge = side % 2 ? X : Z
    const count = side % 2 ? 8 : 7
    const w = 2 * extent / count
    const frame = wall(0, 0, angle)
    for (let i = 0; i < count; i++) {
      const center = frame.local((i + 0.5) * w - extent, 0, -edge)
      const { box, local } = wall(center.x, center.z, angle)
      const h = 3.48 + random() * 1.48
      const color = pick(p.walls)
      const z = -0.5 - random() * 2.8
      box(0, h / 2, -3, w, h, 6, color)
      box(0, h, -3, w, 0.22, 6.32, p.trim)
      box(0, 0.22, 0, w, 0.44, 0.12, p.base)
      box(0, h - 0.25, 0.01, w, 0.06, 0.1, p.base)
      const door = random() < 0.5 ? -1.65 : 1.65
      if (random() < 0.81) {
        doorway(box, door)
        if (random() < 0.35) awning(box, local, door, 3.26)
        windows((x, ...args) => box(x - door, ...args), 2.84, 1.88, 0, 2, random() < 0.55)
      } else {
        box(0, 1.34, 0, 5.36, 2.68, 0.15, p.shutter)
        for (let j = 1; j <= 13; j++) box(0, 0.19 * j, 0.08, 5.3, 0.03, 0.02, iron)
        box(0, 2.74, 0.06, 5.78, 0.24, 0.42, p.trim)
        for (const s of [-1, 1]) box(s * 2.68, 1.34, 0.04, 0.2, 2.68, 0.21, p.trim)
      }
      if (random() < 0.56) drainpipe(box, local, w / 2 - 0.42, h)
      const terrace = random() < 0.28
      const top = h + (terrace ? 0 : 3.55)
      if (!terrace) {
        box(0, h + 1.8, z - 3, w - 0.24, 3.6, 6, pick(p.walls))
        windows(box, w - 0.21, h + 1.79, z, 3, random() < 0.48)
        box(0, top, z - 3, w, 0.21, 6.38, p.trim)
        if (random() < 0.25) balcony(box, z, h, w - 0.6)
        else if (random() < 0.42) {
          for (let j = 0; j < 11; j++) {
            box((j - 5) * (w - 0.74) / 10, top + 0.21, z - 0.21, 0.41, 0.47, 0.4, color)
          }
        }
      }
      if (terrace || random() < 0.12) palm(local(2, top, z - 0.6), 2.82 + random() * 2)
      if (random() < 0.45) {
        rod(local(-2, top, z - 1), local(-2, top + 2.35, z - 1), 0.035, iron)
        for (let j = 0; j < 3; j++) box(-2, top + 2.25 - j * 0.19, z - 1, 0.93 - j * 0.19, 0.043, 0.045, iron)
      }
      const back = 6 + random() * 7.7
      box(0, back / 2, -12, w + 0.1, back, 7, pick(p.walls))
      box(0, back, -12, w + 0.3, 0.27, 7.3, p.trim)
      windows(box, w, back - 1.72, -8.5, 3, false)
      if (i === 1 && side % 2 === 0) rooftopTower(box, local, back)
      else if (random() < 0.2) palm(local(-3, back, -10), 3.7)
    }
  }

  // A crate stack is filled edge-to-edge, so bullets, movement and the
  // rendered silhouette all agree with one and the same AABB.
  function stack(o) {
    const turns = o.w < o.d ? 1 : 0
    const w = Math.max(o.w, o.d), d = Math.min(o.w, o.d)
    const { box } = wall(o.x, o.z, turns * Math.PI / 2)
    const rows = o.h > 2 ? 2 : 1, step = o.h / rows
    for (let i = 0; i < rows; i++) {
      const mid = (i + 0.5) * step
      const stain = pick([0xb38852, 0xbc935c, 0x916c49, 0xaf895b])
      box(0, mid, 0, w - 0.1, step - 0.1, d - 0.1, stain)
      for (const s of [-1, 1]) {
        box(0, mid + s * (step / 2 - 0.076), 0, w, 0.15, d, 0xd5ab6a)
        for (const u of [-1, 1]) {
          box(s * (w / 2 - 0.08), mid, u * (d / 2 - 0.08), 0.16, step - 0.15, 0.16, 0xc49962)
        }
        box(s * w * 0.26, mid, 0, 0.098, step, d + 0.012, iron)
        box(0, mid, s * (d / 2 - 0.049), 0.031, step - 0.25, 0.01, wood)
        box(0.31, mid + 0.21, s * (d / 2 - 0.05), 0.31, 0.18, 0.015, p.trim)
        for (const t of [-1, 1]) {
          box(s * (w / 2 - 0.05), mid + 0.26 * t, 0, 0.02, 0.023, d - 0.28, wood)
          box(t * 0.33, mid - 0.21, s * (d / 2 - 0.05), 0.28, 0.062, 0.018, wood)
        }
        box(s * (w / 2 - 0.055), mid + 0.16, 0, 0.04, 0.125, 0.46, 0x584236)
        box(s * (w / 2 - 0.031), mid + 0.07, 0, 0.056, 0.04, 0.54, 0xc49962)
      }
    }
  }

  function cargo(box, w, d, h) {
    const n = Math.round(h / 3), step = h / n
    for (let j = 0; j < n; j++) {
      const shade = stone(), y = (j + 0.5) * step
      box(0, y, 0, w - 0.08, step - 0.05, d - 0.08, shade)
      for (const sign of [-1, 1]) {
        const z = sign * (d / 2 - 0.04)
        const x = sign * (w / 2 - 0.04)
        box(0, y + sign * (step / 2 - 0.06), 0, w, 0.12, d, iron)
        for (let k = -w / 2 + 0.2; k < w / 2; k += 0.36) {
          box(k, y, z, 0.104, step - 0.23, 0.105, shade)
        }
        for (const s of [-1, 1]) {
          box(x, y, s * d * 0.23, 0.105, step - 0.14, 0.07, p.trim)
          box(x, y, s * (d / 2 - 0.07), 0.1, step - 0.14, 0.15, iron)
        }
        box(x, y, 0, 0.1, step, 0.072, iron)
        box(-w / 2 + 0.85, y + 0.6, z * 1.01, 1.04, 0.55, 0.14, p.trim)
        for (let k = 0; k < 4; k++) {
          box(-w / 2 + 1.09 - k * 0.19, y + 0.62, sign * (d / 2 + 0.07), 0.115, 0.28, 0.025, shade)
        }
      }
    }
  }

  function ruins(box, local, w, d, h, landmark) {
    box(0, h * 0.5, 0, w - 0.18, h - 0.06, d - 0.18, stone())
    box(0, 0.26, 0, w, 0.52, d, p.base)
    box(0, h - 0.35, 0, w, 0.24, d, stone())
    box(0, h - 0.1, 0, w - 0.07, 0.2, d - 0.07, jungle ? p.shutter : p.trim)
    for (const sign of [-1, 1]) {
      for (const s of [-1, 1]) {
        const x = sign * (w / 2 - 0.43), z = s * (d / 2 - 0.16)
        box(x, h / 2, z, 0.58, h * 0.93, 0.37, p.base)
        box(x, h / 2, z + s * 0.17, 0.13, h * 0.69, 0.06, p.accent, true)
      }
      if (landmark || random() < 0.38) {
        // A stepped stone mask: eyebrows, inset eyes, nose, jaw and inlays.
        const z = sign * (d / 2 - 0.05), y = h * 0.51, size = Math.min(h * 0.24, w * 0.21)
        box(0, y, z, size * 1.98, size * 1.84, 0.18, p.base)
        box(0, y, z + sign * 0.12, size * 0.3, size * 0.72, 0.22, p.trim)
        box(0, y + size * 0.6, z + sign * 0.11, size * 1.98, size * 0.24, 0.24, p.trim)
        box(0, y - size * 0.63, z + sign * 0.11, size * 1.34, size * 0.22, 0.19, p.trim)
        for (const s of [-1, 1]) {
          box(s * size * 0.48, y + size * 0.15, z + sign * 0.1, size * 0.41, size * 0.19, 0.07, p.accent, true)
          box(s * size * 0.83, y - size * 0.2, z + sign * 0.09, size * 0.19, size * 0.8, 0.14, p.trim)
        }
      }
      if (jungle) {
        for (let k = 0; k < 5; k++) {
          const x = random() * w - w * 0.5, y = 0.17 + random() * h * 0.29
          box(x, h - y / 2, sign * (d / 2 + 0.06), 0.15 + random() * 0.16, y, 0.09, pick([0x4e8b3c, 0x7da634, 0x326536]))
        }
      }
    }
    if (landmark) {
      for (let i = 0; i < 3; i++) {
        box(0, h + 0.33 + i * 0.65, 0, w * (0.86 - i * 0.18), 0.65, d * (0.86 - i * 0.18), stone())
        box(0, h + 0.65 + i * 0.65, 0, w * (0.84 - i * 0.18), 0.07, d * (0.84 - i * 0.18), p.accent, true)
      }
      profile(local(0, h + 2, 0), [[0, 0.33], [1.32, 0.91, p.accent], [3.51, 0, p.trim]], 6)
    } else if (jungle) {
      if (random() < 0.58) hardwood(local(0, h, 0), 4.2 + random() * 2.8)
      else palm(local(0, h, 0), 2.8 + random() * 2)
    } else {
      for (let k = 0; k < 4; k++) {
        const pos = local((k - 1.5) * w * 0.2, h, 0), height = 0.6 + random() * 2.5
        profile(pos, [[0, 0.45], [height, 0.38, stone()], [height, 0, p.base]], 6)
      }
    }
  }

  function chalet(box, local, w, d, h) {
    const top = h + 1.67
    box(0, h / 2, 0, w - 0.14, h, d - 0.14, wood)
    box(0, 0.37, 0, w, 0.74, d, p.base)
    for (const sign of [-1, 1]) {
      const z = sign * (d / 2 - 0.07)
      for (let y = 0.82; y < h; y += 0.34) box(0, y, z, w - 0.11, 0.056, 0.06, 0x564144)
      for (const s of [-1, 1]) {
        const x = s * w * 0.24
        box(x, 1.84, z, 1.07, 1.3, 0.1, p.base)
        box(x, 1.84, z + sign * 0.06, 0.9, 1.09, 0.06, 0xffcd75, true)
        box(x, 1.84, z + sign * 0.11, 0.07, 1.19, 0.07, wood)
        box(x, 1.84, z + sign * 0.11, 0.98, 0.06, 0.07, wood)
        box(x, 1.14, z + sign * 0.06, 1.25, 0.16, 0.24, p.trim)
        box(s * (w / 2 - 0.12), h / 2, z, 0.2, h, 0.22, 0x543b36)
      }
      const u = w * 0.5 + 0.34, v = d * 0.5 + 0.36
      quad(local(-w / 2,h-0.18,z), local(w / 2,h-0.18,z), local(0,top,z), local(0,top,z), wood)
      box(0, h - 0.05, z, w, 0.16, 0.14, 0x503b36)
      if (w > 4.4) {
        box(0, 4.31, z, 1.04, 0.86, 0.15, p.base)
        box(0, 4.31, z + sign * 0.09, 0.86, 0.68, 0.09, 0xffcd75, true)
        box(0, 4.31, z + sign * 0.14, 0.07, 0.73, 0.055, wood)
        box(0, 3.82, z + sign * 0.09, 1.25, 0.17, 0.21, p.trim)
        box(0, 1.25, z + sign * 0.08, 1.15, 2.5, 0.14, 0x4d352e)
        box(0, 2.54, z + sign * 0.07, 1.56, 0.12, 0.21, p.trim)
        box(0.37, 1.29, z + sign * 0.15, 0.09, 0.15, 0.1, 0xf3b24d)
      }
      const a = local(sign * u,h,-v), b = local(sign * u,h,v)
      quad(a, b, local(0,top,v), local(0,top,-v), p.trim)
      rod(a, b, 0.1, p.trim)
      rod(local(0,top,v*sign), local(-u,h,v*sign), 0.12, p.trim)
      rod(local(0,top,v*sign), local(u,h,v*sign), 0.12, p.trim)
    }
    box(0.26 * w, top - 0.13, -d / 4, 0.58, 1.9, 0.7, p.base)
    box(0.26 * w, top + 0.89, -d / 4, 0.71, 0.14, 0.82, p.trim)
  }

  function ornament(o) {
    if (o.h < 3 || port) return
    const h = o.h
    for (const sign of [-1, 1]) {
      const { box, local } = wall(o.x, o.z, sign * Math.PI / 2)
      const w = o.d, d = o.w, v = d / 2
      if (jungle) {
        for (let i = 0; i < 10; i++) {
          const x = (random() - 0.5) * w, height = random() * h * 0.27 + 0.25
          box(x, h - height / 2, v + 0.02, 0.17, height, 0.11, pick([0x4d8739, 0x769c31, 0x54a04a]))
        }
      }
      if (alpine || jungle || crater) {
        for (let j = 0; j < 5; j++) {
          const x = (j / 5 - 0.4) * w, r = random() * 0.35 + 0.16
          const color = alpine ? p.trim : jungle ? pick([0x489a37, 0x7db346, 0x3f912c]) : stone()
          boulder(local(x, 0.06, v), r * 1.9, r * 0.62, r, color)
          if (jungle) {
            for (let k = 0; k < 4; k++) {
              const s = k / 3 - 0.5
              const tip = local(x + s * 0.93, (0.55 + random() * 0.48) * r * 2, v + 0.37)
              quad(local(x, 0, v), local(x - 0.1, 0.24, v + 0.2), tip, local(x + 0.1, 0.24, v + 0.2), color)
            }
          }
        }
      }
    }
  }

  for (const o of obstacles) {
    if (o.h < 3) {
      stack(o)
      continue
    }
    const turns = o.w < o.d ? (o.x > 0 ? -1 : 1) : 0
    const w = Math.max(o.w, o.d), d = Math.min(o.w, o.d), h = o.h
    const { box, local } = wall(o.x, o.z, turns * Math.PI / 2)
    if (!market) ornament(o)
    if (!market) {
      if (port) cargo(box, w, d, h)
      else if (jungle || crater) ruins(box, local, w, d, h, o === obstacles[0])
      else if (h > 4) chalet(box, local, w, d, h)
      else {
        box(0, h / 2, 0, w, h, d, stone())
        box(0, h - 0.05, 0, w + 0.22, 0.28, d + 0.22, p.trim)
        for (const s of [-1,1]) {
          for (let i = 0; i < 6; i++) {
            const x = (random() - 0.5) * w, height = 0.25 + random() * 0.74
            profile(local(x, h - height, s * d / 2), [[0, 0], [height, 0.105, 0xb3e7fd]], 5)
          }
        }
        pine(local(0, h, 0), 4.6 + random() * 2)
      }
      continue
    }
    const face = (u, y, v, ...args) => box(u, y, v + d / 2 - 0.075, ...args)
    const shade = pick(p.walls)
    box(0, h / 2, 0, w - 0.15, h - 0.12, d - 0.15, shade)
    box(0, 0.25, 0, w, 0.5, d, p.base)
    box(0, h - 0.13, 0, w, 0.26, d, p.trim)
    box(0, h - 0.38, 0, w - 0.07, 0.085, d - 0.07, p.base)
    if (h > 4) {
      windows(box, w - 0.25, 4.26, d / 2 - 0.075, 2, random() < 0.5)
      const reverse = wall(o.x, o.z, (turns + 2) * Math.PI / 2)
      windows(reverse.box, w - 0.25, 4.26, d / 2 - 0.075, 2, true)
      doorway(face, 0)
      if (o === obstacles[0]) {
        const project = (x, y, z) => local(x, y + 1.02, z + d / 2 - 0.075)
        awning((x,y,z,...args) => face(x,y+1.02,z,...args), project, 0, 3.78)
        const high = local(0, h, 0)
        profile(high, [[0, 1.75], [0.61, 1.75, p.trim], [0.72, 1.96, p.accent],
          [1.32, 1.78, p.accent], [1.94, 1.27, p.accent], [2.4, 0, p.accent]], 14)
        rod(local(0,h+2.18,0), local(0,h+3.09,0), 0.065, 0xe9a234)
        for (const s of [-1,1]) {
          const x = s * w * 0.4
          face(x, 2.76, 0.07, 0.84, 0.12, 0.2, wood)
          face(x, 1.89, 0.09, 0.72, 1.64, 0.08, p.accent)
          face(x, 1.52, 0.14, 0.54, 0.09, 0.05, p.trim)
        }
      }
      const side = wall(o.x, o.z, (turns + 1) * Math.PI / 2)
      windows(side.box, d, 4.26, w / 2 - 0.075, d > 3.4 ? 2 : 1, false)
      if (random() < 0.45) {
        for (let i = -2; i <= 2; i++) {
          box(i * w / 5, h - 0.15, 0, 0.38, 0.94, 0.4, p.trim)
        }
      }
    } else {
      const nearLeft = o.z > 9 && o.z < 18 && o.x < 0 && o.x > -8
      if (nearLeft || random() < 0.74) {
        box(-0.2, h + 0.1, -0.5, 0.95, 0.2, 0.86, p.base)
        palm(local(-0.2, h, -0.5), 2.32 + random() * 1.65)
      }
      const reverse = wall(o.x, o.z, (turns + 2) * Math.PI / 2)
      windows(reverse.box, w - 0.58, 1.74, d / 2 - 0.075, 2, true)
    }
  }

  finish()
}

export function createArena(scene, stage = 1, seed = 0, eventId = null, legacyPlan = false) {
  const p = palettes[chapterIndex(stage)]
  const lighting = eventSkies[eventId] ? { ...p, ...eventSkies[eventId], eventSky: eventId } : p
  const random = randomSource(seed + ':' + stage)
  const data = arenaLayout(random, stage, legacyPlan)
  // Independent streams keep collision geometry identical across different
  // graphics settings, event skies, saved runs and co-op clients.
  placeBuildings(data, randomSource([seed,stage,'build']), stage)
  placeBreakables(data, randomSource([seed,stage,'break']), stage)
  data.upperCover = []
  const root = new THREE.Group()
  root.name = 'Arena'
  const fog = new THREE.FogExp2(lighting.horizon, lighting.fog * .87)
  const previousFog = scene.fog
  scene.fog = fog
  const elapsed = { value: 0 }
  createSky(root, lighting, elapsed)
  createGround(root, p, data, random)
  const lamps = []
  furnish(root, p, data, random, (...args) => lamps.push(args))
  const animateBuildings = createBuildings(root, p, data)
  const impact = impactQuery(root)
  const breakables = createBreakables(root, p, data)
  const mechanics = createWorldMechanics(root, p, data, randomSource([seed,stage,'world']))
  lampGlows(root, elapsed, lamps)
  atmosphere(root, lighting, random, elapsed)
  const animateEvent = eventEffects(root, eventId, elapsed)
  scene.add(root)
  return {
    ...data, name: p.name, theme: p.theme, mapColors: p.mapColors,
    impact, breakables, mechanics, legacyPlan,
    update(dt, time, meteors, hunterPos) {
      elapsed.value = time ?? elapsed.value + dt
      breakables.update(dt)
      animateBuildings?.(dt, elapsed.value)
      animateEvent?.(dt, meteors, hunterPos)
    },
    dispose() {
      scene.remove(root)
      if (scene.fog === fog) scene.fog = previousFog
      const materials = new Set()
      root.traverse(obj => {
        obj.geometry?.dispose()
        if (obj.material) materials.add(obj.material)
        if (obj.isInstancedMesh || obj.isLight) obj.dispose()
      })
      for (const m of materials) {
        m.map?.dispose()
        m.normalMap?.dispose()
        m.dispose()
      }
    },
  }
}
