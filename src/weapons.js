import * as THREE from 'three'
import { WEAPONS, arsenalById } from './arsenal.js'
import { specialFront, spinDisc } from './specialWeapons.js'
import { EVOLUTIONS } from './evolutions.js'
import { evolutionAura } from './evolutionAura.js'
import { evolvedFront } from './evolvedWeapons.js'
import { fitEvolutionKit } from './evolutionKits.js'
import { fitBreachKit, divineFront } from './breachWeapons.js'
import { fitRelicKit, turnRelic } from './relicModels.js'
import { classArmor } from './classArmor.js'
import { equippedSkin } from './mastery.js'
import { applyFinish } from './weaponFinish.js'
export { WEAPONS, shotPattern } from './arsenal.js'

const TRIM = [0x807b7b, 0x58dd79, 0x519cff, 0xb265ff, 0xffc442, 0xff547e, 0xfff2ac]
const DARK = 0x202335, STEEL = 0x414961, EDGE = 0x71819b, BLACK = 0x10121e
const SILVER = 0xbfcfdb, BRASS = 0xe7a350
const LEATHER = 0x60391c, HIDE = 0x86512b, SEAM = 0x392215, SKIN = 0xffb188
const CUFF = 0x99603c, THREAD = 0xde9d56, FABRIC = 0x29304a
const Z = new THREE.Vector3(0, 0, 1)
const level = n => THREE.MathUtils.clamp(Math.floor(n || 0), 0, 3)

// Build in millimetres. Each moving part is one flat-shaded, vertex-coloured mesh.
function batch() {
  const positions = [], colors = [], c = new THREE.Color()
  function tri(a, b, d) {
    positions.push(...a, ...b, ...d)
    for (let i = 0; i < 3; i++) colors.push(c.r, c.g, c.b)
  }
  function quad(a, b, d, e) {
    tri(a, b, d)
    tri(a, d, e)
  }
  function extrude(color, x, y, z, depth, outline, rotation, hole = 0) {
    c.setHex(color)
    const point = (a, b, d) => {
      if (!rotation) return [x + a, y + b, z + d]
      const v = new THREE.Vector3(a, b, d).applyQuaternion(rotation)
      return [x + v.x, y + v.y, z + v.z]
    }
    const face = (d, s) => outline.map(([a, b]) => point(a * s, b * s, d))
    const f = face(-depth / 2, 1), r = face(depth / 2, 1)
    const iF = hole && face(-depth / 2, hole), iR = hole && face(depth / 2, hole)
    for (let i = 0; i < f.length; i++) {
      const j = (i + 1) % f.length
      quad(f[i], f[j], r[j], r[i])
      if (hole) {
        quad(iF[j], iF[i], iR[i], iR[j])
        quad(r[i], r[j], iR[j], iR[i])
        quad(f[j], f[i], iF[i], iF[j])
      } else if (i > 0 && j !== 0) {
        tri(r[0], r[i], r[j])
        tri(f[0], f[j], f[i])
      }
    }
  }
  function box(color, x, y, z, w, h, d, bevel = 0, pitch = 0) {
    const a = w / 2, b = h / 2, k = Math.min(bevel, a * .95, b * .95)
    const outline = k ? [[-a+k,-b],[a-k,-b],[a,-b+k],[a,b-k],[a-k,b],[-a+k,b],[-a,b-k],[-a,-b+k]]
      : [[-a,-b],[a,-b],[a,b],[-a,b]]
    const q = typeof pitch === 'number' && pitch
      ? new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), pitch) : pitch
    extrude(color, x, y, z, d, outline, q)
  }
  function tube(color, x, y, z, radius, depth, hole = 0, sides = 12, rotation) {
    const outline = Array.from({ length: sides }, (_, i) => {
      const angle = (i + .5) * 2 * Math.PI / sides
      return [radius * Math.cos(angle), radius * Math.sin(angle)]
    })
    extrude(color, x, y, z, depth, outline, rotation, hole / radius)
  }
  function segment(color, start, end, width, height, bevel = 8) {
    const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end)
    const center = a.clone().lerp(b, .5)
    const q = new THREE.Quaternion().setFromUnitVectors(Z, b.clone().sub(a).normalize())
    box(color, center.x, center.y, center.z, width, height, a.distanceTo(b), bevel, q)
  }
  function mesh(parent, name, basic = false, instances = 0) {
    if (!positions.length) return null
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    const Material = basic ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial
    const material = new Material({ vertexColors: true, toneMapped: false })
    const m = instances ? new THREE.InstancedMesh(geo, material, instances) : new THREE.Mesh(geo, material)
    m.name = name
    parent.add(m)
    return m
  }
  return { box, tube, segment, extrude, mesh }
}

