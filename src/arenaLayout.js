import { chapterIndex, isBossLevel, isEliteLevel } from './campaign.js'

export const X = 33, Z = 36

const gap = (a, b) => Math.max(
  Math.abs(a.x - b.x) - (a.w + b.w) / 2,
  Math.abs(a.z - b.z) - (a.d + b.d) / 2,
)

// Clip a lane segment against the footprint expanded by the road half-width.
// The same polylines are used by the paving texture and the radar.
export function crosses(o, [x, z], [endX, endZ], margin) {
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

const centres = ['ring','cross','arcade','diagonal']
const strongholds = ['citadel','maze','colosseum','barricades']
const names={
  ring:'Rotunda',cross:'Skrzyżowanie',arcade:'Dwie wieże',diagonal:'Szyk ukośny',
  citadel:'Twierdza',maze:'Labirynt',colosseum:'Koloseum',barricades:'Barykady',forum:'Forum',
}

export function arenaLayout(random, stage, legacyPlan = false) {
  const wide = isBossLevel(stage) || isEliteLevel(stage)
  const flip = random() < .5 ? -1 : 1
  // The elite splits each chapter into two sets of four distinct fights.
  const plan = wide ? 0 : (stage % 5 - 1 + chapterIndex(stage) + Math.floor(stage/5)) % 4
  const district = wide ? (isBossLevel(stage) ? 'forum' : 'ring')
    : (!legacyPlan && stage%10>5 ? strongholds : centres)[plan]
  const target = wide || stage===1 ? 0 : flip * (10 + random()*10)
  const spawn = { x: 0, z: Z - 6 }, exit = { x: target, z: 4 - Z }, chest = { x: target, z: 12 - Z }
  const enemySpawns = [{ x: 0, z: wide ? 0 : 13 }]
  const landmark = { x: random() * 4 - 2, z: wide ? -7.6 : random() * 6 - 4,
    w: 6.4 + random() * 2.8, d: wide ? 3.8 : 4.2 + random() * 1.4, h: 5.85 }
  const obstacles = [], roads = [], gates = []
  const clearance = wide ? 3.4 : 2.8
  const keepClear = [
    { x: 0, z: -23, w: 8, d: 26 },
    { x: 0, z: 21, w: 8, d: 30 },
    { x: 0, z: 3, w: wide ? 18 : 10, d: wide ? 16 : 9 },
    { x: target, z: -27, w: 9, d: 18 },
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

  const lane = (width,...points) => roads.push({width,points})
  const tower = (x,z,w,d,h=5.85) => obstacles.push({x,z,w,d,h})
  // The last junction fans out to a different portal courtyard each run.
  const junction = [0,-15]
  lane(4.6,junction,[target,-23],[target,-Z])
  if(district==='citadel'){
    // A long keep with two raised wings on opposite corners. Take the
    // exposed perimeter road or cut through a narrow gap by the keep.
    tower(0,0,8.4,14)
    for(const s of [-1,1]){
      tower(s*9.15,s*flip*5.35,3.8,7.2)
      lane(3.35,[0,Z],[0,14],[s*13,11],[s*13,-11],junction)
      lane(2.8,[0,11],[s*5.72,9],[s*5.72,-9],[0,-11])
    }
  }else if(district==='maze'){
    // The alternating ends leave a single winding line through the centre.
    for(const k of [-1,0,1])tower(flip*(k?4.1:-4.1),k*7,12,2.7,k?5.85:3.12)
    const a=flip*4.5
    lane(3.45,[0,Z],[0,14],[-a,11],[-a,3.5],[a,3.5],[a,-3.5],[-a,-3.5],[-a,-11],junction)
  }else if(district==='colosseum'){
    // Four staggered gates protect a short-range central court.
    for(const s of [-1,1]){
      for(const k of [-1,1])tower(s*8.15,k*8,4.2,4.2,s*k===flip?5.85:3.12)
      tower(0,s*8,5,2.55,2.26)
      tower(s*8,0,2.6,5,1.14)
      lane(3,[0,Z],[0,14],[s*4.25,11],[s*4.25,4.25],[0,0],
        [-s*4.25,-4.25],[-s*4.25,-11],junction)
    }
  }else if(district==='barricades'){
    // Three defensive lines: vault a low bank or use the exposed straight.
    lane(5.4,[0,Z],junction)
    for(const s of [-1,1]){
      for(const k of [-1,0,1])tower(s*6.9,k*8.6,7.2,k?2.45:3.5,k===s*flip?1.14:k?2.26:5.85)
      lane(3.35,[0,13],[s*12.5,13],[s*12.5,-13],junction)
    }
  }else if(district==='ring'){
    obstacles.push(landmark)
    const { x, z, w, d } = landmark
    for (const side of [-1,1]){
      const u=x+side*(w/2+4)
      lane(4.6,[0,Z],[0,z+d/2+10],[u,z+d/2+3.3],[u,z],[u,z-d/2-3.3],junction)
    }
  }else if(district==='diagonal'){
    // Alternate banks of cover leave a traversable S-bend between them.
    for(const side of [-1,1]){
      tower(side*flip*5,side*6,9,4+random(),side<0?5.85:3.12)
    }
    lane(4.3,[0,Z],[0,16],[-flip*5,11],[-flip*5,3],[flip*5,-3],[flip*5,-11],junction)
  }else{
    lane(district==='forum'?7:5,[0,Z],junction)
    for(const side of [-1,1]){
      if(district==='cross'){
        for(const k of [-1,1])tower(side*7.5,k*6,5+random(),4.4,k*side===flip?5.85:3.12)
      }else if(district==='arcade'){
        tower(side*(6+random()),0,4.2,12+random()*3)
      }else{
        tower(side*12.2,-7,5.4,6.1)
      }
    }
  }
  const flankPlan = wide ? 0 : Math.floor(random()*4)
  for (const side of [-1, 1]) {
    const offset = wide ? 0 : side * flip * [0, 3.5, 6, 2][flankPlan]
    const gate = { x: side * ((district==='forum'?20.5:17.5) + random() * 2.5), z: offset }
    gates.push(gate)
    for (const k of [-1, 1]) {
      obstacles.push({ x: gate.x, z: gate.z + k * 5.6, w: 3.3, d: 3.3, h: 3.12, kind: 'pillar' })
    }
    const endGate = [side*X,offset]
    if(strongholds.includes(district)){
      const z=side*flip*(district==='maze'?3.5:4.25)
      const start=district==='citadel'?[side*5.72,0]:[0,z]
      const bend=district==='citadel'?0:z
      const turn=bend===offset?[]:[[side*12.9,bend]]
      lane(district==='citadel'?2.8:3.2,start,...turn,[side*12.9,offset],endGate)
    }else if(district==='ring'){
      const u=landmark.x+side*(landmark.w/2+4)
      lane(3.65,[u,landmark.z],[side*13,offset],endGate)
    }else if(district==='arcade'){
      lane(3.6,[0,12],[side*12,12],[side*12,offset],[side*12,-12],junction)
      lane(3.6,[side*12,offset],endGate)
    }else{
      lane(3.6,[0,0],[side*12,0],[side*15,offset],endGate)
    }
    for (const k of [-1, 1]) {
      if ((flankPlan === 1 && side*k !== flip) || (flankPlan === 2 && k !== flip) || (flankPlan === 3 && side !== flip)) continue
      const end = k * (24 + random() * 4), flank = side * (27.5 + random()*1.5)
      lane(3.15,[k<0?target:0,end],[flank*.69,end],[flank,end-k*6],[flank,offset])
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
        Math.hypot(p.x-exit.x, p.z - exit.z) < 4 || Math.hypot(p.x-chest.x, p.z - chest.z) < 3 ||
        (Math.abs(p.x) < 2.4 && p.z > enemySpawns[0].z) ||
        (wide && Math.abs(p.x) < 9 && p.z > -5 && p.z < 11) ||
        obstacles.some(o => gap(o, { ...p, w: 0, d: 0 }) < 1.15) ||
        enemySpawns.some(o => Math.hypot(o.x - p.x, o.z - p.z) < 4)) continue
    enemySpawns.push(p)
  }
  return { spawn, exit, chest, enemySpawns, obstacles,
    mapDetails: { roads, trees: [], gates, district, name:names[district], landmark: obstacles[0] },
    bounds: { minX: -X, maxX: X, minZ: -Z, maxZ: Z } }
}
