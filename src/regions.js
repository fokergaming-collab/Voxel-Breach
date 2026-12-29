// The backdrops sit behind the perimeter. All playable cover uses the same
// footprint as the collision boxes, including the low, climbable pieces.
export const regions = [
  {
    name: 'Ogrody Sakury', theme: 'sakura', decorate: gardens, fog: 0.015, light: 4.2, ambient: 2.45,
    mapColors: { floor: '#294637', wall: '#966260', high: '#ffac9b', edge: '#fff3de', accent: '#ffa6dc' },
    zenith: 0x538ddd, horizon: 0xffd5cd, sun: 0xffedc4, sky: 0xe9e3ff,
    walls: [0xffe6c6, 0xedd0a9, 0xf0dbb7, 0xffedd7],
    trim: 0xe4b55c, base: 0x373446, shutter: 0x204959, accent: 0xc13e28,
    stone: 0x77994c, asphalt: 0xb9a797, curb: 0x76696a, groundLight: 0xffcaad,
    direction: [-0.75, 1, -0.75],
  },
  {
    name: 'Neonowy Horyzont', theme: 'neon', decorate: city, fog: 0.014, light: 3.65, ambient: 2.6,
    mapColors: { floor: '#1b1b42', wall: '#5d4c95', high: '#889be9', edge: '#b5e5ff', accent: '#51f0ff' },
    zenith: 0x141439, horizon: 0x954992, sun: 0xcdbbff, sky: 0x8bcfff,
    walls: [0x434761, 0x32457c, 0x505878, 0x473464, 0x363962],
    trim: 0x95ace5, base: 0x181a34, shutter: 0x233359, accent: 0x4af2ff,
    stone: 0x424e6b, asphalt: 0x29354f, curb: 0x7d609f, groundLight: 0xca71d5,
    direction: [1, 0.74, -1.26],
  },
  {
    name: 'Dolina Faraonów', theme: 'desert', decorate: valley, fog: 0.012, light: 4.1, ambient: 2.45,
    mapColors: { floor: '#584135', wall: '#bb7743', high: '#e5b16a', edge: '#ffe6ad', accent: '#57ebd2' },
    zenith: 0x367ece, horizon: 0xffdeb0, sun: 0xffe4ad, sky: 0xb2deff,
    walls: [0xd49b5c, 0xdcab71, 0xe5b976, 0xd5a36d],
    trim: 0xffc54e, base: 0x885536, shutter: 0x174861, accent: 0x28c4c6,
    stone: 0xeac184, asphalt: 0xd5a471, curb: 0xcd9150, groundLight: 0xffca98,
    direction: [1.32, 1, 0.49],
  },
  {
    name: 'Las Gigantów', theme: 'fungus', decorate: grove, fog: 0.022, light: 4, ambient: 2.56,
    mapColors: { floor: '#102d42', wall: '#47617a', high: '#67aaa0', edge: '#b9fff0', accent: '#a2fd91' },
    zenith: 0x27144a, horizon: 0x3c85a7, sun: 0xa2edff, sky: 0xbbaafe,
    walls: [0x354968, 0x525882, 0x404c63, 0x4c4871],
    trim: 0x90ffd5, base: 0x242842, shutter: 0x296964, accent: 0x44f0d7,
    stone: 0x29625d, asphalt: 0x515c75, curb: 0x669578, groundLight: 0x6bbec7,
    direction: [-0.6, 1, -1.45],
  },
  {
    name: 'Cytadela Otchłani', theme: 'void', decorate: citadel, fog: 0.015, light: 4.4, ambient: 2.65,
    mapColors: { floor: '#311c41', wall: '#704672', high: '#ae7bbe', edge: '#ffe0ca', accent: '#ff85cd' },
    zenith: 0x230f3b, horizon: 0xe8756c, sun: 0xffb697, sky: 0xc0adff,
    walls: [0x534660, 0x513a56, 0x474667, 0x404056],
    trim: 0xdda369, base: 0x26213b, shutter: 0x723962, accent: 0xff58cb,
    stone: 0x584864, asphalt: 0x39314e, curb: 0x985e6c, groundLight: 0xca79b1,
    direction: [0.42, 0.64, -1.6],
  },
]

