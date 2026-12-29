import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const {PI, sin, cos} = Math
const sides = [-1, 1]
const light = Symbol('inlay')
const gold = 0xffbb4a, brass = 0xbe7331, ink = 0x222137, ivory = 0xffe6bc
export const center = 2

// Each path runs from the sill to the crown. Mirror it to get the outline
// shared by the stone, the emissive trim and the moving surface.
function arch(...points) {
  return [...points, ...points.slice(1, -1).reverse().map(([x,y])=>[-x,y])]
}
function oval(n) {
  return Array.from({length:n}, (_,i)=>{
    const a = i * 2 * PI / n
    return [1.54 * sin(a), center - 1.74 * cos(a)]
  })
}
const square = arch([0,.26],[1.49,.26],[1.49,3.72],[0,3.72])
const clipped = arch([0,.26],[.94,.26],[1.53,.84],[1.53,3.09],[.94,3.74],[0,3.74])
const point = arch([0,.26],[1.4,.26],[1.4,2.14],[1.28,2.84],[.99,3.33],[0,4.14])

// Aperture, masonry, edging, energy, outer glow, builder
const frames = {
  market: [arch([0,.26],[1.33,.26],[1.33,1.65],[1.49,2.08],[1.49,2.58],[1.26,3.08],[.86,3.47],[0,3.95]),
    0x155368,gold,0x13ffe0,0x1772f6,bazaar],
  jungle: [arch([0,.26],[1.47,.26],[1.47,2.8],[.54,3.72],[0,3.72]),
    0x37534c,0xaec785,0x8eff59,0x04c690,serpent],
  crater: [oval(12),0x433545,0xa35136,0xff8627,0xf81437,caldera],
  harbor: [oval(24),0x1d485f,0xe19140,0x5ffbff,0x147cff,helm],
  alpine: [oval(8),0x4a73b5,0xc0f4ff,0xd3ffff,0x3584ff,glacier],
  sakura: [square,0x982c29,0x301f35,0xff94d8,0xe13392,torii],
  neon: [clipped,0x202442,0x67679c,0x48f8ff,0xec2dff,circuit],
  desert: [arch([0,.26],[1.53,.26],[1.24,3.74],[0,3.74]),
    0x193d58,gold,0xffdc64,0xff7b21,solar],
  fungus: [arch([0,.26],[1.36,.26],[1.56,1.38],[1.48,2.55],[1.22,3.18],[.77,3.57],[0,3.78]),
    0x403353,0x31a694,0x87ffcc,0x9d37fd,grove],
  void: [point,0x2a203b,0xb87257,0xff3f88,0x8a30fe,abyss],
}

export function buildFrame(root,theme) {
  const [outline,stone,trim,hue,glow,decorate] = frames[theme]
  const solids = [], lights = []
  function add(shape,color,x,y,z,angle=0) {
    if(shape.index)shape = shape.toNonIndexed()
    if(angle)shape.rotateZ(angle)
    shape.translate(x,y,z)
    if(color === light)lights.push(shape)
    else {
      const rgb = new Float32Array(shape.attributes.position.count * 3)
      const tint = new T.Color(color)
      for(let i=0;i<rgb.length;i+=3)tint.toArray(rgb,i)
      shape.setAttribute('color',new T.BufferAttribute(rgb,3))
      solids.push(shape)
    }
  }
  function block(c,x,y,z,w,h,d,a) {
    add(new T.BoxGeometry(w,h,d),c,x,y,z,a)
  }
  function cone(c,x,y,z,top,bottom,h,n=8,a) {
    const shape = new T.CylinderGeometry(top,bottom,h,n)
    if(n===4)shape.rotateY(PI/4)
    add(shape,c,x,y,z,a)
  }
  function disc(c,x,y,z,r,d,n=12) {
    add(new T.CylinderGeometry(r,r,d,n).rotateX(PI/2),c,x,y,z)
  }
  function jewel(c,x,y,z,w,h,d,a) {
    add(new T.OctahedronGeometry().scale(w/2,h/2,d/2),c,x,y,z,a)
  }
  function band(color,inner,outer,depth) {
    const path = s=>outline.map(([x,y])=>new T.Vector2(x*s,center+(y-center)*s))
    const shape = new T.Shape(path(outer))
    shape.holes.push(new T.Path(path(inner)))
    add(new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false}),color,0,0,-depth/2)
  }
  block(ink,0,.07,0,4.68,.14,2)
  block(trim,0,.16,0,4.53,.06,1.86)
  block(stone,0,.22,0,4.47,.07,1.8)
  band(stone,1.02,1.22,.58)
  band(trim,1.18,1.23,.65)
  band(trim,1.02,1.075,.68)
  band(light,.988,1.021,.46)
  decorate({block,cone,jewel,disc,stone,trim})
  // Two draw calls during combat regardless of the number of ornaments.
  function batch(parts,material) {
    const mesh = new T.Mesh(mergeGeometries(parts),material)
    root.add(mesh)
    for(const g of parts)g.dispose()
    return mesh
  }
  const frame = batch(solids,new T.MeshPhongMaterial({vertexColors:true,shininess:24,specular:0x3c2d27}))
  frame.castShadow = frame.receiveShadow = true
  const inlay = batch(lights,new T.MeshBasicMaterial({color:0x375361}))
  return {outline,hue:new T.Color(hue),glow:new T.Color(glow),inlay}
}

