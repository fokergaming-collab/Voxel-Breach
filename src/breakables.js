import * as T from 'three'
import {crosses} from './arenaLayout.js'
import {sfx} from './audio.js'

const V=T.Vector3, blastRadius=6.4
const gap=(a,b)=>Math.max(Math.abs(a.x-b.x)-(a.w+(b.w??0))/2,Math.abs(a.z-b.z)-(a.d+(b.d??0))/2)

// Keep the low cover slots and the nav lanes from the layout. Put fuel
// just off a road, where a shot can catch a passing squad. Reserve the
// entire building plot, not just its individual stair and wall colliders.
export function placeBreakables(data,random,stage){
  const {obstacles,spawn,exit,chest,enemySpawns,mapDetails,bounds}=data
  const wide=stage%5===0,clearance=wide?2.45:1.75
  // The colosseum and barricade plans have long banks of fixed cover.
  const sites=obstacles.slice(1).filter(o=>!o.kind&&o.h<3&&o.w<=2.5&&o.d<=2.5)
  const crates=5+Math.floor(random()*4)
  const converted=Math.min(crates,sites.length)
  for(let i=0;i<converted;i++){
    const o=sites.splice(Math.floor(random()*sites.length),1)[0]
    o.kind='crate'
  }
  const free=o=>{
    if(Math.abs(o.x)+o.w/2>bounds.maxX-clearance||Math.abs(o.z)+o.d/2>bounds.maxZ-clearance||
      Math.abs(o.x)-o.w/2<4||gap(o,spawn)<7||gap(o,exit)<4||gap(o,chest)<4||
      wide&&Math.abs(o.x)-o.w/2<9&&Math.abs(o.z-3)-o.d/2<8||
      obstacles.some(b=>gap(o,b)<clearance)||enemySpawns.some(p=>gap(o,p)<1.15)||
      mapDetails.buildings?.some(b=>gap(o,b)<clearance))return false
    for(const {points,width} of mapDetails.roads){
      for(let i=1;i<points.length;i++){
        if(crosses(o,points[i-1],points[i],width/2+.1))return false
      }
    }
    return true
  }
  const barrels=2+Math.floor(random()*3)
  const side=random()<.5?1:-1
  let first
  for(let i=0;i<barrels+crates-converted;i++){
    const drum=i<barrels
    for(let n=0;n<640;n++){
      const o=drum?{kind:'barrel',w:1.16,d:1.16,h:1.66}:{kind:'crate',w:1.55,d:1.35,h:1.14}
      if(i===1&&first&&n<80){
        const a=random()*Math.PI*2,r=clearance+1.3+random()*2
        o.x=first.x+r*Math.sin(a)
        o.z=first.z+r*Math.cos(a)
      }else{
        const near=n<100
        o.x=(near?(i%2?-side:side):random()<.5?-1:1)*(4.6+random()*(near?12:25))
        o.z=near?(i%2?0:8)+random()*24-12:random()*62-31
      }
      if(!free(o))continue
      obstacles.push(o)
      first??=o
      break
    }
  }
}