// Receiver-specific kits are batched with the original moving parts. Return
// the muzzle plane so even an extended or suppressed gun emits from its tip.
function fitVariant(weapon, front, body, bolt, rotor, hot) {
  const { box, tube, segment } = body
  const paint = weapon.color
  const both = [-1, 1]
  switch (weapon.id) {
    case 'echo':
      tube(DARK, 0, 4, -337, 35, 154, 12)
      tube(STEEL, 0, 4, -401, 38, 29, 13)
      for (let i=0; i<5; i++) tube(i===0 ? paint : BLACK, 0, 4, -281-i*17, 37, 10, 13)
      for (const s of both) bolt.box(EDGE, s*39, 19, -119, 8, 24, 111, 3)
      return -416
    case 'hydra':
      box(DARK, 0, -6, -307, 116, 117, 120, 26)
      for (let i=0; i<3; i++) {
        const x=35*Math.sin(2*Math.PI*i/3), y=35*Math.cos(2*Math.PI*i/3)-9
        tube(EDGE, x, y, -346, 26, 142, 13, 8)
        tube(paint, x, y, -397, 28, 12, 14, 8)
      }
      for (const s of both) {
        box(paint, 57*s, -6, -293, 9, 48, 67, 5)
        for(let i=0;i<3;i++)box(DARK, 63*s, -6, -273-i*19, 5, 33, 9, 0, -.3)
      }
      return -417
    case 'wasp':
      box(DARK, 0, 2, -343, 99, 87, 72, 12)
      for (const s of both) {
        tube(EDGE, 25*s, 2, -404, 23, 86, 13, 8)
        tube(BLACK, 25*s, 2, -420, 26, 31, 14, 8)
        for(let i=0;i<3;i++) box(paint, 50*s, 4, -332-i*17, 5, 48, 9, 1, .32)
        box(paint, 33*s, -31, 170, 19, 72, 96, 4)
      }
      return -447
    case 'razor':
      box(DARK, 0, -1, -549, 181, 78, 93, 18)
      box(paint, 0, -1, -519, 165, 84, 23, 15)
      for (let i=-3; i<=3; i++) {
        box(EDGE, 23*i, 1, -574, 22, 52, 65, 6)
        box(BLACK, 23*i, 1, -607, 14, 35, 6, 4)
        box(EDGE, 19*i, 38, -562, 9, 6, 42)
      }
      return -610
    case 'thunder':
      box(STEEL, 0, -1, -358, 136, 94, 213, 13)
      for (const s of both) {
        box(paint, 68*s, -4, -343, 8, 54, 154, 4)
        for(let i=0;i<5;i++) box(BLACK, 73*s, -4, -290-i*26, 6, 35, 15, 2, -.22)
        tube(BLACK, s*31, 3, -529, 36, 82, 24, 8)
      }
      return -570
    case 'lynx':
      tube(DARK, 0, 0, -571, 23, 125, 12)
      for(let i=0;i<4;i++) tube(i===2 ? paint : EDGE, 0, 0, -620+i*19, 31, 11, 13, 8)
      box(paint, 0, 8, 219, 84, 36, 143, 9)
      for (const s of both) {
        segment(STEEL, [s*33,-32,-389], [s*56,-63,-553], 17, 19, 4)
        box(DARK, s*56, -63, -553, 29, 31, 45, 5)
      }
      return -634
    case 'bison':
      tube(STEEL, 0, 0, -439, 49, 184, 28, 10)
      for(let i=0;i<5;i++) tube(i===4 ? paint : DARK, 0, 0, -446-i*18, 53, 12, 26, 10)
      tube(BLACK, 0, 0, -557, 28, 74, 14, 8)
      // Linked cartridges curve into the receiver from the box magazine.
      for (let i=0;i<6;i++) {
        const x=-60-i*16, y=-8-i*i*3
        tube(BRASS, x, y, -118, 10, 70, 0, 8)
        tube(DARK, x, y, -121, 12, 19, 0, 8)
        tube(SILVER, x, y, -82, 8, 5, 0, 8)
      }
      box(DARK,-139,-129,-121,62,107,103,7)
      box(paint,-139,-121,-121,67,17,109,6)
      return -594
    case 'harpoon':
      for (const s of both) {
        segment(DARK, [s*20,0,-503], [s*164,0,-445], 39, 46)
        segment(EDGE, [s*154,0,-451], [s*226,0,-326], 26, 35)
        segment(paint, [s*34,24,-496], [s*158,24,-446], 14, 9)
        tube(STEEL, s*220,0,-335,29,39,12,8)
        hot.segment(paint, [s*220,0,-328], [0,0,-234], 5, 6, 0)
      }
      bolt.tube(EDGE,0,31,-461,9,355)
      hot.tube(paint,0,31,-631,13,44,0,6)
      return -653
    case 'orion':
      box(0x995137, 0,-16,220,86,71,169,12)
      box(0x995137, 0,-12,-297,96,76,233,13)
      for (const s of both) {
        tube(STEEL, 26*s, 1,-518,26,250,13,10)
        tube(BRASS, 26*s, 1,-624,28,12,14,10)
        box(BRASS, 47*s,-9,-273,5,39,16,2)
      }
      return -643
    case 'viper':
      tube(DARK,0,0,-391,43,142,24,8)
      for(let i=0;i<5;i++)tube(i%2 ? paint : EDGE, 0,0,-358-20*i,47,10,26,8)
      for(const s of both) {
        segment(STEEL, [s*42,-23,-284], [s*32,7,-492], 19,29,6)
        hot.box(paint,s*39,3,-473,9,16,56,3)
      }
      return -501
    case 'cyclone':
      rotor.tube(DARK,0,0,-283,91,97,0,10)
      rotor.tube(paint,0,0,-265,95,16,0,10)
      rotor.tube(STEEL,0,0,-475,81,27,0,10)
      for(let i=0;i<3;i++) {
        const a=i*2*Math.PI/3
        const x=Math.sin(a),y=Math.cos(a)
        rotor.tube(EDGE, x*64,y*64,-437,33,292,16,8)
        rotor.tube(paint, x*64,y*64,-555,37,12,19,8)
        rotor.tube(BLACK, x*64,y*64,-580,34,27,19,8)
      }
      for(const s of both)box(paint,s*88,7,-156,27,80,113,8)
      return -594
    case 'nova':
      for(let i=0;i<3;i++) {
        const z=-426-47*i, r=72+10*i
        tube(DARK,0,-8,z,r,22,47,12)
        hot.tube(paint,0,-8,z+12,r-6,9,50,12)
      }
      for(const s of both)box(EDGE,s*73,-11,-459,17,28,173,5)
      return -546
    case 'prism':
      for(const x of [-43,0,43]) {
        tube(STEEL,x,1,-580,21,155,13,6)
        hot.tube(paint,x,1,-647,22,12,14,6)
      }
      for (const s of both) {
        for(let i=0;i<3;i++) {
          const x=s*(76-3*i)
          segment(EDGE,[x,29,-364-i*76],[x,-31,-406-i*76],20,22)
          hot.box(paint,x,31,-364-i*76,22,13,25,4)
        }
      }
      return -658
    case 'ember':
      for(const s of both) {
        tube(STEEL,s*62,-33,-172,42,146,0,10)
        tube(paint,s*62,-33,-166,45,91,0,10)
        tube(BLACK,s*62,-33,-94,31,16,0,10)
        hot.tube(paint,s*62,-33,-84,22,8,12,10)
      }
      for(let i=0;i<4;i++)tube(i%2 ? BLACK : paint,0,-6,-456-18*i,64-i*6,18,30,8)
      return -519
    case 'pulsar':
      tube(STEEL,0,0,-484,77,185,44,10)
      for(let i=0;i<4;i++){
        tube(DARK,0,0,-423-i*44,81,18,43,10)
        hot.tube(paint,0,0,-437-i*44,80,8,43,10)
      }
      tube(DARK,0,0,-608,58,79,31,10)
      return -648
    case 'samum':
      // Brass ribs over a pair of stacked, blued-steel bores.
      box(0x875137,0,-18,-288,79,104,181,13)
      for (const y of [-44,12]) {
        tube(DARK,0,y,-366,29,150,15,8)
        tube(paint,0,y,-418,31,22,17,8)
        tube(BLACK,0,y,-440,28,12,16,8)
      }
      for (const s of both) {
        box(BRASS,s*41,-16,-294,8,98,149,4)
        for(let i=0;i<4;i++)box(DARK,s*45,-15,-251-i*29,5,64,17,2,-.26)
        bolt.box(paint,s*34,32,-192,14,15,106,4)
        box(0x875137,s*31,-131,16,8,109,56,4,-.17)
        box(paint,s*36,-128,18,4,26,26,2,Math.PI/4)
      }
      box(paint,0,-16,-394,55,10,75,3)
      return -446
    case 'mantis':
      box(DARK,0,-3,-375,152,81,98,14)
      for (const s of both) {
        segment(STEEL,[s*33,6,-222],[s*95,-24,-323],30,37)
        segment(paint,[s*95,-24,-323],[s*83,9,-463],17,27,5)
        bolt.segment(0x238a73,[s*94,-38,-322],[s*90,-16,-452],22,19,4)
        box(paint,s*50,-24,-83,9,13,121,3)
        segment(0x238a73,[s*29,-48,98],[s*29,1,242],21,21,6)
        segment(paint,[s*38,-44,124],[s*38,-9,227],8,10,3)
        for(const x of [18,55]) {
          tube(STEEL,s*x,0,-446,18,98,9,8)
          tube(BLACK,s*x,0,-487,19,23,10,8)
          tube(paint,s*x,0,-464,19,12,10,8)
        }
      }
      return -499
    case 'anvil':
      // A reciprocating furnace jacket exposes the hot core as it recoils.
      tube(DARK,0,-8,-461,82,264,31,8)
      hot.tube(paint,0,-8,-471,84,219,33,8)
      for(let i=0;i<4;i++)bolt.tube(STEEL,0,-8,-380-i*56,94,34,81,8)
      tube(BLACK,0,-8,-611,90,88,26,8)
      tube(BRASS,0,-8,-637,94,17,32,8)
      tube(EDGE,0,-8,-666,47,45,24,8)
      for(const s of both) {
        box(0x913820,s*87,-11,-481,26,64,302,9)
        for(let i=0;i<5;i++){
          box(BLACK,s*100,-9,-382-i*48,7,48,29,3,-.24)
          hot.box(paint,s*105,-9,-382-i*48,6,36,15,3,-.24)
        }
        box(BRASS,s*48,-17,-148,16,58,120,7)
        for(let i=0;i<3;i++)hot.box(paint,s*57,-13,-114-i*32,6,36,13,2,.26)
      }
      box(0x913820,0,-28,324,85,127,83,12,.14)
      for(let i=0;i<3;i++)box(BRASS,0,-23,273-i*35,81,91,13,9)
      return -689
    case 'frost':
      box(0x355787,0,0,-558,182,89,80,18)
      for(let i=-2;i<=2;i++) {
        const depth=102-19*Math.abs(i)
        tube(SILVER,i*33,0,-587-depth/2,17,depth,10,6)
        tube(paint,i*33,0,-575-depth,18,12,11,6)
      }
      for(const s of both) {
        for(const y of [-29,29])tube(EDGE,s*50,y,-613,16,84,10,6)
        bolt.box(0x386998,s*51,-53,-346,25,37,130,6)
        for(let i=0;i<4;i++)bolt.box(paint,s*64,-51,-308-i*26,6,28,14,3,-.24)
        segment(SILVER,[s*56,7,-390],[s*98,5,-565],28,26,5)
        segment(paint,[s*70,15,-435],[s*105,8,-625],17,18,5)
        segment(0x355787,[s*29,2,95],[s*32,-25,363],22,64)
        segment(SILVER,[s*42,-9,141],[s*42,-31,331],7,27,3)
        for(let i=0;i<3;i++)tube(paint,s*59,-9-i*26,-127,13,88,0,8)
      }
      return -689
    case 'shuriken':
      // Four swept vanes on a bearing advance one eighth-turn per two shots.
      tube(0x933550,0,0,-466,64,78,32,8)
      rotor.tube(DARK,0,0,-508,70,43,33,8)
      rotor.tube(BRASS,0,0,-526,59,12,32,8)
      for(let i=0;i<4;i++) {
        const q=new THREE.Quaternion().setFromAxisAngle(Z,i*Math.PI/2)
        rotor.extrude(0x9a2c54,0,0,-504,32,[[-28,44],[29,44],[13,90],[-46,109]],q)
        rotor.extrude(paint,0,0,-504,34,[[-13,63],[19,53],[6,84],[-40,105]],q)
        rotor.extrude(SILVER,0,0,-504,37,[[25,49],[15,92],[-47,112],[6,84]],q)
      }
      hot.tube(paint,0,0,-537,40,16,24,8)
      for(const s of both) {
        box(0x8e2853,s*56,3,-162,22,54,93,9)
        tube(BRASS,s*57,3,-116,21,13,13,8)
        hot.tube(paint,s*57,3,-112,12,9,0,6)
        segment(0x9a2c54,[s*34,12,109],[s*35,-41,347],19,55)
        for(let i=0;i<4;i++)box(BRASS,s*45,-9-i*6,205+i*28,9,45,12,3,.4)
      }
      return -545
    case 'eclipse':
      // Crescent jaws focus around a bright suspended emitter.
      tube(BLACK,0,0,-546,77,109,40,12)
      tube(BRASS,0,0,-588,80,21,44,12)
      for(const s of both) {
        segment(DARK,[s*51,0,-414],[s*112,0,-570],43,108,11)
        segment(BRASS,[s*53,51,-422],[s*103,52,-571],11,13,4)
        segment(0x942747,[s*70,0,-412],[s*132,0,-563],12,77,4)
        segment(BRASS,[s*76,0,-412],[s*138,0,-563],10,32,4)
        hot.segment(paint,[s*84,0,-422],[s*142,0,-558],10,14,4)
        for(let i=0;i<3;i++){
          box(BLACK,s*68,0,-211-34*i,12,110,23,4,-.17)
          hot.box(paint,s*75,0,-211-34*i,6,85,12,3,-.17)
        }
        segment(BRASS,[s*30,-27,96],[s*48,-81,347],16,22,7)
        segment(0x942747,[s*30,14,183],[s*48,-56,355],19,39,7)
        for(const t of both) {
          segment(0x942747,[s*105,0,-546],[s*88,t*72,-628],36,42,8)
          segment(BRASS,[s*88,t*72,-628],[s*32,t*79,-678],26,25,5)
          hot.segment(paint,[s*90,0,-558],[s*26,t*65,-676],11,13,4)
        }
      }
      hot.tube(paint,0,0,-631,26,108,0,8)
      tube(DARK,0,0,-644,37,37,23,8)
      tube(BRASS,0,0,-662,38,13,24,8)
      return -688
    default: return fitBreachKit(weapon,body,bolt,rotor,hot) ?? fitRelicKit(weapon,body,bolt,rotor,hot) ?? front
  }
}

