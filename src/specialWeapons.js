import * as T from 'three'

// Each launcher uses the familiar stock and magazine, then replaces the
// entire fore-end. Keep moving parts in the same batches used by the rigs.
const EDGE=0x7890a9, STEEL=0x434b64, DARK=0x202335, INK=0x10121e
const BRASS=0xf09d51, COPPER=0xad543b, IVORY=0xe6eef4, SILVER=0xb3cad7
const UP=new T.Vector3(0,1,0), AXLE=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2)
const DISC_Z=-483

// The teeth are in receiver space for static previews. Compensate for
// that offset when rotating the blade about the axle on the fore-end.
export function spinDisc(rotor,angle,travel) {
  rotor.rotation.y=angle
  rotor.position.set(-Math.sin(angle)*DISC_Z,0,DISC_Z*(1-Math.cos(angle))+travel)
}

export function specialFront(weapon,body,bolt,rotor,hot) {
  const {box,tube,segment}=body
  const accent=weapon.color, both=[-1,1]
  switch (weapon.id) {
    case 'tesla': {
      // Twin copper inductors, ceramic insulators and a spinning spark gap.
      box(IVORY,0,-13,-269,128,100,167,17)
      tube(DARK,0,0,-405,56,182,32,8)
      for (const s of both) {
        tube(STEEL,83*s,3,-325,36,258,0,10)
        tube(IVORY,83*s,3,-201,40,27,0,10)
        hot.tube(accent,83*s,3,-187,31,9,20,10)
        tube(COPPER,83*s,3,-333,39,190,0,10)
        for(let i=0;i<8;i++)tube(BRASS,83*s,3,-248-i*24,43,13,0,10)
        for(const z of [-224,-441])hot.tube(accent,83*s,3,z,42,10,0,10)
        segment(IVORY,[83*s,3,-437],[122*s,10,-527],26,25,5)
        tube(BRASS,122*s,10,-529,26,47,0,8)
        hot.tube(accent,122*s,10,-553,19,17,0,8)
        bolt.box(IVORY,s*54,-6,-93,28,67,103,7)
        for(let i=0;i<3;i++)bolt.box(COPPER,s*65,-4,-74-i*21,8,47,11,2,.34)
      }
      rotor.tube(DARK,0,0,-497,74,34,41,12)
      rotor.tube(accent,0,0,-508,76,8,44,12)
      for(let i=0;i<6;i++) {
        const x=Math.sin(i*Math.PI/3), y=Math.cos(i*Math.PI/3)
        rotor.tube(BRASS,67*x,67*y,-497,15,51,0,6)
        rotor.tube(IVORY,67*x,67*y,-470,9,9,0,6)
      }
      hot.tube(accent,0,0,-528,35,102,17,8)
      tube(IVORY,0,0,-558,40,27,24,8)
      return {front:-579,hold:-285,railHeight:88}
    }
    case 'mortar': {
      // A sliding launch tube rides inside an armoured breech.
      tube(0x405b50,0,0,-251,92,188,61,10)
      tube(INK,0,0,-177,96,39,56,10)
      tube(accent,0,0,-171,99,15,62,10)
      bolt.tube(STEEL,0,0,-420,77,283,55,10)
      bolt.tube(INK,0,0,-465,85,154,58,10)
      bolt.tube(0x405b50,0,0,-542,96,77,59,10)
      bolt.tube(accent,0,0,-565,99,22,63,10)
      bolt.tube(EDGE,0,0,-584,90,14,57,10)
      for(const s of both) {
        box(0x587362,76*s,0,-311,49,102,185,12)
        box(INK,102*s,-2,-308,10,76,145,4)
        for(let i=0;i<4;i++)box(accent,108*s,-2,-264-i*28,8,54,15,2,-.37)
        tube(BRASS,72*s,0,-161,15,18,0,8)
        box(0x587362,52*s,3,-65,22,67,84,6)
        box(accent,61*s,4,-47,7,50,21,2)
      }
      for(let i=0;i<3;i++)bolt.tube(accent,0,0,-411-i*31,88,10,61,10)
      box(DARK,0,-91,-309,85,49,121,7)
      return {front:-591,hold:-309,railHeight:104}
    }
    case 'saw': {
      // A horizontal carbide disc fed between two open guide rails.
      box(0x355043,0,-16,-269,122,102,148,13)
      box(INK,0,-18,-399,98,55,221,9)
      for(const s of both) {
        segment(STEEL,[38*s,0,-217],[155*s,-9,-370],39,62)
        segment(accent,[51*s,18,-235],[157*s,13,-372],27,17,4)
        box(DARK,155*s,-11,-458,33,64,200,9)
        box(accent,155*s,18,-460,27,11,171,3)
        for(let i=0;i<3;i++)box(INK,s*156,24,-402-i*28,28,5,12,2)
        bolt.box(0x355043,s*58,0,-114,21,64,121,8)
        for(let i=0;i<4;i++)bolt.box(accent,s*71,1,-70-i*24,11,38,12,2,.35)
      }
      rotor.tube(EDGE,0,25,DISC_Z,110,14,0,24,AXLE)
      rotor.tube(DARK,0,25,DISC_Z,79,18,0,18,AXLE)
      rotor.tube(accent,0,25,DISC_Z,70,21,54,18,AXLE)
      rotor.tube(STEEL,0,25,DISC_Z,37,35,0,8,AXLE)
      rotor.tube(BRASS,0,25,DISC_Z,21,42,0,6,AXLE)
      for(let i=0;i<16;i++) {
        const q=new T.Quaternion().setFromAxisAngle(UP,i*Math.PI/8).multiply(AXLE)
        rotor.extrude(SILVER,0,25,DISC_Z,16,[[90,-17],[130,-28],[111,14],[90,19]],q)
        rotor.extrude(IVORY,0,25,DISC_Z,18,[[112,-24],[135,-29],[112,12]],q)
      }
      return {front:-621,hold:-291,railHeight:65}
    }
    case 'vortex': {
      // Forked, gold-tipped cage and a segmented orbital lens.
      box(0x493367,0,-4,-259,134,116,189,19)
      tube(DARK,0,0,-333,71,86,33,10)
      hot.tube(accent,0,0,-392,41,127,0,10)
      for(const s of both) {
        segment(DARK,[s*45,-19,-202],[s*126,-11,-427],43,84,12)
        segment(BRASS,[s*65,21,-232],[s*135,30,-427],16,14,4)
        segment(0x493367,[s*126,-11,-412],[s*88,1,-620],35,54,9)
        segment(BRASS,[s*88,1,-608],[s*40,1,-661],25,33,6)
        hot.segment(accent,[s*144,-7,-410],[s*105,1,-618],11,21,3)
        for(let i=0;i<3;i++) {
          box(0x493367,s*(54+i*8),0,-83-i*37,26,85,35,8)
          hot.box(accent,s*(66+i*8),1,-83-i*37,7,55,16,2)
        }
      }
      for(let i=0;i<3;i++) {
        const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),2*Math.PI*i/3)
        rotor.extrude(0x493367,0,0,-491,66,[[33,63],[19,118],[-52,96],[-95,39],[-50,35]],q)
        rotor.extrude(accent,0,0,-491,69,[[20,80],[13,108],[-46,89],[-75,46],[-28,70]],q)
        rotor.extrude(BRASS,0,0,-491,72,[[18,79],[25,117],[-7,111],[-1,77]],q)
      }
      rotor.tube(STEEL,0,0,-491,73,81,44,12)
      hot.tube(accent,0,0,-493,56,96,31,12)
      tube(INK,0,0,-506,39,144,0,10)
      tube(0x493367,0,0,-561,48,31,12,10)
      hot.tube(accent,0,0,-613,16,111,0,8)
      return {front:-669,hold:-289,railHeight:96}
    }
  }
}