function bazaar({block,cone,jewel,disc,stone}) {
  for(const s of sides) {
    const x = s*1.83
    block(0xe4c28e,x,2,0,.62,3.75,.88)
    block(stone,x,2.03,.46,.39,2.72,.1)
    for(const y of [.48,3.44,3.89]) {
      block(brass,x,y,0,.8,.2,1.04)
      block(gold,x,y+.12,0,.89,.1,1.1)
    }
    for(let i=0;i<5;i++) {
      const y = 1.05+i*.46
      block(gold,x,y,.53,.26,.26,.08,PI/4)
      block(i%2?stone:light,x,y,.58,.15,.15,.04,PI/4)
    }
    cone(stone,x,4.13,0,.43,.36,.25)
    cone(stone,x,4.42,0,.07,.43,.37)
    jewel(gold,x,4.68,0,.2,.39,.2)
    // Suspended faceted lanterns
    block(brass,2.25*s,3.54,0,.75,.11,.14)
    cone(brass,2.48*s,3.25,0,.029,.029,.61)
    cone(gold,2.48*s,2.88,0,.04,.24,.25,6)
    cone(0xffcb78,2.48*s,2.57,0,.19,.19,.4,6)
    cone(brass,2.48*s,2.27,0,.25,.04,.25,6)
    for(const a of [-1,1])block(brass,2.48*s+a*.095,2.57,.16,.03,.43,.035)
  }
  for(const a of [0,PI/4])block(gold,0,4.26,.34,.64,.64,.15,a)
  disc(stone,0,4.26,.44,.32,.14,8)
  jewel(light,0,4.26,.54,.39,.52,.2)
}

function serpent({block,cone,jewel,stone,trim}) {
  const jade = 0x129d79
  for(const s of sides) {
    const x = s*1.88
    for(let i=0;i<5;i++) {
      const y = .52+.64*i
      block(i%2?stone:0x61735c,x,y,0,.81,.61,.92)
      block(trim,x,y,.48,.37,.37,.082,PI/4)
      block(jade,x,y,.54,.2,.2,.06,PI/4)
    }
    for(let i=0;i<3;i++) {
      const x = s*(1.55-i*.32), y = 3.18+i*.34
      block(stone,x,y,0,1.44,.38,1.12)
      block(i===1?trim:jade,x,y,.575,1.35,.17,.086)
      for(const k of sides)block(stone,x+k*.45,y,.63,.1,.18,.04)
    }
    for(let i=0;i<4;i++) {
      const a = .5+i*.32
      jewel(i%2?jade:0x98b849,s*(.63+sin(a)*.89),4.09+cos(a)*.87,0,.35,1.18,.25,-s*a)
    }
    for(let i=0;i<6;i++)jewel(i%2?0x517629:0x8cab33,s*(2.15+.09*sin(i)),3.53-i*.26,.56,.37,.51,.18,s*(i%2?.65:-.5))
    block(jade,s*.46,4.19,.47,.74,.72,.68)
    block(ink,s*.5,4.21,.83,.44,.23,.09,s*.23)
    block(light,s*.49,4.21,.89,.22,.11,.04,s*.23)
    cone(ivory,s*.43,3.71,.86,.12,0,.49,4)
  }
  block(trim,0,4.51,.38,1.85,.21,.69)
  block(stone,0,3.96,.81,1.19,.38,.45)
  for(const s of sides)block(ink,s*.19,3.98,1.06,.14,.12,.08)
  jewel(gold,0,4.56,.74,.46,.76,.18)
}