// A twin barrel needs two brakes; a blade needs open guide rails.
// Positions follow the exit planes of the respective receivers.
function fitBarrel(part,weapon,front,rank) {
  const {box,tube}=part
  const accent=weapon.color, len=75+rank*30
  function bore(x,y,r,z=front) {
    tube(STEEL,x,y,z-len/2+7,r,len+8,r*.61,8)
    tube(DARK,x,y,z-len+9,r+2,18,r*.65,8)
    for(let i=0;i<rank;i++)tube(accent,x,y,z-23-i*24,r+3,12,r*.7,8)
  }
  switch(weapon.id) {
    case 'saw':
    case 'harpoon':
    case 'railgun': {
      const saw=weapon.id==='saw'
      const x=saw?155:44, h=saw?56:75, start=saw?-536:front+26
      for(const s of [-1,1]) {
        box(STEEL,x*s,0,(start+front-len+4)/2,32,h,start-front+len-4,7)
        box(DARK,x*s,0,front-len+13,37,h+5,26,8)
        for(let i=0;i<rank;i++)box(accent,x*s,0,front-23-i*24,39,h+7,12,8)
      }
      break
    }
    case 'hydra':
      bore(0,26,23)
      for(const s of [-1,1])bore(s*30,-26,23)
      break
    case 'samum':
      for(const y of [-44,12])bore(0,y,26)
      break
    case 'wasp': case 'orion': case 'jackal':
      for(const s of [-1,1])bore(s*25,1,22)
      break
    case 'shotgun': case 'thunder': case 'dragon': case 'coach': case 'phoenix':
      for(const s of [-1,1])bore(s*31,3,31)
      break
    case 'razor':
      for(let i=-3;i<=3;i++)bore(23*i,1,9)
      break
    case 'mantis':
      for(const x of [-55,-18,18,55])bore(x,0,16)
      break
    case 'prism':
      for(const x of [-43,0,43])bore(x,1,20)
      break
    case 'trident':
      for(const y of [-42,0,42])bore(0,y,18)
      break
    case 'talon':
      bore(0,0,14)
      for(let i=0;i<3;i++)bore(33*Math.sin(i*2*Math.PI/3),33*Math.cos(i*2*Math.PI/3),15)
      break
    case 'frost':
      for(let i=-2;i<=2;i++)bore(33*i,0,15,front+19*Math.abs(i))
      for(const x of [-50,50])for(const y of [-29,29])bore(x,y,13,-655)
      break
    case 'minigun': case 'kraken': case 'cyclone': case 'reaper': {
      const count=weapon.id==='cyclone'?3:weapon.id==='reaper'?8:6, spread=count===6?51:64
      for(let i=0;i<count;i++){
        const a=i*2*Math.PI/count
        bore(Math.sin(a)*spread,Math.cos(a)*spread,count===6?24:count===8?21:35)
      }
      break
    }
    case 'vortex':
      // Bridge the fork tips before installing the focusing rings.
      tube(BRASS,0,0,front,52,39,23,10)
      bore(0,0,48)
      break
    case 'nova':
      tube(EDGE,0,-8,front+12,68,31,42,12)
      bore(0,0,64)
      break
    default: {
      const radius={mortar:89,tesla:43,plasma:55,ember:44,pulsar:58,anvil:46}
      bore(0,0,radius[weapon.id] || 38)
    }
  }
  return front-len
}