const signs = [-1, 1]
const tau = 2 * Math.PI
export function decorateRegion(p, tools) {
  const { X, Z, wall, pick, obstacles } = tools
  const { perimeter, cover } = p.decorate(p, tools)
  for (let side = 0; side < 4; side++) {
    const angle = side * Math.PI / 2
    const extent = side % 2 ? Z : X, depth = side % 2 ? X : Z
    const width = 2 * extent / 9
    const frame = wall(0, 0, angle)
    for (let i = 0; i < 9; i++) {
      const { x, z } = frame.local((i - 4) * width, 0, -depth)
      perimeter(wall(x, z, angle), width, i)
    }
  }
  for (const o of obstacles) {
    const frame = wall(o.x, o.z, o.w < o.d ? Math.PI / 2 : 0)
    const w = Math.max(o.w, o.d), d = Math.min(o.w, o.d), h = o.h
    const { box } = frame
    box(0, h / 2, 0, w - .1, h - .1, d - .1, pick(p.walls))
    box(0, .13, 0, w, .26, d, p.base)
    box(0, h - .11, 0, w, .22, d, p.shutter)
    if (h >= 3) {
      cover(frame, w, d, h, o === obstacles[0])
    } else {
      for (const s of signs) {
        box(w * .33 * s, h / 2, 0, .19, h, d, p.base)
        box(w * .33 * s, h * .65, 0, .13, .22, d + .025, p.trim)
        box(0, h * .46, s * (d / 2 - .034), w * .42, .12, .04, p.shutter)
        box(s * (w / 2 - .04), h * .55, 0, .038, .24, d * .48, p.base)
        box(s * (w / 2 - .012), h * .55, 0, .022, .095, d * .32, p.trim)
      }
    }
  }
}

