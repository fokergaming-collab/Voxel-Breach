import {Quaternion,Vector3} from 'three'

// All dimensions use the receiver's millimetre space. Keep the fittings,
// moving parts and luminous inlays in their existing render batches.
const INK=0x100f1d, STEEL=0x33394c, SILVER=0xaac6de, IVORY=0xffefce
const GOLD=0xffbd49, COPPER=0xa5502d, RED=0x991738, NAVY=0x163467
const sides=[-1,1]
const xAxis=new Vector3(1,0,0), yAxis=new Vector3(0,1,0), zAxis=new Vector3(0,0,1)
const rotate=(axis,a)=>new Quaternion().setFromAxisAngle(axis,a)
const side=rotate(yAxis,Math.PI/2), flat=rotate(xAxis,-Math.PI/2)

// The skull plate rides on the sidearm's slide. Its sockets are visible
// from behind even with the longest optic and the side-mounted ammo meter.
function executioner({box,tube,extrude},bolt,rotor,hot,c){
  bolt.box(INK,0,5,-100,97,88,344,13)
  bolt.box(RED,0,5,50,103,91,35,14)
  bolt.box(INK,0,6,78,79,77,18,14)
  bolt.box(IVORY,0,14,90,64,48,13,9)
  bolt.box(IVORY,0,-13,90,41,20,12,4)
  for(const s of sides){
    bolt.box(INK,s*15,11,97,23,16,5,5,rotate(zAxis,s*.38))
    bolt.box(c,s*15,11,100,14,6,3,2,rotate(zAxis,s*.38))
    bolt.box(INK,s*6,-19,97,4,12,3)
    bolt.box(RED,s*49,5,-127,11,65,231,3)
    // Ivory scallops sweep back from the muzzle.
    for(let i=0;i<4;i++){
      const z=-214+i*51
      bolt.extrude(IVORY,s*56,5,z,12,[[-4,-30],[23,-29],[9,23],[-35,39]],side)
      bolt.extrude(INK,s*63,5,z,5,[[2,-17],[11,-17],[-1,16],[-13,21]],side)
    }
    box(RED,s*37,-124,14,10,89,61,4,-.17)
    box(IVORY,s*43,-123,15,4,24,24,1,Math.PI/4)
    extrude(IVORY,s*48,-10,-300,26,[[-42,-15],[69,-99],[62,21],[-48,48]],side)
    hot.extrude(c,s*61,-10,-300,5,[[-24,4],[55,-66],[48,-1]],side)
    for(let i=0;i<3;i++)hot.box(c,s*56,19,-275-i*30,14,23,12,3,.32)
  }
  bolt.box(INK,0,-4,97,8,11,4,3)
  box(STEEL,0,-35,-172,78,49,157,7)
  tube(INK,0,0,-315,57,139,22,8)
  tube(RED,0,0,-376,61,33,24,8)
  hot.tube(c,0,0,-393,53,9,23,8)
  tube(IVORY,0,0,-403,47,19,24,8)
  return {front:-412.5,hold:-153,railHeight:64,sightZ:-312,kick:.175}
}