function buildGun(id, rarity, mods = {}) {
  const base = arsenalById.get(id) || WEAPONS[0]
  const form = mods.evolved && EVOLUTIONS[base.id]
  const weapon = form ? {...base,name:form.name,color:form.color,evolved:true} : base
  id = weapon.frame || weapon.id
  const group = new THREE.Group()
  group.name = weapon.name
  group.scale.setScalar(.001)
  const body = batch(), bolt = batch(), clip = batch(), rotor = batch(), hot = batch()
  const { box, tube } = body
  const accent = weapon.color, trim = TRIM[rarity] ?? TRIM[0]
  const scope = level(mods.scope), mag = level(mods.mag), grip = level(mods.grip)
  const barrel = level(mods.barrel)
  const small = id === 'pistol' || id === 'revolver'
  const energy = weapon.energy || id === 'plasma' || id === 'railgun'
  let front, hold, kick, railHeight = 48

  // Common receiver, trigger guard and pistol grip.
  box(DARK, 0, -34, -35, 69, 45, 196, 8)
  box(STEEL, 0, -111, 6, 62, 155, 74, 9, -.17)
  box(DARK, 0, -126, 16, 65, 110, 63, 10, -.17)
  box(BLACK, 0, -102, -62, 22, 10, 89)
  box(BLACK, 0, -71, -103, 22, 64, 10)
  box(EDGE, 0, -69, -51, 10, 35, 12, 3, -.28)
  if (!small) {
    const end = id === 'smg' ? 184 : id === 'minigun' ? 220 : 302
    box(DARK, 0, -13, -82, 86, 105, 302, 10)
    box(STEEL, 0, -7, -86, 92, 83, 295, 9)
    box(BLACK, 0, -14, 86, 76, 84, 57, 9)
    if (id === 'smg' || id === 'minigun') {
      for (const y of [5, -55]) box(STEEL, 0, y, 83 + end/2, 52, 23, end, 6)
    } else {
      box(STEEL, 0, -18, 83 + end/2, 70, 72, end, 8)
    }
    box(DARK, 0, -44, end + 50, 77, 117, 78, 8, .14)
    box(BLACK, 0, -43, end + 88, 82, 129, 25, 7, .14)
    box(accent, 0, 2, 4, 97, 82, 37, 8)
    for (const sign of [-1, 1]) {
      box(DARK, sign * 47, -6, -104, 5, 15, 123, 2)
      bolt.box(EDGE, sign * 54, -6, -103, 21, 12, 35, 2)
      box(accent, sign * 47, -37, -37, 9, 20, 32, 3)
      box(trim, sign * 48, 16, -57, 6, 8, 24)
    }
    box(BLACK, 0, 38, -90, 50, 9, 206)
    for (let n = 0; n < 6; n++) box(DARK, 0, 44, -30 - n*29, 47, 12, 18, 3)
  }

  const custom=form && evolvedFront(weapon,body,bolt,rotor,hot)
  const special=custom || specialFront(weapon,body,bolt,rotor,hot) || divineFront(weapon,body,bolt,rotor,hot)
  if(special) {
    front=special.front
    hold=special.hold
    railHeight=special.railHeight
    kick=special.kick
  } else switch (id) {
    case 'pistol':
      front = -266; hold = -141; kick = .175; railHeight = 48
      box(DARK, 0, -32, -171, 71, 51, 148, 6)
      bolt.box(STEEL, 0, 10, -85, 82, 72, 308, 11)
      bolt.box(DARK, 0, 12, -84, 55, 70, 303, 6)
      bolt.box(accent, 0, 9, 31, 86, 77, 30, 11)
      bolt.box(DARK, 0, 8, 69, 53, 47, 7, 7)
      for (const sign of [-1, 1]) {
        for (let n = 0; n < 3; n++) bolt.box(DARK, sign*41, 5, -12 - n*20, 5, 40, 10, 1, -.21)
        bolt.box(accent, sign*41, 8, -197, 6, 16, 78)
        box(EDGE, sign*37, -35, -73, 12, 13, 41, 2)
      }
      tube(DARK, 0, 4, -246, 30, 40, 13)
      tube(accent, 0, 4, -250, 31, 9, 14)
      break
    case 'revolver':
      front = -349; hold = -169; kick = .24; railHeight = 57
      box(STEEL, 0, 8, -71, 78, 84, 254, 8)
      box(EDGE, 0, 14, -243, 61, 65, 205, 9)
      box(DARK, 0, -27, -218, 53, 49, 180, 9)
      box(accent, 0, 44, -231, 39, 13, 212, 3)
      tube(BLACK, 0, 9, -345, 20, 8, 14)
      box(DARK, 0, 34, 60, 25, 45, 23, 3, -.32)
      rotor.tube(DARK, 0, 0, -79, 60, 123)
      rotor.tube(accent, 0, 0, -36, 61, 15)
      for (let i=0;i<mag;i++)rotor.tube(accent,0,0,-59-i*25,67,11,54)
      for (let i = 0; i < 6; i++) {
        const x = Math.sin(i*Math.PI/3), y = Math.cos(i*Math.PI/3)
        rotor.tube(STEEL, 44*x, 44*y, -84, 19, 76, 0, 8)
        rotor.tube(trim, 43*x, 43*y, -16, 10, 4, 0, 8)
      }
      break
    case 'smg':
      front = -362; hold = -240; kick = .053
      box(STEEL, 0, -5, -227, 87, 94, 178, 11)
      box(accent, 0, -14, -295, 90, 87, 38, 9)
      tube(DARK, 0, 0, -331, 31, 62, 15, 8)
      for (const sign of [-1, 1]) {
        for (let i = 0; i < 3; i++) box(BLACK, sign*44, 13, -200-i*28, 7, 24, 15, 1, .23)
      }
      break
    case 'shotgun': {
      const cut=weapon.id==='coach'?117:0
      front = -557+cut; hold = -309+cut*.4; kick = .195
      box(STEEL, 0, 0, -184, 116, 87, 148, 12)
      for (const sign of [-1, 1]) {
        tube(DARK, sign*31, 3, -383+cut/2, 32, 348-cut, 23, 10)
        tube(EDGE, sign*31, 3, -540+cut, 34, 26, 24, 10)
      }
      box(accent, 0, 0, -486+cut, 133, 74, 20, 16)
      bolt.box(STEEL, 0, -43, -332, 109, 57, 173, 12)
      for (let i = 0; i < 5; i++) bolt.box(DARK, 0, -44, -270-i*30, 114, 62, 14, 10)
      break
    }
    case 'marksman':
      front = -636; hold = -314; kick = .162
      box(STEEL, 0, -5, -286, 75, 80, 235, 8)
      box(EDGE, 0, 14, 204, 74, 26, 142, 7)
      box(accent, 0, -32, 292, 72, 90, 14, 7)
      box(accent, 0, -4, -364, 80, 83, 51, 10)
      tube(DARK, 0, 0, -510, 21, 231, 12, 8)
      tube(EDGE, 0, 0, -597, 32, 78, 14, 8)
      box(DARK, 0, 38, -98, 56, 22, 262, 5)
      bolt.box(STEEL, 67, -10, -90, 66, 17, 18, 5)
      bolt.box(BLACK, 96, -10, -90, 24, 31, 31, 6)
      break
    case 'minigun':
      front = -578; hold = -284; kick = .047; railHeight = 80
      tube(STEEL, 0, 0, -168, 92, 160)
      tube(DARK, 0, 0, -206, 99, 48)
      tube(accent, 0, 0, -223, 101, 12)
      if(weapon.id!=='cyclone'&&weapon.id!=='reaper'){
        for (let i = 0; i < 6; i++) rotor.tube(DARK, 51*Math.sin(i*Math.PI/3), 51*Math.cos(i*Math.PI/3), -403, 25, 350, 16, 8)
        for (const z of [-321, -520]) {
          rotor.tube(STEEL, 0, 0, z, 82, 43)
          rotor.tube(accent, 0, 0, z-11, 83, 15)
        }
      }
      box(DARK, 0, -88, -259, 81, 49, 105, 7)
      break
    case 'plasma':
      front = -462; hold = -281; kick = .078; railHeight = 75
      box(DARK, 0, -8, -271, 110, 92, 183, 15)
      tube(STEEL, 0, -6, -397, 59, 130, 33, 8)
      for (let i = 0; i < 4; i++) {
        const z = -195 - i * 41
        box(EDGE, 0, -3, z, 126, 110, 32, 16)
        hot.box(accent, 0, -3, z-20, 114, 103, 9, 17)
      }
      hot.tube(accent, 0, -6, -425, 61, 12, 35, 8)
      break
    case 'railgun':
      front = -610; hold = -306; kick = .224; railHeight = 65
      box(STEEL, 0, 0, -241, 134, 117, 178, 15)
      for (const sign of [-1, 1]) {
        box(DARK, sign*44, 0, -451, 42, 91, 318, 7)
        for (let i = 0; i < 4; i++) box(EDGE, sign*45, 0, -347 - i * 70, 47, 105, 50, 6)
        hot.box(accent, sign*33, 0, -463, 12, 103, 283, 3)
        box(accent, sign*44, 0, -596, 48, 94, 23, 7)
      }
      break
    default: // rifle
      front = -517; hold = -318; kick = .088
      box(STEEL, 0, -1, -301, 83, 89, 228, 9)
      box(DARK, 0, 2, -305, 88, 63, 215, 8)
      box(accent, 0, -13, -316, 95, 29, 149, 5)
      box(BLACK, 0, 0, -412, 92, 90, 25, 8)
      tube(DARK, 0, 0, -464, 24, 100, 13, 8)
      tube(EDGE, 0, 0, -498, 29, 38, 14, 8)
  }

  if(!custom){
    front = fitVariant(weapon, front, body, bolt, rotor, hot)
    if(form)fitEvolutionKit(weapon,front,body,bolt,rotor,hot)
  }
  kick = weapon.kick || kick
  if(weapon.id==='cyclone')railHeight=92
  if(weapon.id==='nova')railHeight=88
  if(weapon.id==='anvil')railHeight=84
  if(weapon.id==='shuriken')railHeight=106
  if(weapon.id==='eclipse')railHeight=88
  if(weapon.id==='trident')railHeight=78
  if(weapon.id==='aurora'||weapon.id==='dragon')railHeight=83
  if(weapon.id==='reaper')railHeight=103
  if(weapon.id==='quasar')railHeight=75
  const raised={compass:form?157:111,lotus:form?147:105,tempest:form?145:107,
    kraken:form?183:153,bell:99,chronos:88,abyss:form?155:118,coach:68,phoenix:76}
  railHeight=raised[weapon.id]??railHeight
  if(form){
    const height={minigun:123,cyclone:133,marksman:83,spark:83,echo:64,samum:79,
      orion:80,nova:124,shuriken:158,seraph:89,judgement:153,shotgun:69}
    railHeight=height[weapon.id]??railHeight
  }

  // Visible edges, recessed panels and hardware also read in first person.
  // Keep the slide's cuts, rear plate and extractor on the moving mesh.
  if (id === 'pistol') {
    bolt.box(BLACK, 0, 46, -94, 41, 5, 65, 2)
    bolt.box(EDGE, 0, 48, -96, 30, 4, 53)
    bolt.box(BRASS, 0, 50, -79, 24, 4, 9)
    bolt.box(BLACK, 0, 12, 72, 51, 42, 5, 7)
    bolt.tube(EDGE, 0, 9, 75, 12, 5, 0, 8)
    bolt.tube(trim, 0, 9, 78, 8, 4, 0, 8)
    bolt.box(BLACK, 0, 9, 80, 9, 2, 2)
    for (const s of [-1, 1]) {
      bolt.box(EDGE, s*27, 46, -100, 8, 4, 244)
      bolt.box(accent, s*21, 22, 75, 5, 12, 5)
      bolt.box(BLACK, s*41, 10, -101, 5, 37, 71, 2)
      bolt.box(EDGE, s*43, 4, -101, 5, 10, 58, 2)
      for (let i=0;i<4;i++) {
        bolt.box(BLACK, s*42, 9, -168-i*17, 7, 27, 9, 1, .32)
        bolt.box(DARK, s*18, 46, -150-i*20, 7, 5, 12, 1)
      }
      box(BLACK, s*33, -127, 11, 6, 90, 45, 2, -.17)
      for (let i=0;i<5;i++) box(EDGE, s*36, -94-i*15, 5+i*3, 5, 6, 43)
    }
  } else if (id === 'revolver') {
    box(BRASS, 0, 18, 56, 70, 50, 9, 9)
    tube(DARK, 0, 16, 63, 18, 12, 0, 8)
    tube(BRASS, 0, 16, 70, 10, 7, 4, 8)
    for(const s of [-1,1]){
      box(BRASS, 34*s, 12, -220, 8, 14, 62, 3)
      for(let i=0;i<4;i++)box(DARK, 17*s, 50, -183-20*i, 11, 8, 10)
    }
  } else {
    box(DARK, 0, 6, 127, 80, 46, 74, 7)
    box(trim, 0, 10, 132, 82, 35, 12, 7)
    box(EDGE, 0, 26, 114, 55, 10, 64, 3)
    for(const s of [-1,1]){
      box(EDGE, 35*s, 32, -98, 9, 7, 191, 3)
      box(BLACK, 48*s, 9, -111, 8, 27, 97, 5)
      bolt.box(EDGE, 51*s, 8, -127, 5, 20, 59, 2)
      bolt.box(energy?accent:BRASS, 53*s, 9, -96, 4, 14, 10, 2)
      box(DARK, 44*s, 2, 4, 13, 61, 20, 4)
      box(trim, 51*s, 12, 4, 4, 16, 13, 1)
      for(const z of [-182,26]){
        box(EDGE, s*47,-30,z,8,13,13,2)
        box(BLACK,s*51,-30,z,4,5,8)
      }
      tube(EDGE, s*26, 12, 166, 7, 6, 3, 8)
      for(let i=0;i<4;i++)box(BLACK,s*46,-27,-81-i*20,7,18,11,0,.33)
    }
    // Stock cheek pad and latch.
    box(DARK, 0, 7, id==='smg'?217:262, 76, 33, 121, 8)
    box(accent, 0, 15, id==='smg'?183:228, 78, 21, 12, 5)
    if(id==='minigun') {
      for(let i=0;i<10;i++) {
        const a=i*Math.PI/5
        tube(EDGE, 79*Math.sin(a),79*Math.cos(a),-86,7,11,3,8)
      }
    }
  }
  if (small) {
    if(id==='pistol'){
      // The concealed feed stack emerges from the grip during extraction.
      clip.box(STEEL,0,-117,9,47,135,51,5,-.17)
      clip.tube(BRASS,0,-51,-1,10,42,0,8)
      for(let i=0;i<5;i++)clip.box(BLACK,0,-77-i*19,28+i*3.25,28,8,6,2,-.17)
    }
    clip.box(BLACK, 0, -192-mag*12, 21, 64, 34+mag*24, 74, 7)
    clip.box(mag ? accent : EDGE, 0, -208-mag*24, 22, 72, 15, 80, 5)
  } else {
    const depth = id === 'smg' ? 53 : 83
    const h = (id === 'marksman' ? 90 : 153) + mag * 24
    clip.box(DARK, 0, -47-h/2, -157, 65, h, depth, 6, .11)
    clip.box(STEEL, 0, -45-h, -165, 72, 27, depth+6, 5, .11)
    for (const sign of [-1, 1]) clip.box(mag ? accent : EDGE, sign * 33, -50-h/2, -154, 4, h*.65, 16, 0, .11)
    if (weapon.drum || id === 'minigun' || mag >= 2) {
      clip.tube(DARK, 0, -163, -166, 112, 121)
      clip.tube(STEEL, 0, -163, -165, 92, 138)
      clip.tube(accent, 0, -163, -162, 113, 15)
    }
  }
  if (mag) {
    // The magazine itself is below the screen edge. Its feed gauge sits on the receiver.
    const z = small ? 10 : 4
    box(DARK, -52, -3, z, 41, 48, 61, 7)
    box(EDGE, -54, -3, z+27, 39, 43, 10, 6)
    for (let i = 0; i < 3; i++) {
      const strip = i < mag ? hot : body
      strip.box(i < mag ? accent : BLACK, -55, -14+i*11, z+33, 23, 6, 3)
    }
  }
  const handle=batch(), barrelKit=batch(), optic=batch()
  if (grip) {
    const {box}=handle
    const y = id === 'minigun'||weapon.id==='mortar' ? -92 : -54
    const side=weapon.id==='tesla'?109:weapon.id==='mortar'?99:id==='railgun'||id==='plasma'||weapon.id==='saw'?74:59
    box(DARK, 0, y, hold, 94, 43, 109, 6)
    box(EDGE, 0, y-65, hold, 65, 147, 63, 7, .16)
    box(BLACK, 0, y-130, hold-10, 78, 35, 83, 7)
    for(const s of [-1,1]) {
      box(STEEL,s*(side+34)/2,y+17,hold,side-30,43,108,6)
      box(BLACK,s*side,y+25,hold,12,41,97,5)
      for(let i=0;i<grip;i++)box(accent,s*(side+7),y+28,hold+32-i*32,7,28,17,2)
    }
    for (let i = 0; i < grip; i++) {
      box(accent, 0, y-118-i*13, hold-10, 80, 8, 86, 5)
    }
  }
  const builtIn = weapon.optic || id === 'marksman' || id === 'railgun'
  const optical = builtIn ? Math.min(3, scope+1) : scope
  const eye = railHeight + (optical ? 61 : 36)
  const sightZ = special?.sightZ ?? (special ? (weapon.id==='mortar'?-309:-266) : front + (small ? 68 : 127))
  if(raised[weapon.id]>100){
    const z=optical?-111:4
    // Break up the long sight riser above a rotor with a stepped collar
    // and a vertical row of luminous registration marks facing the player.
    box(STEEL,0,63,z,74,31,optical?115:49,6)
    for(let i=0;i<(railHeight>140?3:2);i++)
      hot.box(accent,0,83+i*15,z+(optical?55:21),29,6,5,2)
  }
  if(barrel)front=fitBarrel(barrelKit,weapon,front,barrel)
  if (optical) {
    const {box,tube}=optic
    const z = small ? -80 : -111
    const depth = builtIn ? 100 + scope*37 : [0, 38, 118, 180][optical]
    box(DARK, 0, (railHeight+57)/2, z, 63, railHeight-14, 108, 6)
    box(accent, 0, railHeight+9, z, 67, 10, 112, 3)
    tube(STEEL, 0, eye, z, 51, depth, 38, 8)
    tube(DARK, 0, eye, z+depth/2, 55, 17, 39, 8)
    tube(accent, 0, eye, z+depth/2+9, 47, 5, 38, 8)
    tube(EDGE, 0, eye, z+depth/2+12, 51, 4, 46, 8)
    // Short registration ticks around the lens, outside the sight picture.
    for (const s of [-1, 1]) {
      box(accent, s*43, eye, z+depth/2+15, 9, 4, 4)
      box(accent, 0, eye+s*43, z+depth/2+15, 4, 9, 4)
      box(EDGE, s*27, railHeight+16, z, 17, 12, 67, 3)
      tube(SILVER, s*25, railHeight+7, z+56, 5, 5, 2, 8)
    }
    if (optical > 1) {
      tube(DARK, 0, eye, z-depth/2, 59, 38, 42, 8)
      box(DARK, 0, eye+55, z, 38, 21, 41, 5)
      if (optical === 3) box(accent, -55, eye, z, 20, 33, 37, 3)
      if (builtIn && scope === 3) tube(trim, 0, eye, z+depth/2-19, 53, 19, 42, 8)
    }
  } else {
    const h = eye-35
    box(DARK, 0, eye-h/2-18, sightZ, 22, h, 23, 3)
    tube(DARK, 0, eye, sightZ, 24, 15, 16, 8)
    tube(accent, 0, eye, sightZ+8, 22, 4, 17, 8)
    box(STEEL, 0, (railHeight+54)/2, 4, 61, railHeight-24, 40, 4)
    box(BLACK, 0, eye-27, 4, 63, 16, 37, 4)
    box(DARK,0,eye-32,26,46,16,6,3)
    box(accent,0,eye-32,30,28,5,4)
    for (const sign of [-1, 1]) {
      box(DARK, 23*sign, eye-13, 4, 17, 28, 32, 4)
      tube(EDGE, 23*sign, eye-7, 21, 7, 5, 0, 8)
      hot.tube(0xffefd1, 23*sign, eye-7, 24, 4, 3, 0, 8)
    }
  }
  const parts = {
    receiver: body.mesh(group, 'Korpus'),
    slide: bolt.mesh(group, 'Zamek'),
    cylinder: rotor.mesh(group, weapon.id==='saw'?'Tarcza':'Bęben'),
    magazine: clip.mesh(group, 'Magazynek'),
    lights: hot.mesh(group, 'Ogniwa', true),
    gripKit: handle.mesh(group, 'Chwyt taktyczny'),
    scopeKit: optic.mesh(group, 'Celownik'),
    barrelKit: barrelKit.mesh(group, 'Lufa wzmacniana'),
  }
  return { group, ...parts, id, weapon, small, energy, eye, front, hold, kick, grip, accent, optical, sightZ, mods:{mag,grip,barrel,scope} }
}

