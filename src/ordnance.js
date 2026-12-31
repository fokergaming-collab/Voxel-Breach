import {Ray,Vector3 as V} from 'three'
import {receiveMastery} from './mastery.js'
import {extraEvolutionHit,displace} from './extraEvolutions.js'

const projectiles=new Set(['saw','mortar','vortex'])
const airborne=id=>projectiles.has(id)||id==='tesla'
const center=e=>e.position.clone().addScaledVector(up,e.aimHeight)
const up=new V(0,1,0)
const vec=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)
const compact=v=>v.toArray().map(n=>Math.round(n*100)/100)

// The same weapon simulation serves solo, the host and validated guest shots.
// Flight and pulse timing use the simulation clock so pauses freeze both.
export function createOrdnance(g){
  const flights=[],burns=new Map(),frozen=new Map()
  const ray=new Ray(),contact=new V()
  const {enemies,walls,arena,traces}=g
  const {minX,maxX,minZ,maxZ}=arena.bounds
  let duel
  // Credit the gun that caused the damage even if a projectile is still
  // flying or a burn is still ticking after the shooter switches weapons.
  function credit(owner,weapon,hits,start=0,returning=0,bossHealth){
    if(g.run.sandbox)return
    let kills=0,elites=0,bosses=0,pistolOnly=false
    const unit=owner?g.coop?.others?.find(p=>p.id===owner):g
    for(let i=start;i<hits.length;i++){
      const {enemy,killed}=hits[i]
      if(weapon==='pistol'&&enemy.boss&&bossHealth!=null){
        // A gap in remaining health means another source also hit the boss.
        pistolOnly=bossHealth===1||duel?.owner===owner&&Math.abs(duel.health-bossHealth)<1e-7
        duel=pistolOnly?{owner,health:enemy.hp/enemy.maxHp}:null
        // A direct headshot and its blast share one pre-shot HP sample.
        bossHealth=undefined
      }
      if(!killed)continue
      kills++
      if(enemy.boss)bosses++
      else if(enemy.elite)elites++
    }
    if(!kills&&!returning)return
    const outcome={weapon,kills,elites,bosses,returning,duel:pistolOnly,
      sliding:!!(owner?unit?.pose?.sliding:g.motion?.slide)}
    if(owner)g.coop?.room?.send({type:'mastery',stage:g.run.stage,...outcome},owner)
    else receiveMastery(outcome)
  }
  function chill(hit,lucky,run){
    if((lucky||hit.headshot)&&run.classId==='rift'&&!hit.killed&&!hit.enemy.boss)
      hit.enemy.chill=Math.max(hit.enemy.chill||0,.8)
  }
  // Capture the closest collider during the same sweep that clips the shot.
  // Decals on static masonry would otherwise survive a shattered crate.
  let cover
  function range(origin,dir,limit){
    cover=null
    ray.set(origin,dir)
    for(const box of walls){
      if(!ray.intersectBox(box,contact))continue
      const d=origin.distanceTo(contact)
      if(d<limit){
        limit=d
        const o=box.source
        cover=o?.kind==='barrel'||o?.kind==='crate'?o:null
      }
    }
    return limit
  }
  function visible(a,b){
    const dir=b.clone().sub(a),d=dir.length()
    return range(a,dir.normalize(),d)>=d-.005
  }
  function trace(owner,start,end,id,hit,origin=start){
    g.coop?.trace(owner,start,end,id,hit)
    if(id==='tesla')return traces.arc(start,end)
    return traces.shot(start,end,id,hit,origin)
  }
  function blast(id,p,origin=p){
    traces.blast(id,p,origin)
    g.impactSound(id,p)
    g.coop?.trace(-1,origin,p,id,true)
  }
  // Host-only damage, with the same secondary effects on every screen,
  // including the guest who already predicted their primary shot.
  function evolution(id,p,origin=p){
    traces.evolution(id,p,origin)
    g.coop?.trace(-3,origin,p,id,true)
  }
  function nearby(p,radius,except){
    const targets=[]
    for(const e of enemies.list){
      if(except?.has(e))continue
      const point=center(e),d=p.distanceTo(point)
      if(d<radius&&visible(p,point))targets.push({e,point,d})
    }
    return targets.sort((a,b)=>a.d-b.d)
  }
  function area(id,p,damage,run,except,evolved=false,directCover){
    if(evolved)evolution(id,p)
    else blast(id,p)
    const radius=evolved?{pistol:4,mortar:3.2,vortex:6}[id]:
      {mortar:5,vortex:6,anvil:4,plasma:2.8,quasar:3.5}[id]
    const hits=nearby(p,radius,except).map(({e,point,d})=>{
      const scale=id==='vortex'?1:1-.75*(d/radius)**2
      return enemies.injure(e,p,point,Math.round(damage*scale),false,run)
    })
    if(arena.breakables)hits.push(...arena.breakables.splash(p,radius,damage,run,directCover))
    return hits
  }
  function launch(id,unit,damage,lucky,extra){
    const {pos,run,id:owner=0}=unit
    traces.flights(flights)
    flights.push({id,p:pos.clone(),v:new V(),age:0,owner,run,pos,damage,lucky,seen:new Set(),pulses:0,...extra})
  }
  function orbit(p,pos,angle){
    return p.set(pos.x+Math.sin(angle)*2.25,Math.max(.4,pos.y-.52),pos.z+Math.cos(angle)*2.25)
  }
  function blades(unit,damage,lucky){
    const active=flights.filter(f=>f.orbit&&f.owner===(unit.id??0))
    // Refresh a single set, preserving its rotation and contact history.
    if(active.length===3){
      for(const f of active)Object.assign(f,{age:0,damage,lucky})
      return
    }
    for(let i=0;i<3;i++){
      const angle=i*2*Math.PI/3
      launch('saw',unit,damage,lucky,{orbit:true,angle,p:orbit(new V(),unit.pos,angle)})
    }
  }
  // Guests only predict the primary tracer. The host owns the area queries,
  // attack clocks and health. A zero-damage freeze has no Frost shatter proc.
  function stasis(e,duration,owner,run){
    if(e.hp<=0)return
    e.chill=Math.max(e.chill||0,duration+.23)
    if(e.boss)return
    e.frozen=Math.max(e.frozen||0,e.elite?duration*.55:duration)
    if(!frozen.has(e))frozen.set(e,{owner,run,damage:0})
  }
  function afflict(e,owner,run,id,damage,left){
    burns.set(e,{owner,run,id,damage,timer:burns.get(e)?.timer??.33,left,spread:0})
    if(id==='scorpion')e.chill=Math.max(e.chill||0,left*.33)
  }
  function fire(unit,w,dir,muzzle,hits){
    const {pos,run,id:owner=0}=unit
    const guest=g.coop?.guest
    const lucky=!guest&&Math.random()<run.crit
    const damage=w.damage*(lucky?2+(run.skills?.critPower||0)/100:1)
    const id=w.id
    // Predict the muzzle puff locally too. The host still owns the projectile and blast.
    if(id==='mortar')traces.launch(muzzle,dir)
    if(guest){
      if(airborne(id))return
      const limit=range(pos,dir,125)
      const h=enemies.shoot(pos,dir,limit,0,0,true)
      return traces.shot(muzzle,pos.clone().addScaledVector(dir,h?.distance??limit),id,!!h||!!cover,pos)
    }
    if(projectiles.has(id)){
      const v=dir.clone().multiplyScalar(id==='saw'?37:id==='mortar'?31:29)
      if(id==='mortar')v.y+=3.8
      launch(id,unit,damage,lucky,{offset:muzzle.clone().sub(pos),v,evolved:w.evolved})
      if(id==='saw'&&w.evolved)blades(unit,damage*.46,lucky)
      return
    }
    const limit=range(pos,dir,125)
    const prop=cover
    const start=hits.length
    const bossHealth=id==='pistol'&&g.boss?.boss?g.boss.hp/g.boss.maxHp:undefined
    const seen=new Set()
    const pierce=w.pierce??1
    const weak=(run.weakBonus||0)+(id==='spark'?.5:0)
    let hit
    for(let i=0;i<pierce;i++){
      const h=enemies.shoot(pos,dir,limit,id==='phantom'?damage:damage*.78**i,weak,false,run,seen,id==='chronos'&&w.evolved)
      if(!h)break
      hit=h
      hits.push({...h,headshot:h.headshot||lucky})
      seen.add(h.enemy)
      if(id==='frost'&&!h.killed)h.enemy.chill=1.6
      if(id==='frost'&&w.evolved){
        // Keep the source until thaw, even if a different player lands
        // the killing blow. A lethal first pellet also shatters its target.
        h.enemy.frozen=(h.enemy.elite||h.enemy.boss) ? .35 : .85
        frozen.set(h.enemy,{owner,run,damage})
      }
      if((id==='ember'||id==='dragon')&&!h.killed){
        // Multiple pellets refresh one burn, preserving its next tick.
        const old=burns.get(h.enemy)
        burns.set(h.enemy,{owner,run,id,damage,timer:old?.timer??.33,left:3,spread:w.evolved&&id==='ember'?2:0})
      }
    }
    const directCover=seen.size<pierce?prop:null
    let end=pos.clone().addScaledVector(dir,directCover?limit:(hit?.distance??limit))
    const wall=trace(owner,muzzle,end,id,!!hit||!!prop,pos)
    const evo=w.evolved
    if(id==='icicle'){
      for(const enemy of seen)stasis(enemy,evo?.78:.36,owner,run)
    }else if(hit&&(id==='rivet'||id==='spear'||id==='kraken')){
      if(!hit.killed&&!(id==='rivet'&&evo))
        displace(enemies,hit.enemy,pos,id==='rivet'?.34:id==='spear'?2.4:evo?-.54:-.27)
    }else if(hit&&(id==='scorpion'||id==='phoenix')){
      const poison=id==='scorpion'
      const ticks=poison&&evo?6:3
      if(!hit.killed)afflict(hit.enemy,owner,run,id,damage*(poison?.24:.72),ticks)
      if(poison?evo:hit.killed){
        for(const {e,point} of nearby(end,poison?4:7,seen).slice(0,poison?1:evo?5:2)){
          trace(-2,end,point,id,true)
          afflict(e,owner,run,id,damage*(poison?.18:1.75),ticks)
        }
      }
    }else if(hit&&(id==='tempest'||id==='nebula')){
      const storm=id==='tempest',count=storm?(evo?5:2):(evo?8:4)
      let from=end
      for(let i=0;i<count;i++){
        const next=nearby(from,storm?7:evo?10:6,seen)[0]
        if(!next)break
        const {point,e}=next
        seen.add(e)
        if(storm){
          trace(-2,point.clone().addScaledVector(up,8),point,'tesla',true)
          if(evo)displace(enemies,e,end,-.95)
        }else trace(-2,from,point,id,true)
        hits.push(enemies.injure(e,from,point,damage*(storm?.51:.78**(i+1)),false,run))
        if(!storm)from=point
      }
    }else if((hit||id==='abyss'&&limit<125)&&(id==='chronos'||id==='abyss'||id==='bell')){
      const clock=id==='chronos',voidGun=id==='abyss'
      const radius=clock?(evo?8:5):voidGun?(evo?14:9):(evo?7:4)
      if(!hit)end.addScaledVector(dir,-.025)
      if(evo)evolution(id,end,pos)
      else blast(id,end,pos)
      for(const {e,point,d} of nearby(end,radius)){
        const direct=seen.has(e)
        if(clock||!voidGun&&evo)stasis(e,clock?.56:.35,owner,run)
        if(!clock)displace(enemies,e,voidGun?end:pos,voidGun?-Math.min(d,evo?6:3):1.55)
        if(!direct){
          const power=clock?.44:voidGun?(evo?1:.64):.26
          hits.push(enemies.injure(e,end,point,damage*power,false,run))
        }
      }
    }else if(id==='tesla'&&hit){
      if(w.evolved){
        launch(id,unit,damage*.3,lucky,{p:end.clone()})
        evolution(id,end)
      }
      for(let i=1;i<=4;i++){
        const next=nearby(end,9,seen)[0]
        if(!next)break
        const {e,point}=next
        seen.add(e)
        trace(owner,end,point,id,true)
        hits.push(enemies.injure(e,end,point,Math.round(damage*.72**i),false,run))
        end=point
      }
    }else if(id==='pistol'&&w.evolved&&hit?.headshot){
      // Only a real weak-point hit, never a body shot with lucky damage.
      hits.push(...area(id,end,damage*1.25,run,undefined,true))
    }else if((id==='plasma'||id==='anvil'||id==='quasar')&&(hit||limit<125)){
      end.addScaledVector(dir,-.025)
      hits.push(...area(id,end,damage*(id==='anvil'?.6:id==='quasar'?.55:.44),run,seen,false,directCover))
    }else if(id==='aurora'&&hit){
      blast(id,end)
      for(const {e} of nearby(end,3))e.chill=Math.max(e.chill||0,1.3)
      if(!hit.killed)hit.enemy.chill=Math.max(hit.enemy.chill||0,1.3)
    }else if((id==='seraph'||id==='judgement')&&hit){
      // Unlike chain lightning these rays all start at the initial impact.
      // Tag secondary rays separately so the guest sees them even though
      // their primary tracer was predicted locally.
      const orbital=id==='judgement'
      blast(id,end,pos)
      for(const {e,point} of nearby(end,w.split?13:orbital?9:7,seen).slice(0,w.split??(orbital?5:3))){
        if(orbital){
          const sky=point.clone()
          sky.y+=15
          trace(-2,sky,point,id,true)
        }else trace(-2,end,point,id,true)
        hits.push(enemies.injure(e,end,point,Math.round(damage*(orbital?.72:.6)),lucky,run))
      }
    }
    if(w.evolved&&hit)extraEvolutionHit({w,hit,hits,start,damage,run,owner,pos,end,seen,nearby,trace,enemies,center,burns})
    // Resolve direct damage last. A fuel chain may kill the last pierced
    // target, and a crate should still shield enemies from this shot's splash.
    if(directCover)hits.push(...arena.breakables.hit(directCover,id==='phantom'?damage:damage*.78**seen.size,run))
    if(hits.length>start){
      for(let i=start;i<hits.length;i++)chill(hits[i],lucky,run)
      credit(owner,id,hits,start,0,bossHealth)
    }
    return wall
  }
  function step(f,dt,hits){
    const {id,p,v,damage,run,seen}=f
    f.age+=dt
    if(id==='tesla'){
      if(f.age>=.21*(f.pulses+1)){
        f.pulses++
        for(const {e,point} of nearby(p,6).slice(0,3)){
          trace(-2,p.clone().addScaledVector(up,4.2),point,id,true)
          hits.push(enemies.injure(e,p,point,damage,false,run))
        }
      }
      return f.pulses<3
    }
    if(f.orbit){
      if(f.age>2.2||run.hp<=0)return false
      f.angle+=4.2*dt
      orbit(p,f.pos,f.angle)
      f.hidden=!visible(f.pos,p)
      if(f.hidden)return true
      // Swept at 60 Hz. A blade may cut again only after leaving the body.
      for(const e of [...enemies.list]){
        const point=center(e)
        point.y=Math.max(e.position.y,Math.min(e.position.y+e.height,p.y))
        if(p.distanceTo(point)>e.radius+.42){seen.delete(e);continue}
        if(seen.has(e)||!visible(p,point))continue
        seen.add(e)
        hits.push(enemies.injure(e,p,point,damage,false,run))
      }
      return true
    }
    if(id==='vortex'&&f.pulses){
      for(const {e,d} of nearby(p,f.evolved?8:6)){
        if(e.boss||e.dash||e.charge&&e.attack==='dash'||d<.1)continue
        const k=Math.min(1,dt*(f.evolved?18:9)/d)*(e.elite?.38:1)
        enemies.nudge(e,(p.x-e.position.x)*k,(p.z-e.position.z)*k)
      }
      if(f.age>=.32*f.pulses){
        if(f.pulses>=3){
          hits.push(...area(id,p,damage*.85,run,undefined,true))
          return false
        }
        hits.push(...area(id,p,damage/3,run))
        f.pulses++
      }
      return f.pulses<3||f.evolved
    }
    if(id==='mortar')v.y-=16*dt
    if(f.returning)v.subVectors(f.pos,p).setLength(48)
    const dir=v.clone().normalize(),travel=v.length()*dt
    let limit=range(p,dir,travel)
    const prop=cover,wallDistance=limit
    if(dir.y<0)limit=Math.min(limit,(.09-p.y)/dir.y)
    for(const [a,min,max] of [['x',minX,maxX],['z',minZ,maxZ]]){
      if(dir[a])limit=Math.min(limit,((dir[a]<0?min:max)-p[a])/dir[a])
    }
    limit=Math.max(0,limit)
    if(id==='saw'){
      // Sweep the disc across the full step, including its outer teeth.
      for(const e of [...enemies.list]){
        if(seen.has(e))continue
        const point=center(e)
        const along=Math.min(travel,Math.max(0,point.clone().sub(p).dot(dir)))
        point.y=Math.max(e.position.y,Math.min(e.position.y+e.height,p.y+along*dir.y))
        if(ray.set(p,dir).at(Math.min(limit,along),contact).distanceTo(point)>e.radius+.31||!visible(p,point))continue
        hits.push(enemies.injure(e,p,point,damage,false,run))
        seen.add(e)
        if(f.returning)f.returnHits=(f.returnHits||0)+1
      }
      if(prop&&wallDistance===limit)hits.push(...arena.breakables.hit(prop,damage,run))
      if(f.returning&&(p.distanceTo(f.pos)<travel+.5||limit<travel))return false
      p.addScaledVector(dir,limit<travel?Math.max(0,limit-.001):travel)
      if(!f.returning&&(limit<travel||f.age>=.78)){
        f.returning=true
        seen.clear()
        blast(id,p)
      }
      return f.age<2.2
    }
    // Let bomblets escape the initial contact before arming.
    const target=(!f.small||f.age>.18)&&enemies.shoot(p,dir,limit,0,0,true)
    p.addScaledVector(dir,target||limit<travel?Math.max(0,(target?.distance??limit)-.002):travel)
    if(!target&&limit===travel&&f.age<(id==='vortex'?1.1:f.small?.47:4.7))return true
    if(id==='vortex'){
      f.age=0
      f.pulses=1
      hits.push(...area(id,p,damage/3,run))
      return true
    }
    hits.push(...area(id,p,damage,run,undefined,f.small))
    if(f.evolved&&!f.small){
      const bearing=Math.atan2(v.x,v.z)
      for(let i=0;i<5;i++){
        const angle=bearing+i*Math.PI*2/5
        const velocity=new V(6.6*Math.sin(angle),3.7,6.6*Math.cos(angle))
        launch(id,{id:f.owner,run,pos:p},damage*.38,f.lucky,{small:true,v:velocity})
      }
    }
    return false
  }
  function shatter(e,source){
    const p=center(e),hits=[]
    evolution('frost',p)
    for(const {e:target,point} of nearby(p,6).slice(0,6)){
      evolution('frost',point,p)
      hits.push(enemies.injure(target,p,point,source.damage*2.35,false,source.run))
    }
    if(!hits.length)return
    credit(source.owner,'frost',hits)
    g.reportHits(source.owner,hits)
  }
  function update(dt){
    if(g.coop?.guest)return
    for(const [e,b] of burns){
      b.timer-=dt
      if(e.hp<=0)burns.delete(e)
      else if(b.timer<=0){
        const point=center(e)
        if(b.id==='revolver'||b.id==='viper'||b.id==='scorpion')evolution(b.id,point)
        else blast('ember',point)
        if(b.spread){
          const target=nearby(point,4,burns)[0]
          if(target){
            evolution('ember',target.point,point)
            // Maps visit appended entries in this same update.
            burns.set(target.e,{...b,timer:.33+dt,left:3,spread:b.spread-1})
          }
        }
        const hits=[enemies.injure(e,point.clone().add(up),point,b.damage,false,b.run)]
        credit(b.owner,b.id,hits)
        g.reportHits(b.owner,hits)
        b.timer+=.33
        if(!--b.left)burns.delete(e)
      }
    }
    for(let i=flights.length-1;i>=0;i--){
      const f=flights[i],hits=[]
      let alive=true
      for(let left=dt;left>0&&alive;left-=1/60)alive=step(f,Math.min(left,1/60),hits)
      if(!alive)flights.splice(i,1)
      if(hits.length){
        for(const hit of hits)chill(hit,f.lucky,f.run)
        credit(f.owner,f.id,hits,0,f.returnHits)
        g.reportHits(f.owner,hits)
      }
    }
    for(const [e,source] of frozen){
      if(e.hp>0)e.frozen=Math.max(0,e.frozen-dt)
      if(e.hp>0&&e.frozen>0)continue
      frozen.delete(e)
      if(e.hp<=0&&e.frozen>0&&source.damage>0)shatter(e,source)
    }
  }
  function frame(){
    return flights.filter(f=>!f.hidden).map(f=>{
      const row=[f.id,compact(f.p),f.pulses]
      if(f.id==='mortar')row.push(compact(f.v),Math.round(f.age*100))
      if(f.small||f.orbit||f.evolved)row.push(f.small?'small':f.orbit?'orbit':'evolved')
      return row
    })
  }
  function display(data){
    if(!Array.isArray(data)||data.length>96)return
    const valid=data.filter(a=>Array.isArray(a)&&airborne(a[0])&&vec(a[1]))
    traces.flights(valid.map(row=>{
      const [id,p,pulses,v,ticks]=row,style=row.at(-1)
      const f={id,p:new V().fromArray(p),pulses:!!pulses,small:style==='small',orbit:style==='orbit',evolved:style==='evolved'}
      if(id==='mortar'&&vec(v)&&Number.isFinite(ticks)){
        f.v=new V().fromArray(v)
        f.age=ticks*.01
      }
      return f
    }))
  }
  function snapshot(){
    return {
      duel:duel?.owner===0?duel:null,
      flights:flights.filter(f=>!f.owner).map(({id,age,damage,seen,v,p,returning,pulses,lucky,returnHits,orbit,angle,small,evolved})=>
        ({id,age,damage,v:v.toArray(),p:p.toArray(),seen:[...seen].map(e=>e.id),returning,pulses,lucky,returnHits,orbit,angle,small,evolved})),
      burns:[...burns].filter(([,b])=>!b.owner).map(([e,b])=>[e.id,b.timer,b.damage,b.left,b.id,b.spread]),
      chill:enemies.list.filter(e=>e.chill>0).map(e=>[e.id,e.chill]),
      // Stasis survives a guest leaving. Keep guest Frost shatter damage
      // out of the host's save because restore assigns damage to the host.
      frozen:[...frozen].filter(([,b])=>!b.owner||b.damage===0).map(([e,b])=>[e.id,e.frozen,b.damage]),
    }
  }
  function restore(data){
    if(!Array.isArray(data?.flights)||!Array.isArray(data.burns)||!Array.isArray(data.chill))return
    traces.flights(flights)
    const find=id=>enemies.list.find(e=>e.id===id)
    const local={owner:0,run:g.run,pos:g.pos}
    if(data.duel?.owner===0&&Number.isFinite(data.duel.health))duel=data.duel
    for(const f of data.flights.slice(0,32)){
      if(!f||!Array.isArray(f.seen)||!airborne(f.id)||!vec(f.v)||!vec(f.p)||![f.age,f.damage,f.pulses].every(Number.isFinite))continue
      if(f.orbit&&!Number.isFinite(f.angle))continue
      flights.push({...f,...local,v:new V().fromArray(f.v),p:new V().fromArray(f.p),seen:new Set(f.seen.map(find).filter(Boolean))})
    }
    for(const [id,timer,damage,left,gun,spread] of data.burns){
      const e=find(id)
      if(e&&[timer,damage,left].every(Number.isFinite))burns.set(e,{...local,timer,damage,left,id:['dragon','revolver','viper','scorpion','phoenix'].includes(gun)?gun:'ember',
        spread:spread===1||spread===2?spread:0})
    }
    for(const [id,time] of data.chill)if(find(id)&&Number.isFinite(time))find(id).chill=time
    if(Array.isArray(data.frozen))for(const [id,time,damage] of data.frozen){
      const e=find(id)
      if(!e||!Number.isFinite(damage)||!(time>0&&time<=.85))continue
      e.frozen=time
      frozen.set(e,{...local,damage})
    }
  }
  return {fire,update,frame,display,snapshot,restore}
}