function zeus({box,tube,segment,extrude},bolt,rotor,hot,c){
  box(NAVY,0,-8,-264,145,112,192,14)
  tube(IVORY,0,0,-376,68,124,27,10)
  hot.tube(c,0,0,-529,34,227,18,10)
  tube(GOLD,0,0,-619,44,52,21,8)
  for(const s of sides){
    bolt.box(IVORY,s*55,0,-104,32,89,140,11)
    for(let i=0;i<3;i++)bolt.box(GOLD,s*72,2,-63-i*34,10,64,14,3,.32)
    // Ceramic insulators and stepped lightning blades flank the halo.
    segment(NAVY,[s*66,4,-194],[s*136,15,-311],49,77)
    tube(IVORY,s*136,15,-335,45,165,0,8)
    for(let i=0;i<4;i++)tube(GOLD,s*136,15,-279-i*35,50,16,0,8)
    hot.tube(c,s*136,15,-249,36,14,17,8)
    tube(NAVY,s*136,15,-243,18,10,0,8)
    extrude(GOLD,s*136,0,-411,43,[[-80,-14],[102,-43],[38,54],[-28,87]],side)
    extrude(GOLD,s*136,0,-511,41,[[-41,-91],[127,65],[-24,28]],side)
    hot.extrude(c,s*136,0,-411,46,[[-42,2],[77,-29],[28,38],[-11,61]],side)
    hot.extrude(c,s*136,0,-511,45,[[-28,-63],[96,50],[-9,16]],side)
    for(let i=0;i<3;i++){
      const z=-283-i*51
      extrude(IVORY,s*94,18,z,33,[[-108,115],[26,19],[15,-21],[-74,40]],side)
      extrude(GOLD,s*94,18,z,36,[[-96,101],[19,19],[3,12]],side)
    }
  }
  rotor.tube(GOLD,0,0,-514,106,22,94,16)
  rotor.tube(NAVY,0,0,-514,96,26,78,16)
  for(let i=0;i<8;i++){
    const q=rotate(zAxis,i*Math.PI/4)
    rotor.extrude(GOLD,0,0,-514,31,[[-17,91],[0,59],[17,91],[0,123]],q)
    rotor.extrude(c,0,0,-514,35,[[-11,91],[0,71],[11,91],[0,112]],q)
  }
  return {front:-645,hold:-285,railHeight:108}
}

function armageddon({box,tube},bolt,rotor,hot,c){
  tube(STEEL,0,0,-268,97,222,59,10)
  tube(COPPER,0,0,-179,104,46,61,10)
  box(INK,0,-94,-310,93,42,128,8)
  // Five charged bomblets form a pentagonal crown around the launch tube.
  bolt.tube(INK,0,0,-447,87,365,56,10)
  bolt.tube(RED,0,0,-589,95,84,58,10)
  bolt.tube(GOLD,0,0,-618,99,19,60,10)
  for(let i=0;i<5;i++){
    const a=2*Math.PI*i/5+Math.PI,x=111*Math.sin(a),y=111*Math.cos(a)
    bolt.tube(0x782d2c,x,y,-422,42,276,0,8)
    bolt.tube(INK,x,y,-422,44,159,0,8)
    bolt.tube(GOLD,x,y,-280,39,20,0,8)
    bolt.tube(INK,x,y,-262,31,20,0,8)
    bolt.tube(c,x,y,-252,22,11,11,8)
    bolt.tube(GOLD,x,y,-561,29,25,0,8)
    bolt.tube(INK,x,y,-574,21,8,14,8)
    for(let j=0;j<3;j++)bolt.tube(j===1?GOLD:c,x,y,-374-j*47,47,20,0,8)
  }
  for(const s of sides){
    box(0x782d2c,s*67,-3,-136,53,97,144,14)
    for(let i=0;i<3;i++)hot.box(i===2?GOLD:c,s*95,-1,-97-i*37,10,70,19,3,-.4)
    box(INK,s*69,-1,-62,32,61,19,6)
    hot.box(c,s*69,0,-51,15,41,6,3)
  }
  return {front:-631,hold:-309,railHeight:136}
}

function blade(part,x,y,z,r,q,c){
  part.tube(SILVER,x,y,z,r,14,0,16,q)
  part.tube(INK,x,y,z,r*.78,18,0,12,q)
  part.tube(c,x,y,z,r*.68,23,r*.47,12,q)
  part.tube(STEEL,x,y,z,r*.39,32,0,8,q)
  part.tube(GOLD,x,y,z,r*.21,43,0,6,q)
  for(let i=0;i<16;i++){
    const tooth=q.clone().multiply(rotate(zAxis,i*Math.PI/8))
    part.extrude(IVORY,x,y,z,16,[[.86*r,-.16*r],[1.26*r,-.24*r],[r,.12*r],[.86*r,.18*r]],tooth)
  }
}

