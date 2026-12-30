import {Quaternion,Vector3} from 'three'

// Relic silhouettes use the factory receiver, moving parts and attachment
// sockets. All ornaments, even the moving ones, stay in the same mesh batches.
const INK=0x141328,NAVY=0x192f57,STEEL=0x516380,WHITE=0xf5f4e3,ICE=0x90dafa
const GOLD=0xffc749,COPPER=0xaf5930,WOOD=0x7d3523,RED=0xaf183b,TEAL=0x11666a,PURPLE=0x57267c
const sides=[-1,1]
const side=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),Math.PI/2)
const axis=new Vector3(0,0,1)
const turn=a=>new Quaternion().setFromAxisAngle(axis,a)

const spin={compass:0,lotus:.55,tempest:2.6,abyss:-.62}
export function turnRelic(id,rotor,dt,shot){
  if(!(id in spin))return
  // Integrate over the stroke, so a dropped frame doesn't skip a step.
  const step=Math.min(1,shot/.14)-Math.max(0,Math.min(1,(shot-dt)/.14))
  rotor.rotation.z+=spin[id]*dt+step*(id==='compass'?Math.PI/4:id==='lotus'?Math.PI/12:spin[id]*.55)
}

// A two-facet blade, feather or ice shard. Outline axes point forward and up.
function blade(body,hot,x,y,z,length,rise,width,tint,edge){
  const n=Math.hypot(length,rise)
  const p=(u,v)=>[u*length-rise*v*width/n,u*rise+length*v*width/n]
  body.extrude(tint,x,y,z,23,[p(-.1,0),p(.26,-.53),p(1,0),p(.38,.47)],side)
  hot.extrude(edge,x,y,z,26,[p(.03,0),p(.23,-.33),p(.94,0),p(.38,.05)],side)
}