export function createWeaponModel(id, rarity = 0, mods = {}, skin = 0) {
  const { group } = buildGun(id, rarity, mods)
  applyFinish(group,skin)
  const center = new THREE.Box3().setFromObject(group).getCenter(new THREE.Vector3())
  center.divideScalar(group.scale.x)
  for (const child of group.children) child.position.sub(center)
  return group
}

const defaultGloves={hide:LEATHER,steel:HIDE,ink:SEAM,white:CUFF,light:THREAD,navy:FABRIC}
function addArms(rig) {
  const {hide:LEATHER,steel:HIDE,ink:SEAM,white:CUFF,light:THREAD,navy:FABRIC}=rig.gloves
  const { group, hold, grip, id, small } = rig
  const right = batch(), left = batch(), sleeve = batch()
  right.segment(FABRIC, [50,-133,39], [262,-236,363], 107,109,17)
  right.segment(SEAM, [39,-126,14], [96,-155,113], 113,116,18)
  right.segment(CUFF, [68,-140,76], [86,-150,101], 119,121,18)
  right.segment(THREAD, [79,-144,86], [82,-146,91], 120,123,18)
  right.box(LEATHER, 36,-121,-1, 74,106,82,16)
  // The thumb wraps the backstrap, index finger curls into the trigger guard.
  right.segment(HIDE, [46,-87,51], [-29,-77,38], 36,37)
  right.segment(SKIN, [-29,-77,38], [-42,-66,-13], 28,25)
  right.segment(HIDE, [50,-87,-8], [43,-78,-66], 29,31)
  right.segment(SKIN, [43,-78,-66], [3,-74,-61], 24,24)
  for (let i=0;i<3;i++) {
    const y=-111-i*25,z=-44+i*4
    right.box(HIDE, 4,y,z, 90,23,36,7)
    right.segment(LEATHER, [-29,y,z],[-41,y,z+22],24,24,6)
  }
  right.mesh(group, 'Prawa dłoń')

  // Bare sidearms are held in a two-handed clasp below the moving slide.
  // Long guns have a palm under the handguard and a thumb along its side.
  const clasp = small && !grip
  const mortar=rig.weapon.id==='mortar'
  const wide = id==='minigun'||id==='railgun'||mortar
  const base = id==='minigun'||mortar ? -107 : id==='shotgun'||id==='plasma' ? -72 : -57
  const x = clasp ? -60 : grip ? -55 : wide ? -89 : base===-72 ? -77 : -61
  const y = clasp ? -108 : base-(grip ? 43 : 0)
  const z = clasp ? -32 : hold
  left.segment(SEAM,[x,y-8,z-26],[x-24,y-21,z+56],78,89,13)
  left.segment(CUFF,[x-10,y+3,z-31],[x-30,y-8,z+40],73,80,13)
  const thumbX=clasp?-49:x+1
  const thumbY=clasp?-51:y+46
  left.segment(HIDE,[x-28,y+28,z+18],[thumbX-7,thumbY-6,z-36],40,39,9)
  left.segment(SKIN,[thumbX-9,thumbY-6,z-32],[thumbX,thumbY,z-72],34,33,8)
  left.segment(0xffc7a2,[thumbX-6,thumbY+13,z-48],[thumbX-3,thumbY+16,z-65],18,4,2)
  // Finger joints bend horizontally around a vertical grip or upwards
  // around a horizontal fore-end. Keep their pads outside the gun.
  for(let i=0;i<4;i++){
    if(clasp||grip){
      const row=y+17-i*22, depth=z-(clasp?40:43)+i*3
      left.segment(LEATHER,[x-13,row,depth+33],[x+22,row,depth],29,22,6)
      left.box(i?HIDE:CUFF,0,row,depth,88,21,29,6)
      left.box(i?SEAM:SKIN,40,row,depth+9,25,20,28,6)
    }else{
      const col=z-38+i*24
      left.box(LEATHER,x*.27,y-21,col,Math.abs(x)+64,34,23,5)
      left.segment(i?HIDE:SKIN,[37,y-19,col],[46,y+23,col],22,22,5)
    }
  }
  for(let i=0;i<3;i++)left.box(SEAM,x-47,y+5,z-17+i*20,13,39,13,3,.04)
  rig.support=left.mesh(group,'Lewa dłoń')
  rig.palm=new THREE.Vector3(x,y,z)
  rig.wrist=new THREE.Vector3(x-24,y-22,z+48)
  rig.elbow=new THREE.Vector3()
  rig.inversePose=new THREE.Quaternion()
  rig.armAxis=new THREE.Vector3()

  // Stretch the sleeve between the elbow and the hand. It stays connected
  // even when a drum is drawn down and away during the reload.
  sleeve.box(FABRIC,0,0,250,104,104,500,18)
  sleeve.box(SEAM,0,0,44,109,110,108,16)
  sleeve.box(LEATHER,0,0,38,113,114,77,16)
  sleeve.box(CUFF,0,0,79,117,118,30,16)
  for(const band of [69,89])sleeve.box(THREAD,0,0,band,119,120,4,16)
  sleeve.box(DARK,0,60,78,62,12,43,5)
  sleeve.box(EDGE,0,66,78,49,6,29,3)
  sleeve.box(BLACK,0,70,78,36,5,20,2)
  sleeve.box(BRASS,0,73,78,21,4,8)
  sleeve.box(DARK,0,0,128,112,112,16,17)
  sleeve.box(rig.gloves.edge??STEEL,0,4,197,110,117,115,16)
  sleeve.box(DARK,0,62,197,74,7,92,3)
  for(const s of [-1,1]) {
    sleeve.segment(BRASS,[s*24,67,211],[0,67,190],11,4,1)
    sleeve.segment(SILVER,[s*24,67,187],[0,67,166],11,4,1)
  }
  rig.arm=sleeve.mesh(group,'Przedramię')
}