function butcher(body,bolt,rotor,hot,c){
  const {box,segment}=body
  box(RED,0,-9,-265,126,102,173,13)
  box(INK,0,-21,-396,115,53,235,10)
  blade(rotor,0,25,-483,106,flat,c)
  for(const s of sides){
    bolt.box(INK,s*59,0,-108,35,83,130,8)
    for(let i=0;i<4;i++)bolt.box(c,s*77,0,-68-i*26,11,53,14,3,-.36)
    segment(RED,[s*50,0,-218],[s*155,-6,-369],51,63)
    segment(SILVER,[s*54,25,-225],[s*157,20,-372],29,19,4)
    box(INK,s*155,-5,-461,43,73,222,8)
    hot.box(c,s*155,32,-461,30,9,191,4)
    blade(body,s*179,12,-378,83,side,c)
    // Rear guard and forward-pointing cleaver.
    body.extrude(RED,s*155,0,-523,38,[[-36,-24],[98,-71],[89,13],[-36,25]],side)
    body.extrude(SILVER,s*155,0,-523,42,[[-26,-24],[99,-72],[98,-50]],side)
  }
  return {front:-622,hold:-291,railHeight:79}
}

function blackHole({box,tube,segment},bolt,rotor,hot,c){
  const plum=0x47245c,pink=0xff65d9
  box(plum,0,-6,-248,139,126,174,21)
  tube(INK,0,0,-321,78,77,31,10)
  hot.tube(c,0,0,-336,81,18,37,10)
  // Stepped event horizon encircled by tilted, counter-coloured rings.
  for(let i=-3;i<=3;i++)tube(0x050313,0,0,-478+i*26,Math.sqrt(10000-(i*26)**2),27,0,16)
  for(let i=0;i<3;i++){
    const q=rotate(xAxis,Math.PI*.39).multiply(rotate(yAxis,.49))
    rotor.tube([IVORY,pink,c][i],0,0,-478,121+i*21,14-4*i,106+i*23,24,q)
  }
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3
    rotor.tube(pink,158*Math.sin(a),158*Math.cos(a),-478,15,28,0,4)
  }
  hot.tube(c,0,0,-478,114,11,99,20,side)
  hot.tube(IVORY,0,0,-478,103,14,97,20,side)
  for(const s of sides){
    bolt.box(plum,s*58,0,-105,39,93,117,6)
    hot.tube(c,s*59,0,-46,18,14,10,8)
    for(let i=0;i<3;i++)hot.box(i===1?pink:c,s*79,-1,-76-i*29,9,69,12,2,-.26)
    for(const t of sides){
      segment(plum,[s*56,t*33,-222],[s*174,t*62,-434],32,48,8)
      segment(INK,[s*174,t*62,-426],[s*123,t*46,-622],34,42,8)
      hot.segment(t===s?pink:c,[s*188,t*65,-432],[s*137,t*46,-615],11,13,4)
      segment(GOLD,[s*123,t*46,-611],[s*34,t*16,-691],21,22,5)
    }
  }
  hot.tube(pink,0,0,-655,23,81,0,8)
  return {front:-696,hold:-289,railHeight:148}
}

