import * as T from 'three'
import {sfx} from './audio.js'

// r is the effect radius. The small inset at its centre is the trigger.
// All damaging mechanisms have both an audible and a visual wind-up.
const types={
  market:{hint:'Dywan z przyprawami • Wbiegnij na dywan, by odepchnąć wrogów.',color:0xffcb49,sound:'worldSilk',r:6,cycle:6,duration:.52},
  jungle:{hint:'Jadowity kwiat • Zwab wrogów do trującej chmury i wycofaj się.',color:0xbdff47,sound:'worldBloom',r:3.1,cycle:5,warn:1.15,duration:1.65},
  crater:{hint:'Gejzer lawy • Uciekaj z rozgrzanych kręgów przed wybuchem.',color:0xff651e,sound:'worldLava',r:2.7,cycle:4.7,warn:1.4,duration:.83},
  harbor:{hint:'Wir portowy • Stań na kotwicy, by ściągnąć wrogów w jedno miejsce.',color:0x42ebff,sound:'worldTide',r:7,cycle:7,duration:1.85},
  alpine:{hint:'Ślizgawka • Wbiegnij na lód, by wykonać dodatkowy wślizg.',color:0x99faff,sound:'worldSkate',r:1.32,local:true,duration:.6},
  sakura:{hint:'Gong • Nadepnij na złoty krąg, by ogłuszyć pobliskich wrogów.',color:0xffafbf,sound:'worldGong',r:7.5,cycle:8,duration:1.75},
  neon:{hint:'Teleport • Wejdź w błękitny pierścień, by przenieść się do drugiego.',color:0x34faff,sound:'worldNeon',r:1.15,local:true,duration:.61},
  desert:{hint:'Kolce • Przeskocz nad pułapką, gdy zapulsuje na czerwono.',color:0xffae38,sound:'worldSpikes',r:1.64,cycle:3.25,warn:.72,duration:.44},
  fungus:{hint:'Sprężysty grzyb • Wskocz na kapelusz, by wybić się ponad dachy.',color:0x72ffd5,sound:'worldBounce',r:1.18,local:true,duration:.77},
  void:{hint:'Antygrawitacja • Stań na runie, by unieść się w powietrze.',color:0xdb87ff,sound:'worldVoid',r:1.55,local:true,duration:1.45}
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const tau=2*Math.PI
const clamp=T.MathUtils.clamp

// Pick from the best of several samples in distinct parts of the arena.
// Keep a clear vertical shaft for teleports, jumps and levitation.
export function mechanismSites(data,theme,random){
  const blocks=[...data.obstacles,...(data.upperCover??[]),...(data.mapDetails.buildings??[])]
  const points=[]
  for(let i=0;i<(theme==='neon'?2:3);i++){
    let best,score=-Infinity
    for(let n=0;n<440;n++){
      const x=random()*48-24,z=random()*40-20
      const p=new T.Vector3(x,0,z)
      if(distance(p,data.spawn)<10||distance(p,data.chest)<7||distance(p,data.exit)<7)continue
      // Neither the opening squad nor a reinforcement should spawn on a
      // trigger or arrive in an already active damage radius.
      const buffer=types[theme].warn?types[theme].r+.5:2.1
      if(data.enemySpawns.some(q=>(q.x-x)**2+(q.z-z)**2<buffer**2))continue
      const separation=points.reduce((d,q)=>Math.min(d,distance(p,q)),60)
      if(separation<11)continue
      let clear=6
      for(const b of blocks){
        clear=Math.min(clear,Math.hypot(Math.max(0,Math.abs(b.x-x)-b.w/2),Math.max(0,Math.abs(b.z-z)-b.d/2)))
        if(clear<1.75)break
      }
      if(clear<1.75)continue
      const target=i===0?{x:0,z:13}:i===1?{x:0,z:-11}:{x:0,z:1}
      const value=clear*1.35+Math.min(separation,theme==='neon'?35:17)-.37*distance(p,target)
      if(value>score){best=p;score=value}
    }
    if(best)points.push(best)
  }
  return points
}

// Batch the permanent voxel sculptures and the animated light accents
// independently. Extra sites cost instances, not additional draw calls.
function sculptures(root,sites,theme,color){
  const group=new T.Group()
  group.name='World mechanisms'
  root.add(group)
  const cube=new T.BoxGeometry(),matrix=new T.Object3D(),tint=new T.Color()
  function batch(lit,count){
    const material=lit?new T.MeshStandardMaterial({roughness:.65}):new T.MeshBasicMaterial()
    const mesh=new T.InstancedMesh(cube,material,count)
    mesh.count=0
    mesh.receiveShadow=lit
    if(!lit){
      mesh.frustumCulled=false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    }
    group.add(mesh)
    return mesh
  }
  const base=batch(true,384),light=batch(false,448)
  let current,s
  function box(x,y,z,w,h,d,c,angle=0,tilt=0){
    matrix.position.set(s.x+x,y,s.z+z)
    matrix.rotation.set(tilt,angle,0,'YXZ')
    matrix.scale.set(w,h,d)
    matrix.updateMatrix()
    current.setMatrixAt(current.count,matrix.matrix)
    current.setColorAt(current.count++,tint.setHex(c))
  }
  function spoke(a,r,y,w,h,d,c,tilt=0){
    box(Math.sin(a)*r,y,Math.cos(a)*r,w,h,d,c,a,tilt)
  }
  function ring(n,r,y,w,h,d,c,phase=0){
    for(let i=0;i<n;i++)spoke(tau*i/n+phase,r,y,w,h,d,c)
  }
  current=base
  for(const site of sites){
    s=site
    const gold=0xefaa39,bronze=0x8c4c27,ink=0x292138
    switch(theme){
      case 'market':
        box(0,.028,0,1.96,.055,2.4,0x94182d)
        for(const k of [-1,1]){
          for(let i=-6;i<=6;i++)box(.144*i,.033,k*1.29,.072,.062,.22,gold)
          for(const [x,c] of [[.91,gold],[.78,0x127c84],[.68,0xffdb94]])
            box(k*x,.06,0,.066,.027,2.38,c)
        }
        for(const [w,c] of [[.91,gold],[.76,0x16706f],[.57,0xffcb66],[.37,0x821f36]])
          box(0,.095-w*.023,0,w,.031,w,c,Math.PI/4)
        for(let i=0;i<8;i++){
          const x=i%2?.54:-.54,z=i<4?.9:-.9
          box(x,.09,z,i%4<2?.13:.48,.08,i%4<2?.48:.13,gold)
        }
        break
      case 'jungle':
        for(let i=0;i<10;i++){
          const a=tau*i/10
          spoke(a,.87,.13,.34,.15,.78,i%2?0x2ba363:0x166d4e,.16)
          spoke(a,.55,.31,.36,.19,.61,i%2?0xe03072:0xff7239,-.47)
          spoke(a,.75,.49,.24,.12,.29,0xffc64a,-.62)
          spoke(a,.34,.47,.12,.28,.14,0x7f2455)
        }
        box(0,.32,0,.61,.41,.61,0x8baf2c)
        break
      case 'crater':
        ring(12,.81,.065,.46,.12,.44,0x641e20)
        for(let i=0;i<16;i++){
          const a=tau*i/16,h=.14+.25*(i*7%11)/11
          spoke(a,1.13,h/2,.45,h,.38,i%2?0x332333:0x543041,-.19)
          spoke(a,.91,h*.54,.17,h*.74,.16,0xd64412)
        }
        break
      case 'harbor':
        ring(16,1.17,.09,.46,.17,.28,0x23405a)
        ring(16,1.17,.18,.27,.055,.23,0xffbf4e)
        for(let i=-5;i<=5;i++)box(i*.18,.05,0,.10,.095,2*Math.sqrt(1.05-(i*.18)**2),0x445470)
        box(0,.15,0,.18,.08,1.43,0xffefb5)
        box(0,.15,-.35,.96,.08,.14,0xffefb5)
        box(0,.15,.67,.91,.08,.17,0xffefb5)
        for(const k of [-1,1])box(k*.52,.15,.48,.18,.08,.59,0xffefb5,-k*.68)
        break
      case 'alpine':
        for(let i=-4;i<=4;i++)box(0,.033+i*.002,i*.29,2*Math.sqrt(2.07-(i*.29)**2),.061,.31,
          [0x62acd7,0x69c4e7,0x78edfc][(i+5)%3],.01)
        for(let i=0;i<6;i++){
          const a=tau*i/6
          spoke(a,.58,.084,.085,.032,1.17,0xffffff)
          for(const k of [-1,1])spoke(a+k*.2,.87,.094,.069,.035,.43,0xf2ffff)
        }
        break
      case 'sakura':
        for(const [r,y,c] of [[1.13,.09,0x85282a],[.94,.18,gold],[.74,.19,bronze],[.55,.21,gold]])
          ring(16,r,y,.4*r,.16,.23,c)
        box(0,.18,0,.97,.2,.97,bronze,Math.PI/4)
        ring(8,.32,.32,.26,.12,.21,gold)
        box(0,.35,0,.51,.14,.51,gold)
        break
      case 'desert':
        box(0,.049,0,2.31,.09,2.31,0xc0864c)
        for(const k of [-1,1]){
          box(k*1.09,.12,0,.1,.07,2.23,gold)
          box(0,.12,k*1.09,2.23,.07,.1,gold)
        }
        for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
          box(i*.4,.116,j*.4,.34,.055,.34,bronze)
          box(i*.4,.14,j*.4,.22,.031,.22,ink)
        }
        break
      case 'fungus':
        box(0,.12,0,.92,.19,.92,0xffd497)
        for(let i=0;i<12;i++){
          const a=tau*i/12
          spoke(a,.83,.21,.46,.18,.53,0x71216e)
          spoke(a,.91,.31,.48,.17,.51,i%2?0xf25170:0xdd3674)
          spoke(a,.61,.39,.36,.17,.38,0xfa6971)
          if(i%2)spoke(a,.88,.41,.16,.055,.2,0xffefb1)
        }
        box(0,.36,0,1,.25,1,0xfa6971)
        break
      case 'void':
      case 'neon':
        ring(16,1.11,.095,.45,.18,.42,ink)
        ring(16,.73,.067,.32,.12,.41,0x4c376d)
        ring(8,.41,.09,.32,.14,.42,ink)
        for(let i=0;i<8;i++){
          const a=tau*i/8
          spoke(a,1.24,.16,.24,.3,.28,theme==='void'?0xa75c9e:0x317794)
          spoke(a,1.24,.31,.13,.046,.16,0xffffff)
        }
    }
  }
  return function animate(time,type){
    current=light
    light.count=0
    for(const site of sites){
      s=site
      const t=time+s.x,warn=s.left>type.cycle
      const elapsed=(type.cycle??type.duration)-s.left
      const active=elapsed>=0&&elapsed<type.duration
      const f=clamp(elapsed/type.duration,0,1),heat=1-f
      const ready=s.left===0||type.local
      const accent=warn?0xff3820:ready||active?color:0x735665
      const h=theme==='fungus'||theme==='jungle'?.55:.25
      ring(16,1.39,.068,.28,.05,.058,accent,ready?t*.36:0)
      if(warn){
        const q=1+elapsed/type.warn
        ring(32,type.r,.105,.17*type.r,.066,.12,Math.sin(t*23)>0?0xffefa4:0xff2a16)
        ring(16,type.r*(1-q),.23,.25,.07,.07,0xff661e)
      }
      if(theme==='crater'){
        for(let i=-2;i<=2;i++)box(0,.084,i*.26,1.57-Math.abs(i)*.19,.08,.28,
          warn||active?0xffbe35:0xeb450f)
      }else if(theme==='jungle'||theme==='fungus'){
        ring(8,.29,h+.051*Math.sin(t*4),.117,.086,.117,accent,t*.42)
      }else if(theme==='neon'||theme==='void'){
        for(let i=0;i<3;i++){
          const q=(time*.46+i/3)%1
          ring(12,1.06+q*.17,.38+q*(theme==='neon'?1.32:3.98),.22,.044,.04,i===1?0xffffff:color,t+i)
        }
      }
      if(!active){
        if(ready||warn)for(let i=0;i<7;i++){
          const q=(time*.72+i/7)%1
          const a=t*.66+i*2.4,size=.076*Math.sin(q*Math.PI)
          spoke(a,.96-q*.35,h+q*.83,size,size,size,accent,t+i)
        }
        continue
      }
      if(theme==='desert'){
        const strike=Math.min(1,f*7,(1-f)*4)
        for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
          box(i*.4,.15+strike*.49,j*.4,.15,strike,.15,0xc37834)
          box(i*.4,.15+strike*1.12,j*.4,.073,strike*.31,.073,0xffedad)
        }
      }else if(theme==='sakura'||theme==='market'){
        ring(32,type.r*(1-heat**3),.2+f*.45,.45,.17*heat,.13,0xffdf8e,time)
      }else if(theme==='jungle'||theme==='crater'){
        ring(24,type.r,.11,.5,.075,.09,color,t)
      }
      for(let i=0;i<34;i++){
        const a=i*2.399,q=(i*17%31)/31
        let r=(.35+.65*q)*type.r*Math.sqrt(f),y=h+Math.sin(Math.PI*f)*(.47+q*1.86)
        let size=.05+.16*heat,stretch=1,spin=t*.42
        if(theme==='crater'){
          r=.29+q*1.44*f
          y=.26+Math.sin(Math.PI*f)*(.15+4.8*q)
          stretch=5
        }else if(theme==='harbor'){
          spin=f*6
          r=type.r*(1-(q+f*2)%1)
          y=.2+q*.42
        }else if(theme==='jungle'){
          r=type.r*q
          y=.27+(f*2+q*3)%1*1.94
          size*=1.32
        }else if(theme==='void'||theme==='neon'||theme==='fungus'){
          y=h+q+f*3.4
          r=.77+q*.69
          stretch=2
        }
        spoke(a+spin,r,y,size,size*stretch,size,i%3?color:0xffefcc,t+i)
      }
    }
    light.instanceMatrix.needsUpdate=true
    if(light.instanceColor)light.instanceColor.needsUpdate=true
  }
}