// Everything from the wood grain to the flying splinters shares a draw.
// The parent group keeps the moving parts out of the static decal query.
function props(root,p,items){
  const group=new T.Group()
  group.name='Breakables'
  root.add(group)
  const parts=[],debris=[],stamp=new T.Object3D(),color=new T.Color()
  const iron=0x343243,edge=0x697183,amber=0xffbd19,scarlet=0xe4291a
  const wood=['neon','void','crater','alpine'].includes(p.theme)?[0x886354,0xa0745b,0xc89068]:[0xa96234,0xbc7544,0xd99054]
  for(const item of items){
    const {o,barrel}=item,{x,z,w,h,d}=o
    item.start=parts.length
    function box(u,y,v,a,b,c,tint,angle=0,side=0,pulse=false){
      stamp.position.set(x+(side?v:u),y,z+(side?u:v))
      stamp.rotation.set(0,side?-Math.PI/2:0,angle,'YXZ')
      stamp.scale.set(a,b,c)
      stamp.updateMatrix()
      parts.push({matrix:stamp.matrix.clone(),tint:new T.Color(tint),pulse})
    }
    if(barrel){
      // Stepped drum with rolled rims, bung, retaining bands and a hazard
      // diamond readable from either approach, even on the darker maps.
      function hoop(y,height,r,tint){
        box(0,y,0,r,height,.62*r,tint)
        box(0,y,0,.62*r,height-.002,r,tint)
        box(0,y,0,.84*r,height-.004,.84*r,tint)
      }
      hoop(.79,1.52,1.06,scarlet)
      for(const y of [.09,.39,1.2,1.5]){
        hoop(y,.12,1.14,iron)
        hoop(y+.02,.046,1.16,y<.2||y>1.4?edge:amber)
      }
      box(.21,1.56,0,.28,.09,.28,iron)
      box(.21,1.62,0,.19,.075,.19,amber,0,0,true)
      for(const side of [0,1])for(const s of [-1,1]){
        box(0,.8,s*.536,.48,.48,.026,iron,Math.PI/4,side)
        box(0,.8,s*.553,.405,.405,.019,amber,Math.PI/4,side,true)
        box(0,.865,s*.571,.078,.213,.023,iron,0,side)
        box(0,.68,s*.571,.074,.072,.023,iron,0,side)
      }
    }else{
      box(0,h/2,0,w-.16,h-.08,d-.16,wood[0])
      for(const side of [0,1])for(const s of [-1,1]){
        const span=side?d:w,r=(side?w:d)/2
        const n=Math.ceil((span-.22)/.34),width=(span-.22)/n
        for(let i=0;i<n;i++)box((i+.5-n/2)*width,h/2,s*(r-.076),width-.016,h-.19,.06,wood[(i+side)%3],0,side)
        for(const t of [-1,1]){
          box(0,h/2+t*(h/2-.078),s*(r-.073),span-.06,.127,.123,wood[2],0,side)
          box(t*(span/2-.115),h/2,s*(r-.079),.134,h-.17,.13,wood[2],0,side)
          box(t*(span/2-.127),h-.084,s*(r-.028),.198,.138,.059,iron,0,side)
          box(t*(span/2-.127),h-.084,s*(r+.007),.05,.05,.016,p.trim,0,side)
          box(0,h/2,s*(r-.028+t*.013),Math.hypot(span-.36,h-.34),.097,.026,
            t>0?wood[2]:wood[1],t*Math.atan2(h-.34,span-.36),side)
        }
        box(0,h/2,s*(r-.002),.245,.245,.031,iron,Math.PI/4,side)
        box(0,h/2,s*(r+.018),.162,.162,.018,p.accent,Math.PI/4,side)
      }
      for(const s of [-1,1])box(s*w*.31,h-.028,0,.104,.057,d-.12,p.accent)
    }
    item.end=parts.length
  }
  const capacity=224
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),parts.length+capacity)
  mesh.castShadow=mesh.receiveShadow=true
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.count=parts.length
  group.add(mesh)
  // The sun caches its depth pass. Invalidate once per removal, including
  // silent restores, and never bake the flying debris into the ground.
  const sun=root.children.find(light=>light.isDirectionalLight&&light.castShadow)
  let visibleCount
  mesh.onBeforeShadow=()=>{visibleCount=mesh.count;mesh.count=parts.length}
  mesh.onAfterShadow=()=>{mesh.count=visibleCount}
  const gone=new T.Matrix4().makeScale(0,0,0),flash=new T.Color(0xffda86)
  let time=0
  function paint(item){
    const hot=item.flash>0
    for(let i=item.start;i<item.end;i++){
      const part=parts[i]
      mesh.setMatrixAt(i,item.hp?part.matrix:gone)
      color.copy(part.tint)
      if(hot)color.lerp(flash,.65)
      else if(item.hp<item.max)color.multiplyScalar(.57)
      mesh.setColorAt(i,color)
    }
    mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
  }
  for(const item of items)paint(item)
  function strike(item,animate){
    const {o,barrel,hp}=item
    if(!hp&&sun)sun.shadow.needsUpdate=true
    item.flash=animate&&hp ? .09 : 0
    paint(item)
    if(!animate)return
    const count=hp?6:barrel?36:27
    for(let i=0;i<count;i++){
      if(debris.length===capacity)debris.shift()
      const a=i*2.4+Math.random(),r=1+Math.random()*(barrel?8:4)
      const size=(hp?.03:.064)+Math.random()*(hp?.03:.095)
      debris.push({
        pos:new V(o.x+Math.sin(a)*o.w*.42,Math.random()*o.h,o.z+Math.cos(a)*o.d*.42),
        v:new V(Math.sin(a)*r,1+Math.random()*(barrel?8:5),Math.cos(a)*r),
        age:0,life:hp?.27+Math.random()*.25:1.15+Math.random()*.66,
        spin:6+Math.random()*12,size,length:size*(1+Math.random()*(barrel?1:2.55)),
        tint:new T.Color(barrel?[iron,scarlet,edge,amber][i%4]:wood[i%3])
      })
    }
  }
  function update(dt){
    time+=dt
    for(const item of items){
      if(!item.hp)continue
      if(item.flash>0){
        item.flash-=dt
        if(item.flash<=0)paint(item)
      }else if(item.barrel){
        const k=.88+.48*(1+Math.sin(time*(item.hp<item.max?16:4)+item.o.x))
        for(let i=item.start;i<item.end;i++)if(parts[i].pulse)
          mesh.setColorAt(i,color.copy(parts[i].tint).multiplyScalar(k))
        mesh.instanceColor.needsUpdate=true
      }
    }
    if(!debris.length)return
    mesh.count=parts.length
    for(let i=debris.length-1;i>=0;i--){
      const f=debris[i]
      f.age+=dt
      if(f.age>=f.life){debris.splice(i,1);continue}
      f.v.y-=19*dt
      f.pos.addScaledVector(f.v,dt)
      if(f.pos.y<f.size*.5){
        f.pos.y=f.size*.5
        f.v.multiplyScalar(.58)
        f.v.y=Math.abs(f.v.y)*.65
        f.spin*=.65
      }
      const spin=f.age*f.spin
      stamp.position.copy(f.pos)
      stamp.rotation.set(spin,spin*.71,spin*.38)
      stamp.scale.set(f.length,f.size,f.size).multiplyScalar(Math.min(1,(f.life-f.age)*4))
      stamp.updateMatrix()
      mesh.setMatrixAt(mesh.count,stamp.matrix)
      mesh.setColorAt(mesh.count++,f.tint)
    }
    mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
  }
  return {strike,update}
}