function gardens(p, { boulder, profile, rod, quad, random, pick, mapDetails, glow }) {
  function cherry({ local }, y, z, h) {
    const trunk = 0x553239
    const base = local(0, y, z), fork = local(h * .07, y + h * .51, z)
    if (z === 0) mapDetails.trees.push({ x: base.x, z: base.z, r: 1.5, tint: '#ffa0c2' })
    rod(base, fork, h * .06, trunk)
    for (let j = 0; j < 8; j++) {
      const a = j * 2.4, r = h * (.34 - j * .034)
      const top = local(r * Math.cos(a), y + h * (.65 + j * .049), z + r * Math.sin(a))
      rod(fork, top, .026 * h, trunk)
      boulder(top, .32 * h, .19 * h, .31 * h, pick([0xffc5d3, 0xfd9ab8, 0xf47d9f, 0xffdae1]))
    }
  }
  function roof({ box, local }, y, w, d) {
    // Two slopes per face, with the tips of the eaves curling up.
    const corner = (x, z, scale, dy) => local(x * w * scale, y + dy, z * d * scale)
    for (const x of signs) for (const z of signs) {
      const a = corner(x,z,.58,.35), b = corner(z,-x,.58,.35)
      const mid = a.clone().lerp(b,.5)
      mid.y -= .39
      const c = corner(z,-x,.31,.52), e = corner(x,z,.31,.52)
      quad(a, mid, c, e, p.shutter)
      quad(mid, b, c, mid, p.shutter)
      quad(e, c, corner(z,-x,.14,1.3), corner(x,z,.14,1.3), p.base)
      rod(a, mid, .063, p.trim)
      rod(mid, b, .063, p.trim)
      rod(a, e, .071, p.shutter)
      rod(e, corner(x,z,.14,1.3), .071, p.shutter)
      box(x*w*.58,y+.45,z*d*.58,.19,.25,.19,p.trim)
    }
    box(0, y + 1.29, 0, w * .31, .12, d * .31, p.shutter)
  }
  function perimeter(frame, w, i) {
    const { box, local } = frame
    box(0, 1.32, -.69, w, 2.64, 1.38, p.walls[0])
    box(0, .44, -.69, w, .88, 1.41, p.base)
    box(0, 2.68, -.69, w, .21, 1.69, p.shutter)
    box(-w / 2, 1.32, -.63, .22, 2.67, 1.34, p.accent)
    if (i%2 === 0) {
      box(0,1.63,.02,w*.56,.73,.11,p.base)
      for (let k=-3;k<=3;k++) box(k*w*.075,1.63,.081,w*.052,.54,.04,p.walls[2])
    }
    if (i !== 4) cherry(frame, 0, -4.5, 6 + random() * 5)
    profile(local(0,-2,-29), [[0,14],[11,8,0x69768c],[14 + random()*12,0,0x839da4]], 8, .18)
    if (i !== 4) return
    for (const s of signs) {
      box(s * w * .42, 4, -.7, .52, 8, .52, p.accent)
      box(s * w * .42, 6.7, -.7, .62, .39, .62, p.trim)
    }
    box(0, 6.3, -.7, w * 1.23, .36, .51, p.accent)
    box(0, 7.79, -.7, w * 1.48, .57, .68, p.accent)
    box(0, 8.19, -.7, w * 1.6, .32, .91, p.base)
    box(0, 6.97, -.43, .81, 1.29, .21, p.trim)
  }
  function cover(frame, w, d, h, central) {
    const { box } = frame
    for (const s of signs) {
      box(s * (w / 2 - .14), h / 2, 0, .27, h, d, p.accent)
      const end = s * w / 2
      box(end, h * .49, 0, .065, h * .73, d - .69, p.walls[0])
      box(end, h * .53, 0, .084, .86, d * .5, p.base)
      for (let j = -2; j <= 2; j++) box(end, h * .53, j * d * .095, .1, .7, d * .066, 0xffc478)
      box(end, h * .53 - .48, 0, .14, .12, d * .57, p.shutter)
      box(0, h * .33, s * (d / 2 - .026), w * .48, h * .66, .08, p.base)
      for (let k = -2; k <= 2; k++) {
        box(k * .084 * w, h * .37, s * (d / 2 + .02), w * .071, h * .43, .032, p.walls[1])
      }
      for (let j = 0; j < 3; j++) box(0, h * (.25 + .12 * j), s * (d / 2 + .05), .48 * w, .064, .045, p.base)
      for (const t of signs) {
        const x = t * w * .33, z = s * d / 2
        box(x, h - .61, z, .3, .86, .32, p.accent)
        box(x, h - .64, z, .34, .57, .37, 0xffb752, true)
        box(x,h-1.11,z,.067,.32,.067,p.trim)
        for (const j of signs) box(x,h-.63+j*.25,z,.36,.065,.39,p.base)
        glow(frame.local(x,h-.64,z+s*.24),0xff932d,1.94)
      }
      // Short indigo shop curtains with cream seals.
      for (let k=-2;k<=2;k++) {
        const x = k*w*.094
        box(x,h*.67,s*(d/2+.083),w*.091,.64,.053,p.shutter)
        box(x,h*.67-.21,s*(d/2+.114),w*.089,.045,.02,p.walls[0])
        box(x,h*.67+.04,s*(d/2+.114),.115,.115,.025,p.trim)
      }
      box(0,h*.67+.34,s*(d/2+.084),w*.55,.08,.096,p.accent)
    }
    if (!central && h < 4 && random() < .77) return cherry(frame, h, 0, 3.5 + 2 * random())
    roof(frame, h, w, d)
    if (central) {
      for (let j = 1; j <= 2; j++) {
        const scale = 1 - .2 * j
        box(0, h + j * 2.1 - .62, 0, w * scale * .76, 1.26, d * scale * .76, p.accent)
        box(0, h + j * 2.1 - .73, 0, w * scale * .78, .44, d * scale * .78, p.walls[0])
        roof(frame, h + j * 2.1, w * scale, d * scale)
      }
      profile(frame.local(0,h+5.51,0), [[0,.23],[.55,.31,p.trim],[1.84,0,p.trim]], 7)
    }
  }
  return { perimeter, cover }
}