// Test horizontal sight at torso height. Ground effects cannot reach
// through building walls, even when the centre is just outside a doorway.
const ray=new T.Ray(),hit=new T.Vector3()
function open(g,s,p){
  ray.origin.set(s.x,.93,s.z)
  ray.direction.set(p.x-s.x,0,p.z-s.z)
  const d=ray.direction.length()
  if(d<.01)return true
  ray.direction.normalize()
  return !g.walls.some(b=>ray.intersectBox(b,hit)&&hit.distanceTo(ray.origin)<d)
}
function affect(g,s,theme,type,dt,hitNow){
  const force=theme==='harbor'||theme==='market'
  const damage=theme==='jungle'?3:theme==='crater'?14:theme==='desert'?10:0
  if(!force&&!hitNow)return
  if(damage){
    for(const unit of [g,...(g.coop?.others??[])]){
      const feet=unit===g?g.motion.feet:unit.feet
      if(unit.run.hp<=0||feet>(theme==='desert'?.92:theme==='jungle'?1.65:2.55))continue
      if(distance(s,unit.pos)<=type.r&&open(g,s,unit.pos))
        g.enemies.damagePlayer(damage,s,unit===g?null:unit)
    }
  }
  for(const e of [...g.enemies.list]){
    const p=e.position,d=distance(s,p)
    if(d>type.r||!open(g,s,p))continue
    if(damage){
      const point=p.clone()
      point.y+=e.aimHeight
      const fraction=theme==='jungle'?.16:theme==='crater'?.65:.55
      const harm=e.maxHp*fraction*(e.boss?.07:e.elite?.33:1)
      g.enemies.injure(e,s,point,Math.max(damage,harm),false)
    }else if(!e.boss){
      if(theme==='sakura')e.worldStun=Math.max(e.worldStun||0,e.elite?.85:type.duration)
      else{
        const speed=theme==='market'?11*(s.left-type.cycle+type.duration)/type.duration:-6
        const k=speed*dt*(e.elite?.44:1)/Math.max(d,.2)
        g.enemies.nudge(e,(p.x-s.x)*k,(p.z-s.z)*k)
      }
    }
  }
}
function travel(g,s,sites,theme,dt){
  const m=g.motion
  if(theme==='void'){
    // A damped lift with a stable hovering height, also under low gravity.
    const gravity=g.arenaEvent==='gravity'?6:24
    m.vy=clamp(m.vy+(gravity+34*(4.3-m.feet)-10*m.vy)*dt,-4,8)
    m.grounded=false
    return true
  }
  if(theme==='alpine'){
    if(!g.moving||m.slide>0)return false
    const dx=g.pos.x-s.lastX,dz=g.pos.z-s.lastZ,len=Math.hypot(dx,dz)
    if(!(len>.001))return false
    m.slide=.61
    m.dx=dx/len
    m.dz=dz/len
  }else if(theme==='neon'){
    const dest=sites.find(p=>p!==s)
    if(!dest)return false
    g.pos.x=dest.x
    g.pos.z=dest.z
    dest.inside=true
    dest.left=types.neon.duration
  }else if(theme==='fungus'){
    m.vy=Math.sqrt(2*(g.arenaEvent==='gravity'?6:24)*6.45)
    m.grounded=false
    m.slide=0
  }
  return true
}