function caldera({block,cone,jewel,stone}) {
  for(const s of sides) {
    for(let i=0;i<4;i++) {
      const x = s*(1.61+i*.38), h = [1.32,2.32,3.16,1.81][i], z=.54-i*.13
      cone(i%2?stone:0x30293b,x,h/2,z,.24,.37,h,6)
      cone(light,x,h,z,.235,.25,.09,6)
      cone(0x5d4451,x,h+.19,z,.12,.25,.31,6)
      jewel(0xffaf35,x,h+.43,z,.21,.51,.19)
    }
  }
  for(let i=-5;i<=5;i++) {
    const a = i*PI/6
    const x = sin(a)*1.89, y = center+cos(a)*2.12
    block(ink,x,y,0,.52,.54,.93,-a)
    block(light,x,y,.48,.32,.1,.041,-a)
    if(Math.abs(i)<3) {
      jewel(0x412b38,sin(a)*2.32,center+cos(a)*2.61,0,.87,i%2?2:1.55,.94,-a)
      jewel(light,sin(a)*2.32,center+cos(a)*2.61,.39,.27,.87,.19,-a)
    }
  }
}

function helm({block,cone,disc,stone}) {
  const wood = 0x914233
  for(let i=-5;i<=5;i++) {
    const a = i*PI/6
    const x = sin(a)*1.74,y = center+cos(a)*1.94
    block(wood,x+sin(a)*.37,y+cos(a)*.37,0,.21,.95,.42,-a)
    cone(brass,x+sin(a)*.75,y+cos(a)*.75,0,.175,.11,.38,8,-a)
    block(ivory,x,y,0,.4,.42,.79,-a)
    disc(brass,x,y,.42,.134,.09,8)
    disc(light,x,y,.48,.068,.04,8)
  }
  for(const s of sides) {
    const x = s*2.15
    cone(wood,x,.92,.19,.25,.26,1.77)
    for(const y of [.33,.47,.61,1.57,1.71])cone(0xd0a36d,x,y,.19,.28,.28,.105)
    // Quartered life rings
    disc(ivory,x,1.14,.55,.49,.21,16)
    for(const a of [0,PI/2])block(0xda4933,x,1.14,.65,.22,.94,.13,a)
    disc(stone,x,1.14,.72,.27,.1,16)
    disc(light,x,1.14,.79,.099,.075,8)
  }
}

function glacier({block,cone,jewel,disc}) {
  for(const s of sides) {
    for(let i=0;i<5;i++) {
      const x = s*(1.42+.26*i), h = [1.12,2.41,3.61,2.03,1.08][i], z=.52-i*.21
      const blue = i%2?0x75b9f1:0x98ecff
      cone(blue,x,h/2,z,.21,.43,h,5)
      cone(0xe6fdff,x,h+.45,z,0,.21,.9,5)
      jewel(light,x,h*.55,z+.31,.11,.62*h,.12)
    }
    for(let i=0;i<5;i++) {
      const x = s*(.33+.31*i), y = 4.01-i*.17
      cone(0xa6eaff,x,y-.38,.35,.125,.003,.55+.3*sin(7*i),5)
      block(0xf4fcff,x,y,.09,.43,.34,.86,-s*.46)
    }
  }
  disc(0x4278b5,0,4.14,.42,.53,.11,6)
  for(let i=0;i<6;i++) {
    const a = PI*i/3
    block(0xcbf9ff,.43*sin(a),4.14+.43*cos(a),.54,.114,.77,.13,-a)
    for(const b of sides)block(0xcbf9ff,.56*sin(a+b*.21),4.14+.56*cos(a+b*.21),.55,.09,.34,.1,-a-b*.84)
  }
  jewel(light,0,4.14,.62,.56,.6,.36)
}