function city(p, { random, pick, rod, glow }) {
  const lights = [0xff67dc, p.accent, 0x9186ff, 0xffc751]
  function perimeter({ box, local }, w, i) {
    const color = pick(lights)
    box(0, 1.74, -.72, w, 3.48, 1.44, p.shutter)
    box(0, 2.92, -.67, w, .078, 1.4, color, true)
    box(-w / 2, 1.77, -.65, .34, 3.54, 1.47, p.base)
    if (i%2) {
      box(-w*.26,1.42,.02,1.55,2.24,.15,p.base)
      for (let k=0;k<4;k++) box(-w*.26,.91+k*.27,.106,1.31,.11,.08,color,true)
      glow(local(-w*.26,1.37,.19),color,2.88)
    }
    for (let j = 0; j < 2; j++) {
      const h = 9 + j * 14 + random() * 18
      const z = -7 - j * 12, x = j * w * .5
      box(x, h / 2, z, w * .93, h, 5, pick(p.walls))
      box(x, h - 1.4, z, w, .21, 5.1, color, true)
      box(x, h + .66, z, w * .6, 1.52, 4, p.base)
      if (i % 3 === 1) {
        rod(local(x,h,z), local(x,h+4.4,z), .095, p.base)
        box(x, h + 4.42, z, .24, .38, .24, color, true)
      }
      for (let y = 4; y < h - 2; y += 1.43) {
        const start = random() < .5 ? -1 : 0
        box(x + start, y, z + 2.51, 2.85, .29, .052, random() < .59 ? p.base : color, true)
      }
      box(x + w * .39, h / 2, z + 2.51, .1, h - 2, .06, color, true)
    }
  }
  function cover({ box, local }, w, d, h, central) {
    const color = central ? p.accent : pick(lights)
    box(0, h - .38, 0, w, .1, d, color, true)
    box(0, .4, 0, w, .16, d, p.base)
    for (const s of signs) {
      box(s * (w / 2 - .24), h / 2, 0, .34, h, d, p.base)
      box(s * (w / 2 - .24), h * .7, 0, .065, h * .34, d + .025, color, true)
      const z = s * (d / 2 - .04)
      box(0, 1.38, z, w * .58, 1.82, .095, p.base)
      for (let j = 0; j < 7; j++) {
        box(0, .62 + .24 * j, z + s * .06, w * .53, .13, .07, p.shutter)
      }
      box(0, 2.37, z, w * .61, .095, .14, color, true)
      glow(local(0,2.37,z+s*.14),color,3.8)
      const x = w * .35
      box(x,1.44,z,.38,.84,.16,p.base)
      box(x,1.63,z+s*.089,.24,.21,.046,color,true)
      for (let k=0;k<3;k++) box(x,1.19+k*.094,z+s*.089,.26,.045,.047,p.trim)
      for (let k=0;k<4;k++) box(w*(.17+.051*k),.36,z+s*.087,.087,.16,.047,0xfaac47)
      for (let j = 0; j < 3; j++) box(s * w / 2, h * .7, (j - 1) * .19 * d, .05, .73, .09, color, true)
      box(s * (w / 2 - .046), 1.13, 0, .088, .9, d * .67, p.base)
      for (let j = 0; j < 4; j++) box(s * w / 2, .85 + j * .18, 0, .075, .068, d * .61, p.shutter)
    }
    if (!central) {
      // Heat exchangers and rooftop antennae give the skyline a second tier.
      box(-w*.16,h+.31,0,1.75,.62,1.34,p.base)
      for (let k=-3;k<=3;k++) box(-w*.16,h+.63,.16*k,1.53,.042,.08,p.trim)
      box(w*.32,h+.65,0,.13,1.32,.13,p.shutter)
      box(w*.32,h+1.31,0,.19,.22,.19,color,true)
      glow(local(w*.32,h+1.32,.17),color,1.27)
      return
    }
    glow(local(0,h+2.55,.55),color,7.6)
    // Neon cat marquee built from horizontal light bars on both faces.
    const rows = ['100000001','110000011','111111111','111111111','100111001','111111111','011101110','001111100']
    box(0, h + 2.44, 0, 5.05, 4.89, .78, p.base)
    for (const s of signs) box(s * 2.42, h + 2.43, 0, .11, 4.86, .86, 0xff67dc, true)
    rows.forEach((row, i) => {
      for (const bar of row.matchAll(/1+/g)) {
        const span = bar[0].length
        box((bar.index + span / 2 - 4.5) * .47, h + 4.1 - i * .47, 0, span * .47, .43, .83, color, true)
      }
    })
  }
  return { perimeter, cover }
}