function addFlash(rig) {
  const fx = batch(), tint = rig.energy || rig.weapon.evolved ? rig.accent : 0xff9b35
  const {id}=rig.weapon
  if(id==='seraph'||id==='judgement'||id==='quasar') {
    const gold=id==='quasar'?0xffcffd:0xffe289
    for(let i=0;i<3;i++)fx.tube(i===1?gold:tint,0,0,-38-i*72,69+i*31,12,56+i*31,12)
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,x=Math.sin(a),y=Math.cos(a)
      const reach=i%2?155:254
      fx.segment(i%2?tint:gold,[48*x,48*y,-85],[reach*x,reach*y,-132],18,19,4)
    }
    fx.tube(0xfffaf0,0,0,-163,29,312,0,8)
  } else if(id==='tesla') {
    for(let i=0;i<5;i++){
      const a=i*2*Math.PI/5,x=Math.sin(a),y=Math.cos(a)
      fx.segment(0xe5ffff,[0,0,0],[83*x,83*y,-87],12,14,2)
      fx.segment(tint,[83*x,83*y,-87],[39*x,39*y,-112],15,13,2)
      fx.segment(tint,[39*x,39*y,-112],[121*x,121*y,-219],9,9,2)
    }
  } else if(id==='vortex') {
    for(let i=0;i<3;i++)fx.tube(i===1?0xf9ddff:tint,0,0,-27-70*i,71+23*i,18,55+23*i,14)
  } else if(id==='saw') {
    for(const s of [-1,1])for(let i=0;i<3;i++)
      fx.segment(i===1?0xffffff:rig.accent,[126*s,0,0],[s*(170+i*31),28-i*29,-135+i*31],12,8,2)
  } else if(id==='mortar') {
    // A hollow gas cone with short slotted jets around the recoiling barrel.
    fx.tube(0xffedb5,0,0,-51,93,92,55,10)
    fx.tube(0xff6824,0,0,-114,144,36,117,10)
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,x=Math.cos(a),y=Math.sin(a)
      fx.segment(i%2?tint:0xffde81,[60*x,60*y,-37],[177*x,177*y,i%2?-139:-224],26,21,5)
    }
  } else {
    fx.box(0xfff9d1, 0, 0, -68, 61, 58, 135, 14)
    fx.tube(tint, 0, 0, -53, 53, 76, 25, 8)
    for (let n = 0; n < 6; n++) {
      const a = n*Math.PI/3
      fx.segment(tint, [0, 0, -32], [90*Math.sin(a), 90*Math.cos(a), n%2 ? -100 : -158], 19, 15, 3)
    }
  }
  rig.flash = fx.mesh(rig.group, 'Rozbłysk', true)
  rig.flash.material.transparent = true
  rig.flash.material.blending = THREE.AdditiveBlending
  rig.flash.material.depthWrite = false
  rig.flash.position.z = rig.front
  rig.flash.visible = false
}

// One pooled draw for all casings. The delay follows the bolt, so a pump
// shotgun ejects later than a self-loading rifle. No geometry per shot.
function makeEjector(rig) {
  if(rig.energy||rig.id==='revolver'||rig.weapon.id==='saw')return null
  const shell=rig.id==='shotgun'
  const grenade=rig.weapon.id==='mortar'
  const r=grenade?24:shell?10:6,d=grenade?66:shell?44:rig.small?21:32
  const metal=batch()
  metal.tube(grenade?0x405b50:shell?0xdd4337:BRASS,0,0,0,r,d,r*.75,8)
  metal.tube(0xffda76,0,0,d*.5,r+1,shell?10:4,0,8)
  metal.tube(STEEL,0,0,d*.5+(shell?5:2),r*.42,2,0,8)
  const pool=Array.from({length:8},()=>({age:1}))
  const mesh=metal.mesh(rig.group,'Łuski',false,pool.length)
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.frustumCulled=false
  const pose=new THREE.Object3D()
  let index=0
  return {
    eject(){
      const e=pool[index++%pool.length]
      e.age=shell&&rig.weapon.id!=='thunder'?-.18:-.018
      e.speed=1580+Math.random()*490
      e.lift=1220+Math.random()*370
      e.spin=18+Math.random()*18
    },
    update(dt){
      mesh.count=0
      for(const e of pool){
        if(e.age>.36)continue
        const t=e.age+=dt
        if(t<0||t>.36)continue
        pose.position.set(45+e.speed*t,22+e.lift*t-6100*t*t,-96+420*t)
        pose.rotation.set(e.spin*t,18*t,.4+22*t)
        pose.updateMatrix()
        mesh.setMatrixAt(mesh.count++,pose.matrix)
      }
      mesh.visible=mesh.count>0
      if(mesh.visible)mesh.instanceMatrix.needsUpdate=true
    }
  }
}

