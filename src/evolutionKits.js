import {Quaternion,Vector3} from 'three'

// Keep the factory action, optics and muzzle sockets. Each kit is assembled
// directly into the receiver, slide, rotor and emissive batches, so even an
// ornate variant costs no extra draw calls in the catalogue or in co-op.
const INK=0x100e21,NAVY=0x182b55,PLUM=0x452664,JADE=0x135447,RED=0xa51d36
const STEEL=0x435673,BRASS=0xb9612a,GOLD=0xffc45b,WHITE=0xf9f3dc,ICE=0x97e9ff
const sides=[-1,1]
const side=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),Math.PI/2)
const axis=new Vector3(0,0,1)
const turn=a=>new Quaternion().setFromAxisAngle(axis,a)

export function fitEvolutionKit({id,color:c},front,body,bolt,rotor,hot){
  const {box,segment,tube}=body
  // Tapered and faceted fins. The side profile uses forward and up as
  // coordinates, allowing mirrored pairings without reversing winding.
  function fin(x,y,z,reach,rise,width,tint,edge=c,part=body){
    const len=Math.hypot(reach,rise)
    const point=(u,v)=>[reach*u-rise/len*v*width,rise*u+reach/len*v*width]
    part.extrude(tint,x,y,z,24,[point(-.12,0),point(.25,-.61),point(1,0),point(.31,.48)],side)
    const inlay=part===body?hot:part
    inlay.extrude(edge,x,y,z,27,[point(.05,0),point(.27,-.32),point(.92,0),point(.28,.03)],side)
  }
  function jewel(x,y,z,r,metal=GOLD,gem=c){
    tube(metal,x,y,z,r,15,0,8,side)
    tube(INK,x,y,z,r*.8,19,0,8,side)
    hot.tube(gem,x,y,z,r*.58,23,0,4,side)
  }
  function collar(z,r,n,metal=GOLD,detail=c){
    tube(metal,0,0,z,r,17,r-11,16)
    hot.tube(detail,0,0,z+9,r-6,9,r-15,16)
    for(let i=0;i<n;i++){
      const q=turn(2*Math.PI*i/n)
      body.extrude(metal,0,0,z,23,[[-13,r-6],[0,r-24],[13,r-6],[0,r+17]],q)
      hot.extrude(detail,0,0,z,26,[[-7,r-6],[0,r-16],[7,r-6],[0,r+9]],q)
    }
  }
  function nozzle(x,y,z,length,r,tint){
    tube(tint,x,y,z+length/2,r,length,r*.44,8)
    tube(INK,x,y,z+12,r+3,19,r*.5,8)
    hot.tube(c,x,y,z+26,r+5,9,r*.55,8)
    hot.tube(c,x,y,z+length-11,r+3,8,r*.53,8)
  }
  function plumes(x,y,z,n,length,rise,tint){
    for(let i=0;i<n;i++){
      const dx=x+Math.sign(x)*i*9
      fin(dx,y-i*22,z+i*13,-length+i*14,rise-i*39,42,i%2?tint:INK,c)
    }
  }
  function boltFork(x,y,z,size,metal=GOLD){
    const p=(u,v)=>[x,y+v*size,z-u*size]
    const points=[p(0,0),p(.41,.21),p(.31,-.13),p(1,.12)]
    for(let i=1;i<points.length;i++){
      segment(metal,points[i-1],points[i],24,33,5)
      const a=points[i-1],b=points[i]
      hot.segment(c,a.map((v,j)=>v*.96+b[j]*.04),b.map((v,j)=>v*.96+a[j]*.04),29,14,3)
    }
  }
  switch(id){
    case 'smg':
      for(const s of sides){
        segment(STEEL,[s*34,1,-156],[s*88,7,-245],43,66)
        nozzle(s*86,7,front-41,184,30,INK)
        fin(s*91,18,-266,85,78,39,BRASS)
        fin(s*92,-8,-268,94,-64,36,GOLD)
        hot.tube(c,s*86,7,-212,22,17,10,8)
      }
      break
    case 'shotgun':
      // Twin seismic pistons and the teeth of a battering ram.
      box(RED,0,-8,-448,186,119,78,16)
      for(const s of sides){
        bolt.box(STEEL,s*96,-7,-410,58,139,145,10)
        for(const y of [-51,36]){
          bolt.tube(BRASS,s*96,y,-449,31,135,0,8)
          bolt.tube(c,s*96,y,-506,36,13,0,8)
          bolt.tube(INK,s*96,y,-530,32,28,0,8)
        }
        for(let i=0;i<3;i++)bolt.box(c,s*126,-5,-367-i*38,9,83,18,3,.34)
        fin(s*82,-37,-460,67,-98,48,INK)
      }
      break
    case 'rifle':
      for(const s of sides){
        box(NAVY,s*60,-4,-300,47,107,256,11)
        for(let i=0;i<4;i++){
          const z=-217-i*60
          box(STEEL,s*79,13,z,42,128,42,7)
          hot.box(c,s*102,40,z,9,42,16,2)
        }
        fin(s*94,-8,-304,14,-113,127,GOLD)
        jewel(s*107,-10,-318,39,WHITE)
        segment(RED,[s*42,-27,126],[s*46,-56,330],23,55)
      }
      break
    case 'revolver':
      for(const s of sides){
        box(JADE,s*38,8,-247,37,77,105,14)
        fin(s*64,18,-229,-96,83,64,JADE)
        fin(s*46,-21,-281,47,-95,37,WHITE)
        jewel(s*63,9,-259,23)
        for(let i=0;i<3;i++)fin(s*46.2,1,-214+i*36,-25,-68,26,INK,c,bolt)
      }
      break
    case 'marksman':
      for(const s of sides){
        segment(RED,[s*44,-8,-236],[s*91,18,-422],37,71)
        plumes(s*95,25,-421,4,187,125,RED)
        jewel(s*111,14,-411,32,GOLD,WHITE)
        fin(s*46,7,173,-187,-54,61,RED)
      }
      collar(-533,74,8)
      break
    case 'minigun':
    case 'cyclone':{
      const tornado=id==='cyclone'
      const count=tornado?6:9
      for(let i=0;i<count;i++){
        const q=turn(i*Math.PI*2/count)
        for(let j=0;j<(tornado?3:1);j++){
          const r=tornado?133-j*16:127,z=tornado?-311-j*101:-431
          rotor.extrude(tornado?RED:NAVY,0,0,z,tornado?53:178,
            [[-21,78],[16,71],[44,r-12],[5,r]],q)
          rotor.extrude(c,0,0,z,tornado?56:182,[[1,88],[17,85],[35,r-15],[14,r-6]],q)
        }
      }
      for(const s of sides){
        box(tornado?RED:NAVY,s*99,-3,-168,26,108,148,8)
        for(let i=0;i<3;i++)hot.box(c,s*114,1,-123-i*41,8,72,21,3,tornado?.48:-.48)
      }
      break
    }
    case 'plasma':
      for(const s of sides){
        tube(NAVY,s*72,1,-263,35,162,0,8)
        for(let i=0;i<5;i++)tube(GOLD,s*72,1,-202-i*29,40,12,0,8)
        for(const t of sides){
          segment(STEEL,[s*77,0,-302],[s*112,t*76,-420],25,25)
          hot.tube(c,s*112,t*76,-425,20,45,0,6)
        }
        boltFork(s*112,36,-330,134,WHITE)
      }
      break
    case 'railgun':
      for(const s of sides){
        segment(PLUM,[s*59,0,-315],[s*99,4,-599],44,85)
        for(const t of sides){
          fin(s*108,t*28,-543,-231,t*73,67,NAVY)
          fin(s*87,t*31,-392,-178,t*63,51,PLUM,ICE)
        }
        jewel(s*124,3,-539,32,ICE)
      }
      for(const y of [-31,31])nozzle(0,y,-614,114,21,INK)
      break
    case 'echo':
      for(let i=0;i<3;i++)collar(-241-i*62,49+i*8,4,JADE)
      for(const s of sides){
        segment(INK,[s*41,-16,-161],[s*78,-22,-371],14,28,4)
        jewel(s*52,11,-161,33,WHITE)
        hot.segment(c,[s*55,4,-128],[s*51,4,-32],9,10,2)
      }
      break
    case 'hydra':
      for(const s of sides){
        segment(RED,[s*44,1,-231],[s*92,8,-316],39,71)
        nozzle(s*89,8,-417,119,30,BRASS)
        fin(s*91,25,-330,-68,63,38,RED)
        fin(s*88,-5,-323,-53,-73,37,INK)
        jewel(s*118,8,-325,19)
      }
      break
    case 'wasp':
      for(const s of sides){
        for(let i=0;i<2;i++){
          const x=s*(76+i*22)
          segment(INK,[s*40,1,-279],[x,16,-320],31,35)
          fin(x,18,-301,-168+i*81,93+i*29,57,STEEL,WHITE)
        }
        for(let i=0;i<3;i++){
          tube(INK,s*91,-15,-221-i*51,31,40,0,6,side)
          hot.tube(c,s*91,-15,-221-i*51,24,44,15,6,side)
        }
        nozzle(s*72,1,-432,116,17,GOLD)
      }
      break
    case 'razor':
      for(const s of sides){
        segment(RED,[s*43,-6,-249],[s*107,6,-532],44,63)
        for(let i=0;i<4;i++)fin(s*(69+i*16),7,-302-i*61,96,79+i*9,51,WHITE)
        fin(s*101,-2,-494,133,-111,89,STEEL)
      }
      break
    case 'thunder':
      for(const s of sides){
        for(let i=0;i<3;i++){
          const x=s*(79+i*17)
          tube(NAVY,x,6,-285-i*66,39,42,0,8,side)
          hot.tube(c,x,6,-285-i*66,31,47,23,8,side)
          boltFork(x,26,-269-i*66,143,STEEL)
        }
        fin(s*89,3,-311,-81,105,47,NAVY)
      }
      break
    case 'lynx':
    case 'jackal':{
      const cat=id==='lynx'
      const x=cat?72:62,z=cat?-394:-233
      for(const s of sides){
        box(INK,s*x,1,z,cat?68:51,95,142,18)
        fin(s*x,25,z,-45,cat?97:81,60,cat?INK:BRASS)
        fin(s*(x+14),6,z,cat?146:93,-19,54,STEEL)
        fin(s*(x+23),-14,z-40,19,cat?-59:-69,21,WHITE)
        jewel(s*(x+33),14,z-9,20)
        if(cat)for(let i=0;i<3;i++)fin(s*54,25,-181-i*43,39,-78,22,INK)
      }
      if(!cat)nozzle(0,38,-361,121,22,BRASS)
      break
    }
    case 'bison':
      box(JADE,0,-8,-367,211,119,109,17)
      for(const s of sides){
        segment(BRASS,[s*88,0,-348],[s*163,6,-397],51,57)
        fin(s*162,3,-394,116,115,73,WHITE)
        jewel(s*111,1,-362,35)
        nozzle(s*54,0,-583,184,24,INK)
      }
      break
    case 'harpoon':
      for(const s of sides){
        fin(s*216,5,-354,89,121,57,JADE)
        fin(s*205,0,-362,109,-117,57,JADE)
        jewel(s*230,0,-350,27,GOLD,ICE)
        for(let i=0;i<3;i++)fin(s*(64+i*16),2,-248-i*67,-38,63+i*31,52,NAVY)
        segment(GOLD,[s*39,0,-218],[s*104,0,-431],36,39)
      }
      break
    case 'orion':
      nozzle(0,47,-635,218,24,BRASS)
      for(const s of sides){
        const stars=[[61,24,-207],[75,-19,-281],[84,44,-359],[88,-11,-441],[85,39,-516]]
        for(const [i,[x,y,z]] of stars.entries()){
          if(i){
            const [u,v,w]=stars[i-1]
            hot.segment(WHITE,[s*u,v,w],[s*x,y,z],11,10,3)
          }
          segment(NAVY,[s*36,0,z],[s*x,y,z],25,25)
          jewel(s*x,y,z,i===2?32:22)
        }
      }
      break
    case 'viper':
      for(const s of sides){
        box(JADE,s*51,3,-310,49,77,122,16)
        for(let i=0;i<3;i++)fin(s*(68+i*11),13,-291-i*37,-77,66+i*16,39,JADE)
        segment(INK,[s*67,0,-323],[s*79,0,-452],45,64)
        fin(s*86,-11,-433,64,-102,50,WHITE)
        jewel(s*104,7,-423,21)
      }
      break
    case 'nova':
      collar(-350,81,8,PLUM,WHITE)
      for(let i=0;i<16;i++){
        const q=turn(Math.PI*i/8)
        const r=i%2?109:131
        rotor.extrude(GOLD,0,0,-492,31,[[-16,83],[0,62],[16,83],[0,r]],q)
        rotor.extrude(c,0,0,-492,35,[[-11,84],[0,71],[11,84],[0,r-7]],q)
      }
      break
    case 'prism':
      for(const s of sides){
        nozzle(s*89,0,-659,161,22,NAVY)
        for(let i=0;i<3;i++){
          const x=s*(87+i*19)
          fin(x,2,-352-i*77,89,118-i*21,74,NAVY,[0xff74b0,c,0xffed81][i])
          fin(x+s*4,-9,-357-i*77,51,-89+i*17,41,ICE)
        }
        jewel(s*92,0,-317,31,ICE)
      }
      break
    case 'pulsar':
      for(const s of sides){
        segment(PLUM,[s*57,-13,-249],[s*142,1,-394],47,84)
        for(const t of sides){
          segment(PLUM,[s*138,1,-390],[s*107,t*72,-534],35,54)
          nozzle(s*107,t*72,-618,106,22,t>0?RED:NAVY)
          hot.segment(t>0?0xff468a:ICE,[s*156,1,-391],[s*124,t*72,-532],14,16,4)
        }
        jewel(s*163,2,-394,32)
      }
      break
    case 'samum':
      nozzle(0,58,-447,149,21,BRASS)
      for(const s of sides){
        for(let i=0;i<3;i++){
          fin(s*(56.3+i*12),24-i*28,-359+i*31,-191,74-i*68,49,i===1?INK:BRASS)
        }
        jewel(s*72,1,-297,28)
      }
      break
    case 'mantis':
      for(const s of sides){
        segment(JADE,[s*76,4,-280],[s*136,79,-356],47,45)
        fin(s*131,78,-353,163,-122,66,WHITE)
        fin(s*121,26,-317,94,-123,47,JADE)
        jewel(s*147,74,-358,29,STEEL)
      }
      break
    case 'anvil':
      for(const s of sides){
        segment(RED,[s*67,-22,-258],[s*136,0,-367],54,96)
        for(let i=0;i<3;i++){
          const z=-367-i*79
          box(INK,s*123,12,z,48,158-i*27,62,7)
          hot.box(c,s*148,12,z,9,123-i*25,32,3)
          box(BRASS,s*123,85-i*13,z,57,21,71,6)
        }
        fin(s*105,1,-554,119,-122,79,BRASS)
      }
      break
    case 'shuriken':
      for(let i=0;i<4;i++){
        const q=turn(Math.PI/4+i*Math.PI/2)
        rotor.extrude(INK,0,0,-474,24,[[-22,39],[25,44],[31,93],[-61,149]],q)
        rotor.extrude(c,0,0,-474,28,[[15,59],[29,93],[-54,141]],q)
      }
      for(const s of sides)plumes(s*74,9,-329,3,121,79,PLUM)
      break
    case 'eclipse':
      for(const s of sides){
        tube(INK,s*147,4,-509,84,38,0,16,side)
        hot.tube(c,s*147,4,-509,88,41,74,16,side)
        tube(INK,s*147,4,-493,73,45,0,16,side)
        for(let i=0;i<6;i++)fin(s*148,2,-513,134*Math.cos(i*Math.PI/3),132*Math.sin(i*Math.PI/3),44,PLUM,ICE)
      }
      break
    case 'rook':
      for(const s of sides){
        nozzle(s*35,2,-308,99,19,NAVY)
        plumes(s*57,16,-214,4,165,83,NAVY)
        jewel(s*68,11,-218,23,STEEL)
      }
      break
    case 'talon':
      for(const s of sides){
        segment(BRASS,[s*46,-5,-189],[s*89,1,-314],48,53)
        plumes(s*82,15,-287,3,139,116,WHITE)
        for(let i=0;i<3;i++)fin(s*(66+i*14),8,-357+i*24,43,-89,28,GOLD)
        jewel(s*112,6,-304,27)
      }
      break
    case 'spark':
      for(const s of sides){
        segment(NAVY,[s*53,0,-205],[s*91,4,-399],44,55)
        boltFork(s*95,5,-275,239)
        jewel(s*112,9,-369,44,WHITE)
      }
      collar(-527,78,6,NAVY)
      break
    case 'phantom':
      for(const s of sides){
        tube(PLUM,s*69,1,-235,52,54,0,8,side)
        jewel(s*98,5,-246,29,ICE)
        for(let i=0;i<3;i++)fin(s*(73+i*12),25-i*21,-240,-182+i*18,64-i*65,37,PLUM)
        fin(s*66,2,-253,129,75,47,ICE)
      }
      break
    case 'trident':
      for(const s of sides){
        segment(NAVY,[s*61,-7,-327],[s*123,1,-479],45,87)
        nozzle(s*122,1,-726,268,32,GOLD)
        fin(s*122,4,-658,-89,121,62,NAVY)
        fin(s*122,-6,-658,-89,-121,62,NAVY)
        jewel(s*144,2,-479,38,GOLD,WHITE)
      }
      break
    case 'dragon':
      for(const s of sides){
        box(RED,s*74,2,-503,62,115,118,17)
        for(let i=0;i<4;i++)fin(s*(101.3+i*12),17,-503,-213+i*38,121-i*61,66,i%2?BRASS:RED)
        fin(s*75,25,-542,89,85,44,INK)
        jewel(s*119,4,-508,34,GOLD,0xffdc4f)
      }
      break
    case 'aurora':
      for(const s of sides){
        for(let i=0;i<5;i++){
          const x=s*(91+i*6),z=-262-i*58
          const h=94-19*Math.abs(i-2)
          fin(x,2,z,39,h+32,48,ICE)
          fin(x+s*2,-6,z,17,-h,34,NAVY)
          jewel(x,3,z,20,WHITE)
        }
        segment(NAVY,[s*62,0,-255],[s*121,0,-527],38,33)
      }
      break
    case 'reaper':
      for(const s of sides){
        segment(INK,[s*97,3,-219],[s*143,23,-488],39,52)
        fin(s*143,13,-503,-121,126,78,WHITE)
        fin(s*145,92,-439,213,-57,59,WHITE)
        fin(s*146,33,-613,12,-126,42,STEEL)
        jewel(s*164,27,-491,32,RED)
      }
      break
    case 'quasar':
      for(const s of sides){
        segment(PLUM,[s*51,0,-216],[s*104,6,-354],44,73)
        nozzle(s*98,5,-498,162,27,INK)
        fin(s*92,11,-366,-85,91,39,WHITE)
        fin(s*95,-6,-365,-74,-95,39,PLUM)
        jewel(s*121,8,-349,28,ICE)
      }
      break
    case 'seraph':
      for(const s of sides){
        segment(GOLD,[s*53,0,-219],[s*121,8,-314],49,63)
        plumes(s*128,30,-316,5,109,126,WHITE)
        jewel(s*142.5,6,-314,35,GOLD,WHITE)
      }
      collar(-299,84,6,GOLD,WHITE)
      break
    case 'judgement':
      for(let i=0;i<9;i++){
        const a=i*2*Math.PI/9
        const x=147*Math.sin(a),y=147*Math.cos(a)
        nozzle(x,y,-718,206,21,NAVY)
        hot.tube(c,x,y,-744,9,78,0,6)
        tube(GOLD,x,y,-545,26,13,12,8)
      }
      collar(-581,146,9)
      break
  }
}
