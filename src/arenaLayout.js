import { chapterIndex, isBossLevel, isEliteLevel } from './campaign.js'

export const X = 33, Z = 36

const gap = (a, b) => Math.max(
  Math.abs(a.x - b.x) - (a.w + b.w) / 2,
  Math.abs(a.z - b.z) - (a.d + b.d) / 2,
)

// Clip a lane segment against the footprint expanded by the road half-width.
// The same polylines are used by the paving texture and the radar.
function crosses(o, [x, z], [endX, endZ], margin) {
  const w = o.w / 2 + margin, d = o.d / 2 + margin
  const dx = endX - x, dz = endZ - z
  let near = 0, far = 1
  if (dx === 0) {
    if (Math.abs(x - o.x) > w) return false
  } else {
    const a = (o.x - x) / dx, r = w / Math.abs(dx)
    near = Math.max(near, a - r)
    far = Math.min(far, a + r)
  }
  if (dz === 0) {
    if (Math.abs(z - o.z) > d) return false
  } else {
    const a = (o.z - z) / dz, r = d / Math.abs(dz)
    near = Math.max(near, a - r)
    far = Math.min(far, a + r)
  }
  return far >= near
}

export function arenaLayout(random, stage) {
  const wide = isBossLevel(stage) || isEliteLevel(stage)
  const spawn = { x: 0, z: Z - 6 }, exit = { x: 0, z: 4 - Z }, chest = { x: 0, z: 12 - Z }
  const enemySpawns = [{ x: 0, z: wide ? 0 : 13 }]
  const landmark = { x: random() * 4 - 2, z: wide ? -7.6 : random() * 6 - 4,
    w: 6.4 + random() * 2.8, d: wide ? 3.8 : 4.2 + random() * 1.4, h: 5.85 }
  const obstacles = [landmark], roads = [], gates = []
  const clearance = wide ? 3.4 : 2.8
  const keepClear = [
    { x: 0, z: -23, w: 8, d: 26 },
    { x: 0, z: 21, w: 8, d: 30 },
    { x: 0, z: 3, w: wide ? 18 : 10, d: wide ? 16 : 9 },
  ]
  function place(candidate) {
    const { x, z, w, d } = candidate
    if (Math.abs(x) + w / 2 > X - clearance || Math.abs(z) + d / 2 > Z - clearance) return false
    if (keepClear.some(zone => gap(zone, candidate) < 0) || obstacles.some(o => gap(o, candidate) < clearance)) return false
    for (const { points, width } of roads) {
      for (let i = 1; i < points.length; i++) {
        if (crosses(candidate, points[i-1], points[i], width / 2 + .24)) return false
      }
    }
    obstacles.push(candidate)
    return true
  }

  // The main boulevard splits around the landmark. Players can cross under
  // the two district gates, then flank along a ring, a pair of opposed hooks
  // or a U-shaped avenue. The open boss grounds always have a full circuit.
  const plan = wide ? 0 : (stage + chapterIndex(stage)) % 4
  const flip = random() < .5 ? -1 : 1
  const { x, z, w, d } = landmark
  for (const side of [-1, 1]) {
    const u = x + side * (w / 2 + 4)
    const north = z - d / 2, south = z + d / 2
    roads.push({ width: 4.6, points: [[0,Z], [0,south+10], [u,south+3.3], [u,z],
      [u,north-3.3], [0,north-10], [0,-Z]] })
    const offset = wide ? 0 : side * flip * [0, 3.5, 6, 2][plan]
    const gate = { x: side * (17.5 + random() * 2.5), z: offset }
    gates.push(gate)
    for (const k of [-1, 1]) {
      obstacles.push({ x: gate.x, z: gate.z + k * 5.6, w: 3.3, d: 3.3, h: 3.12, kind: 'pillar' })
    }
    roads.push({ width: 3.65, points: [[u,z], [side*13,offset], [side*X,offset]] })
    for (const k of [-1, 1]) {
      if ((plan === 1 && side*k !== flip) || (plan === 2 && k !== flip) || (plan === 3 && side !== flip)) continue
      const end = k * (24 + random() * 4), flank = side * (25 + random() * 2.2)
      roads.push({ width: 3.15, points: [[0,end], [flank*.69,end], [flank,end-k*6], [flank,offset]] })
    }
  }

  // Put the district's signature props on the approaches, then distribute
  // tall and vaultable cover over the remaining city blocks.
  for (const side of [-1, 1]) {
    for (const k of [1, -1]) {
      for (let i = 0; i < 32; i++) {
        if (place({ x: side*(6.1+random()*2), z: k*(16+random()*5), w: 3.8, d: 2.4,
          h: 2.3, kind: 'prop' })) break
      }
      // Stagger the façades behind the carts instead of letting small crates
      // occupy all the good building sites. Keep long, open lines on bosses.
      for (let i = 0; i < 18; i++) {
        if (place({ x: side*(15+random()*4.6), z: k*(14+random()*5), w: 4.1+random()*2.2,
          d: 3.3+random()*1.7, h: side*k===flip ? 5.85 : 3.12 })) break
      }
    }
    place({ x: side * (6 + random() * 3), z: 30.5, w: 2.5, d: 1.35, h: 1.14 })
  }
  for (let i = 0; i < 700 && obstacles.length < (wide ? 32 : 40); i++) {
    const t = i < 120 ? .35 + random()*.65 : random()
    const h = t < .23 ? 1.14 : t < .35 ? 2.26 : t < .66 ? 3.12 : 5.85
    let w = h < 3 ? 2.5 : 3.25 + random() * 4.2
    let d = h < 3 ? (random() < .6 ? 1.3 : 2.5) : 2.35 + random() * 2.7
    if (random() < .5) [w, d] = [d, w]
    place({ x: (random() * 2 - 1) * (X - clearance - w / 2),
      z: (random() * 2 - 1) * (Z - clearance - d / 2), w, d, h })
  }
  for (let i = 0; i < 1600 && enemySpawns.length < 32; i++) {
    const p = { x: (random() * 2 - 1) * (X - 2), z: random() * (2 * Z - 17) - Z + 4 }
    if (Math.hypot(p.x, p.z - spawn.z) < 14 ||
        Math.hypot(p.x, p.z - exit.z) < 4 || Math.hypot(p.x, p.z - chest.z) < 3 ||
        (Math.abs(p.x) < 2.4 && p.z > enemySpawns[0].z) ||
        (wide && Math.abs(p.x) < 9 && p.z > -5 && p.z < 11) ||
        obstacles.some(o => gap(o, { ...p, w: 0, d: 0 }) < 1.15) ||
        enemySpawns.some(o => Math.hypot(o.x - p.x, o.z - p.z) < 4)) continue
    enemySpawns.push(p)
  }
  return { spawn, exit, chest, enemySpawns, obstacles, mapDetails: { roads, trees: [], gates },
    bounds: { minX: -X, maxX: X, minZ: -Z, maxZ: Z } }
}