// Stagger the magazine, hand and bolt. Insertion lands on the game's
// .72 cue; revolvers instead swing the cylinder out to the support hand.
function handleWeapon(rig, reload, shot, recoil) {
  const {id, weapon, slide, magazine, support, arm, armAxis, cylinder, lights, palm}=rig
  const smooth=THREE.MathUtils.smoothstep
  const reach=smooth(reload,.04,.25)-smooth(reload,.725,.947)
  const drop=smooth(reload,.235,.425)-smooth(reload,.545,.72)
  const rack=smooth(reload,.73,.81)-smooth(reload,.82,.89)
  const swing=Math.sin(reach*Math.PI)
  const drum=weapon.drum||id==='minigun'||(!rig.small&&rig.mods.mag>=2)
  const pump=id==='shotgun'&&weapon.id!=='thunder'&&weapon.id!=='mortar'
  const cycle=Math.sin(Math.PI*THREE.MathUtils.clamp((shot-.105)/.386,0,1))
  const stroke=pump?cycle*76:0
  if (slide) {
    const bolt=weapon.id==='harpoon'?-74*recoil:weapon.id==='mortar'?91*recoil:recoil*(rig.small?34:49)
    slide.position.z=(pump?stroke:bolt)+rack*(pump?72:31)
    if(weapon.id==='mortar'){
      if(rig.barrelKit)rig.barrelKit.position.z=slide.position.z
      rig.flash.position.z=rig.front+slide.position.z
    }
  }
  if (id==='revolver') {
    magazine.position.y=0
    cylinder.position.x=-reach*105
    support.position.set((-139-palm.x)*reach-63*drop-40*swing,
      (8-palm.y)*reach-81*drop,(-77-palm.z)*reach+75*drop)
  } else {
    const travel=drum?239:rig.small?154:198
    const side=drum?63:25
    magazine.position.set(-drop*side,-drop*travel,drop*28)
    magazine.rotation.x=drop*.1
    const targetX=drum?-113:rig.small?-46:-61
    const targetY=drum?-185:rig.small?-178:-154
    const targetZ=rig.small?15:-157
    support.position.set((targetX-palm.x)*reach-60*swing-side*drop,
      (targetY-palm.y)*reach-travel*drop-48*swing,
      (targetZ-palm.z)*reach+drop*28+(rig.grip?0:stroke)*(1-reach))
  }
  // The elbow belongs to the player. A gun-local joint would rotate up
  // through the image when the magazine well swings out during a reload.
  // Convert the camera-space joint to millimetres in the receiver frame.
  rig.elbow.set(-.155-.042*reach, -.426-.063*drop, -.19-.055*reach)
    .sub(rig.group.position)
    .applyQuaternion(rig.inversePose.copy(rig.group.quaternion).invert())
    .divideScalar(rig.group.scale.x)
  arm.position.copy(rig.wrist).add(support.position)
  armAxis.subVectors(rig.elbow,arm.position)
  arm.scale.z=armAxis.length()/500
  arm.quaternion.setFromUnitVectors(Z,armAxis.normalize())
  if(lights&&rig.energy) {
    const recuperate=weapon.id==='vortex'?.72:weapon.id==='tesla'?.28:
      weapon.id==='judgement'?.95:weapon.id==='seraph'?.27:weapon.id==='quasar'?.42:0
    const fade=recuperate?.73*(1-smooth(shot,.06,recuperate)):0
    const charge=1-.76*drop+2.6*recoil-fade*(1-drop)
    lights.material.color.setRGB(charge,charge,charge)
  }
}

function removeModel(group) {
  group.removeFromParent()
  group.traverse(object => {
    if (object.isMesh) {
      if (object.isInstancedMesh) object.dispose()
      object.geometry.dispose()
      object.material.dispose()
    }
  })
}

export const SLASH_HIT=.205
export const SLASH_DURATION=.56

// Model the blade, glove and wrist in the same units as the firearms.
// The trail samples the edge's previous poses, including on slow frames.
function makeKnife(scene,gloves){
  const {hide:LEATHER,white:HIDE,ink:SEAM}=gloves
  const group=new THREE.Group(), hand=new THREE.Group()
  group.name='Cios nożem'
  hand.scale.setScalar(.001)
  group.add(hand)
  scene.add(group)
  const blade=batch(), light=batch(), sleeve=batch()
  const {box,extrude}=blade
  const brass=0xffa126
  box(DARK,0,-8,0,45,177,39,7)
  box(STEEL,0,-90,0,52,21,48,6)
  box(brass,0,-83,0,52,6,47)
  box(STEEL,0,80,0,106,23,56,6)
  box(brass,-29,84,0,56,11,58,3)
  // Reinforced spine, two bevels and a luminous strip along the cutting edge.
  extrude(0x60809e,0,0,0,18,[[-35,91],[31,91],[31,278],[-12,365],[-35,289]])
  extrude(0xbde9ff,0,0,10,3,[[-35,99],[-14,114],[-12,363],[-35,289]])
  extrude(0x284363,0,0,10,3,[[-5,108],[31,97],[31,278],[-9,348]])
  extrude(0xabc8e2,0,0,12,2,[[-9,348],[13,269],[31,245],[31,278]])
  light.extrude(0xe5ffff,0,0,13,2,[[-36,97],[-31,101],[-31,287],[-12,365],[-36,289]])
  light.box(0x51f9ff,6,188,14,7,128,3,2)
  for(let i=0;i<4;i++)box(DARK,29,116+i*20,0,12,12,23,2)
  for(const x of [-36,36])blade.tube(EDGE,x,80,30,6,5)
  box(SEAM,26,-5,-9,93,135,90,14)
  for(let i=0;i<4;i++){
    box(i===0?SKIN:HIDE,0,42-30*i,18,85,29,46,9)
    box(LEATHER,27,42-30*i,37,35,27,19,6)
  }
  blade.segment(SKIN,[46,42,38],[1,17,48],34,28,6)
  blade.mesh(hand,'Nóż szturmowy')
  light.mesh(hand,'Ostrze',true)
  sleeve.box(SKIN,0,0,0,107,111,1000,18)
  sleeve.box(LEATHER,0,0,-386,119,124,224,16)
  sleeve.box(HIDE,0,0,-308,126,133,44,14)
  sleeve.box(SEAM,0,0,353,127,129,294,16)
  const arm=sleeve.mesh(group,'Przedramię')
  const wrist=new THREE.Vector3(),elbow=new THREE.Vector3(.32,-.38,-.04),v=new THREE.Vector3()
  const steps=16, trails=new THREE.Group()
  group.add(trails)
  function ribbon(color,opacity){
    const geo=new THREE.BufferGeometry(),indices=[]
    geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array((steps+1)*6),3).setUsage(THREE.DynamicDrawUsage))
    for(let i=0;i<steps*2;i+=2)indices.push(i,i+1,i+2,i+1,i+3,i+2)
    geo.setIndex(indices)
    const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color,opacity,transparent:true,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}))
    m.frustumCulled=false
    trails.add(m)
    return geo.attributes.position
  }
  const streak=ribbon(0x31dcff,.26),edge=ribbon(0xdbffff,.85)
  const smooth=THREE.MathUtils.smoothstep
  function pose(t,aspect){
    const arc=smooth(t,.122,.288),lift=smooth(t,0,.122)-smooth(t,.31,SLASH_DURATION)
    const thrust=Math.sin(arc*Math.PI),narrow=Math.max(0,1-aspect)
    hand.position.set((-.32+.64*arc)*(1-narrow*.54)+.19*(1-lift),
      -.09-.17*arc-.52*(1-lift),-.39-thrust*.18-.18*narrow)
    hand.rotation.set(-.48-.23*arc,.38-.76*arc,1.08-2.16*arc,'ZXY')
  }
  function update(t,aspect){
    group.visible=t>0
    if(!group.visible)return
    const tail=Math.max(.12,t-.085),head=Math.min(.30,t)
    const visible=tail<head
    if(visible){
      for(let i=0;i<=steps;i++){
        const k=i/steps
        pose(tail+(head-tail)*k,aspect)
        const width=Math.sin(k*Math.PI)**.7
        const point=(attr,index,y)=>{
          v.set(-.012,y,0).applyQuaternion(hand.quaternion).add(hand.position)
          attr.setXYZ(index,v.x,v.y,v.z)
        }
        point(streak,i*2,.358-width*.105)
        point(streak,i*2+1,.358)
        point(edge,i*2,.358-width*.014)
        point(edge,i*2+1,.358)
      }
      streak.needsUpdate=edge.needsUpdate=true
    }
    trails.visible=visible
    pose(t,aspect)
    wrist.set(.04,-.016,-.01).applyQuaternion(hand.quaternion).add(hand.position)
    arm.position.lerpVectors(wrist,elbow,.5)
    arm.scale.set(.001,.001,wrist.distanceTo(elbow)*.001)
    arm.quaternion.setFromUnitVectors(Z,v.subVectors(elbow,wrist).normalize())
  }
  return {group,update}
}