export function createBreakables(root,p,data){
  // The indices survive removals from the world's collision arrays. Only
  // monotonic HP changes need replication; a duplicate frame is a no-op.
  const items=data.obstacles.filter(o=>o.kind==='barrel'||o.kind==='crate').map(o=>{
    const barrel=o.kind==='barrel',max=barrel?24:o.h>1.5?68:46
    return {o,barrel,max,hp:max,center:new V(o.x,o.h/2,o.z)}
  })
  const bySource=new Map(items.map(item=>[item.o,item]))
  const visuals=props(root,p,items)
  const ray=new T.Ray(),impact=new V()
  let g
  function exposed(origin,point,skip){
    ray.origin.copy(origin)
    ray.direction.subVectors(point,origin).normalize()
    const d=point.distanceTo(origin)
    for(const box of g.walls){
      if(skip&&box.source===skip)continue
      if(ray.intersectBox(box,impact)&&origin.distanceTo(impact)<d-.001)return false
    }
    return true
  }
  function apply(item,hp,animate){
    item.hp=hp
    if(!hp)g.removeObstacle(item.o)
    visuals.strike(item,animate)
    if(!animate)return
    const {barrel,center}=item
    const distance=g.pos.distanceTo(center)
    sfx(barrel?(hp?'steelChip':'drumBlast'):(hp?'woodChip':'crateSplit'),undefined,distance)
    if(barrel&&!hp){
      g.traces.blast('mortar',center)
      if(distance<12)g.kick=Math.max(g.kick||0,.046*(1-distance/12))
    }
  }
  function detonate(point,run,hits){
    const intensity=d=>1-.8*(d/blastRadius)**2
    for(const unit of [g,...(g.coop?.others??[])]){
      const d=point.distanceTo(unit.pos)
      if(unit.run.hp>0&&d<blastRadius&&exposed(point,unit.pos))
        g.enemies.damagePlayer(Math.round(19*intensity(d)),point,unit===g?null:unit)
    }
    for(const enemy of [...g.enemies.list]){
      if(enemy.hp<=0)continue
      const target=enemy.position.clone()
      target.y+=enemy.aimHeight
      const d=point.distanceTo(target)
      if(d>=blastRadius||!exposed(point,target))continue
      const power=Math.max(95,enemy.maxHp*(enemy.boss?.055:enemy.elite?.21:1.26))
      hits.push(g.enemies.injure(enemy,point,target,Math.round(power*intensity(d)),false,run))
    }
    // Break nearby containers after checking cover for this pulse. Removing
    // the source before recursion makes cycles of barrels safe.
    hits.push(...splash(point,blastRadius,135,run))
  }
  function hit(source,damage,run){
    const item=bySource.get(source),hits=[]
    if(!g||!item?.hp||g.coop?.guest||!Number.isFinite(damage)||damage<=0)return hits
    apply(item,Math.max(0,item.hp-Math.max(1,Math.round(damage))),true)
    if(!item.hp&&item.barrel)detonate(item.center,run,hits)
    return hits
  }
  function splash(point,radius,damage,run,except){
    const hits=[]
    // Sample all sight lines before any cover is removed. Otherwise a
    // crate would protect its neighbour only for some generation orders.
    const targets=[]
    for(const {o,hp,center} of items){
      if(!hp||o===except)continue
      const d=point.distanceTo(center)
      if(d<radius&&exposed(point,center,o))targets.push({o,d})
    }
    for(const {o,d} of targets)hits.push(...hit(o,damage*(1-.78*(d/radius)**2),run))
    return hits
  }
  function melee(origin,dir,range,run){
    const target=new V()
    let best=null,nearest=range
    for(const box of g.walls){
      if(!bySource.has(box.source))continue
      box.clampPoint(origin,target)
      const d=origin.distanceTo(target)
      if(d>nearest||target.clone().sub(origin).dot(dir)<d*.6||!exposed(origin,target,box.source))continue
      best=box.source
      nearest=d
    }
    return hit(best,50,run)
  }
  function restore(snapshot,animate=false){
    if(!Array.isArray(snapshot)||snapshot.length!==items.length)return
    items.forEach((item,i)=>{
      const hp=snapshot[i]
      if(Number.isInteger(hp)&&hp>=0&&hp<item.hp)apply(item,hp,animate)
    })
  }
  return {
    bind(game){g=game},hit,splash,melee,update:visuals.update,
    snapshot:()=>items.map(item=>item.hp),restore
  }
}