function torii({block,cone,disc,trim}) {
  const red = 0xd8392e
  block(red,0,3.8,0,5.51,.21,.76)
  block(red,0,4.32,0,4.88,.27,.87)
  block(trim,0,4.57,0,4.84,.26,1.08)
  block(gold,0,4.43,0,4.84,.058,1.095)
  for(const s of sides) {
    const x = 1.91*s
    cone(red,x,2.14,0,.24,.31,4.21,10)
    cone(trim,x,.45,0,.35,.41,.88)
    for(const y of [.89,3.62,4.13])cone(gold,x,y,0,.341,.341,.085)
    block(trim,2.77*s,4.69,0,.85,.25,1.08,s*.31)
    block(red,2.69*s,4.46,0,.69,.19,.87,s*.31)
    const lamp = s*2.46
    cone(trim,lamp,3.4,0,.025,.025,.75)
    for(const y of [2.4,3.17])cone(trim,lamp,y,0,.19,.19,.099)
    cone(0xf76056,lamp,2.78,0,.26,.26,.72,12)
    for(let i=0;i<5;i++)cone(0xff9a70,lamp,2.5+.142*i,0,.268,.268,.053,12)
    cone(gold,lamp,2.23,0,.04,.11,.32)
    block(0xc89751,.94*s,3.52,.47,1.94,.085,.081,s*.15)
    for(const x of [.48,1.31]) {
      block(ivory,s*x,3.32+x*.15,.49,.13,.24,.05,s*.57)
      block(ivory,s*(x+.04),3.12+x*.15,.49,.13,.24,.05,s*.57)
    }
  }
  block(gold,0,3.98,.49,.67,.95,.18)
  block(trim,0,3.98,.6,.56,.83,.08)
  for(let i=0;i<5;i++)disc(light,sin(i*PI*.4)*.14,3.98+cos(i*PI*.4)*.14,.66,.102,.06,8)
  disc(gold,0,3.98,.71,.084,.05)
}

function circuit({block,disc,stone,trim}) {
  for(const s of sides) {
    for(const y of [.78,3.28]) {
      block(stone,1.85*s,y,0,.81,.94,1.23,s*.28)
      block(trim,1.85*s,y,.64,.59,.78,.08,s*.28)
      for(let i=0;i<3;i++)block(ink,s*(1.71+i*.14),y,.7,.074,.47,.06,-s*.44)
    }
    block(ink,2.16*s,2,0,.69,2.05,.81)
    block(0xc436f8,2.48*s,2,.28,.16,1.76,.36)
    for(let i=0;i<4;i++)block(light,2.08*s,1.46+i*.34,.47,.45,.16,.19,-s*.48)
    block(stone,1.07*s,3.97,0,.5,1.29,1.09,-s*.67)
    block(light,1.07*s,3.97,.56,.2,1.13,.061,-s*.67)
    for(let i=0;i<3;i++)block(0xec49ff,s*(1.54+i*.28),4.13,0,.19,.71,.66,-s*.67)
  }
  disc(ink,0,4.04,0,.49,1.05,6)
  disc(light,0,4.04,.55,.35,.087,6)
  disc(ink,0,4.04,.61,.27,.08,6)
  disc(0xea36ff,0,4.04,.68,.14,.08,6)
}

