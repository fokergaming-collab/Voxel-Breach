import * as THREE from 'three'
import {fieldGear,arenaGear} from './enemyGear.js'
import {guardianRig} from './guardianModels.js'
import {vanguardRig} from './vanguardModels.js'

const sides = [-1, 1]
const V3 = THREE.Vector3
const TAU = Math.PI * 2
const black = 0x101524, iron = 0x293449, edge = 0x536279, bone = 0xffedc4
const pale = 0xe6edf1, red = 0xde2a19, gold = 0xffac20, white = 0xfff8ea

// Bake the blocks of each articulated part into one indexed, vertex-coloured mesh.
// One geometry is shared by all instances of that enemy class.
function blocks(cube, pieces) {
  const { position, normal } = cube.attributes
  const positions = [], normals = [], colors = [], indices = []
  const q = new THREE.Quaternion(), v = new V3(), tint = new THREE.Color()
  for (const [color, x, y, z, w, h, d, rz = 0, rx = 0, ry = 0] of pieces) {
    const offset = positions.length / 3
    tint.setHex(color)
    q.setFromEuler(new THREE.Euler(rx, ry, rz))
    for (let i = 0; i < position.count; i++) {
      v.set(position.getX(i) * w, position.getY(i) * h, position.getZ(i) * d).applyQuaternion(q)
      positions.push(v.x + x, v.y + y, v.z + z)
      v.fromBufferAttribute(normal, i).applyQuaternion(q)
      normals.push(v.x, v.y, v.z)
      colors.push(tint.r, tint.g, tint.b)
    }
    for (const i of cube.index.array) indices.push(offset + i)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  g.userData.blocks=pieces
  g.setIndex(indices)
  g.computeBoundingSphere()
  return g
}

// The pulsing, exposed core is the common weak point. Each pair of
// appendages pivots around the centre of its own body.
function standardRig(part,rig,{baseKind:kind,shell:s,color:c}){
  const body=[], fins=[]
  const ivory=0xffefcf
  let beat=.12
  switch(kind){
    case 'fanLamp':
      body.push([s,0,.8,0,1.14,1.05,.78],[gold,0,1.36,0,1.34,.16,.96],
        [gold,0,.23,0,1.24,.15,.93],[c,0,.05,0,.45,.27,.39],[gold,0,1.6,0,.52,.33,.46,.785])
      for(let i=0;i<4;i++)fins.push([i%2?s:gold,.68+.13*i,.12*i,0,.19,.95-.1*i,.32,-.4])
      break
    case 'sunBloom':
      body.push([s,0,.8,0,.85,.85,.66,.785])
      for(let i=-2;i<=2;i++){
        const a=i*.66
        fins.push([s,.74*Math.cos(a),.74*Math.sin(a),0,.87,.34,.26,a],
          [c,.98*Math.cos(a),.98*Math.sin(a),.13,.37,.11,.08,a])
      }
      break
    case 'caldera':
      for(let i=0;i<4;i++)body.push([i%2?iron:s,0,.22+i*.28,0,.74+i*.19,.27,.87])
      for(let i=0;i<3;i++)fins.push([s,.51+i*.21,.48-i*.16,0,.19,.93,.52,-.22],
        [c,.61+i*.21,1-i*.16,0,.17,.27,.34,-.22])
      break
    case 'manta':
      body.push([s,0,.76,0,1.12,.54,1.3],[c,0,.67,-1.15,.11,.12,1.63,.0,.22])
      for(let i=0;i<5;i++)fins.push([s,.6+i*.24,0,-i*.17,.26,.29,1.34-i*.19],
        [c,.6+i*.24,.02,.66-i*.265,.26,.14,.08])
      beat=.39
      break
    case 'snowStar':
      body.push([s,0,.8,0,.96,.96,.78,.785])
      for(const a of [-1.04,0,1.04])fins.push([ivory,.82*Math.cos(a),.82*Math.sin(a),0,1.05,.14,.16,a],
        [c,1.05*Math.cos(a),1.05*Math.sin(a),0,.32,.32,.33,a+.785])
      break
    case 'paperCrane':
      body.push([ivory,0,.72,0,.87,.81,.82,.785],[ivory,0,1.24,.12,.19,.85,.22,.0,.3],
        [s,0,1.69,.27,.32,.23,.36],[gold,0,1.61,.62,.14,.12,.46])
      for(let i=0;i<4;i++)fins.push([i===3?s:ivory,.58+i*.29,.17+i*.19,-i*.14,.38,.16,1.17-i*.22,.57])
      beat=.34
      break
    case 'uplink':
      body.push([black,0,.8,0,.96,.97,.74],[s,0,.8,0,1.12,.33,.84])
      for(const k of sides)fins.push([c,.83,k*.68,0,.64,.12,.26],[s,1.1,k*.45,0,.14,.5,.26])
      fins.push([c,.82,0,0,.12,.68,.14])
      break
    case 'scarab':
      body.push([gold,0,.8,0,.91,1.43,.57],[c,0,1.63,0,.52,.52,.21,.785])
      for(let i=0;i<5;i++)fins.push([i%2?s:gold,.83+i*.1,-.38+i*.2,0,.77+i*.19,.18,.27,.19])
      break
    case 'bellCap':
      body.push([ivory,0,.67,0,.67,1.21,.67],[s,0,1.29,0,2.1,.36,1.21],
        [s,0,1.57,0,1.39,.26,1],[ivory,0,1.73,0,.52,.12,.54])
      for(let i=0;i<3;i++)fins.push([c,.47+i*.22,-.03+i*.1,0,.13,1.06-i*.2,.14],
        [ivory,.47+i*.22,.52,.61,.12,.17,.08])
      break
    case 'rift':
      body.push([black,0,.8,0,.96,.96,.76,.785])
      for(let i=-3;i<=3;i++)fins.push([i%2?s:c,1.1-.06*i*i,i*.32,0,.24,.31,.25,-i*.32])
      break
  }
  part('standard',body)
  const wings=sides.map(side=>part('fin'+side,fins.map(([color,x,y,z,w,h,d,a=0])=>
    [color,side*x,y,z,w,h,d,side*a]),0,.8,0))
  rig.weak=part('core',[[black,0,0,0,.62,.62,.21,.785],[c,0,0,.13,.46,.46,.13,.785],
    [white,0,0,.21,.21,.21,.07,.785]],0,.8,kind==='manta'?.71:.47)
  rig.glowZ=.29
  rig.pose=(idle,charge,recoil,t)=>{
    wings.forEach((wing,i)=>wing.rotation.z=sides[i]*(beat*Math.sin(t)+charge*.26-recoil*.15))
    rig.weak.scale.setScalar(1+charge*.19+idle*.04)
  }
}

function droneRig(part, rig) {
  part('hull', [
    [black,0,.49,0,1.02,.52,.79],
    [red,0,.81,-.02,.85,.21,.76],
    [iron,0,.35,-.42,.77,.39,.39],
    [red,0,.19,0,.73,.19,.61],
    [black,0,.05,.04,.32,.13,.32],
    [gold,0,.84,.38,.26,.11,.08],
    ...sides.flatMap(s => [
      [iron,s*.76,.54,-.06,.68,.18,.26],
      [red,s*.91,.42,-.08,.32,.26,.42],
      [black,s*.91,.27,-.08,.23,.13,.28],
      [gold,s*.91,.21,-.08,.17,.08,.23],
      [red,s*.48,.6,.16,.17,.41,.62],
      [edge,s*.4,.26,.31,.16,.16,.32],
      [black,s*.4,.26,.55,.13,.13,.21],
      [red,s*.45,.68,-.46,.11,.59,.22,-s*.44,-.46],
    ]),
  ])
  for (const s of sides) {
    rig.rotors.push(part('prop', [
      [black,0,0,0,.82,.057,.105], [black,0,0,0,.105,.057,.82],
      [red,0,0,0,.19,.16,.19],
    ], s*.91,.68,-.08))
  }
  rig.weak = part('lens', [
    [edge,0,0,0,.56,.47,.16],
    [black,0,0,.1,.45,.37,.09],
    [red,0,0,.16,.33,.31,.08],
    [gold,0,0,.21,.24,.21,.04],
    [white,0,0,.24,.14,.12,.02],
  ], 0,.51,.38)
  rig.glowZ = .28
}

// Two rocking bogies carry four skittering feet. Each claw and the eye can
// move independently without doubling the draw calls of a ground troop.
function crabRig(part,rig,{shell,color:c,trim}) {
  const body=[
    [black,0,.7,-.06,.9,.5,.92],
    [iron,0,1.04,-.07,1.16,.52,1.01],
    [shell,0,1.35,-.12,.96,.28,.96],
    [trim,0,1.5,-.22,.7,.08,.54],
    [black,0,.86,.46,.54,.2,.17],
  ]
  for(const s of sides){
    body.push([shell,s*.53,1.14,0,.23,.47,.86,-s*.19],
      [trim,s*.54,1.16,.44,.17,.17,.1,s*.32],
      [c,s*.17,.89,.55,.09,.16,.08])
    const legs=[]
    for(const z of [-.35,.35])legs.push(
      [iron,s*.2,.04,z,.53,.2,.25,s*.4],
      [shell,s*.45,-.14,z,.22,.71,.25,s*.24],
      [black,s*.53,-.51,z,.18,.27,.25,s*.21],
      [trim,s*.55,-.61,z,.21,.11,.29,s*.21])
    rig.legs.push(part('strut'+s,legs,s*.4,.695,0))
    rig.arms.push(part('pincer'+s,[
      [black,s*.06,-.12,.2,.21,.26,.61],
      [shell,s*.07,-.04,.46,.36,.38,.48],
      [trim,s*.07,.117,.49,.39,.09,.34],
      [iron,s*.19,-.02,.83,.16,.25,.51,0,0,-s*.23],
      [c,s*.12,-.02,1.11,.115,.15,.13,0,0,-s*.31],
      [shell,-s*.08,-.09,.77,.13,.21,.3,0,0,s*.27],
    ],s*.58,.86,.11))
  }
  part('body',body)
  rig.weak=part('eye',[
    [black,0,0,0,.79,.42,.18],
    [shell,0,0,.108,.54,.34,.11],
    [c,0,0,.19,.39,.25,.08],
    [white,0,0,.244,.21,.1,.049],
  ],0,1.15,.455)
  rig.glowZ=.29
}

function idolRig(part,rig,{shell,color:c,trim}) {
  const orbit=[]
  for(let i=0;i<4;i++){
    const a=TAU*i/4
    const block=(paint,r,w,h,z,d)=>orbit.push([paint,-Math.sin(a)*r,Math.cos(a)*r,z,w,h,d,a])
    block(black,.75,.66,.19,-.18,.27)
    block(shell,.82,.39,.3,-.08,.24)
    block(c,.87,.23,.22,.055,.07)
    block(trim,1.01,.12,.19,-.08,.15)
  }
  rig.rotors.push(part('orbit',orbit,0,.8,0))
  part('hull',[
    [iron,0,.8,0,.84,.84,.68,Math.PI/4],
    [shell,0,.8,.24,.68,.68,.32,Math.PI/4],
    [c,0,.8,.28,.92,.16,.24],
    [black,0,.8,.37,.69,.69,.18],
    [trim,0,.8,.48,.54,.54,.08,Math.PI/4],
  ])
  rig.weak=part('crystal',[
    [black,0,0,0,.39,.39,.14,Math.PI/4],
    [c,0,0,.095,.33,.33,.11,Math.PI/4],
    [white,0,0,.17,.11,.29,.052],
  ],0,.8,.53)
  rig.glowZ=.24
}

function machineRig(part, rig, boss) {
  const shell = boss ? 0x485671 : pale
  const plate = boss ? red : 0xe43b20
  const body = [
    [black,0,.98,0,.51,.48,.43],
    [iron,0,1.37,0,.92,.6,.58],
    [shell,0,1.42,.19,.88,.44,.38],
    [iron,0,1.39,.38,.53,.27,.12],
    [black,0,1.4,.455,.36,.19,.06],
    [gold,0,1.4,.49,.21,.09,.04],
    [edge,0,.87,.02,.72,.24,.51],
    [black,0,.85,.28,.24,.17,.06],
    [black,0,1.41,-.36,.63,.74,.3],
  ]
  for (const s of sides) {
    body.push([plate,s*.366,1.54,.37,.15,.25,.13,-s*.19])
    if (boss) {
      body.push([black,s*.58,1.88,-.25,.44,.5,.5], [red,s*.58,2.14,-.25,.48,.08,.54])
      for (const a of sides) for (const b of sides) body.push(
        [iron,s*.58+a*.1,1.88+b*.1,.01,.17,.17,.11],
        [gold,s*.58+a*.1,1.88+b*.1,.08,.09,.09,.05])
    }
    const leg = [
      [black,0,-.28,0,.24,.51,.29],
      [iron,0,-.6,0,.34,.45,.41],
      [shell,0,-.5,.16,.29,.26,.17],
      [plate,0,-.38,.22,.21,.09,.08],
      [black,0,-.78,.07,.37,.17,.61],
      [edge,0,-.7,.26,.34,.12,.22],
    ]
    rig.legs.push(part('leg',leg,s*.222,.88,0))
    const cannon = boss || s < 0
    const arm = [
      [black,0,-.29,0,.25,.59,.31],
      [plate,0,-.04,0,.44,.43,.58],
      [boss ? iron : shell,0,.17,0,.47,.1,.59],
      [white,0,.02,.298,.23,.06,.02],
      [iron,0,-.5,.19,.38,.35,.64],
      [edge,0,-.49,.44,.4,.36,.12],
    ]
    if (cannon) {
      arm.push([black,0,-.5,.58,.32,.32,.3])
      if (boss) {
        for (const a of sides) for (const b of sides) arm.push(
          [iron,a*.092,-.5+b*.092,.8,.142,.142,.4],
          [gold,a*.092,-.5+b*.092,1.01,.082,.082,.04])
      } else {
        arm.push([red,0,-.5,.74,.24,.24,.065], [gold,0,-.5,.78,.13,.13,.05])
      }
    } else arm.push([black,0,-.51,.59,.26,.29,.18])
    rig.arms.push(part('arm'+s,arm,s*(boss ? .71 : .63),1.52,0))
  }
  part('body',body)
  rig.weak = part('helmet', [
    [black,0,0,0,.63,.47,.52],
    [shell,0,.19,-.02,.69,.19,.61],
    [plate,0,.24,.06,.15,.14,.51],
    [iron,0,-.17,.23,.45,.17,.19],
    [red,0,.013,.277,.57,.17,.085],
    [gold,0,.013,.33,.42,.072,.036],
    [white,0,.013,.355,.18,.055,.022],
    ...sides.map(s=>[edge,s*.326,-.04,-.03,.095,.25,.34]),
  ], 0,1.94,.035)
  rig.glowZ = .39
}

function beastRig(part, rig, boss) {
  const hide = boss ? 0x13314b : 0x772053
  const back = boss ? 0x074f6d : 0xb7235c
  const fang = boss ? 0x91f4ff : bone
  const jewel = boss ? 0x00d3df : 0xff3571
  const body = [
    [hide,0,.84,-.07,.75,.66,.63,0,.16],
    [black,0,1.14,-.12,1.06,.52,.85,0,.2],
    [back,0,1.45,-.18,.81,.29,.75,0,.2],
    [black,0,.99,-.67,.43,.31,.56,0,-.2],
    [hide,0,1.05,-1,.21,.19,.35,0,.5],
  ]
  for (const s of sides) {
    for (let i = 0; i < 3; i++) body.push(
      [jewel,s*.21,1.59-i*.12,-.15-i*.24,.13,.29,.17,-s*.25,-.48],
      [back,s*.21,.98-i*.12,.29,.34,.085,.12,-s*.26])
    rig.legs.push(part('leg', [
      [back,0,-.2,-.12,.42,.54,.48,0,.43],
      [hide,0,-.46,-.08,.28,.41,.28,0,-.5],
      [black,0,-.62,.04,.37,.2,.53],
      ...sides.map(a => [fang,a*.09,-.65,.32,.107,.099,.2]),
    ],s*.285,.73,-.08))
    const arm = [
      [back,0,-.11,0,.41,.49,.48],
      [hide,0,-.36,.15,.33,.45,.39,0,-.49],
      [black,0,-.56,.36,.41,.44,.45,0,-.4],
      [jewel,0,-.44,.55,.31,.09,.1],
      [hide,0,-.73,.54,.45,.22,.36],
      [fang,s*.09,.114,-.14,.12,.39,.15,-s*.57,-.32],
    ]
    for (let i=-1;i<=1;i++) arm.push([fang,.14*i,-.88,.73,.089,.37,.124,.062*i,-.52])
    if (boss) for (let i=0;i<3;i++) arm.push([jewel,s*.19,-i*.17,-.16+i*.18,.12,.43,.13,-s*.8,-.4])
    rig.arms.push(part('claws'+s, arm,s*.61,1.26,.04))
  }
  part('body',body)
  rig.weak = part('jaws', [
    [hide,0,.015,0,.79,.53,.67],
    [black,0,-.15,.27,.69,.29,.32],
    [back,0,-.33,.24,.6,.13,.39],
    [black,0,-.045,.4,.38,.15,.14],
    ...sides.flatMap(s => [
      [black,s*.201,.094,.34,.33,.181,.07,s*.19],
      [jewel,s*.201,.085,.38,.24,.107,.07,s*.19],
      [white,s*.18,.085,.422,.09,.079,.03,s*.19],
      [fang,s*.237,-.177,.422,.106,.195,.09,-s*.18],
      [fang,s*.094,-.134,.433,.076,.085,.085],
      [back,s*.355,.24,-.05,.19,.255,.24,-s*.42,-.4],
      [fang,s*.451,.414,-.13,.124,boss ? .61 : .32,.14,-s*.46,-.26],
    ]),
  ],0,1.315,.438)
  rig.glowZ = .45
}

function seraphRig(part, rig) {
  const violet = 0x8430ca
  const ring = []
  for (let i=0;i<12;i++) {
    const a=TAU*i/12
    const arm=(c,r,w,h,z,d) => ring.push([c,-Math.sin(a)*r,Math.cos(a)*r,z,w,h,d,a])
    arm(iron,1.78,.84,.36,-.17,.4)
    arm(gold,1.77,.68,.11,.061,.08)
    arm(violet,1.53,.39,.23,-.12,.31)
    if (i%2===0) {
      arm(black,2.02,.49,.58,-.16,.52)
      arm(pale,2.16,.25,.46,-.13,.58)
      arm(violet,2.39,.11,.25,-.12,.33)
    }
  }
  rig.rotors.push(part('halo',ring,0,2.35,0))
  part('hull', [
    [black,0,2.35,0,1.79,1.79,1.16,Math.PI/4],
    [iron,0,2.35,.03,1.88,1.88,1.29],
    [violet,0,2.35,.62,1.54,1.54,.29,Math.PI/4],
    ...sides.flatMap(s => [
      [gold,s*1.04,2.35,.09,.25,.86,1.1],
      [pale,s*.82,2.35,.73,.33,.85,.3],
      [gold,0,2.35+s*.89,.71,.63,.2,.22],
    ]),
  ])
  rig.weak = part('lens',[
    [black,0,0,0,1.22,1.22,.31],
    [violet,0,0,.12,.77,.77,.31,Math.PI/4],
    [0xfa77ff,0,0,.25,.34,.71,.15],
    [white,0,0,.34,.17,.49,.09],
  ],0,2.35,.79)
  rig.glowZ=.44
}

// The crown and other fixed details are baked into the torso. Each boss
// also has two moving assemblies specified in the same model coordinates.
function insignia({kind,color:c,shell}) {
  const fixed=[], mobile=[]
  for (const s of sides) {
    let pivot
    const mount=(x,y,z)=>{
      pivot=new V3(s*x,y,z)
      mobile.push({pivot,side:s,pieces:[]})
    }
    const pair=(color,x,y,z,w,h,d,tilt=0,rx=0)=>{
      if(pivot)mobile.at(-1).pieces.push([color,s*x-pivot.x,y-pivot.y,z-pivot.z,w,h,d,s*tilt,rx])
      else fixed.push([color,s*x,y,z,w,h,d,s*tilt,rx])
    }
    switch (kind) {
      case 'sultan':
        pair(gold,.21,2.27,0,.47,.12,.76)
        for(let i=0;i<3;i++) pair(i===1?c:gold,.07+i*.16,2.38,.26,.12,i===1?.23:.39,.16,-i*.18)
        pair(0x18dad5,.21,2.35,.355,.11,.11,.065,.78)
        mount(.86,1.67,-.18)
        pair(shell,1,1.17,-.18,.26,1.05,.41,-.13)
        pair(gold,1.06,1.52,-.04,.17,.1,.33,-.13)
        for(let i=0;i<3;i++)pair(i===1?gold:0x15a39c,.97+i*.04,1.26-i*.21,.04,.16,.15,.06,.78)
        break
      case 'jade':
        pair(gold,.47,1.16,.55,.16,.36,.19,-.19)
        mount(.32,1.64,.08)
        for(let i=0;i<4;i++) {
          pair(shell,.4+i*.18,1.8+i*.17,.08,.21,.38,.26,-.77)
          if(i%2)pair(c,.4+i*.18,2.06+i*.17,.08,.1,.44,.11,.21)
          pair(gold,.4+i*.18,1.81+i*.17,.218,.12,.11,.06,.78)
        }
        break
      case 'furnace':
        for(let i=0;i<4;i++) pair(c,.19,1.21+i*.12,.51,.28,.071,.11)
        mount(.75,1.42,-.63)
        pair(black,.87,2,-.63,.43,1.22,.47,-.15)
        pair(shell,.96,2.5,-.63,.55,.26,.59,-.15)
        pair(c,.99,2.7,-.63,.34,.19,.37,-.15)
        for(let i=0;i<3;i++)pair(c,.88+.02*i,2+i*.13,-.63,.46,.05,.51,-.15)
        break
      case 'admiral':
        pair(shell,.24,.97,0,.57,.3,.57,-.18)
        pair(gold,.27,.87,.32,.6,.073,.14)
        pair(gold,.065,1.04,.32,.14,.12,.1,.78)
        mount(.55,.38,-.09)
        for(let i=0;i<5;i++){
          pair(i%2?c:shell,.64+.24*Math.sin(i),.3-i*.19,-.09,.18,.28,.26,-.54*Math.cos(i))
          pair(i%2?shell:c,.31+.11*Math.cos(i),.16-i*.17,.2,.11,.22,.11,.32*Math.sin(i))
        }
        break
      case 'frost':
        mount(.28,1.19,-.42)
        for(let i=0;i<5;i++){
          pair(i%2?c:shell,.32+i*.17,1.71-i*.12,-.42,.21,1.8-i*.11,.22,-.2-i*.23)
          pair(white,.47+i*.32,2.49-i*.24,-.42,.11,.41,.13,-.2-i*.23)
        }
        break
      case 'ronin':
        pair(black,.24,2.21,.04,.56,.14,.82)
        pair(shell,.14,2.28,.2,.34,.19,.34)
        pair(gold,.27,2.41,.2,.14,.72,.16,-.97)
        for(let i=0;i<3;i++) pair(i===1?shell:c,.93+i*.04,1.7-i*.23,.08,.57,.16,.81,-.19)
        mount(.32,1.51,-.61)
        pair(pale,.67,1.95,-.61,.12,2.08,.12,-.68)
        pair(gold,1.16,2.56,-.61,.46,.13,.24,-.68)
        pair(black,1.28,2.73,-.61,.15,.4,.15,-.68)
        pair(c,1.42,2.9,-.61,.17,.13,.17,-.68)
        break
      case 'matrix':
        mount(0,2.35,0)
        for(let i=0;i<4;i++){
          pair(i%2?shell:c,2.17+i*.15,1.53+i*.57,.21,.31,.38,.31,Math.PI/4)
          pair(c,1.33,1.28+2.14*(i%2),-.28,.21,.81,.24,i<2?.86:-.86)
        }
        break
      case 'ra':
        mount(1.3,2.35,-.49)
        for(let i=0;i<7;i++){
          pair(i%2?shell:gold,1.51+i*.33,2.46+i*.19,-.49,.33,1.81-i*.17,.44,-.15)
          pair(c,1.57+i*.33,3.37+i*.1,-.42,.31,.18,.48,-.15)
          pair(0x156281,1.57+i*.33,3.13+i*.1,-.25,.25,.13,.1,-.15)
        }
        break
      case 'spore':
        pair(bone,.17,1.66,-.16,.41,.59,.63)
        mount(0,1.8,-.05)
        pair(shell,.48,1.98,-.05,1.12,.35,1.45)
        pair(c,.43,2.23,-.05,.87,.27,1.31)
        pair(shell,.22,2.42,-.05,.58,.21,.93)
        for(let i=0;i<4;i++) pair(white,.11+i*.27,2.06+.14*(i%2),.68,.105,.1,.12)
        break
      case 'abyss':
        pair(black,.81,1.15,-.48,.89,.37,.45,-.27)
        pair(shell,.25,2.17,0,.24,.21,.23)
        pair(c,.32,2.46,0,.15,.79,.19,-.35)
        pair(white,.47,2.96,0,.06,.22,.11,-.35)
        mount(.8,1.35,-.57)
        for(let i=0;i<6;i++) {
          pair(i%2?shell:iron,.94+i*.18,1.38+i*.2,-.57,.22,1.21,.38,-.16)
          pair(c,1.06+i*.18,2.06+i*.2,-.57,.087,.33,.15,-.16)
          pair(c,1.01+i*.18,1.72+i*.2,-.36,.1,.13,.07,.78)
        }
        break
    }
  }
  return {fixed,mobile}
}

// Use absolute angles so a skipped intro always yields to the combat pose.
export function poseInsignia(rig,kind,idle,ready,flare) {
  for(const {mesh,side:s,pivot} of rig.mobile){
    switch(kind){
      case 'sultan':
        mesh.rotation.z=s*(.06*idle+.73*ready+.35*flare)
        break
      case 'jade':
        mesh.rotation.z=s*(.04*idle-.32*ready+.11*flare)
        break
      case 'furnace':
        mesh.position.y=pivot.y+.08*idle+.29*flare
        mesh.rotation.z=-s*.19*ready
        break
      case 'admiral':
        mesh.rotation.z=s*(.26*idle+.63*ready+.31*flare)
        mesh.rotation.x=s*idle*.26
        break
      case 'frost':
        mesh.rotation.z=-s*(.035*idle+.22*ready+.12*flare)
        break
      case 'ronin':
        mesh.rotation.z=s*(.05*idle+.35*ready-.94*flare)
        break
      case 'matrix':
        mesh.rotation.z=.16*idle-1.42*ready-.67*flare
        break
      case 'ra':
        mesh.rotation.z=s*(.13*idle+.32*ready-.27*flare)
        break
      case 'spore':
        mesh.position.y=pivot.y+.045*idle+.15*flare
        mesh.scale.x=1+.026*idle+.19*ready
        break
      case 'abyss':
        mesh.rotation.z=-s*(.06*idle+.32*ready+.19*flare)
        break
    }
  }
}

export function buildRig(model, cfg, material, cube, geometry, keep) {
  const rig = { legs:[], arms:[], rotors:[], targets:[] }
  const {kind, body, color, shell} = cfg
  const royal=cfg.boss||cfg.royal
  const gear=royal?insignia(cfg):null
  function part(name, spec, x=0, y=0, z=0) {
    const key = (cfg.elite?'elite-':'')+kind+'-'+(cfg.outfit||0)+'-'+name
    if (!geometry.has(key)) {
      if (shell&&!name.startsWith('ornament')) for (const piece of spec) {
        if ([red,0x8430ca,0x074f6d,0xb7235c,0xe43b20].includes(piece[0])) piece[0]=shell
        else if ([gold,0x00d3df,0xfa77ff,0xff3571].includes(piece[0])) piece[0]=color
        else if (cfg.trim && (piece[0]===pale||piece[0]===bone)) piece[0]=cfg.trim
        else if (piece[0]===0x772053) piece[0]=iron
      }
      if (name==='body'||name==='hull') spec.push(...(gear?.fixed??fieldGear(cfg)))
      if(cfg.outfit>1&&['body','hull','standard','torso','trunk'].includes(name)){
        spec.push(...arenaGear(cfg,y))
      }
      if (cfg.moves.includes('laser')&&name==='arm-1'&&!cfg.boss) spec.push(
        [iron,0,-.5,1.08,.15,.15,1.05], [color,0,-.5,1.62,.21,.21,.12])
      geometry.set(key,keep(blocks(cube,spec)))
    }
    const mesh = new THREE.Mesh(geometry.get(key),material)
    mesh.receiveShadow = true
    mesh.position.set(x,y,z)
    model.add(mesh)
    rig.targets.push(mesh)
    return mesh
  }
  if(cfg.signature)vanguardRig(part,rig,{...cfg,aim:cfg.aim/model.scale.x})
  else if(cfg.standard)standardRig(part,rig,cfg)
  else if (body==='spirit'||body==='walker'||body==='bird') guardianRig(part,rig,cfg)
  else if (body==='drone') droneRig(part,rig)
  else if (body==='seraph') seraphRig(part,rig)
  else if (body==='crab') crabRig(part,rig,cfg)
  else if (body==='idol') idolRig(part,rig,cfg)
  else if (body==='machine') machineRig(part,rig,royal)
  else beastRig(part,rig,royal)
  if(gear)rig.mobile=gear.mobile.map(({pivot,side,pieces})=>({
    pivot,side,mesh:part('ornament'+side,pieces,pivot.x,pivot.y,pivot.z),
  }))
  if(cfg.revenge){
    // Floating crown of red crystal teeth, outside the hittable silhouette.
    const shards=[]
    for(let i=0;i<8;i++){
      const a=i*TAU/8, x=.43*Math.sin(a),z=.43*Math.cos(a)
      const h=i%2?.18:.34
      shards.push([0x480d26,x,0,z,.35,.12,.12,0,0,a],
        [color,x,.09,z,.27,.078,.115,0,0,a],
        [i%2?0xff691e:color,x,.12+h/2,z,.135,h,.135,0,0,a],
        [0xffedd6,x,.14+h,z,.09,.07,.095,0,0,a])
    }
    rig.crown=new THREE.Mesh(keep(blocks(cube,shards)),keep(new THREE.MeshBasicMaterial({vertexColors:true})))
    rig.crown.position.y=cfg.height/model.scale.y+.48
    model.add(rig.crown)
  }
  // Enclose every articulated part over its entire swing, including long
  // barrels, crowns and wings. The broad phase must not clip a visible hit.
  const radius=Math.max(...rig.targets.map(part=>{
    const {center,radius}=part.geometry.boundingSphere
    return part.position.length()+center.length()+radius
  }))
  // The moving furnace stacks and mushroom cap can extend beyond rest.
  rig.reachSq=((radius+(cfg.boss?.45:0))*model.scale.x)**2
  return rig
}