export function createViewmodel(scene) {
  let rig, knife, time = 0, walk = 0, run = 0, stride = 0, shot = 1, draw = 1, spin = 0
  function dispose() {
    if (rig) removeModel(rig.group)
    if (knife) removeModel(knife.group)
    knife=null
    rig = null
  }
  function equip(id, rarity = 0, mods = {}, classId) {
    const previous=rig?.weapon.id===id?rig.mods:null
    dispose()
    rig = buildGun(id, rarity, mods)
    applyFinish(rig.group,equippedSkin(id))
    rig.gloves=classArmor(classId)??defaultGloves
    if(previous) {
      const added=Object.keys(rig.mods).filter(key=>rig.mods[key]>previous[key])
      if(added.length)rig.install={keys:new Set(added),age:0}
    }
    addArms(rig)
    addFlash(rig)
    if(rig.weapon.evolved)rig.aura=evolutionAura(rig,true)
    rig.ejector=makeEjector(rig)
    draw = 0
    shot = 1
    spin = 0
    scene.add(rig.group)
    update(0, {})
  }
  function fire() {
    if (!rig) return
    shot = 0
    rig.flash.rotation.z = rig.weapon.id==='saw'?0:Math.random()*Math.PI
    rig.flash.visible = true
    rig.flash.material.opacity = 1
    rig.ejector?.eject()
    if (rig.id === 'revolver') rig.cylinder.rotation.z += Math.PI/3
    if (rig.weapon.id === 'shuriken') spin += Math.PI/8
  }
  function update(dt, { moving = false, sprinting = false, reload = 0, aim = 0, aspect = 16/9, slide:sliding = 0, crouch = 0, vertical = 0, slash = 0 } = {}) {
    if (!rig) return
    const { id, small, group, kick, eye, cylinder, flash, weapon } = rig
    shot += dt
    time += dt
    draw = Math.min(1, draw + dt*3.6)
    walk = THREE.MathUtils.damp(walk, moving ? 1 : 0, 13, dt)
    run = THREE.MathUtils.damp(run, sprinting && moving && !aim ? 1 : 0, 11, dt)
    stride += dt*(8+run*4-2*crouch)*walk
    const smooth=THREE.MathUtils.smoothstep
    const lift = smooth(reload,0,.235)-smooth(reload,.71,1), lower = (1-draw)**3
    const handling = small ? 1 : id==='minigun' ? .86 : rig.optical ? .92 : .95
    const hip = (1-aim)**handling
    const align = 4*hip*(1-hip)
    const mortar=weapon.id==='mortar'
    const recoil = shot>.65 ? 0 : Math.min(1, shot*52) * Math.exp(-Math.max(0, shot-.019) * (mortar?12:19))
    const settle = Math.sin(Math.PI*smooth(shot,mortar?.16:.087,mortar?.39:.242))*.095
    const pop = (recoil-settle) * kick * (1-aim*.77) * (1-.24*crouch)
    const sway = hip * (.007+run*.006) * (1-.45*crouch)
    const height = eye*.001
    // Frame the actual barrel tip in the lower right, including extended
    // barrels. The grip stays farther right, and only ADS aligns the sights.
    const narrow = Math.max(0,1-aspect)
    const depth = (small ? .49 : .47) + narrow*.34
    const reach = -rig.front*.001
    const halfWidth = Math.tan(Math.PI/6)*aspect // 60° hand lens
    const yaw = (small ? .115 : .047)*Math.min(aspect,1)
    const pitch = small ? .046 : .019
    // Bring the well up and forward to keep the support hand visible.
    const raise = id==='revolver' ? 0 : small ? .092 : .053
    const x = (small ? .308 : .27)*halfWidth*(depth+reach) + reach*Math.sin(yaw)
    const y = Math.max(small ? .173 : .192,height+.075) + narrow*.142
    const weight = small ? .9 : weapon.drum||id==='minigun' ? 1.14 : 1
    const roll = id==='revolver' ? .39 : rig.energy ? .55 : .74
    group.position.set(
      x*hip + Math.sin(stride)*walk*sway + .006*align - lift*.006 - run*.008,
      -y*hip - height*(1-hip) + pop*.054 + Math.sin(time*2.35)*.0019*hip+Math.cos(stride*2)*walk*sway*.58
        - lower*.33 + lift*raise - run*.045 - .009*align,
      -depth*hip - ((small ? .422 : .388) + narrow*.15)*(1-hip) + pop*.245 - (.049+raise)*lift,
    )
    group.rotation.set(
      pitch*hip + pop*(1-.29*hip) + lift*(.081-1.08*raise) - lower*.54 - run*.084,
      yaw*hip + (.043*run + lift*.059)*Math.min(1,aspect) - pop*.045 + Math.cos(stride)*sway*walk,
      -.029*hip + pop*.125 - lift*roll - run*.16 + Math.sin(stride)*walk*sway*1.6 - .085*align*weight,
      'YXZ',
    )
    // Brace the grip nearer the shoulder without moving the ADS sight line.
    const brace=crouch*hip*(1-sliding)
    group.rotation.z+=.055*brace-sliding*.27*hip
    group.position.x-=.026*brace*Math.min(1,aspect)
    group.position.y+=.018*brace-(sliding*.024+vertical*.0017)*hip
    if(slash&&!knife)knife=makeKnife(scene,rig.gloves)
    if(knife)knife.update(slash,aspect)
    const tuck=THREE.MathUtils.smoothstep(slash,0,.09)-THREE.MathUtils.smoothstep(slash,.402,SLASH_DURATION)
    group.visible=tuck<1
    group.position.y-=tuck*.5
    group.rotation.x-=tuck*.7
    handleWeapon(rig,reload,shot,recoil)
    rig.aura?.(time,aim,shot)
    // Seat all upgrades picked in this reward screen together. Aiming or
    // firing immediately finishes the cosmetic motion without blocking input.
    if(rig.install){
      const install=rig.install
      install.age+=dt
      const gap=aim||reload||shot<1?0:1-smooth(install.age,.10,.41)
      if(install.keys.has('scope'))rig.scopeKit.position.y=gap*119
      if(install.keys.has('grip'))rig.gripKit.position.y=-gap*137
      if(install.keys.has('mag'))rig.magazine.position.y-=gap*116
      if(install.keys.has('barrel'))rig.barrelKit.position.z=(weapon.id==='mortar'?rig.slide.position.z:0)-gap*144
      if(!gap)rig.install=null
    }
    rig.ejector?.update(dt)
    if (id === 'minigun') {
      spin = THREE.MathUtils.damp(spin, shot < .11 ? 27 : 0, 8, dt)
      cylinder.rotation.z += spin * dt
      if(rig.barrelKit)rig.barrelKit.rotation.z=cylinder.rotation.z
    } else if (weapon.id === 'nova' && weapon.evolved) {
      cylinder.rotation.z+=dt*(.85+8*(1-smooth(shot,0,.33)))
    } else if (weapon.id === 'shuriken') {
      cylinder.rotation.z = spin - (1 - smooth(shot,0,.13)) * Math.PI/8
    } else if (weapon.id === 'seraph'||weapon.id === 'judgement') {
      const pulse=1-smooth(shot,.03,weapon.interval*.85)
      cylinder.rotation.z+=dt*(weapon.id==='seraph'?1:-1)*(.78+13*pulse)
      cylinder.position.z=43*pulse
    } else if (weapon.id === 'tesla') {
      cylinder.rotation.z+=dt*(2+29*(1-smooth(shot,0,.28)))
    } else if (weapon.id === 'vortex') {
      cylinder.rotation.z-=dt*(1.15+13*(1-smooth(shot,.12,.76)))
      const aperture=1-.24*Math.sin(Math.PI*smooth(shot,0,.76))
      cylinder.scale.set(aperture,aperture,1)
    } else if (weapon.id === 'saw') {
      spin+=dt*(4+38*(1-smooth(shot,.09,.48)))
      const feed=smooth(shot,.17,.48)
      spinDisc(cylinder,spin,116*(1-feed))
      cylinder.visible=shot>.17
    }
    turnRelic(weapon.id,cylinder,dt,shot)
    flash.visible = shot < (mortar?.092:.059)
    if (flash.visible) {
      if(mortar){
        const t=shot/.092
        flash.scale.setScalar((.71+.73*t)*(1-.33*aim))
        flash.material.opacity=(1-t)**2*(.68-.36*aim)
      }else{
        flash.scale.setScalar((1-shot*9)*(1+kick*2)*(weapon.id==='echo'?.15:.62-.22*aim))
        flash.material.opacity = (1-shot*16)*(.5-.28*aim)
      }
    }
  }
  // The hands are rendered with their own lens. Match the projected muzzle
  // to the world camera before drawing a tracer, also when aiming or sliding.
  function muzzle(out,camera,handsCamera){
    rig.flash.getWorldPosition(out)
    const ratio=camera.projectionMatrix.elements[5]/handsCamera.projectionMatrix.elements[5]
    out.x/=ratio
    out.y/=ratio
    return camera.localToWorld(out)
  }
  return { equip, fire, muzzle, update, dispose }
}
