import {Quaternion,Vector3} from 'three'

// All fittings share the receiver's mesh batches and attachment coordinates.
// Millimetres, muzzle facing -Z. A returned depth is the new barrel socket.
const INK=0x101324,NAVY=0x263154,STEEL=0x586783,SILVER=0xb3c5d9
const WHITE=0xf1f6fc,GOLD=0xffc448,BRONZE=0xb46624,TEAL=0x60f6ff
const sides=[-1,1]
const axis=new Vector3(0,0,1)

export function fitBreachKit({id,color},body,bolt,rotor,hot){
  const {box,tube,segment}=body
  switch(id){
    case 'rook':
      // Smoky blue slide with a recessed gas port and a squared muzzle.
      bolt.box(NAVY,0,7,-191,90.2,74,107,14)
      for(const s of sides){
        for(let i=0;i<3;i++)bolt.box(color,s*46,7,-160-i*28,5,45,13,2,-.33)
        box(STEEL,s*39,-34,-196,13,39,69,4)
      }
      tube(INK,0,0,-267,28,21,13,8)
      return -278
    case 'jackal':
      box(0xa0562f,0,-3,-260,117,78,100,14)
      for(const s of sides){
        tube(STEEL,25*s,1,-313,24,90,13,8)
        tube(color,25*s,1,-339,26,13,14,8)
        bolt.box(0x9d5429,44*s,0,-99,12.4,65,194,5)
        for(let i=0;i<4;i++)bolt.box(color,50*s,1,-34-i*35,6,40,15,2,.48)
      }
      return -358
    case 'talon':
      tube(0x39533b,0,0,-265,58,77,0,8)
      tube(INK,0,0,-357,15,110,8,8)
      for(let i=0;i<3;i++){
        const a=i*2*Math.PI/3,x=33*Math.sin(a),y=33*Math.cos(a)
        tube(STEEL,x,y,-345,15,111,8,8)
        for(const z of [-321,-344,-367])tube(color,x,y,z,17,9,10,8)
      }
      for(const s of sides){
        bolt.segment(0x415438,[s*42,-16,-34],[s*55,14,-259],16,44,5)
        bolt.segment(color,[s*50,-24,-73],[s*63,3,-250],6,8,2)
      }
      return -412
    case 'spark':
      // Skeletal stock and exposed heatsink.
      for(const s of sides){
        segment(SILVER,[s*35,5,154],[s*44,-86,342],15,27,5)
        box(0x276174,s*48,9,-311,15,75,184,6)
        for(let i=0;i<5;i++)box(color,s*56,15,-250-i*29,5,37,12,2,-.31)
        bolt.box(WHITE,s*55,5,-113,10,49,81,4)
      }
      tube(INK,0,0,-516,34,152,16,8)
      for(let i=0;i<5;i++)tube(i%2?STEEL:color,0,0,-466-i*25,36,13,17,8)
      tube(SILVER,0,0,-593,29,53,14,8)
      return -620
    case 'phantom':
      tube(0x3c2569,0,0,-255,53,63,0,10)
      hot.tube(color,0,0,-342,21,130,0,8)
      for(const s of sides){
        bolt.box(0x604394,s*43,4,-83,18,72,194,7)
        for(let i=0;i<4;i++)hot.box(color,s*53,6,-24-i*41,5,50,13,2,.48)
        segment(0x392753,[s*32,0,-230],[s*52,0,-349],27,64)
        segment(SILVER,[s*51,0,-342],[s*30,0,-414],23,55)
        hot.segment(color,[s*44,10,-246],[s*65,10,-349],8,14,2)
      }
      tube(0x3c2569,0,0,-405,39,26,20,8)
      return -418
    case 'trident':
      box(0x225d6c,0,0,-530,47,146,209,10)
      for(const s of sides){
        box(0x204852,69*s,0,-462,21.2,121,247,9)
        for(let i=0;i<5;i++)hot.box(color,81*s,0,-363-i*49,5,88,17,1,.29)
        bolt.box(0x357683,54*s,0,-97,17,71,146,7)
      }
      for(const y of [-42,0,42]){
        tube(SILVER,0,y,-675,19,129,10,8)
        hot.tube(color,0,y,-721,21,9,12,8)
      }
      return -740
    case 'dragon':
      // Serrated vermilion heat shields and an incandescent twin choke.
      for(const s of sides){
        tube(INK,31*s,3,-572,30,128,16,8)
        tube(0xbb2822,31*s,3,-595,34,59,19,8)
        hot.tube(0xffce34,31*s,3,-609,35,10,20,8)
        bolt.box(0x9d232c,s*59,-43,-324,13,60,151,5)
        for(let i=0;i<5;i++){
          const z=-276-i*56
          segment(0xc73522,[56*s,-12,z],[79*s,58,z+46],22,51,7)
          hot.segment(color,[66*s,-12,z],[89*s,50,z+41],8,26,3)
        }
      }
      return -636
    case 'aurora':
      tube(0x2765ac,0,0,-451,64,96,39,10)
      hot.tube(color,0,0,-506,37,151,17,8)
      for(const s of sides){
        bolt.box(WHITE,54*s,2,-94,17,75,133,5)
        for(let i=0;i<4;i++){
          const z=-216-i*79
          segment(i%2?0x71bcff:WHITE,[s*57,-31,z],[s*89,47,z-111],34,33,7)
          hot.segment(color,[s*74,-26,z],[s*106,52,z-111],9,10,3)
        }
        segment(0x2353ae,[s*61,-25,-403],[s*41,-25,-579],31,52)
      }
      tube(WHITE,0,0,-565,48,38,27,8)
      return -584
    case 'reaper':
      // Eight rotary barrels and a scalloped red shroud.
      rotor.tube(INK,0,0,-412,45,420,0,10)
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4,x=64*Math.sin(a),y=64*Math.cos(a)
        rotor.tube(STEEL,x,y,-437,23,439,12,8)
        rotor.tube(color,x,y,-632,24,18,14,8)
        rotor.tube(INK,x,y,-655,24,28,13,8)
      }
      for(const z of [-322,-574]){
        rotor.tube(0x881e3b,0,0,z,98,61,23,12)
        rotor.tube(color,0,0,z+8,101,13,28,12)
      }
      for(const s of sides){
        box(0x681b32,s*91,-5,-211,44,151,193,15)
        for(let i=0;i<5;i++)hot.box(color,s*113,0,-143-i*30,7,89,13,1,-.38)
        segment(INK,[s*91,-57,-285],[s*107,6,-495],26,52,5)
        segment(color,[s*109,-49,-292],[s*122,12,-496],14,31,3)
      }
      return -669
    case 'quasar':
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3,x=59*Math.cos(a),y=59*Math.sin(a)
        rotor.tube(0x631c6d,x,y,-93,13,85,0,8)
        rotor.tube(color,x,y,-52,14,10,0,8)
      }
      tube(0x41164f,0,0,-339,57,51,22,8)
      hot.tube(color,0,0,-418,23,137,0,8)
      for(let i=0;i<3;i++){
        tube(i===1?GOLD:0x9d469d,0,0,-372-i*37,62-i*7,18,36-i*4,8)
        hot.tube(color,0,0,-377-i*37,64-i*7,7,42-i*4,8)
      }
      for(const s of sides){
        box(0x632367,34*s,-1,-236,21.6,93,154,9)
        hot.box(color,45*s,1,-237,5,14,123,2)
      }
      tube(BRONZE,0,0,-481,35,38,17,8)
      return -500
  }
}