function solar({block,cone,disc,stone}) {
  for(const s of sides) {
    const x = s*2.01
    cone(0xd59649,x,2,0,.49,.82,4,4)
    cone(gold,x,4.49,0,0,.52,1,4)
    block(stone,x,1.96,.565,.53,2.94,.13)
    for(let i=0;i<4;i++) {
      const y = .96+i*.64
      disc(i%2?light:gold,x,y+.14,.66,.126,.092,8)
      disc(stone,x,y+.14,.72,.063,.046,8)
      block(gold,x,y-.12,.66,.061,.32,.067)
      block(gold,x,y-.065,.66,.35,.067,.067)
    }
    for(const y of [.42,3.52,3.93])block(gold,x,y,0,1.26-y*.11,.14,1.25-y*.11)
  }
  block(stone,0,4,0,3.36,.45,1.01)
  block(gold,0,4.22,0,3.52,.13,1.17)
  for(const s of sides) {
    for(let i=0;i<6;i++) {
      const x = .47+.2*i
      block(i%2?0x19bbc2:0x3064b4,x*s,4.05+.19*i*.25,.62,.18,.4+.058*i,.17,-s*.42)
      block(gold,(x-.12)*s,3.88+.02*i,.62,.18,.09,.19,-s*.42)
    }
    block(gold,1.03*s,4.42,.64,1.68,.125,.23,.27*s)
  }
  disc(gold,0,4.25,.78,.5,.18,24)
  disc(0xdf532c,0,4.25,.89,.41,.12,24)
  disc(light,0,4.25,.96,.29,.06,24)
}

function grove({cone,jewel,stone}) {
  function cap(x,y,z,r,c) {
    cone(light,x,y,z,.98*r,.68*r,.19*r,12)
    cone(c,x,y+.25*r,z,.67*r,r,.4*r,12)
    cone(c,x,y+.55*r,z,.26*r,.67*r,.21*r,12)
    for(let i=0;i<9;i++) {
      const a = i*PI*2/9
      jewel(i%2?ivory:light,x+.74*r*sin(a),y+.38*r,z+.74*r*cos(a),.21*r,.23*r,.22*r)
    }
  }
  for(const s of sides) {
    const x = 1.91*s, height = s>0?3.28:3.88
    cone(stone,x,height/2,0,.23,.5,height,7)
    for(let i=0;i<7;i++) {
      const y = .61+i*.38
      jewel(0x39877f,x+.19*sin(i),y,.36,.33,.79,.19,-cos(i)*.67)
      jewel(light,x+.19*sin(i),y,.47,.13,.28,.084)
    }
    cap(x,height,0,.88,0x844ed5)
    for(let i=0;i<3;i++) {
      const r = .46-.058*i,x = s*(2.5-.48*i),y = 1.51-.41*i
      cone(0x95c6b7,x,y/2,.67,.12,.19,y,7)
      cap(x,y,.67,r,i%2?0xff5d9d:0x25baac)
    }
  }
  cap(-.14,4.02,0,1.37,0x944dc2)
  cap(.94,3.71,.38,.77,0xeb578f)
}

function abyss({block,cone,jewel,disc,stone,trim}) {
  for(const s of sides) {
    for(let i=0;i<3;i++) {
      const x = s*(1.81+i*.42), y = 3.17-i*.61
      cone(stone,x,y/2,0,.32,.44,y,5)
      cone(trim,x,y,0,.36,.32,.19,5)
      cone(ink,x+s*.23,y+.81,0,.001,.34,1.74,5,-s*.31)
      jewel(trim,x,y*.5,.405,.28,y*.76,.14)
      jewel(light,x,y*.5,.46,.17,y*.66,.13)
    }
    for(let i=0;i<4;i++) {
      const x = s*(1.68-i*.39),y = 3.08+i*.39
      block(trim,x,y,0,.34,.59,.89,s*.69)
      block(ink,x,y,.46,.14,.29,.05,s*.69)
      jewel(stone,x,y+.39,0,.46,1.18,.79,-s*.35)
    }
  }
  disc(trim,0,4.56,.31,.52,.33,8)
  jewel(ink,0,4.56,.6,1.94,1.14,.72)
  jewel(light,0,4.56,.86,1.35,.61,.32)
  jewel(ink,0,4.56,1.02,.29,.5,.11)
}