function valley(p, { random, palm, quad, pick, profile, glow }) {
  function obelisk({ local, box }, x, y, z, h) {
    const r = h * .087
    box(x, y + h / 2, z, r * 2, h, r * 2, p.walls[2])
    box(x, y + h * .87, z, r * 2.08, .11 * h, r * 2.08, p.shutter)
    for (let j = 0; j < 4; j++) box(x, y + h * (.32 + .115 * j), z, r * .68, r * .62, r * 2.02, p.base)
    const tip = local(x, y + h + 2.35 * r, z)
    for (const i of signs) for (const j of signs) {
      quad(local(x+i*r, y+h, z+j*r), local(x+j*r, y+h, z-i*r), tip, tip, p.trim)
    }
  }
  function perimeter(frame, w, i) {
    const { box, local } = frame
    const h = 2.5 + random() * 1.35
    box(0, h / 2, -1.5, w, h, 3, pick(p.walls))
    box(0, h, -1.5, w, .25, 3.13, p.base)
    if (i % 4 === 1) obelisk(frame, 0, h, -1.52, 7 + random() * 4)
    else if (i % 3 === 0) palm(local(0,0,-4), 7 + 4 * random())
    if (i !== 2 && i !== 7) return
    const size = i === 2 ? 22 : 14, z = -size - 9
    // Square pyramid, alternating stone courses and a gilded tip.
    const point = (x, v, t) => local(size * x * (1 - t), size * t, z + size * v * (1 - t))
    for (const x of signs) for (const v of signs) {
      for (let k = 0; k < 15; k++) {
        const t = k / 15, top = (k + 1) / 15
        quad(point(x,v,t), point(v,-x,t), point(v,-x,top), point(x,v,top), k === 14 ? p.trim : p.walls[k%2])
      }
    }
  }
  function cover(frame, w, d, h, central) {
    const { box } = frame
    box(0, h - .37, 0, w, .12, d, p.trim)
    for (let k=-4;k<=4;k++) box(w*k*.078,h-.58,0,.05*w,.23,d+.016,
      k%2===0 ? p.shutter : p.accent)
    for (const s of signs) {
      const x = s * (w / 2 - .32)
      box(x, h / 2, 0, .48, h - .12, d + .03, p.walls[2])
      box(x, h - .68, 0, .56, .35, d + .06, p.shutter)
      box(x, h - .65, 0, .58, .08, d + .08, p.accent)
      for (let j = 0; j < 5; j++) box(x, h * (.2 + j * .12), 0, j % 2 ? .14 : .31, .12, d + .074, p.base)
      box(w * .5 * s, h * .53, 0, .08, h * .53, d * .34, p.base)
      box(w * .5 * s, h * .53, 0, .1, h * .48, d * .29, p.shutter)
      box(w * .5 * s, h * .53, 0, .12, h * .29, .095, p.trim)
      box(w * .5 * s, h * .57, 0, .12, .095, d * .21, p.trim)
      box(w * .5 * s, h * .67, 0, .12, .3, .3, p.accent)
      if (h > 4) {
        const u = s*w*.31
        profile(frame.local(u,1.84,d*.5),[[0,.11],[.31,.29,p.shutter],[.37,.31,p.trim]],8)
        box(u,2.29,d*.5,.23,.26,.23,0xffab22,true)
        box(u,2.43,d*.5,.11,.27,.11,0xffe6a1,true)
        glow(frame.local(u,2.34,d*.5+.15),0xff8a25,2.26)
      }
    }
    if (!central) {
      for (const sign of signs) for (let j=0;j<3;j++) {
        box(sign*w*(.082+j*.068),h*.65+.067*j,0,w*.061,.21-.049*j,d+.016,p.shutter)
      }
      box(0,h*.65,0,.24,.3,d+.02,p.trim)
      box(0, .63, 0, w - .61, .17, d, p.base)
      for (let k = -1; k <= 1; k++) {
        box(k * .62, h * .48, 0, .21, .19 + Math.abs(k) * .34, d, p.base)
        box(k * .62, h * .48 + .39, 0, .4, .11, d, p.base)
      }
      if (random() < .42) obelisk(frame, 0, h, 0, h * .87)
      return
    }
    // Pharaoh in relief with a striped nemes headdress.
    box(0, 2.58, 0, 2.14, 3.76, d + .06, p.shutter)
    box(0, 2.67, 0, 1.36, 1.91, d + .13, p.trim)
    box(0, 2.58, 0, .25, .71, d + .31, p.walls[0])
    box(0, 1.79, 0, .72, .11, d + .18, p.base)
    for (const s of signs) {
      box(.39 * s, 2.94, 0, .42, .15, d + .17, p.shutter)
      box(1.13 * s, 2.57, 0, .75, 3.19, d + .17, p.shutter)
      for (let j = 0; j < 9; j++) box(1.13 * s, 1.18 + j * .34, 0, .71, .15, d + .24, p.trim)
      obelisk(frame, .37 * w * s, h, 0, 4.67)
    }
    box(0, 3.91, 0, 2.97, .43, d + .32, p.trim)
    box(0, 3.96, 0, .44, .68, d + .37, p.accent, true)
  }
  return { perimeter, cover }
}