// Movement prediction belongs to the player using the pad. Mirror only
// the audiovisual burst from teammates' poses, without consuming our own
// latch or activating the pad again when a teammate disconnects.
function teammateEffects(g,s,sites,theme,type,sound){
  if(!g.coop?.others?.length)return
  const seen=s.visitors??=new WeakSet()
  for(const u of g.coop.others){
    if(u.run.hp<=0||distance(s,u.pos)>type.r){seen.delete(u);continue}
    if(seen.has(u))continue
    if(theme==='alpine'&&!u.pose?.sliding)continue
    if(theme==='fungus'&&!(u.pose?.vy>7))continue
    if(theme==='neon'&&u.feet>.1)continue
    seen.add(u)
    if(theme==='neon')for(const q of sites)q.left=type.duration
    else s.left=type.duration
    sound(type.sound,undefined,distance(g.pos,s))
  }
}

export function createWorldMechanics(root,{theme},data,random,sound=sfx){
  const type=types[theme]
  const sites=mechanismSites(data,theme,random)
  sites.forEach((s,i)=>{
    // All vents start in recovery so the first eruption, like every later
    // one, is announced for the full warning interval.
    s.left=theme==='crater'?3.5-i*1.35:0
  })
  let time=0
  const animate=sculptures(root,sites,theme,type.color)
  animate(time,type)
  function update(g,dt){
    time+=dt
    for(const s of sites){
      const prev=s.left
      s.left=Math.max(0,prev-dt)
      if(type.local){
        teammateEffects(g,s,sites,theme,type,sound)
        const near=distance(s,g.pos)<=type.r&&g.run.hp>0&&!g.opening
        if(!near)s.inside=false
        if(near&&(theme==='void'||!s.inside&&g.motion.grounded)&&travel(g,s,sites,theme,dt)){
          if(!s.inside){
            sound(type.sound)
            s.left=type.duration
          }
          s.inside=true
        }
        s.lastX=g.pos.x
        s.lastZ=g.pos.z
        continue
      }
      if(g.clear||!g.enemies.remaining){s.left=0;continue}
      const guest=g.coop?.guest
      if(!guest&&!s.left){
        const activated=theme==='crater'||
          [g,...(g.coop?.others??[])].some(u=>u.run.hp>0&&(u===g?g.motion.feet:u.feet)<.42&&distance(s,u.pos)<1.29)||
          type.warn&&g.enemies.list.some(e=>distance(s,e.position)<1.24)
        if(activated)s.left=type.cycle+(type.warn||0)
      }
      // Only a new cycle arms the cue. A clock correction during an
      // eruption must not play it twice, or defer a hit on the host.
      if(s.primed||(!guest&&s.left>prev)){
        s.primed=false
        s.armed=true
        if(s.left>type.cycle)sound('worldPrime',undefined,distance(g.pos,s))
      }
      const fired=s.armed&&s.left<=type.cycle
      if(fired){
        s.armed=false
        sound(type.sound,undefined,distance(g.pos,s))
      }
      const age=type.cycle-s.left
      if(!guest&&age>=0&&age<type.duration){
        const pulse=theme==='jungle'&&[.55,1.10].some(t=>age>=t&&type.cycle-prev<t)
        affect(g,s,theme,type,dt,fired||pulse)
      }
    }
    animate(time,type)
  }
  return {
    sites,color:type.color,hint:type.hint,update,
    // Keep exact timers. Rounding just before a damage boundary used to
    // skip that hit when the game was saved and immediately resumed.
    snapshot:()=>sites.map(s=>type.local?Number(!!s.inside):s.left),
    restore(values,animated=false){
      if(!Array.isArray(values)||values.length!==sites.length)return
      sites.forEach((s,i)=>{
        const value=values[i]
        if(!Number.isFinite(value)||value<0)return
        if(type.local){
          if(!animated)s.inside=value===1
        }else if(value<=type.cycle+(type.warn||0)){
          if(animated){
            // A snapshot can skip the exact activation frame. Preserve
            // that edge, while ignoring small guest clock corrections.
            s.primed||=value>s.left+.5
          }else{
            // Reannounce a pending warning on resume, without replaying
            // a burst whose damage was already applied before the save.
            s.primed=value>type.cycle
            s.armed=false
          }
          s.left=value
        }
      })
    }
  }
}