function iceAge({box,tube,segment,extrude},bolt,rotor,hot,c){
  box(NAVY,0,0,-280,123,99,194,12)
  bolt.box(0x3c73c9,0,-47,-339,146,58,181,13)
  for(let i=0;i<4;i++)bolt.box(SILVER,0,-47,-275-i*42,150,62,18,10)
  box(0x3764a0,0,0,-507,196,105,182,21)
  for(let i=-2;i<=2;i++){
    const d=114-19*Math.abs(i)
    tube(SILVER,i*33,0,-587-d/2,17,d,10,6)
    hot.tube(c,i*33,0,-577-d,18,11,11,6)
  }
  for(const s of sides){
    for(const y of [-29,29])tube(0x598ede,s*50,y,-613,16,84,10,6)
    segment(NAVY,[s*56,7,-288],[s*111,5,-584],41,63)
    segment(SILVER,[s*63,17,-279],[s*124,16,-580],36,27)
    for(let i=0;i<4;i++){
      // Three differently lit facets meet at the tip of each ice spear.
      const x=s*(76+i*16),z=-259-i*84,h=78+i*25
      extrude(0x438cea,x,0,z,33,[[-39,1],[17,-26],[107,h],[4,75]],side)
      extrude(0xe8ffff,x,0,z,36,[[-37,2],[3,29],[104,h-2],[5,73]],side)
      hot.extrude(c,x,0,z,38,[[3,29],[30,21],[107,h]],side)
      hot.extrude(c,x,0,z,31,[[-26,9],[-8,-31],[61,-111],[28,4]],side)
    }
    for(let i=0;i<3;i++)tube(i===1?c:SILVER,s*60,-17+i*24,-117,14,110+i*2,0,6)
    segment(0x3977af,[s*34,5,87],[s*43,-43,351],23,63)
    segment(c,[s*44,6,96],[s*54,-41,342],10,15)
  }
  return {front:-701,hold:-309,railHeight:81,sightZ:-466}
}

function inferno({box,tube,segment,extrude},bolt,rotor,hot,c){
  const scale=0x981e23
  box(INK,0,-7,-266,147,118,182,13)
  hot.tube(c,0,0,-421,57,210,29,10)
  for(let i=0;i<4;i++)tube(i%2?scale:GOLD,0,0,-333-i*43,69,23,49,10)
  tube(INK,0,0,-544,45,79,19,8)
  hot.tube(GOLD,0,0,-573,49,13,23,8)
  for(const s of sides){
    bolt.tube(scale,s*69,-14,-132,37,156,0,8)
    bolt.tube(GOLD,s*69,-14,-63,41,19,0,8)
    hot.tube(c,s*69,-14,-50,28,12,12,8)
    // Swept horns, tilted pupils and a split jaw around the pilot flame.
    extrude(scale,s*86,0,-368,65,[[-122,-18],[57,-31],[100,39],[3,93],[-118,55]],side)
    extrude(GOLD,s*90,0,-368,49,[[-194,169],[-65,115],[6,42],[-97,51]],side)
    extrude(INK,s*90,0,-368,52,[[-165,147],[-74,105],[-26,60],[-81,75]],side)
    extrude(INK,s*120,0,-368,9,[[-46,21],[11,7],[39,28],[-83,61]],side)
    hot.extrude(0xffdb44,s*126,0,-368,7,[[-60,49],[-23,23],[14,21]],side)
    for(const t of sides){
      segment(scale,[s*84,t*24,-406],[s*59,t*62,-592],45,46,7)
      segment(GOLD,[s*107,t*24,-413],[s*82,t*62,-589],15,18,4)
      for(let i=0;i<3;i++){
        const x=s*(80-i*6),y=t*(36+i*11),z=-476-i*47
        extrude(IVORY,x,y,z,27,[[-17*t,0],[4,-42*t],[17*t,0]],side)
      }
    }
    for(let i=0;i<3;i++){
      const z=-211-i*44
      extrude(scale,s*81,0,z,33,[[-62,75],[-9,-27],[21,11]],side)
      hot.extrude(c,s*81,0,z,37,[[-46,55],[-6,-7],[6,12]],side)
    }
  }
  return {front:-600,hold:-281,railHeight:90,sightZ:-292}
}

const fronts={pistol:executioner,tesla:zeus,mortar:armageddon,saw:butcher,
  vortex:blackHole,frost:iceAge,ember:inferno}
export function evolvedFront(weapon,body,bolt,rotor,hot){
  return fronts[weapon.id]?.(body,bolt,rotor,hot,weapon.color)
}