function grove(p, { profile, boulder, pick, random, mapDetails, glow, rod }) {
  const colors = [[0x5166c3,0x6df9ff],[0x9d407c,0xffacda],[0x07787e,0x80ffc2]]
  function mushroom({ box, local }, x, y, z, h) {
    const [cap, spots] = pick(colors), size = h * (.31 + .12 * random())
    const base = local(x,y,z)
    if (h > 2 && z === 0) mapDetails.trees.push({ x: base.x, z: base.z, r: size, tint: '#61e6ec' })
    profile(base, [[0,h*.14],[h*.46,h*.07,0x7981b3],[h*.69,h*.12,0xb8abdc],
      [h*.74,size,spots],[h*.81,size*.95,cap],[h*.96,size*.57,cap],[h,0,cap]], 10, .033)
    for (let i = 0; i < (h > 2 ? 9 : 4); i++) {
      const a = i * 2.4, r = size * .72
      box(x + r * Math.cos(a), y + h * .88, z + r * Math.sin(a), size * .19, size * .1, size * .19, spots, true)
      if (h > 2 && i % 2 === 0) {
        box(x + r * Math.cos(a), y + h * .68, z + r * Math.sin(a), .05, h * .12, .05, spots, true)
        if (i%4 === 0) glow(local(x+r*Math.cos(a),y+h*.66,z+r*Math.sin(a)),spots,size*1.32)
      }
    }
  }
  function perimeter(frame, w) {
    const { box, local } = frame
    const h = 2.2 + random() * 2.5
    box(0, h / 2, -1.5, w, h, 3, pick(p.walls))
    boulder(local(0,h,-1.6), w * .79, 1.15, 2, p.shutter)
    mushroom(frame, 0, 0, -6.5, 7 + random() * 9)
    mushroom(frame, 2, 0, -16, 13 + random() * 14)
    mushroom(frame, 1, h, -1, 2.3 + random() * 3)
  }
  function cover(frame, w, d, h, central) {
    const { box, local } = frame
    for (const s of signs) {
      // Branching, luminous roots encrusted in the stone face.
      const z = s * (d / 2 + .076)
      for (const t of signs) {
        let last = local(t*.08*w,.21,z)
        for (let k=1;k<=5;k++) {
          const x = t * w * (k*.053 + random()*.057)
          const next = local(x,h*(.12+k*.099),z)
          rod(last,next,.079,0x195457)
          box(x,next.y,z,.145,.12,.19,p.accent,true)
          if (k%2 === 0) glow(local(x,next.y,z+s*.13),p.accent,1.81)
          last = next
        }
      }
      for (let j = 0; j < 11; j++) {
        const x = w * ((j + .5) / 11 - .5), len = h * (.11 + random() * .34)
        const z = s * (d / 2 - .02)
        box(x, h - len / 2, z, w / 12, len, .12, pick([p.shutter, 0x379078, 0x357990]))
        if (j % 3 === 1) box(x, h - len, z, .1, .14, .15, p.trim, true)
        boulder(local(x,.16,z), w / 11, .26 + random() * .4, .31, pick([p.shutter, p.base]))
      }
      for (let j = 0; j < 3; j++) mushroom(frame, (j - 1) * w * .32, h, s * d * .36, .65 + random())
      for (let j = 0; j < 6; j++) {
        const len = h * (.21 + random() * .52), z = (j - 2.5) * d / 6
        box(s * w / 2, h - len / 2, z, .1, len, d / 7, pick([p.shutter, 0x379078, 0x357990]))
        if (j % 2 === 0) box(s * w / 2, h - len, z, .14, .14, .14, p.trim, true)
      }
      for (let j = 0; j < 3; j++) {
        const y = h * (.22 + .13 * j)
        boulder(local(w * .47 * s, y, (j - 1) * d * .25), .42, .16, .43, 0x8364b3)
      }
    }
    mushroom(frame, 0, h, 0, central ? 9 : 2.6 + random() * 3.1)
  }
  return { perimeter, cover }
}