// Concentric rotating rings and detached jewels surround the beam. The
// rotation origin is the barrel axis, shared by both celestial mechanisms.
function halo(rotor,z,r,count,gem){
  rotor.tube(GOLD,0,0,z,r,15,r-9,16)
  rotor.tube(BRONZE,0,0,z+6,r-5,11,r-14,16)
  for(let i=0;i<count;i++){
    const a=2*Math.PI*i/count
    const q=new Quaternion().setFromAxisAngle(axis,a)
    rotor.extrude(GOLD,0,0,z,22,[[-11,r-4],[0,r-21],[11,r-4],[0,r+23]],q)
    rotor.extrude(gem,0,0,z,26,[[-7,r-3],[0,r-14],[7,r-3],[0,r+14]],q)
  }
}

export function divineFront({id},body,bolt,rotor,hot){
  const {box,tube,segment}=body
  if(id==='seraph'){
    // A fluted ivory pistol, six swept golden feathers and a captive sun.
    bolt.box(WHITE,0,2,-109,93,88,359,16)
    bolt.box(GOLD,0,1,39,99,93,46,16)
    box(NAVY,0,-33,-184,83,56,180,9)
    tube(BRONZE,0,0,-282,59,67,0,10)
    hot.tube(0xfff9d1,0,0,-371,23,124,0,10)
    for(const s of sides){
      bolt.box(NAVY,48*s,0,-93,11,72,248,5)
      bolt.box(GOLD,55*s,0,-87,8,16,219,3)
      hot.box(TEAL,60*s,0,-90,5,6,141,1)
      for(let i=0;i<3;i++){
        const y=18-i*27,z=-252+i*14
        const base=[50*s,y,z],tip=[(103-i*8)*s,90-i*57,-26-i*35]
        segment(GOLD,base,tip,25,35,6)
        segment(WHITE,base,[tip[0],tip[1]+6,tip[2]-27],29,25,6)
        hot.segment(0xfff8ae,[(63-i)*s,y,z+22],[tip[0]+11*s,tip[1],tip[2]-55],8,8,2)
      }
      segment(WHITE,[40*s,-12,-255],[33*s,-12,-442],22,49,8)
      segment(GOLD,[47*s,0,-256],[41*s,0,-442],13,16,3)
      box(GOLD,34*s,-133,19,10,108,49,3,-.17)
    }
    halo(rotor,-381,83,8,TEAL)
    tube(GOLD,0,0,-437,43,35,18,10)
    hot.tube(TEAL,0,0,-445,45,9,24,10)
    return {front:-455,hold:-154,railHeight:83}
  }
  if(id==='judgement'){
    // Long split cathedral arches support a double orbital crown.
    box(0x193569,0,-4,-256,157,150,178,22)
    tube(INK,0,0,-346,81,82,28,12)
    tube(GOLD,0,0,-377,82,19,33,12)
    hot.tube(TEAL,0,0,-516,27,333,0,10)
    hot.tube(WHITE,0,0,-605,17,334,0,8)
    for(const s of sides){
      bolt.box(NAVY,56*s,2,-91,32.6,106,166,10)
      bolt.box(GOLD,73*s,-1,-90,10,89,133,4)
      for(let i=0;i<4;i++)hot.box(TEAL,80*s,1,-42-i*31,7,63,13,3,.31)
      segment(WHITE,[s*49,10,75],[s*46,-47,356],31,81)
      segment(GOLD,[s*67,0,85],[s*62,-52,352],9,17,4)
      for(const sign of sides){
        segment(WHITE,[s*52,sign*36,-234],[s*81,sign*93,-427],43,56,9)
        segment(GOLD,[s*73,sign*47,-239],[s*102,sign*104,-427],19,21,5)
        segment(NAVY,[s*81,sign*93,-424],[s*47,sign*29,-738],40,51,7)
        segment(WHITE,[s*99,sign*98,-425],[s*62,sign*39,-742],16,38,5)
        hot.segment(TEAL,[s*108,sign*98,-425],[s*71,sign*39,-742],7,14,3)
        segment(GOLD,[s*48,sign*31,-710],[s*30,sign*21,-807],31,35,6)
      }
      for(let i=0;i<3;i++){
        const z=-245-i*49
        segment(GOLD,[s*69,-56,z],[s*122,96,z+119],37,49,6)
        segment(WHITE,[s*82,-45,z],[s*135,91,z+103],33,31,6)
      }
    }
    halo(rotor,-464,151,12,TEAL)
    halo(rotor,-619,119,6,WHITE)
    tube(GOLD,0,0,-772,45,52,24,10)
    hot.tube(TEAL,0,0,-785,47,9,30,10)
    return {front:-808,hold:-304,railHeight:139}
  }
}