// Millimetre depths returned here also locate the muzzle flash and tracers.
export function fitRelicKit({id,color:c,evolved:e},body,bolt,rotor,hot){
  const {box,tube,segment}=body
  function medallion(x,y,z,r,metal=GOLD){
    tube(metal,x,y,z,r,17,0,10,side)
    tube(INK,x,y,z,r*.79,21,0,10,side)
    hot.tube(c,x,y,z,r*.58,24,0,6,side)
  }
  switch(id){
    case 'rivet':
      bolt.box(c,0,4,-177,103,90.4,175,12)
      tube(STEEL,0,0,-291,39,88,13,8)
      for(let i=0;i<4;i++)tube(i%2?INK:c,0,0,-268-i*15,45,11,15,8)
      tube(INK,0,0,-346,27,42,12,8)
      for(const s of sides){
        // Canted warning stripes and a stack of visible steel fasteners.
        for(let i=0;i<4;i++)bolt.box(INK,s*52,5,-126-i*29,7,59,15,2,-.44)
        box(STEEL,s*30,-74,-186,15,81,98,4)
        for(let i=0;i<4;i++)tube(WHITE,s*37,-49-i*17,-186,7,96,0,6)
        if(e){
          tube(INK,s*59,0,-248,32,214,11,8)
          tube(c,s*59,0,-294,34,93,15,8)
          for(let i=0;i<4;i++)hot.tube(GOLD,s*59,0,-178-i*17,36,9,13,8)
          tube(STEEL,s*59,0,-371,19,51,9,8)
        }
      }
      return -367
    case 'coach':
      // Twin brass-lined barrels with a walnut pump and exposed hammers.
      bolt.box(WOOD,0,-39,-294,146,60,169,12)
      for(const s of sides){
        tube(COPPER,s*31,3,-384,37,131,20,8)
        for(const z of [-341,-432])tube(c,s*31,3,z,38,12,21,8)
        box(WOOD,s*44,-8,221,19,64,147,8,.24)
        box(COPPER,s*59,2,-154,19,77,133,9)
        medallion(s*69,2,-154,25)
        segment(c,[s*41,23,-98],[s*48,71,-62],13,27,3)
        if(e){
          tube(INK,s*81,0,-292,34,164,0,8)
          for(let i=0;i<4;i++)hot.tube(c,s*81,0,-248-i*32,37,14,0,8)
          blade(body,hot,s*83,17,-351,-140,102,57,WHITE,GOLD)
          blade(body,hot,s*83,-13,-351,-136,-92,51,WHITE,GOLD)
        }
      }
      return -450
    case 'compass':
      tube(TEAL,0,0,-493,45,149,18,8)
      rotor.tube(GOLD,0,0,-507,e?149:103,16,e?139:93,24)
      rotor.tube(INK,0,0,-507,59,27,42,12)
      for(let i=0;i<(e?8:4);i++){
        const q=turn(i*Math.PI/(e?4:2)),r=e?161:112
        rotor.extrude(i===0?RED:WHITE,0,0,-507,23,[[-25,66],[0,38],[25,66],[0,r]],q)
        rotor.extrude(c,0,0,-507,26,[[-15,68],[0,51],[13,68],[0,r-12]],q)
      }
      for(const s of sides){
        box(TEAL,s*48,-1,-299,22,82,196,9)
        medallion(s*63,1,-296,40)
        if(e)blade(body,hot,s*61,18,-346,-142,90,52,GOLD,c)
      }
      return -568
    case 'spear':
      bolt.tube(c,0,25,-470,16,453,0,6)
      for(const s of sides){
        tube(STEEL,s*66,0,-348,29,235,0,8)
        for(let i=0;i<4;i++)tube(c,s*66,0,-316-i*33,32,14,0,8)
        segment(INK,[s*49,1,-295],[s*108,7,-617],28,53)
        segment(c,[s*55,27,-296],[s*107,35,-616],18,12,4)
        blade(body,hot,s*19,12,-613,130,0,89,WHITE,c)
        if(e){
          for(let i=0;i<3;i++)blade(body,hot,s*(81+i*16),19,-372-i*64,-161,131-i*24,53,GOLD,c)
          blade(body,hot,s*93,7,-556,146,-73,68,GOLD,c)
        }
      }
      return -743
    case 'scorpion':
      tube(INK,0,0,-389,33,116,14,8)
      for(const s of sides){
        // Segmented tail curves back over a venom tank on each shoulder.
        tube(0x35622b,s*54,0,-151,31,135,0,8)
        for(let i=0;i<3;i++)hot.tube(c,s*54,0,-112-i*36,33,15,0,8)
        for(let i=0;i<(e?6:4);i++){
          const a=i*.46,x=s*(57+i*9),y=33+Math.sin(a)*67,z=-306+Math.cos(a)*84
          box(INK,x,y,z,38,47,51,10,-a)
          hot.box(c,x+s*17,y,z,9,21,39,3,-a)
        }
        blade(body,hot,s*(e?102:83),e?81:98,e?-362:-297,e?159:124,-91,43,WHITE,c)
        if(e)blade(body,hot,s*72,-4,-298,142,-78,69,0x35622b,c)
      }
      return -447
    case 'bell':
      // A stepped flared horn with a narrow luminous lip.
      for(let i=0;i<6;i++){
        const r=37+i*i*2.35
        tube(i%2?COPPER:c,0,0,-318-i*21,r,26,r-17,12)
      }
      hot.tube(c,0,0,-437,97,9,79,12)
      for(const s of sides){
        box(WOOD,s*32,-112,11,11,106,65,6,-.17)
        if(e){
          segment(COPPER,[s*29,0,-203],[s*106,4,-311],36,51)
          for(let i=0;i<4;i++)tube(i%2?GOLD:WOOD,s*106,4,-279-i*24,25+i*9,28,12+i*9,10)
          for(let i=0;i<3;i++)blade(body,hot,s*(79+12*i),18,-319,-139,142-i*46,41,WHITE,c)
        }
      }
      return -442
    case 'lotus':
      tube(0xac3078,0,0,-456,66,92,28,10)
      hot.tube(WHITE,0,0,-512,37,54,23,10)
      for(let i=0;i<(e?12:6);i++){
        const q=turn(i*Math.PI/(e?6:3)),r=e&&i%2?151:107,z=e&&i%2?-418:-469
        rotor.extrude(i%2?0xa62273:0xffbbe3,0,0,z,84,[[-35,73],[0,41],[35,73],[0,r]],q)
        rotor.extrude(c,0,0,z,89,[[-22,74],[0,53],[22,74],[0,r-9]],q)
      }
      for(const s of sides)for(let i=0;i<(e?4:2);i++)
        blade(body,hot,s*(54+i*13),13-i*21,-349,-140,79-i*28,62,TEAL,c)
      return -539
    case 'icicle':
      for(const s of sides){
        box(NAVY,s*71,2,-342,32,102,266,10)
        blade(body,hot,s*37,0,-518,238,-12,109,ICE,c)
        for(let i=0;i<(e?6:3);i++){
          const x=s*(76+i*12),z=-251-i*52
          blade(body,hot,x,16,z,150,56+i*21,48,i%2?WHITE:ICE,c)
          if(e)blade(body,hot,x,-17,z,107,-83,46,NAVY,c)
        }
      }
      hot.tube(c,0,0,-644,15,212,0,6)
      return -756
    case 'kraken':
      // Twin (or triple) segmented tentacles follow the spinning cluster.
      for(let j=0;j<(e?3:2);j++){
        let last
        for(let i=0;i<12;i++){
          const angle=j*Math.PI*2/(e?3:2)+i*.38,r=106+Math.sin(i*.62)*(e?46:17)
          const x=Math.sin(angle)*r,y=Math.cos(angle)*r,z=-248-i*28
          if(last)rotor.segment(TEAL,last,[x,y,z],40,41,9)
          last=[x,y,z]
          rotor.tube(i%2?TEAL:NAVY,x,y,z,31,53,0,8)
          rotor.tube(c,x*1.17,y*1.17,z,17,33,8,8)
        }
      }
      for(const s of sides){
        box(TEAL,s*85,-4,-198,47,108,151,17)
        medallion(s*109,9,-178,36)
        if(e)blade(body,hot,s*93,13,-234,-181,96,85,NAVY,c)
      }
      return -578
    case 'phoenix':
      tube(RED,0,0,-466,74,108,52,10)
      for(const s of sides){
        segment(GOLD,[s*44,-11,-459],[s*92,16,-363],39,71)
        medallion(s*110,11,-377,30)
        for(let i=0;i<(e?6:4);i++){
          const x=s*(82+i*13)
          blade(body,hot,x,31-i*17,-402+i*21,e?-239:-174,(e?190:114)-i*37,59,i%2?RED:GOLD,c)
        }
        if(e)blade(body,hot,s*77,0,-363,193,-93,72,RED,GOLD)
      }
      return -557
    case 'nebula':
      tube(PURPLE,0,0,-531,45,241,26,10)
      for(let i=0;i<4;i++)hot.tube(c,0,0,-477-i*49,48,13,27,10)
      for(const s of sides){
        box(NAVY,s*52,1,-308,16,91,224,7)
        let prev=[s*52,0,-188]
        for(let i=0;i<(e?8:5);i++){
          const y=Math.sin(i*2.41)*(e?93:56),x=s*(68+i*8),z=-218-i*(e?55:82)
          const p=[x,y,z]
          hot.segment(c,prev,p,8,8,2)
          medallion(x,y,z,i%2?18:27,i%2?c:GOLD)
          prev=p
        }
        if(e)blade(body,hot,s*83,-2,-279,-171,109,57,PURPLE,WHITE)
      }
      return -652
    case 'tempest':
      tube(NAVY,0,0,-467,67,156,29,10)
      rotor.tube(WHITE,0,0,-467,e?148:104,23,e?135:92,20)
      for(let i=0;i<(e?10:6);i++){
        const q=turn(i*Math.PI/(e?5:3)),r=e?142:97
        rotor.extrude(0x315eae,0,0,-467,72,[[-24,41],[11,47],[42,r],[-4,r]],q)
        rotor.extrude(c,0,0,-467,77,[[-16,47],[-1,51],[34,r-4],[17,r-4]],q)
      }
      for(const s of sides){
        tube(WHITE,s*63,3,-237,26,219,0,8)
        if(e)for(let i=0;i<3;i++)blade(body,hot,s*(82+i*21),6,-323,-168,137-i*61,54,NAVY,c)
      }
      return -545
    case 'chronos':
      // Twin clock faces with radial teeth, hands and inset jewels.
      for(const s of sides){
        const x=s*46
        tube(COPPER,x,0,-239,75,31,0,16,side)
        tube(INK,x,0,-239,62,35,0,16,side)
        for(let i=0;i<12;i++){
          const a=i*Math.PI/6
          box(GOLD,x,78*Math.cos(a),-239+78*Math.sin(a),26,19,16,3,a)
          hot.box(c,x,53*Math.cos(a),-239+53*Math.sin(a),39,13,6,1,a)
        }
        segment(WHITE,[s*68,0,-239],[s*68,41,-250],6,6,1)
        segment(c,[s*68,0,-239],[s*68,-14,-213],7,7,2)
        medallion(s*70,0,-239,12)
        if(e)for(let i=0;i<4;i++)blade(body,hot,s*(64+i*9),26-i*21,-182,-137,123-i*43,45,GOLD,WHITE)
      }
      tube(GOLD,0,0,-351,51,81,19,10)
      for(let i=0;i<3;i++)hot.tube(c,0,0,-335-i*22,55,11,22,10)
      return -391
    case 'abyss':
      tube(INK,0,0,-527,79,156,38,12)
      rotor.tube(RED,0,0,-571,e?156:119,31,e?133:96,16)
      for(let i=0;i<(e?16:10);i++){
        const q=turn(i*Math.PI/(e?8:5)),r=e?144:107
        rotor.extrude(i%2?WHITE:c,0,0,-571,36,[[-17,r+4],[8,r-54],[17,r+4]],q)
      }
      for(const s of sides)for(const h of sides){
        segment(RED,[s*55,h*19,-209],[s*129,h*66,-441],54,58)
        hot.segment(c,[s*76,h*35,-224],[s*154,h*75,-437],16,19,4)
        blade(body,hot,s*133,h*57,-424,218,h*82,95,INK,c)
        if(e)for(let i=0;i<3;i++)
          blade(body,hot,s*(113+i*27),h*54,-411,-193+i*36,h*(157-i*23),63,RED,WHITE)
      }
      hot.tube(c,0,0,-621,31,113,19,8)
      return -678
  }
}
