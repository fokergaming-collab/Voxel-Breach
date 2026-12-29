import {Ray,Vector3 as V} from 'three'

const projectiles=new Set(['saw','mortar','vortex'])
const center=e=>e.position.clone().addScaledVector(up,e.aimHeight)
const up=new V(0,1,0)
const vec=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)
const compact=v=>v.toArray().map(n=>Math.round(n*100)/100)

// The same weapon simulation serves solo, the host and validated guest shots.
// Flight and pulse timing use the simulation clock so pauses freeze both.
export function createOrdnance(g){
  const flights=[],burns=new Map()
  const ray=new Ray(),contact=new V()
  const {enemies,walls,arena,traces}=g
  const {minX,maxX,minZ,maxZ}=arena.bounds
  function range(origin,dir,limit){
    ray.set(origin,dir)
    for(const box of walls){
      if(ray.intersectBox(box,contact))limit=Math.min(limit,origin.distanceTo(contact))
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
  function blast(id,p){
    traces.blast(id,p)
    g.impactSound(id,p)
    g.coop?.trace(-1,p,p,id,true)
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
  function area(id,p,damage,run,except){
    blast(id,p)
    const radius={mortar:5,vortex:6,anvil:4,plasma:2.8}[id]
    return nearby(p,radius,except).map(({e,point,d})=>{
      const scale=id==='vortex'?1:1-.75*(d/radius)**2
      return enemies.injure(e,p,point,Math.round(damage*scale),false,run)
    })
  }
  function fire(unit,w,dir,muzzle,hits){
    const {pos,run,id:owner=0}=unit
    const guest=g.coop?.guest
    const lucky=!guest&&Math.random()<run.crit
    const damage=w.damage*(lucky?2:1)
    const id=w.id
    if(guest){
      if(projectiles.has(id)||id==='tesla')return
      const limit=range(pos,dir,125)
      const h=enemies.shoot(pos,dir,limit,0,0,true)
      return traces.shot(muzzle,pos.clone().addScaledVector(dir,h?.distance??limit),id,!!h,pos)
    }
    if(projectiles.has(id)){
      const v=dir.clone().multiplyScalar(id==='saw'?37:id==='mortar'?31:29)
      if(id==='mortar')v.y+=3.8
      traces.flights(flights)
      flights.push({id,p:pos.clone(),offset:muzzle.clone().sub(pos),v,age:0,owner,run,pos,damage,seen:new Set(),returning:false,pulses:0})
      return
    }
    const limit=range(pos,dir,125)
    const seen=new Set()
    const pierce=id==='railgun'?4:id==='harpoon'?2:1
    let hit
    for(let i=0;i<pierce;i++){
      const h=enemies.shoot(pos,dir,limit,damage*.78**i,run.weakBonus,false,run,seen)
      if(!h)break
      hit=h
      hits.push({...h,headshot:h.headshot||lucky})
      seen.add(h.enemy)
      if(id==='frost'&&!h.killed)h.enemy.chill=1.6
      if(id==='ember'&&!h.killed){
        // Multiple pellets refresh one burn, preserving its next tick.
        const old=burns.get(h.enemy)
        burns.set(h.enemy,{owner,run,damage,timer:old?.timer??.33,left:3})
      }
    }
    let end=pos.clone().addScaledVector(dir,hit?.distance??limit)
    const wall=trace(owner,muzzle,end,id,!!hit,pos)
    if(id==='tesla'&&hit){
      for(let i=1;i<=3;i++){
        const next=nearby(end,9,seen)[0]
        if(!next)break
        const {e,point}=next
        seen.add(e)
        trace(owner,end,point,id,true)
        hits.push(enemies.injure(e,end,point,Math.round(damage*.72**i),false,run))
        end=point
      }
    }else if((id==='plasma'||id==='anvil')&&(hit||limit<125)){
      end.addScaledVector(dir,-.025)
      hits.push(...area(id,end,damage*(id==='anvil'?.6:.44),run,seen))
    }
    return wall
  }
  function step(f,dt,hits){
    const {id,p,v,damage,run,seen}=f
    f.age+=dt
    if(id==='vortex'&&f.pulses){
      for(const {e,d} of nearby(p,6)){
        if(e.boss||e.dash||e.charge&&e.attack==='dash'||d<.1)continue
        const k=Math.min(1,dt*9/d)*(e.elite?.38:1)
        enemies.nudge(e,(p.x-e.position.x)*k,(p.z-e.position.z)*k)
      }
      if(f.age>=.32*f.pulses){
        hits.push(...area(id,p,damage/3,run))
        f.pulses++
      }
      return f.pulses<3
    }
    if(id==='mortar')v.y-=16*dt
    if(f.returning)v.subVectors(f.pos,p).setLength(48)
    const dir=v.clone().normalize(),travel=v.length()*dt
    let limit=range(p,dir,travel)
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
      }
      if(f.returning&&(p.distanceTo(f.pos)<travel+.5||limit<travel))return false
      p.addScaledVector(dir,limit<travel?Math.max(0,limit-.001):travel)
      if(!f.returning&&(limit<travel||f.age>=.78)){
        f.returning=true
        seen.clear()
        blast(id,p)
      }
      return f.age<2.2
    }
    const target=enemies.shoot(p,dir,limit,0,0,true)
    p.addScaledVector(dir,target||limit<travel?Math.max(0,(target?.distance??limit)-.002):travel)
    if(!target&&limit===travel&&f.age<(id==='vortex'?1.1:4.7))return true
    if(id==='vortex'){
      f.age=0
      f.pulses=1
      hits.push(...area(id,p,damage/3,run))
      return true
    }
    hits.push(...area(id,p,damage,run))
    return false
  }
  function update(dt){
    if(g.coop?.guest)return
    for(const [e,b] of burns){
      b.timer-=dt
      if(e.hp<=0)burns.delete(e)
      else if(b.timer<=0){
        const point=center(e)
        blast('ember',point)
        g.reportHits(b.owner,[enemies.injure(e,point.clone().add(up),point,b.damage,false,b.run)])
        b.timer+=.33
        if(!--b.left)burns.delete(e)
      }
    }
    for(let i=flights.length-1;i>=0;i--){
      const f=flights[i],hits=[]
      let alive=true
      for(let left=dt;left>0&&alive;left-=1/60)alive=step(f,Math.min(left,1/60),hits)
      if(!alive)flights.splice(i,1)
      if(hits.length)g.reportHits(f.owner,hits)
    }
  }
  function frame(){
    return flights.map(f=>[f.id,compact(f.p),f.pulses])
  }
  function display(data){
    if(!Array.isArray(data)||data.length>32)return
    const valid=data.filter(a=>Array.isArray(a)&&projectiles.has(a[0])&&vec(a[1]))
    traces.flights(valid.map(([id,p,pulses])=>({id,p:new V().fromArray(p),pulses:!!pulses})))
  }
  function snapshot(){
    return {
      flights:flights.filter(f=>!f.owner).map(({id,age,damage,seen,v,p,returning,pulses})=>
        ({id,age,damage,v:v.toArray(),p:p.toArray(),seen:[...seen].map(e=>e.id),returning,pulses})),
      burns:[...burns].filter(([,b])=>!b.owner).map(([e,b])=>[e.id,b.timer,b.damage,b.left]),
      chill:enemies.list.filter(e=>e.chill>0).map(e=>[e.id,e.chill]),
    }
  }
  function restore(data){
    if(!Array.isArray(data?.flights)||!Array.isArray(data.burns)||!Array.isArray(data.chill))return
    traces.flights(flights)
    const find=id=>enemies.list.find(e=>e.id===id)
    const local={owner:0,run:g.run,pos:g.pos}
    for(const f of data.flights.slice(0,16)){
      if(!f||!Array.isArray(f.seen)||!projectiles.has(f.id)||!vec(f.v)||!vec(f.p)||![f.age,f.damage,f.pulses].every(Number.isFinite))continue
      flights.push({...f,...local,v:new V().fromArray(f.v),p:new V().fromArray(f.p),seen:new Set(f.seen.map(find).filter(Boolean))})
    }
    for(const [id,timer,damage,left] of data.burns){
      const e=find(id)
      if(e&&[timer,damage,left].every(Number.isFinite))burns.set(e,{...local,timer,damage,left})
    }
    for(const [id,time] of data.chill)if(find(id)&&Number.isFinite(time))find(id).chill=time
  }
  return {fire,update,frame,display,snapshot,restore}
}