function citadel(p, { profile, rod, pick, random, glow }) {
  function spire({ local }, x, y, z, h) {
    const r = h * .123
    profile(local(x,y,z), [[0,r],[h*.57,r,p.base],[h*.58,r*1.12,p.trim],[h*.63,r*1.12,p.shutter],
      [h*.64,r,p.trim],[h*.9,r*.33,p.base],[h,0,p.trim]], 6)
  }
  function shard({ local }, x, y, z, h) {
    profile(local(x,y,z), [[0,0],[h*.4,h*.23,0xcb38b4],[h*.45,h*.23,0xffc7ea],[h,0,p.accent]], 5)
  }
  function perimeter(frame, w, i) {
    const { box, local } = frame
    const h = 4.8 + random() * 1.3
    box(0, h / 2, -1.6, w, h, 3.2, pick(p.walls))
    box(0, h, -1.6, w, .29, 3.23, p.trim)
    for (const s of signs) {
      box(s*w*.33,h*.48,.04,.62,h*.96,.17,p.base)
      box(s*w*.33,h*.61,.14,.12,h*.43,.065,p.accent,true)
      glow(local(s*w*.33,h*.61,.24),p.accent,2.6)
    }
    for (let k = -1; k <= 1; k++) box(k * w / 3, h + .55, -1.6, w * .19, .97, 3.2, p.base)
    if (i !== 4) spire(frame, 0, 0, -7, 11 + random() * 15)
    shard(frame, -2.5, 8 + random() * 8, -13, 3 + random() * 5)
    if (i !== 4) return
    // A fractured ring beyond each wall frames the floating crystal.
    for (let j = 0; j < 32; j++) {
      const point = k => local(9 * Math.sin(k * tau / 32), 19 + 9 * Math.cos(k * tau / 32), -27)
      if (j % 8 !== 0) rod(point(j), point(j + 1), .51, j % 4 === 1 ? p.trim : p.base)
    }
    shard(frame, 0, 12, -27, 15)
  }
  function cover(frame, w, d, h, central) {
    const { box } = frame
    box(0, h - .26, 0, w, .1, d, p.trim)
    for (const s of signs) {
      const x = s * (w / 2 - .33)
      box(x, h / 2, 0, .54, h, d + .09, p.base)
      box(x, h * .8, 0, .57, .17, d + .12, p.trim)
      box(w * .5 * s, h * .61, 0, .085, h * .6, d * .49, p.base)
      box(w * .5 * s, h * .62, 0, .103, h * .51, d * .42, p.shutter)
      for (let k = -2; k <= 2; k++) {
        box(w * .5 * s, h * (.62 + k * .056), 0, .12, h * .056, .45 - .15 * Math.abs(k), p.trim)
      }
      box(w * .5 * s, h * .62, 0, .13, .17, .17, p.accent, true)
      box(w * .5 * s, h * .86, 0, .16, .095, d * .49, p.trim)
      glow(frame.local(w*.5*s+s*.15,h*.62,0),p.accent,2.35)
      box(x,h*.17,0,.73,h*.34,d+.17,p.base)
      box(x,h*.34,0,.78,.12,d+.19,p.trim)
      for (const t of signs) {
        const z = t * (d/2+.13)
        rod(frame.local(x,h*.79,z),frame.local(0,h*.96,z),.055,p.trim)
        box(x,h*.53,z,.22,.41,.13,p.accent,true)
        glow(frame.local(x,h*.53,z+t*.15),p.accent,2.26)
      }
      spire(frame, x, h, 0, central ? 6.9 : 2.91)
    }
    for (let j = -1; j <= 1; j++) {
      const x = j * w * .18, size = h * (j === 0 ? .64 : .43)
      box(x, h * .22 + size / 2, 0, .13 * w, size, d, p.base)
      for (let k = 0; k < 4; k++) {
        box(x, h * .24 + size * (.75 + k * .055), 0, w * (.12 - .023 * k), size * .059, d + .04, p.trim)
      }
      box(x, h * .22 + size * .47, 0, .046 * w, size * .55, d + .02, p.accent, true)
    }
    if (central) {
      shard(frame, 0, h + .52, 0, 5.7)
      glow(frame.local(0,h+2.96,1.45),p.accent,7.43)
    }
  }
  return { perimeter, cover }
}
