import * as THREE from 'three'
import {enemyHealthScale,chapterIndex,isBossLevel,isEliteLevel,CHAPTER_SIZE,LAST_LEVEL} from './campaign.js'
import {buildRig,poseInsignia} from './enemyModels.js'
import {factions,loadouts} from './bestiary.js'
import {createFragments} from './fragments.js'
import {vanguards} from './vanguards.js'
import {revengeConfig,killerIdentity} from './revenge.js'
import {INVASION_TIME} from './arenaEvents.js'

const clamp = THREE.MathUtils.clamp
const V3 = THREE.Vector3
const TAU = Math.PI * 2
const iron = 0x293449, gold = 0xffac20, white = 0xfff8ea

// Aim heights are local to the root (above the hover offset for flyers).
const chassis = {
  drone:   {height:.99, aim:.5, radius:.48, fly:1.77},
  idol:    {height:1.6, aim:.8, radius:.52, fly:1.5},
  crab:    {height:1.65, aim:1.15, radius:.55},
  machine: {height:2.26, aim:1.46, radius:.52},
  beast:   {height:1.95, aim:1.32, radius:.54},
  spirit:  {height:2.1, aim:1.26, radius:.53, fly:.78},
  bird:    {height:1.62, aim:.94, radius:.48, fly:1.62},
  walker:  {height:2.45, aim:1.58, radius:.55},
  crawler: {height:1.64, aim:1.02, radius:.54},
  glider:  {height:1.45, aim:.69, radius:.52, fly:1.05},
  seraph:  {height:4.6, aim:2.35, radius:1.42, fly:1.08},
}
// Each standard bearer keeps its own silhouette and area denial pattern.
const standards = [
  ['fanLamp','Latarnia wezyra',0x97331c,0xffcf46,'mortar'],
  ['sunBloom','Kwiat jadeitu',0x087544,0xc0ff29,'acid'],
  ['caldera','Serce kaldery',0x762619,0xff8a15,'fissure'],
  ['manta','Płaszczka sztormu',0x105489,0x26fff7,'hedge'],
  ['snowStar','Gwiazda zamieci',0x2965ae,0xa0faff,'rain'],
  ['paperCrane','Żuraw sakury',0xae1648,0xff98ae,'hedge'],
  ['uplink','Węzeł impulsów',0x8529cf,0xff4adc,'fissure'],
  ['scarab','Skarabeusz słońca',0x136b67,0xffbb27,'rain'],
  ['bellCap','Muchomor bojowy',0x9a3579,0xc3ff5a,'acid'],
  ['rift','Szczelina pustki',0x472167,0xe15cff,'rain'],
]
function standard(chapter){
  const [kind,name,shell,color,attack]=standards[chapter]
  return {kind:'standard-'+kind,baseKind:kind,name,shell,color,body:'idol',standard:true,hp:145,xp:36,speed:3.1,
    range:16,moves:[attack,'mortar']}
}

const bosses = [
  {kind:'sultan', name:'Sułtan Mosiądzu', body:'machine', scale:2.04, hp:2280, speed:2.8, range:9,
    shell:0xbb5c12, color:0xffc937, moves:['barrage','mortar','bolt'],counter:'rain'},
  {kind:'jade', name:'Jadeitowy Kieł', body:'beast', scale:2.3, hp:6100, speed:4, range:2.6,
    shell:0x078a70, color:0x65ff63, moves:['dash','venom','fan'],counter:'hedge'},
  {kind:'furnace', name:'Hutnik Magmy', body:'machine', scale:2.12, hp:6730, speed:2.2, range:7,
    shell:0xa33314, color:0xff6821, moves:['rain','wave','barrage'],counter:'fissure'},
  {kind:'admiral', name:'Admirał Głębin', body:'drone', scale:2.42, hp:7420, speed:3.45, range:12,
    shell:0x234994, color:0x31f4e3, moves:['spiral','laser','burst'],counter:'pulse'},
  {kind:'frost', name:'Biały Szpon', body:'beast', scale:2.34, hp:8200, speed:4.3, range:2.6,
    shell:0x93d4ff, color:0x43caff, moves:['dash','wave','burst'],counter:'shards'},
  {kind:'ronin', name:'Ronin Sakury', body:'machine', scale:2.05, hp:9000, speed:3.7, range:3.5,
    shell:0xc3286b, color:0xff8fc6, moves:['dash','dash','barrage','laser'],counter:'sweep'},
  {kind:'matrix', name:'Matryca-7', body:'seraph', scale:1, hp:9920, speed:3.45, range:13,
    shell:0xe831d4, color:0x20f4ff, moves:['laser','spiral','rain','burst'],counter:'pinch'},
  {kind:'ra', name:'Oko Ra', body:'seraph', scale:1.07, hp:10800, speed:3.1, range:10,
    shell:0xd19a1d, color:0xffcf26, moves:['wave','spiral','storm','bolt'],counter:'vortex'},
  {kind:'spore', name:'Król Zarodników', body:'beast', scale:2.48, hp:11800, speed:3.65, range:5,
    shell:0x8c52b2, color:0x49ffcb, moves:['venom','burst','storm','dash'],counter:'acid'},
  {kind:'abyss', name:'Władca Otchłani', body:'machine', scale:2.21, hp:13200, speed:3.25, range:7,
    shell:0x613686, color:0xc96bff, moves:['storm','dash','wave','spiral','laser'],counter:'storm'},
]

// The same IDs identify enemy models in the arena and in revenge contracts.
const catalogue=new Map(factions.flatMap(({front,special,guardian,captain},chapter)=>
  [...front,...special,guardian,captain,...vanguards[chapter],standard(chapter),{...bosses[chapter],boss:true}]
    .flatMap(cfg=>loadouts.get(cfg)??[cfg]).map(cfg=>[cfg.kind,cfg])))

function equipRoster(plan,local){
  const next=new Map()
  for(const [i,base] of plan.entries()){
    const options=loadouts.get(base)
    if(!options)continue
    const start=options.length===5?local-1:local-4
    const index=next.get(base)??THREE.MathUtils.euclideanModulo(start,options.length)
    plan[i]=options[index]
    next.set(base,(index+1)%options.length)
  }
}

function encounter(stage,available) {
  if(!available)return []
  const chapter=chapterIndex(stage)
  const boss=isBossLevel(stage), elite=isEliteLevel(stage)
  const count=boss ? 5+Math.floor(chapter/2) : 8+Math.floor((stage-1)/12)+Math.min(2,Math.floor(stage/4))-Number(elite)
  const {front,special,captain,guardian}=factions[chapter]
  const units=[]
  if (boss) units.push({...bosses[chapter],boss:true,xp:145+chapter*10})
  if (elite) units.push(captain)
  // Give the pistol a gentle opening. From the second chapter the first
  // specialist appears on entry, the second on the fourth arena.
  const local=(stage-1)%CHAPTER_SIZE+1
  const unlocked=Number(local>=(chapter?1:4))+Number(local>=(chapter?4:7))
  const interval=boss||elite ? 5 : 4
  // Bring the guardian down the open centre lane twice per chapter.
  const guardianSlot=local===3||local===8?0:2
  for(let i=units.length;i<Math.min(count,available,16);i++) {
    // Replace one ordinary fighter. Keep the tutorial, elite and boss
    // encounters intact, along with every specialist slot.
    if(i===guardianSlot&&!boss&&!elite&&stage>1){
      units.push(guardian)
      continue
    }
    const support=unlocked&&i%interval===interval-1
    units.push(support ? special[(local+Math.floor(i/interval))%unlocked] : front[(i+local-1)%front.length])
  }
  return units
}

// Slab test shared by sight lines, path shortcuts and swept projectile collisions.
function blocked(walls, a, b, r = 0, flat = false) {
  const ix = 1 / (b.x-a.x || 1e-10), iz = 1 / (b.z-a.z || 1e-10)
  for (const o of walls) {
    if (flat && o.bottom > 1.9) continue
    const x0 = (o.minX-r-a.x)*ix, x1 = (o.maxX+r-a.x)*ix
    const z0 = (o.minZ-r-a.z)*iz, z1 = (o.maxZ+r-a.z)*iz
    const start = Math.max(0, Math.min(x0,x1), Math.min(z0,z1))
    const end = Math.min(1, Math.max(x0,x1), Math.max(z0,z1))
    if (start > end) continue
    if (flat) return o
    const dy=b.y-a.y
    if (a.y+dy*(dy>0?start:end)<=o.h+r &&
        a.y+dy*(dy>0?end:start)>=o.bottom-r) return o
  }
  return false
}

function resolveWalls(p, walls, bounds, r) {
  p.x = clamp(p.x, bounds.minX+r, bounds.maxX-r)
  p.z = clamp(p.z, bounds.minZ+r, bounds.maxZ-r)
  for (const w of walls) {
    if (w.bottom > 1.9) continue
    if (p.x <= w.minX-r || p.x >= w.maxX+r || p.z <= w.minZ-r || p.z >= w.maxZ+r) continue
    const left = w.minX-r-p.x, right = w.maxX+r-p.x
    const front = w.minZ-r-p.z, back = w.maxZ+r-p.z
    const dx = -left < right ? left : right, dz = -front < back ? front : back
    if (Math.abs(dx) < Math.abs(dz)) p.x+=dx
    else p.z+=dz
  }
}

// Visibility graph at the expanded corners of every obstacle. The graph is
// static; one reverse shortest-path search serves every enemy of the same size.
function navigation(walls, bounds, radius) {
  const nodes = [], margin = radius + .08
  for (const w of walls) {
    if (w.bottom > 1.9) continue
    for (const x of [w.minX-margin, w.maxX+margin]) {
      for (const z of [w.minZ-margin, w.maxZ+margin]) {
        const n = { x, z, edges:[], cost:Infinity, done:false }
        if (x < bounds.minX+radius || x > bounds.maxX-radius ||
            z < bounds.minZ+radius || z > bounds.maxZ-radius ||
            blocked(walls,n,n,radius,true)) continue
        for (const other of nodes) {
          if (blocked(walls,n,other,radius,true)) continue
          const d = Math.hypot(n.x-other.x,n.z-other.z)
          n.edges.push({ target:other, d })
          other.edges.push({ target:n, d })
        }
        nodes.push(n)
      }
    }
  }
  const goal = { x: Infinity, z: Infinity }
  let playerX=Infinity, playerZ=Infinity, wallCount=walls.length
  function retarget(player) {
    playerX = player.x
    playerZ = player.z
    goal.x = player.x
    goal.z = player.z
    resolveWalls(goal,walls,bounds,radius+.025)
    for (const n of nodes) {
      n.done = false
      n.cost = blocked(walls,n,goal,radius,true) ? Infinity : Math.hypot(n.x-goal.x,n.z-goal.z)
    }
    for (;;) {
      let candidate, min = Infinity
      for (const n of nodes) if (!n.done && n.cost < min) {
        candidate = n
        min = n.cost
      }
      if (!candidate) break
      candidate.done = true
      for (const {target,d} of candidate.edges) target.cost = Math.min(target.cost,min+d)
    }
  }
  return (p, player) => {
    if (!blocked(walls,p,player,radius,true)) return player
    // Removing cover can open shortcuts, but never invalidates existing
    // edges. Reuse the graph and update its sight lines to the player.
    if (wallCount!==walls.length || Math.hypot(player.x-playerX, player.z-playerZ) > .3) {
      wallCount=walls.length
      retarget(player)
    }
    if (!blocked(walls,p,goal,radius,true)) return goal
    let best = goal, min=Infinity
    for (const n of nodes) {
      if (n.cost >= min) continue
      const d = Math.hypot(p.x-n.x,p.z-n.z)
      if (d+n.cost < min && !blocked(walls,p,n,radius-.015,true)) {
        best=n
        min=d+n.cost
      }
    }
    return best
  }
}

function glowTexture() {
  const data = new Uint8Array(32*32*4)
  for (let i=0;i<32*32;i++) {
    const dist = Math.hypot((i%32)-15.5, (i>>5)-15.5)/16
    data.set([255,255,255,255 * Math.max(0,1-dist*dist)**3],i*4)
  }
  const tex = new THREE.DataTexture(data,32,32)
  tex.magFilter = THREE.LinearFilter
  tex.needsUpdate = true
  return tex
}

export function createEnemies(scene, arena, stage, {timed=false, coop=false, run, event, onWave=()=>{}, onDamage=()=>{}, onKill=()=>{}, onSound=()=>{}} = {}) {
  const invasion=event==='invasion'
  const list = [], rounds = [], debris = [], geometry = new Map(), resources = new Set()
  const root = new THREE.Group()
  root.name = 'Przeciwnicy'
  scene.add(root)
  const keep = resource => { resources.add(resource); return resource }
  const cube = keep(new THREE.BoxGeometry())
  const fragments=createFragments(root,cube,keep)
  const soft = keep(glowTexture())
  const ground = keep(new THREE.PlaneGeometry())
  const ring = keep(new THREE.RingGeometry(.94,1,48))
  const disc = keep(new THREE.CircleGeometry(1,48))
  const shade = keep(new THREE.MeshBasicMaterial({map:soft,color:0x151025,transparent:true,opacity:.59,depthWrite:false}))
  const marker = (color,opacity) => keep(new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false}))
  const danger=marker(0xff3519,.94), countdown=marker(0xffdc5d,.92), fill=marker(0xff340f,.23)
  const poison=marker(0x84ff12,.62)
  const walls = arena.obstacles.concat(arena.upperCover??[]).map(source => {
    const {x,z,w,d,h,bottom=0}=source
    return {minX:x-w/2, maxX:x+w/2, minZ:z-d/2, maxZ:z+d/2, h,bottom,source}
  })
  function removeObstacle(source){
    const i=walls.findIndex(w=>w.source===source)
    if(i>=0)walls.splice(i,1)
  }
  const { bounds } = arena
  const paths = navigation(walls,bounds,.56)
  const bossPaths = isBossLevel(stage) ? navigation(walls,bounds,1.14) : null
  const difficulty = (stage-1)/(LAST_LEVEL-1)
  const damageScale = 1+difficulty*.25
  const tmp = new V3(), muzzle = new V3(), ray = new THREE.Raycaster(), hits=[]
  const nowColor = new THREE.Color()
  let feet=0, lastPlayer=null
  const playerVelocity=new V3()
  let time = 0, immunity = 0, nextWarning = 0, disposed = false
  let multiplier=1, targetPlayer=null
  const solo={id:0}, targets=[solo]
  function setPlayers(count){
    multiplier=enemyHealthScale(count)
    for(const e of list){
      const fraction=e.hp/e.maxHp
      e.maxHp=Math.round(e.baseHp*multiplier)
      e.hp=fraction*e.maxHp
    }
  }

  function createUnit(config, spawn, index) {
    const {kind,boss=false,elite=false,scale=1,body} = config
    const shape=chassis[body]
    const cfg = {...config,fly:shape.fly,aim:shape.aim*scale,radius:shape.radius*scale,height:shape.height*scale}
    // The local arena selects a second layer of geometry on returning units.
    // It is reproducible from the stage for saves and co-op, with no wire data.
    if(expanded>=2&&!elite&&!boss){
      // Show a vanguard's original silhouette on its debut. Stagger kits
      // among the rest so a wave doesn't all wear the same shoulder pieces.
      const debut=cfg.signature?[2,4,6,8,3,7][vanguards[chapter].indexOf(config)]:
        cfg.standard?2:1+(cfg.kit||0)*3
      cfg.outfit=1+THREE.MathUtils.euclideanModulo(local-debut,CHAPTER_SIZE)
    }
    const model = new THREE.Group()
    model.scale.setScalar(scale)
    const material = keep(new THREE.MeshLambertMaterial({vertexColors:true}))
    const rig = buildRig(model,cfg,material,cube,geometry,keep)
    const glint = new THREE.Sprite(keep(new THREE.SpriteMaterial({
      map:soft, color:cfg.color, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    })))
    glint.position.z = rig.glowZ
    rig.weak.add(glint)
    const shadow = new THREE.Mesh(ground,shade)
    shadow.scale.setScalar(cfg.radius*4.8)
    shadow.rotation.x = -Math.PI/2
    shadow.position.set(spawn.x,.022,spawn.z)
    const position = model.position
    position.set(spawn.x, cfg.fly||0, spawn.z)
    model.rotation.y = Math.atan2(arena.spawn.x-spawn.x,arena.spawn.z-spawn.z)
    root.add(model,shadow)
    const base=1+Math.max(0,stage-3)*.0135
    const faction=factions[chapter]
    const veteran=cfg.standard?1.32:config===faction.guardian?2:
      faction.special.some(s=>s.kind===(cfg.baseKind??kind))?1.35:1
    const growth=1+Math.min(1.2,(stage-1)*.066)+Math.max(0,stage-3)*.021
    const baseHp=Math.round(cfg.hp*(boss?1:elite?base:growth*veteran)), hp=Math.round(baseHp*multiplier)
    list.push({
      baseHp,revenge:cfg.revenge,
      kind, name:cfg.name, boss, elite, xp:timed&&stage>1&&!elite&&!boss?Math.round(cfg.xp*.93):cfg.xp, hp, maxHp:hp, radius:cfg.radius,
      height:cfg.height, aimHeight:cfg.aim, position, model, rig, cfg, shadow, material, glint,
      id:index, phase:index*2.39, stride:0, speed:cfg.speed*(1+difficulty*.2)*(event==='blood'?1.35:1), flash:0, recoil:0,
      timer: boss||elite ? .65 : 1.15+(index%5)*.51, charge:0, pattern:0, attack:'', target:new V3(),
      sidestep:0, evadeAt:0, flank:index%2?1:-1, counter:false,
      dash:0, volley:0, nextShot:0,
    })
  }

  const spots=arena.enemySpawns
  const roster=encounter(stage,spots.length)
  if(event==='hunter'&&spots.length){
    roster.splice(0,roster.length,{...factions[0].front[2],elite:true,name:'Łowca szczelin',
      shell:0x391336,trim:0xffbb78,color:0xff1859,hp:630+stage*20,xp:225,scale:1.75,
      speed:5.7,range:1.45,moves:['dash','ripple','dash','slash'],counter:'wave'})
  }
  const nemesis=revengeConfig(run,stage,catalogue)
  // Preserve the tutorial, guardian and vanguard slots. The replacement
  // gets a normal ID, so snapshots and guest frames share the same roster.
  if(nemesis&&roster.length)roster[stage===3&&roster.length>2?2:0]=nemesis
  const chapter=chapterIndex(stage)
  const bossArena=isBossLevel(stage)
  const opening=timed?Math.min(roster.length,3+Math.floor(chapter/3)):roster.length
  const queue=roster.slice(opening)
  if(timed&&stage>1&&event!=='hunter'){
    const {front,special}=factions[chapter]
    const extra=bossArena?2:4+Math.floor(chapter*.8)
    for(let i=0;i<extra;i++){
      queue.push(i%4===3&&stage>=7?special[(stage+i)%2]:front[(stage+i)%3])
    }
    queue.splice(Math.floor(queue.length/2),0,standard(chapter))
  }
  // The encounter sequence is deterministic. IDs address the original
  // configuration even after a wave has been partly eliminated.
  const original=roster.slice(0,opening).concat(queue)
  const plan=original.slice()
  // Keep the old plan available for arenas saved before these substitutions.
  // The number and IDs of troops, including the rear guard, never change.
  const local=(stage-1)%CHAPTER_SIZE+1
  let expanded=false
  function selectRoster(enabled){
    if(enabled===expanded)return false
    expanded=enabled
    // Missing flag = original game, true = three vanguards, 2 = four
    // vanguards and individual loadouts, 3 = constellation casters.
    // Never reinterpret a saved ID.
    plan.splice(0,plan.length,...original)
    if(enabled&&!bossArena&&!isEliteLevel(stage)&&event!=='hunter'){
      const slots=enabled>=2?[1,4,6,5]:[1,4,6]
      for(const [index,slot] of slots.entries()){
        if(slot>=roster.length||local<2+index*2)continue
        plan[slot]=vanguards[chapter][index]
      }
      if(enabled===3){
        // Take a frontline slot between the other debuts, leaving the
        // guardian, specialists and number of waves unchanged.
        if(local===3||local===8){
          const slot=nemesis?3:2
          if(slot<roster.length)plan[slot]=vanguards[chapter][4]
        }
        if((local===7||local===9)&&roster.length)plan[0]=vanguards[chapter][5]
      }
    }
    if(enabled>=2){
      if(event==='rift'){
        for(let i=0;i<plan.length;i++){
          const world=factions[(chapter+i*3)%factions.length]
          plan[i]=i%4===3?world.special[i%2]:world.front[i%3]
        }
      }
      equipRoster(plan,local)
      // On a revenge run the crowned killer may already be native to
      // the arena. Give its ordinary slot to an unused local fighter.
      if(nemesis){
        const twin=plan.findIndex(cfg=>cfg!==nemesis&&cfg.kind===nemesis.kind)
        if(twin>=0){
          const used=new Set(plan.map(cfg=>cfg.kind))
          plan[twin]=factions[chapter].front.flatMap(cfg=>loadouts.get(cfg)).find(cfg=>!used.has(cfg.kind))
        }
      }
    }
    // At most three arrivals per .85s, even when each wave dies instantly.
    // Reserve deterministic IDs for the entire minute, without spawning models.
    if(invasion){
      const size=plan.length
      const capacity=opening+3*Math.ceil(INVASION_TIME/.85)
      for(let i=size;size&&i<capacity;i++)plan.push(plan[i%size])
    }
    return true
  }
  selectRoster(3)
  queue.splice(0,queue.length,...plan.slice(opening))
  // Keep the full plan for restoring in-progress arenas with longer reserves.
  // Fresh fights trim the tail, paying more XP per kill to preserve level pacing.
  let total=plan.length
  if(timed&&!invasion){
    total=Math.max(opening,Math.round(total*(bossArena?.65:.7)))
    if(coop)total-=Math.min(total-opening,Math.round(total*.1))
    queue.length=total-opening
  }
  plan.slice(0,opening).forEach((cfg,i)=>createUnit(cfg,spots[i],i))
  const waves=queue.length?(stage===1||bossArena?2:3):1
  let wave=1, nextWave=5, serial=opening, quiet=0
  function reinforce(dt,player){
    if(!queue.length)return
    quiet=list.length?0:quiet+dt
    if(quiet<.85&&(time<nextWave||list.length>4))return
    const final=!invasion&&wave+1>=waves
    // Later squads guard the approach to the chest. Avoid spawning on a
    // player who has already crossed the arena, or inside a moving unit.
    const options=spots.filter(p=>targets.every(t=>Math.hypot(p.x-t.pos.x,p.z-t.pos.z)>10)&&
      list.every(e=>Math.hypot(p.x-e.position.x,p.z-e.position.z)>3))
    const score=p=>Math.abs(Math.hypot(p.x-player.x,p.z-player.z)-17)+
      (final?Math.hypot(p.x-arena.exit.x,p.z-arena.exit.z)*1.25:0)
    options.sort((a,b)=>score(a)-score(b))
    const amount=Math.min(options.length,invasion?3:final?queue.length:Math.floor(queue.length/2))
    if(!amount)return
    const group=queue.splice(0,amount)
    group.forEach((cfg,i)=>{
      createUnit(cfg,options[i],serial++)
      // The rear guard holds the exit until approached, hit, or flanked.
      if(final&&stage>1&&i<3)list.at(-1).guardUntil=time+5
    })
    wave=invasion?wave+1:Math.min(waves,wave+1)
    nextWave=time+(invasion?4:6)
    quiet=0
    onWave(wave,invasion?null:waves,group.find(e=>e.standard)?.name)
  }

  // Trails, bright projectile cores and flying block fragments share two draws.
  const instance = new THREE.Object3D()
  function batch(lit) {
    const material = keep(lit ? new THREE.MeshLambertMaterial() : new THREE.MeshBasicMaterial())
    const mesh = keep(new THREE.InstancedMesh(cube,material,lit?280:1024))
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.count = 0
    root.add(mesh)
    return mesh
  }
  const light = batch(false), pieces = batch(true)
  function draw(mesh, color) {
    if(mesh.count>=mesh.instanceMatrix.count)return
    instance.updateMatrix()
    mesh.setMatrixAt(mesh.count,instance.matrix)
    mesh.setColorAt(mesh.count,nowColor.setHex(color))
    mesh.count++
  }
  function burst(p, count, size, tint, spread=0) {
    for (let i=0;i<count && debris.length<280;i++) {
      const position = p.clone()
      if (spread) position.add(tmp.randomDirection().multiplyScalar(spread*Math.random()))
      const v = new V3().randomDirection().multiplyScalar(1+Math.random()*5)
      v.y += 1.8
      debris.push({position,v,color:i%3===0 ? tint : i%2 ? iron : gold,
        size:size*(.45+Math.random()*.85), life:.16+Math.random()*(spread ? .57 : .13)})
    }
  }
  // Pool the camera-facing impact lights. Fragments and streaks reuse the two
  // instanced batches, even when all nine pellets land in a single frame.
  const flashes=[]
  function impact(point,normal,critical) {
    let flash=flashes.find(f=>!f.visible)
    if (!flash&&flashes.length<10) {
      flash=new THREE.Sprite(keep(new THREE.SpriteMaterial({
        map:soft,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
      })))
      flashes.push(flash)
      root.add(flash)
    }
    if (flash) {
      flash.visible=true
      flash.position.copy(point).addScaledVector(normal,.12)
      flash.material.color.setHex(critical?0xffbe38:0xfff0cc)
      flash.material.opacity=1
      flash.scale.setScalar(critical?1.54:1.04)
    }
    for(let i=0;i<(critical?15:9)&&debris.length<280;i++){
      const v=new V3().randomDirection().multiplyScalar(3+Math.random()*5)
      v.addScaledVector(normal,3)
      v.y+=1.3
      debris.push({position:point.clone(),v,spark:true,color:i%3===0?white:critical?gold:0xff8831,
        size:.022+Math.random()*.022,life:.09+Math.random()*.14})
    }
  }
  const identities=new Map()
  function hurt(amount, source, ownerId, victim=targetPlayer) {
    // Bullets may outlive their shooter. Resolve the saved ID against the
    // original wave plan, not the current list of living enemies.
    const config=plan[ownerId]
    if(config&&!identities.has(ownerId)){
      identities.set(ownerId,killerIdentity(config.revenge?.key??config.kind,config.revenge?.mark))
    }
    damagePlayer(Math.round(amount*damageScale),source,victim,identities.get(ownerId))
  }
  function damagePlayer(amount,source,victim,killer){
    if(victim?.id){
      if(victim.immunity>0||victim.run.hp<=0)return
      victim.immunity=.29
      onDamage(amount,source.clone(),victim,killer)
      return
    }
    if (immunity>0) return
    immunity = .29
    onDamage(amount,source.clone(),undefined,killer)
  }
  function meteor({x,z,radius},pos,feet,others=[]){
    const center=new V3(x,0,z),source=new V3(x,12,z)
    const inside=p=>Math.hypot(p.x-x,p.z-z)<=radius
    if(inside(pos)&&feet<2.5)hurt(16,center,-1,solo)
    for(const unit of others)if(inside(unit.pos)&&unit.feet<2.5)hurt(16,center,-1,unit)
    for(const e of [...list])if(inside(e.position)){
      const point=e.position.clone()
      point.y+=e.aimHeight
      injure(e,source,point,Math.max(70,e.maxHp*.55),false)
    }
    burst(center,32,.32,0xff6824,.9)
    onSound('bossImpact')
  }
  function effects(dt,player) {
    light.count = pieces.count = 0
    for(const f of flashes)if(f.visible){
      f.material.opacity=Math.max(0,f.material.opacity-dt*9)
      f.visible=f.material.opacity>0
    }
    updateZones(dt,player)
    for(const e of list)if(e.charge>0)drawAim(e)
    for (let i=debris.length-1;i>=0;i--) {
      const f=debris[i]
      f.life-=dt
      if (f.life<=0) { debris.splice(i,1); continue }
      f.v.y-=14*dt
      f.position.addScaledVector(f.v,dt)
      if (f.position.y<.075) {
        f.v.y = Math.abs(f.v.y)*.45
        f.position.y=.075
      }
      instance.position.copy(f.position)
      if(f.spark) {
        const size=f.size*Math.min(1,f.life*12)
        instance.scale.set(size,size,size*7)
        instance.quaternion.setFromUnitVectors(forward,tmp.copy(f.v).normalize())
        draw(light,f.color)
        continue
      }
      instance.scale.setScalar(f.size*Math.min(1,f.life*6))
      instance.rotation.set(f.life*4,f.life*10,f.life*6)
      draw(pieces,f.color)
    }
    for (let i=rounds.length-1;i>=0;i--) {
      const shot=rounds[i], p=shot.p
      shot.life-=dt
      tmp.copy(p).addScaledVector(shot.v,dt)
      const cover=blocked(walls,p,tmp,shot.r*.6)
      if (shot.life<=0 || tmp.y<=0 || tmp.x<bounds.minX || tmp.x>bounds.maxX ||
          tmp.z<bounds.minZ || tmp.z>bounds.maxZ || cover) {
        rounds.splice(i,1)
        burst(p,4,.075,shot.color)
        if(cover && (cover.source.kind==='crate'||cover.source.kind==='barrel'))
          arena.breakables?.hit(cover.source,shot.damage)
        if(!rounds.length)break // a chain reaction can kill the last shooter
        continue
      }
      // Swept cylinder test keeps fast bullets reliable on slow frames.
      const dx=tmp.x-p.x, dz=tmp.z-p.z
      let victim,first=Infinity
      for(const unit of targets){
        const {pos,feet}=unit
        const t=clamp(((pos.x-p.x)*dx+(pos.z-p.z)*dz)/(dx*dx+dz*dz||1),0,1)
        const hitHeight=p.y+(tmp.y-p.y)*t
        if(t<first&&hitHeight>=feet-shot.r && hitHeight < pos.y+.24+shot.r && Math.hypot(p.x+dx*t-pos.x,p.z+dz*t-pos.z)<.35+shot.r){
          first=t
          victim=unit
        }
      }
      if(victim){
        rounds.splice(i,1)
        hurt(shot.damage,shot.source,shot.owner,victim)
        if (disposed) return
        continue
      }
      p.copy(tmp)
      drawRound(shot)
    }
    for (const mesh of [light,pieces]) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }

  function drawRound(shot){
    instance.position.copy(shot.p)
    instance.quaternion.copy(shot.q)
    instance.scale.set(shot.r*1.35,shot.r*1.35,shot.r*5.2)
    instance.position.addScaledVector(shot.v,-.024)
    draw(light,shot.color)
    instance.position.copy(shot.p)
    instance.scale.setScalar(shot.r*2)
    draw(light,white)
    instance.scale.set(shot.r*2.7,shot.r*2.7,shot.r*1.06)
    draw(light,shot.color)
  }

  function aimAt(origin,dir,maxDistance,excluded) {
    ray.set(origin,dir)
    ray.far=maxDistance
    let enemy, hit
    for (const e of list) {
      if (excluded?.has(e)||ray.ray.distanceSqToPoint(e.position)>e.rig.reachSq) continue
      e.model.updateWorldMatrix(true,true)
      hits.length=0
      ray.intersectObjects(e.rig.targets,false,hits)
      if (hits.length && (!hit || hits[0].distance<hit.distance)) {
        hit=hits[0]
        enemy=e
        ray.far=hit.distance
      }
    }
    if (!hit) return null
    return {enemy,point:hit.point,headshot:hit.object===enemy.rig.weak}
  }

  function shoot(origin,dir,maxDistance,damage,weakBonus=0,preview=false,attacker,excluded,bonusVsFrozen=false) {
    const hit=aimAt(origin,dir,maxDistance,excluded)
    if(!hit)return null
    const {enemy,headshot}=hit
    if(preview)return {distance:origin.distanceTo(hit.point),preview:true}
    if(bonusVsFrozen&&enemy.frozen>0)damage*=2
    return injure(enemy,origin,hit.point,damage*(headshot?1.65*(1+weakBonus):1),headshot,attacker)
  }

  function melee(origin,dir,range,attacker) {
    const candidates=[]
    // The centre of the swing can strike a visible weak point. Its wider
    // arc still catches neighbouring bodies, even on a near miss.
    const direct=aimAt(origin,dir,range)
    const slope=dir.y/Math.max(.001,Math.hypot(dir.x,dir.z))
    for(const e of list){
      if(direct?.enemy===e){
        if(!blocked(walls,origin,direct.point))candidates.push({...direct,e,distance:origin.distanceTo(direct.point)})
        continue
      }
      const p=e.position
      const flat=Math.hypot(p.x-origin.x,p.z-origin.z)
      if (flat>range+e.radius) continue
      // Intersect the front of the body at the height of the swing. A large
      // boss is hittable at arm's length even if its centre is out of reach.
      const reach=Math.max(.01,flat-e.radius)
      const point=origin.clone().lerp(p,reach/(flat||1))
      point.y=clamp(origin.y+reach*slope,p.y+.1,p.y+e.height-.1)
      tmp.copy(point).sub(origin)
      const distance=tmp.length()
      if(distance>range||tmp.dot(dir)<.69*distance||blocked(walls,origin,point))continue
      candidates.push({e,point,distance})
    }
    const bonus=attacker?.classId==='assassin'?(attacker.ability?.left>0?2:1.25):1
    const fraction=(.5-.003*Math.max(0,stage-50))*bonus*(1+(attacker?.skills?.blade||0)/100)
    return candidates.sort((a,b)=>a.distance-b.distance).slice(0,3)
      .map(({e,point,headshot})=>{
        const critical=!!headshot||Math.random()<(attacker?.crit??0)
        const damage=e.maxHp*fraction*(critical?2:1)
        return injure(e,origin,point,damage,critical,attacker)
      })
  }

  function injure(enemy,origin,point,damage,headshot,attacker) {
    impact(point,tmp.copy(origin).sub(point).normalize(),headshot)
    const before=enemy.hp
    const s=attacker?.skills
    if(s){
      const distance=origin.distanceTo(point)
      const target=enemy.boss?s.boss:enemy.elite?s.elite:0
      const range=distance>22?s.far:distance<6?s.close:0
      const opening=before===enemy.maxHp?s.opener:before<=enemy.maxHp*.2?s.execute:0
      damage*=1+((target||0)+(range||0)+(opening||0))/100
    }
    enemy.hp = Math.max(0,enemy.hp-damage)
    enemy.flash = .115
    const killed = enemy.hp<=0
    if (killed) {
      list.splice(list.indexOf(enemy),1)
      root.remove(enemy.model,enemy.shadow)
      for (let i=zones.length-1;i>=0;i--) if(zones[i].owner===enemy) removeZone(i)
      fragments.shatter(enemy,origin)
      if (!list.length) {
        rounds.length=0
        light.count=0
      }
      onSound(enemy.boss?'bossKill':'kill')
      onKill(enemy,attacker)
    } else {
      burst(point,5,.068,enemy.cfg.color)
      const leader=enemy.boss||enemy.elite
      if(leader&&before>enemy.maxHp*.5&&enemy.hp<=enemy.maxHp*.5){
        // The counter is queued, never interrupting a marked attack or
        // cancelling damage from the remaining pellets of a shot.
        enemy.counter=true
        enemy.timer=Math.min(enemy.timer,.5)
        burst(enemy.position,18,.15,enemy.cfg.color,.52)
      }
      if(damage>0&&time>=enemy.evadeAt&&(leader||stage>1&&enemy.cfg.range>3)){
        enemy.flank*=-1
        enemy.sidestep=leader?.54:.32
        enemy.evadeAt=time+(leader?1.58:2.35)
      }
    }
    return {distance:origin.distanceTo(point),killed,headshot,enemy,damage}
  }

  const up = new V3(0,1,0), forward = new V3(0,0,1)
  const zones=[]
  const windup={vendetta:1.42,slam:.62,dash:.86,laser:1.04,mortar:1.1,rain:1.15,storm:1.28,venom:1.12,wave:1.04,
    ripple:1.08,acid:1.13,fissure:1.18,vortex:.74,needle:.58,shards:.65,twins:.53,
    sweep:.72,pinch:.79,hedge:1.18,pulse:1.23}
  const reach={slash:1.89,dash:13.5,laser:30,ripple:14,pulse:14}
  const volleys={spiral:3,burst:3,needle:2,vortex:2,sweep:5,pinch:3}
  const waveSpeed=10.4
  const warning={}
  // Match the HUD countdown to collision geometry. Only one warning is
  // needed even when storm or fissure creates several overlapping rings.
  function threat(player) {
    let soonest=Infinity
    for(const z of zones){
      const e=z.owner, p=z.shape.position
      const dist=Math.hypot(p.x-player.x,p.z-player.z)
      const wave=z.type==='wave'
      let eta
      if(wave){
        const remaining=dist-z.radius-z.age*waveSpeed
        if(z.hit||remaining<-.7||dist>(e.boss?26:16)||blocked(walls,p,player,0,true))continue
        eta=(z.active?0:e.charge)+Math.max(0,remaining-.7)/waveSpeed
        if(eta>1.8)continue
      }else{
        if(dist>z.radius+.25||player.y<=p.y||blocked(walls,p,player))continue
        eta=z.active?Math.max(0,z.tick):e.charge
      }
      if(eta>=soonest)continue
      soonest=eta
      warning.kind=wave?'wave':z.type
      warning.source=wave?p:e.position
      warning.left=eta/(wave?1.8:z.active?.62:e.duration)
    }
    for(const e of list){
      if(e.attack!=='dash'||(!e.charge&&!e.dash))continue
      const p=e.position
      const dx=e.target.x-p.x, dz=e.target.z-p.z, length=Math.hypot(dx,dz)
      if(!length)continue
      const t=clamp(((player.x-p.x)*dx+(player.z-p.z)*dz)/(length*length),0,1)
      if(Math.hypot(player.x-p.x-t*dx,player.z-p.z-t*dz)>e.radius+.52)continue
      const eta=e.charge+t*length/(e.boss?24:19)
      if(eta>=soonest)continue
      soonest=eta
      warning.kind='dash'
      warning.source=p
      warning.left=e.charge/e.duration
    }
    return soonest===Infinity?null:warning
  }

  // The solid perimeter is the actual danger area. The inner circle shrinks
  // to zero at detonation. Shared materials/geometries survive repeated casts.
  function zone(e,x,z,radius,type=e.attack) {
    if(x<bounds.minX||x>bounds.maxX||z<bounds.minZ||z>bounds.maxZ)return
    const shape=new THREE.Group()
    const edge=new THREE.Mesh(ring,danger)
    const clock=new THREE.Mesh(ring,countdown)
    const area=new THREE.Mesh(disc,fill)
    shape.add(edge,clock,area)
    shape.rotation.x=-Math.PI/2
    shape.scale.setScalar(radius)
    const base=walls.find(w=>w.bottom<=feet&&x>=w.minX&&x<=w.maxX&&z>=w.minZ&&z<=w.maxZ)
    shape.position.set(x,(base?.h||0)+.075,z)
    root.add(shape)
    zones.push({owner:e,type,shape,edge,clock,area,radius,active:false,tick:0,age:0})
  }
  function removeZone(i) {
    root.remove(zones[i].shape)
    zones.splice(i,1)
  }
  // Raised ticks keep ground warnings visible at eye level, even if a player
  // stands directly over the crosshair of an incoming mortar.
  function perimeter(p,radius,amount,height,color,spin=0) {
    for(let i=0;i<amount;i++){
      const a=i*TAU/amount+spin
      instance.position.set(p.x+Math.sin(a)*radius,p.y+height*.5,p.z+Math.cos(a)*radius)
      instance.rotation.set(0,a,0)
      instance.scale.set(i%4===0?.19:.09,height,.12)
      draw(light,i%4===0?0xffef89:color)
    }
  }
  function drawWarning(z){
    const e=z.owner,p=z.shape.position
    const left=e.charge/e.duration
    z.clock.scale.setScalar(left)
    const wave=z.type==='wave'
    perimeter(p,wave?z.radius+left*3:z.radius,24,.12+(1-left)*.48,wave?e.cfg.color:0xff5818,left*.45)
    if(z.type!=='slam'&&z.type!=='wave'){
      instance.position.copy(p)
      instance.position.y+=1+left*4
      instance.rotation.set(0,0,0)
      instance.scale.set(.075,1.9,.075)
      draw(light,0xff5818)
    }
  }
  function updateZones(dt,player) {
    for(let i=zones.length-1;i>=0;i--){
      const z=zones[i], e=z.owner, p=z.shape.position
      const distanceTo=unit=>Math.hypot(p.x-unit.pos.x,p.z-unit.pos.z)
      if(!z.active){
        if(e.charge){
          drawWarning(z)
          continue
        }
        z.active=true
        z.clock.visible=false
        burst(p,16,.21,e.cfg.color,.48)
        if(z.type==='wave'){
          z.area.visible=false
          z.edge.material=countdown
        }else{
          for(const unit of targets){
            if(distanceTo(unit)<z.radius&&unit.feet<p.y+1.12&&unit.pos.y>p.y&&!blocked(walls,p,unit.pos)){
              hurt(z.type==='slam'?38:e.boss?26:z.type==='vendetta'?15:11,e.position,e.id,unit)
            }
          }
          if(z.type!=='venom'){
            removeZone(i)
            continue
          }
          z.area.material=poison
          z.tick=.62
        }
      }
      z.age+=dt
      if(z.type==='wave'){
        const r=z.radius+z.age*waveSpeed
        z.shape.scale.setScalar(r)
        perimeter(p,r,52,.48,e.cfg.color)
        for(const unit of targets){
          if((unit.id?z.struck?.includes(unit.id):z.hit)||Math.abs(distanceTo(unit)-r)>=.7||unit.feet>=.67||blocked(walls,p,unit.pos,0,true))continue
          hurt(e.boss?28:16,e.position,e.id,unit)
          if(unit.id)(z.struck??=[]).push(unit.id)
          else z.hit=true
        }
        if(r>(e.boss?26:16))removeZone(i)
      }else{
        perimeter(p,z.radius,20,.17+.08*Math.sin(z.age*6),0x92ff21,z.age*.5)
        z.tick-=dt
        if(z.tick<=0){
          for(const unit of targets){
            if(distanceTo(unit)<z.radius&&unit.feet<p.y+.45&&unit.pos.y>p.y&&!blocked(walls,p,unit.pos)){
              hurt(e.boss?8:6,e.position,e.id,unit)
              z.tick=.62
            }
          }
        }
        if(z.age>(e.boss||e.elite?3.7:2.35))removeZone(i)
      }
    }
  }

  // A satellite is both a charging rune and a physical muzzle. Use the
  // same basis for the guest display and the host's line-of-sight test.
  const socket=new V3()
  function satellite(e,i,progress){
    const {points,spin}=e.cfg.signature
    const yaw=Math.atan2(e.target.x-e.position.x,e.target.z-e.position.z)
    const angle=i*TAU/points+spin*TAU*progress
    // Lift the halo in front of the silhouette, keeping the weak point
    // clear. Pull it back in close quarters so shots originate in view.
    const advance=Math.min(.87,.26*Math.hypot(e.target.x-e.position.x,e.target.z-e.position.z))
    const radius=.76+progress*.63
    const side=radius*Math.cos(angle)
    socket.set(e.position.x+side*Math.cos(yaw)+advance*Math.sin(yaw),
      e.position.y+e.aimHeight+.64*radius*Math.sin(angle),
      e.position.z-side*Math.sin(yaw)+advance*Math.cos(yaw))
    return angle
  }
  function drawAim(e) {
    const special=e.cfg.signature
    if(special?.points&&e.attack===special.move){
      const progress=1-e.charge/e.duration
      for(let i=0;i<special.points;i++){
        const angle=satellite(e,i,progress)
        const r=.045+.095*progress
        instance.position.copy(socket)
        instance.rotation.set(angle,.785,angle+.785)
        instance.scale.set(r,r*2,r)
        draw(light,e.cfg.color)
        instance.scale.set(1.25*r,r,1.25*r)
        draw(light,white)
        const tail=Math.sign(special.spin)*.14
        for(let j=1;j<=3;j++){
          satellite(e,i-j*tail*special.points/TAU,progress)
          instance.position.copy(socket)
          instance.scale.setScalar(r*(1-.23*j))
          draw(light,e.cfg.color)
        }
      }
      return
    }
    const dash=e.attack==='dash'
    if(!dash&&e.attack!=='laser')return
    const charge=1-e.charge/e.duration
    muzzle.copy(e.position)
    if(!dash)muzzle.y+=e.aimHeight
    tmp.copy(e.target).sub(muzzle)
    const length=tmp.length()
    instance.position.copy(muzzle).lerp(e.target,.5)
    if(dash)instance.position.y=.095
    instance.quaternion.setFromUnitVectors(forward,tmp.normalize())
    const width=dash?.14:.032+.045*charge
    instance.scale.set(width,.04,length)
    draw(light,charge>.78?0xffef64:0xff2615)
    if(dash){
      for(const s of [-1,1]){
        instance.position.copy(muzzle).lerp(e.target,.5)
        instance.position.y=.095
        instance.position.x+=s*tmp.z*(e.radius+.3)
        instance.position.z-=s*tmp.x*(e.radius+.3)
        draw(light,0xff701d)
      }
    }
  }

  function fire(e,angle,speed,damage,origin=muzzle) {
    if (rounds.length>=150) return
    const v=e.target.clone().sub(origin).normalize().applyAxisAngle(up,angle)
    const q=new THREE.Quaternion().setFromUnitVectors(forward,v)
    v.multiplyScalar(speed*(1.15+difficulty*.25))
    rounds.push({p:origin.clone(),v,q,owner:e.id,color:e.cfg.color,damage:e.boss?damage*1.5:damage,source:e.position.clone(),
      r:e.boss ? .23 : .118,life:5})
  }

  function salvo(e) {
    e.nextShot=.24
    const special=e.cfg.signature
    if(special?.beats){
      const index=special.beats.length-e.volley
      const {speed,damage,angles}=special.beats[index]
      for(const [i,angle] of angles.entries()){
        if(!special.points)fire(e,angle,speed,damage)
        else{
          satellite(e,index+i,1)
          // A side muzzle must never emerge on the far side of cover.
          fire(e,angle,speed,damage,blocked(walls,muzzle,socket,.09)?muzzle:socket)
        }
      }
      e.nextShot=special.interval
      e.recoil=1
    }else if(e.attack==='spiral') {
      for(let i=0;i<16;i++) fire(e,(i+e.volley*.36)*TAU/16,8.5,10)
    }else if(e.attack==='vortex'){
      for(let i=0;i<8;i++)fire(e,(i+(e.volley===1?.5:0))*TAU/8,9,7)
    }else if(e.attack==='needle'){
      fire(e,0,15,7)
      e.nextShot=.34
    }else if(e.attack==='sweep'){
      // Each pass travels the opposite way across a locked firing arc.
      fire(e,(e.volley-3)*.17*(e.pattern%4===1?1:-1),9.5,6)
      e.nextShot=.13
    }else if(e.attack==='pinch'){
      // Scissors close in three beats. The last shot plugs the middle.
      if(e.volley===1)fire(e,0,13,9)
      else for(const s of [-1,1])fire(e,s*(e.volley-1)*.16,11,7)
      e.nextShot=.17
    }else{
      for(let i=-1;i<=1;i++)fire(e,i*.18+(1-e.volley)*.13,13,9)
    }
    if(!special?.sound||e.volley===special.beats.length)onSound(special?.sound??(e.boss?'bossShot':'enemyShot'))
    e.volley--
  }

  function strike(e,dist,visible) {
    e.recoil=1
    if((e.boss||e.revenge)&&zones.some(z=>z.owner===e&&!z.active))onSound('bossImpact')
    const delay=e.boss?1:e.elite?1.58:e.attack==='slash'?1.08:2.1+Math.random()*.95
    e.timer=delay*(1-.16*difficulty)
    if((e.boss||e.elite)&&e.hp<=e.maxHp*.5)e.timer*=e.boss?.74:.82
    if(e.counter)e.timer=Math.min(e.timer,.5)
    if(e.attack==='slash'){
      if(dist<2.1&&visible&&feet<1.38)hurt(10,e.position,e.id)
      onSound('melee')
      return
    }
    if(e.attack==='dash'){
      e.dash=e.position.distanceTo(e.target)
      if(e.kind==='ronin'&&e.pattern%4===1)e.timer=.5
      onSound(e.boss?'bossImpact':'melee')
      return
    }
    if(e.attack==='vendetta')return
    const count=e.cfg.signature?.beats?.length??volleys[e.attack]
    if(count){
      e.volley=count
      salvo(e)
      return
    }
    if (e.attack==='barrage') {
      for (let i=-2;i<=2;i++) fire(e,i*.18,10.4,11)
    } else if (e.attack==='fan') {
      for (let i=-1;i<=1;i++) fire(e,i*.24,11,e.boss?12:7)
    } else if (e.attack==='shards'){
      for(let i=-2;i<=2;i++)fire(e,i*.31,9.5,7)
    } else if(e.attack==='twins'){
      // Crossing shots converge at the locked position from two barrels.
      const yaw=Math.atan2(e.target.x-muzzle.x,e.target.z-muzzle.z)
      for(const s of [-1,1]){
        muzzle.x=e.position.x+Math.cos(yaw)*s*.54
        muzzle.z=e.position.z-Math.sin(yaw)*s*.54
        fire(e,0,s===1?10:13,7)
      }
    } else if (e.attack==='bolt') fire(e,0,15,e.boss?16:10)
    else if(e.attack==='laser')fire(e,0,39,e.boss?18:13)
    else if(e.attack==='shot')fire(e,0,e.cfg.fly?10:12,e.cfg.fly?7:8)
    onSound(e.boss?'bossShot':'enemyShot')
  }

  function prepare(e,player,dist,attack) {
    // Queue overlapping artillery, laser and charge warnings. This never
    // holds up a boss, an elite, or a close-range claw attack.
    const slash=attack==='dash'&&!e.boss&&dist<1.9
    const special=attack==='vendetta'?null:e.cfg.signature
    if(!slash&&(special?.windup??windup[attack])>=.8){
      if(!e.boss&&!e.elite&&time<nextWarning)return
      nextWarning=time+.55
    }
    const counter=e.counter
    if(counter)e.counter=false
    else if(attack!=='slam')e.pattern++
    e.attack=slash?'slash':attack
    e.duration = special?.windup??windup[e.attack]??(e.boss ? .66 : .42)
    e.charge=e.duration
    e.target.copy(player)
    e.target.y-=.22
    if(attack==='vendetta'){
      // The arms commit to a cross on the floor. Step diagonally to
      // escape its centre before the five telegraphs collapse.
      zone(e,player.x,player.z,1.9)
      const angle=Math.atan2(player.z-e.position.z,player.x-e.position.x)
      for(let i=0;i<4;i++){
        const a=angle+i*Math.PI/2
        zone(e,player.x+Math.cos(a)*3.25,player.z+Math.sin(a)*3.25,1.62)
      }
    }else if(special?.zones){
      const dx=(player.x-e.position.x)/dist,dz=(player.z-e.position.z)/dist
      for(const [right,ahead,radius,type] of special.zones){
        zone(e,player.x+right*dz+ahead*dx,player.z-right*dx+ahead*dz,radius,type)
      }
    }else if(e.attack==='dash'){
      const r=e.boss?1.15:.57
      tmp.copy(player).sub(e.position).setY(0).normalize()
      e.target.copy(e.position)
      // Stop the preview and the physical rush at exactly the same cover.
      for(let d=.25;d<=Math.min(dist+2,e.boss?23:14);d+=.25){
        e.target.addScaledVector(tmp,.25)
        const {x,z}=e.target
        if(x<bounds.minX+r||x>bounds.maxX-r||z<bounds.minZ+r||z>bounds.maxZ-r||
          blocked(walls,e.target,e.target,r,true)){
          e.target.addScaledVector(tmp,-.25)
          break
        }
      }
    }else if(e.attack==='pulse'){
      // Drop the shockwave just short of the player. A wall along the
      // ground path stops it even if a flyer can see over that wall.
      tmp.copy(e.position).lerp(player,Math.max(0,1-4/dist))
      if(blocked(walls,e.position,tmp,0,true))tmp.copy(e.position)
      zone(e,tmp.x,tmp.z,1,'wave')
    }else if(e.attack==='wave'||e.attack==='ripple'){
      zone(e,e.position.x,e.position.z,1,'wave')
    }else if(e.attack==='slam'){
      zone(e,e.position.x,e.position.z,4.35)
    }else if(e.attack==='acid'||e.attack==='venom'){
      zone(e,player.x,player.z,e.attack==='acid'?2.35:3.85,'venom')
    }else if(e.attack==='mortar'){
      zone(e,player.x,player.z,e.boss?3.2:2.65)
    }else if(e.attack==='hedge'){
      // Unlike fissure this line crosses the path. Dodge towards or away.
      tmp.copy(player).sub(e.position).setY(0).normalize()
      for(let n=-1;n<=1;n++)zone(e,player.x+n*tmp.z*3.25,player.z-n*tmp.x*3.25,1.77)
    }else if(e.attack==='fissure'){
      tmp.copy(player).sub(e.position).setY(0).normalize()
      for(let n=-1;n<=1;n++)zone(e,player.x+n*tmp.x*3.85,player.z+n*tmp.z*3.85,2.1)
    }else if(e.attack==='storm'||e.attack==='rain'){
      const amount=e.attack==='rain'?3:5
      zone(e,player.x,player.z,2.7)
      // The final boss layers a jumpable wave over the marked strikes in
      // phase two. Both telegraphs commit before either deals damage.
      if(e.kind==='abyss'&&e.hp<e.maxHp*.45)zone(e,e.position.x,e.position.z,1,'wave')
      const yaw=Math.atan2(player.x-e.position.x,player.z-e.position.z)
      for(let i=0;i<amount-1;i++){
        const a=yaw+Math.PI/2+TAU*i/(amount-1)
        zone(e,player.x+Math.sin(a)*5.35,player.z+Math.cos(a)*5.35,2.3)
      }
    }else if(e.attack!=='laser'&&(e.boss||e.pattern%2===0)){
      // Commit at wind-up. Changing direction still dodges a predicted volley.
      const lead=Math.min(.65,dist/19)*(e.boss?1:.75)
      e.target.addScaledVector(targetPlayer?.velocity??playerVelocity,lead)
    }
    // Enraged volleys also mark each exposed player. Commit both hazards
    // at wind-up so a single well-timed dodge can avoid the combination.
    if(e.boss&&e.hp<=e.maxHp*.5&&['barrage','fan','bolt','burst','spiral','laser'].includes(e.attack)){
      for(const {pos} of targets)if(!blocked(walls,muzzle,pos))zone(e,pos.x,pos.z,2.1,'mortar')
    }
    if (e.boss||e.elite) onSound('bossCharge')
  }

  function animate(e,dt,motion,dist,elapsed=time) {
    const {rig,model,position:p,glint}=e
    const {body}=e.cfg
    const charge=e.charge>0 ? 1-e.charge/e.duration : 0
    e.flash=Math.max(0,e.flash-dt)
    e.recoil=Math.max(0,e.recoil-dt*4.4)
    e.stride+=dt*motion*(e.boss?1.3:2.9)
    const wave=Math.sin(e.stride)*Math.min(1,motion)
    const idle=Math.sin(elapsed*2.75+e.phase)
    if(e.boss||e.cfg.royal)poseInsignia(rig,e.kind,idle,charge*.52,e.recoil*.57)
    if(rig.crown){
      rig.crown.position.y=e.height/model.scale.y+.48+idle*.08+charge*.17
      rig.crown.rotation.y=elapsed*1.6
    }
    e.shadow.position.set(p.x,.024,p.z)
    if (e.cfg.fly) {
      p.y=e.cfg.fly+Math.sin(elapsed*2.25+e.phase)*.24
      model.rotation.z=idle*.073
      for (let i=0;i<rig.rotors.length;i++) {
        if (body==='seraph'||body==='idol') rig.rotors[i].rotation.z+=dt*(.73+charge*2)
        else rig.rotors[i].rotation.y+=dt*(i?39:-39)
      }
    } else {
      const melee=body==='beast'||body==='crab'||e.cfg.range<2
      const swing=e.attack==='slash'||e.attack==='slam' ? charge*1.63+e.recoil*.73 : 0
      for (let i=0;i<2;i++) {
        const step=i?wave:-wave
        rig.legs[i].rotation.x=step*(body==='crab'?.21:.46)
        rig.arms[i].rotation.z=0
        rig.arms[i].rotation.x=(melee ? -.31*step-swing : -.12*step-.13*charge)-e.recoil*.34+idle*.025
      }
      model.rotation.z=wave*.044
      model.rotation.x=e.dash?(body==='walker'?.075:.28):e.attack==='dash'?-charge*.21:0
    }
    rig.pose?.(idle,charge,e.recoil,elapsed*6+e.phase,e.volley)
    rig.weak.rotation.x=clamp(Math.atan2(p.y+e.aimHeight-1.6,dist),-.21,.42)-e.recoil*.17
    const glow=rig.glow??1
    const size=(body==='seraph' ? 1.48 : .65)*(1+charge*1.55*glow)
    glint.scale.set(size,size*.64,1)
    glint.material.opacity=(.67+.11*idle+charge*.27)*glow
    const tint=e.material.emissive
    if (e.flash>0) tint.setScalar(e.flash*6)
    else {
      tint.setHex(e.cfg.color).multiplyScalar(.015+charge*.37*glow)
      if(e.chill>0){
        // Pulse while chilled, then melt away over the final quarter second.
        const frost=e.frozen>0?.94:Math.min(1,e.chill*4)*(.33+.06*Math.sin(elapsed*8))
        tint.g+=frost*.61
        tint.b+=frost
      }
    }
  }

  // Only pose the boss during its introduction. The simulation clock, first
  // attack and all projectiles must still start at zero even after a skip.
  let previewTime=0
  function previewBoss(dt,progress) {
    const e=list[0]
    if(!e?.boss)return
    previewTime+=dt
    animate(e,dt,0,10,previewTime)
    const {smoothstep}=THREE.MathUtils
    const ready=smoothstep(progress,.06,.39)*(1-smoothstep(progress,.78,1))
    const flare=smoothstep(progress,.24,.41)*(1-smoothstep(progress,.41,.69))
    const {rig,glint,cfg}=e
    poseInsignia(rig,e.kind,Math.sin(previewTime*2.75),ready,flare)
    if(cfg.fly){
      e.model.rotation.z+=.11*Math.sin(progress*TAU)*ready
      if(cfg.body==='seraph')rig.rotors[0].rotation.z+=dt*flare*2.7
    }else{
      const beast=cfg.body==='beast'
      for(let i=0;i<rig.arms.length;i++){
        const arm=rig.arms[i]
        arm.rotation.x-=ready*(beast?.83:.44)+flare*(i?.13:.31)
        arm.rotation.z=(i?1:-1)*ready*(beast?.43:.22)
      }
      e.model.rotation.x=-.08*ready+.14*flare
    }
    rig.weak.rotation.x+=.22*ready-.44*flare
    e.material.emissive.setHex(cfg.color).multiplyScalar(.015+.17*flare)
    glint.scale.multiplyScalar(1+flare*.85)
    glint.material.opacity=.7+.29*flare
  }

  function dash(e,player,dt) {
    const p=e.position
    let step=Math.min(e.dash,dt*(e.boss?24:19))
    tmp.copy(e.target).sub(p).normalize()
    const dx=player.x-p.x, dz=player.z-p.z, radius=e.radius+.3
    const projection=tmp.x*dx+tmp.z*dz, t=clamp(projection,0,step)
    if(Math.hypot(tmp.x*t-dx,tmp.z*t-dz)<radius&&feet<1.17&&!blocked(walls,p,player)){
      // Stop at first contact instead of finishing the frame's whole dash
      // step inside the camera. The player can still jump over a charge.
      const side=tmp.x*dz-tmp.z*dx
      step=clamp(projection-Math.sqrt(Math.max(0,radius*radius-side*side)),0,step)
      hurt(e.boss?33:12,p,e.id)
      e.dash=0
    }else e.dash-=step
    p.addScaledVector(tmp,step)
    e.model.rotation.y=Math.atan2(tmp.x,tmp.z)
    burst(p,e.dash?2:11,.16,e.cfg.color)
  }

  function face(e,dx,dz,dt) {
    const diff=Math.atan2(dx,dz)-e.model.rotation.y
    e.model.rotation.y+=Math.atan2(Math.sin(diff),Math.cos(diff))*Math.min(1,dt*12)
  }

  function nudge(e,dx,dz){
    e.position.x+=dx
    e.position.z+=dz
    resolveWalls(e.position,walls,bounds,e.boss?1.15:.57)
  }

  function updateUnit(e,dt,player) {
    const pace=e.chill>0?.5:1
    if(e.chill>0)e.chill=Math.max(0,e.chill-dt)
    const p=e.position
    const dx=player.x-p.x, dz=player.z-p.z
    const dist=Math.hypot(dx,dz)||.001
    // Stop ordinary attack clocks alongside movement. A boss keeps
    // telegraphing its move and is only slowed by the underlying chill.
    if((e.frozen>0||e.worldStun>0)&&!e.boss){
      if(e.worldStun>0)e.worldStun=Math.max(0,e.worldStun-dt)
      animate(e,dt,0,dist)
      return
    }
    muzzle.copy(p)
    muzzle.y+=e.aimHeight
    if(e.guardUntil){
      if(time<e.guardUntil&&dist>26&&e.hp===e.maxHp){
        face(e,dx,dz,dt)
        animate(e,dt,0,dist)
        return
      }
      e.guardUntil=0
    }
    const visible=!blocked(walls,muzzle,player,.065)
    const min=e.boss?1.98:1.04
    e.timer-=dt*(e.boosted?1.35:1)
    if(e.dash){
      dash(e,player,dt*pace)
      animate(e,dt,9,dist)
      return
    }
    let vx=0, vz=0
    if(e.volley>0) {
      e.nextShot-=dt
      if(e.nextShot<=0)salvo(e)
    }else if (e.charge>0) {
      e.charge=Math.max(0,e.charge-dt)
      if (!e.charge) strike(e,dist,visible)
    } else {
      // Respect the reach of the next attack. A captain with a short
      // counter must not circle forever beyond the radius of its wave.
      const {moves}=e.cfg
      const attack=e.counter?e.cfg.counter:moves[e.pattern%moves.length]
      const range=e.boss?33:reach[attack]??(e.elite?32:22)
      if (!visible || dist>Math.min(e.cfg.range*1.25,range-.18)) {
        const target=(e.boss?bossPaths:paths)(p,player)
        const tx=target.x-p.x, tz=target.z-p.z
        const speed=Math.min(e.speed*(e.boosted?1.32:1),Math.hypot(tx,tz)/dt)
        const factor=speed/(Math.hypot(tx,tz)||1)
        vx=tx*factor
        vz=tz*factor
      } else if (e.cfg.range>3) {
        const strafe=Math.sin(time*1.68+e.phase)*e.speed*(e.cfg.fly ? .86 : .41)
        const retreat=dist<e.cfg.range*.62?-.53*e.speed:0
        vx=(dz*strafe+dx*retreat)/dist
        vz=(-dx*strafe+dz*retreat)/dist
      }
      if(e.sidestep>0&&visible){
        // Sidestep perpendicular to the player. Keep normal navigation
        // around cover, and never steer during a telegraphed attack.
        const speed=(e.boss||e.elite?4.8:3.3)*e.flank
        vx=.5*vx+dz*speed/dist
        vz=.5*vz-dx*speed/dist
        e.sidestep=Math.max(0,e.sidestep-dt)
      }
      // Punish melee rushes without cancelling a telegraph, consuming an
      // attack in the rotation, or chaining consecutive slams.
      if(e.boss&&visible&&dist<4.2&&!e.counter&&e.attack!=='slam')prepare(e,player,dist,'slam')
      else if(e.timer<=0&&visible&&dist<range)prepare(e,player,dist,attack)
    }
    if(e.charge||e.dash||e.volley){
      face(e,e.target.x-p.x,e.target.z-p.z,dt)
      animate(e,dt,0,dist)
      return
    }
    for (const other of list) {
      if (other===e) continue
      const x=p.x-other.position.x, z=p.z-other.position.z
      const gap=e.radius+other.radius+.41
      const d2=x*x+z*z
      if (d2>gap*gap || !d2) continue
      const distance=Math.sqrt(d2)
      const push=(gap-distance)*(e.boss?1:6)/distance
      vx+=x*push
      vz+=z*push
    }
    if (dist<min) {
      const push=Math.min(9,(min-dist)/dt)
      vx-=dx*push/dist
      vz-=dz*push/dist
    }
    nudge(e,vx*dt*pace,vz*dt*pace)
    face(e,dx,dz,dt)
    animate(e,dt,Math.hypot(vx,vz)*pace,dist)
  }

  function update(dt,player,footHeight=0,others=[],alive=true) {
    if (disposed || dt<=0) return
    solo.pos=player
    solo.feet=footHeight
    targets.length=0
    if(alive)targets.push(solo)
    for(const unit of others){
      unit.immunity=Math.max(0,(unit.immunity||0)-dt)
      unit.lastPos??=unit.pos.clone()
      unit.velocity??=new V3()
      tmp.copy(unit.pos).sub(unit.lastPos).setY(0)
      unit.velocity.lerp(tmp.divideScalar(dt).clampLength(0,20),1-Math.exp(-7*dt))
      unit.lastPos.copy(unit.pos)
      if(unit.run.hp>0&&!unit.stealth)targets.push(unit)
    }
    feet=footHeight
    if(!lastPlayer)lastPlayer=player.clone()
    tmp.copy(player).sub(lastPlayer)
    tmp.y=0
    playerVelocity.lerp(tmp.divideScalar(dt).clampLength(0,10),1-Math.exp(-9*dt))
    lastPlayer.copy(player)
    time+=dt
    immunity=Math.max(0,immunity-dt)
    if(invasion&&time>=INVASION_TIME-1e-8&&(queue.length||list.length)){
      // Despawn survivors without awarding kills, drops or EXP.
      syncRoster(serial,[],serial,expanded,true)
      while(zones.length)removeZone(0)
      rounds.length=0
    }
    if(!targets.length){
      // Camouflage breaks target lock, while projectiles, existing
      // telegraphs and status effects continue to expire.
      for(const e of list){
        e.charge=Math.max(0,e.charge-dt)
        e.dash=e.volley=0
        e.boosted=false
        if(e.chill>0)e.chill=Math.max(0,e.chill-dt)
        animate(e,dt,0,10)
      }
      effects(dt,player)
      return
    }
    reinforce(dt,targets[0].pos)
    const banner=list.find(e=>e.cfg.standard)
    for (const e of list){
      e.boosted=!!banner&&e!==banner&&!e.elite&&!e.boss&&e.position.distanceToSquared(banner.position)<225
      targetPlayer=targets[0]
      for(const unit of targets){
        if(e.position.distanceToSquared(unit.pos)<e.position.distanceToSquared(targetPlayer.pos))targetPlayer=unit
      }
      feet=targetPlayer.feet
      updateUnit(e,dt,targetPlayer.pos)
    }
    feet=footHeight
    targetPlayer=null
    if (!disposed) effects(dt,player)
  }
  function syncRoster(next,ids,limit=plan.length,enabled=false,replicating=false){
    if(!Number.isInteger(limit)||limit>plan.length||!Number.isInteger(next)||next<opening||next>limit||ids.some((id,i)=>
      !Number.isInteger(id)||id<0||id>=next||i>0&&id<=ids[i-1]))return false
    const changed=selectRoster(enabled)
    if(changed||serial!==next||limit!==total){
      total=limit
      serial=next
      queue.splice(0,queue.length,...plan.slice(serial,total))
    }
    if(!changed&&list.length===ids.length&&list.every((e,i)=>e.id===ids[i]))return true
    for(let i=list.length-1;i>=0;i--){
      const e=list[i]
      if(!changed&&ids.includes(e.id)&&e.kind===plan[e.id].kind)continue
      if(replicating&&!changed)fragments.shatter(e)
      root.remove(e.model,e.shadow)
      list.splice(i,1)
    }
    for(const id of ids)if(!list.some(e=>e.id===id))createUnit(plan[id],arena.spawn,id)
    list.sort((a,b)=>a.id-b.id)
    return true
  }

  function saveZones(n,network=false){
    return zones.map(({owner,type,shape,radius,active,age,tick,hit,struck})=>{
      // One shockwave may reach party members at different times. Save
      // only the host's hit locally, broadcast each player's bit online.
      let mask=hit?1:0
      if(network&&struck)for(const id of struck)mask|=1<<id
      return [owner.id,type,n(shape.position.x),n(shape.position.z),radius,active,n(age),n(tick),mask]
    })
  }
  function syncZones(data,playerId=0){
    for(let i=0;i<data.length;i++){
      const [id,type,x,z,radius,active,age,tick,mask]=data[i]
      const owner=list.find(e=>e.id===id)
      if(!owner||!Number.isFinite(x+z+radius+age+tick)||x<bounds.minX||x>bounds.maxX||z<bounds.minZ||z>bounds.maxZ)return
      let a=zones[i]
      if(!a||a.owner!==owner||a.type!==type||a.shape.position.x!==x||a.shape.position.z!==z||a.radius!==radius){
        if(a)removeZone(i)
        zone(owner,x,z,radius,type)
        a=zones.pop()
        zones.splice(i,0,a)
      }
      Object.assign(a,{active,age,tick,hit:!!(mask&(1<<playerId))})
      const wave=type==='wave'
      a.clock.visible=!active
      a.area.visible=!(active&&wave)
      a.area.material=active?poison:fill
      a.edge.material=wave&&active?countdown:danger
      a.shape.scale.setScalar(wave?radius+age*waveSpeed:radius)
    }
    while(zones.length>data.length)removeZone(zones.length-1)
  }

  const savedFields=['stride','flash','recoil','timer','charge','pattern','attack','sidestep','worldStun',
    'evadeAt','flank','counter','dash','volley','nextShot','guardUntil','duration','boosted']
  function snapshot(){
    return {time,immunity,nextWarning,wave,nextWave,serial,total,quiet,feet,expanded,
      player:lastPlayer?.toArray()??null,velocity:playerVelocity.toArray(),
      units:list.map(e=>({
        id:e.id,position:e.position.toArray(),yaw:e.model.rotation.y,target:e.target.toArray(),
        health:e.hp/e.maxHp,...Object.fromEntries(savedFields.map(key=>[key,e[key]]))
      })),
      rounds:rounds.map(s=>({p:s.p.toArray(),v:s.v.toArray(),source:s.source.toArray(),
        color:s.color,r:s.r,life:s.life,damage:s.damage,owner:s.owner})),
      zones:saveZones(n=>n)}
  }
  function restore(data){
    if(!syncRoster(data.serial,data.units.map(e=>e.id),data.total,data.expanded))throw Error('Nieprawidłowy skład fali')
    ;({time,immunity,nextWarning,wave,nextWave,quiet,feet}=data)
    lastPlayer=data.player?new V3().fromArray(data.player):null
    playerVelocity.fromArray(data.velocity)
    list.forEach((e,i)=>{
      const state=data.units[i]
      e.position.fromArray(state.position)
      e.model.rotation.y=state.yaw
      e.shadow.position.set(e.position.x,.024,e.position.z)
      e.target.fromArray(state.target)
      // Co-op health is scaled to the party after restoring the roster.
      e.hp=e.maxHp*state.health
      for(const field of savedFields)e[field]=state[field]
    })
    rounds.length=0
    for(const s of data.rounds){
      const v=new V3().fromArray(s.v)
      rounds.push({...s,p:new V3().fromArray(s.p),source:new V3().fromArray(s.source),v,
        q:new THREE.Quaternion().setFromUnitVectors(forward,tmp.copy(v).normalize())})
    }
    syncZones(data.zones)
  }

  // Guests need the presentation state only. Quantize at the network
  // boundary, keeping full precision for the host simulation and disk.
  const compact=n=>Math.round(n*100)/100
  function frame(){
    return {time:compact(time),serial,total,expanded,
      units:list.map(e=>{
        // Bit zero indicates nearby support, bits 1–7 chill duration in
        // 50 ms steps and bit 8 the stronger ice coating.
        const status=Number(!!e.boosted)|(Math.round((e.chill||0)*20)<<1)|(e.frozen>0?256:0)
        const row=[e.id,compact(e.position.x),compact(e.position.z),compact(e.model.rotation.y),
          Math.ceil(e.hp),e.maxHp,compact(e.flash),compact(e.recoil),status]
        if(e.charge||e.dash||e.volley)row.push(e.attack,compact(e.charge),e.duration,compact(e.dash),e.volley,
          compact(e.target.x),compact(e.target.y),compact(e.target.z))
        return row
      }),
      rounds:rounds.map(({p,v,color,r})=>[compact(p.x),compact(p.y),compact(p.z),
        compact(v.x),compact(v.y),compact(v.z),color,r]),
      zones:saveZones(compact,true)}
  }
  const replica={p:new V3(),v:new V3(),q:new THREE.Quaternion()}
  function applyFrame(data,dt=.05,playerId=0){
    if(disposed||!Array.isArray(data?.units)||!Array.isArray(data.rounds)||!Array.isArray(data.zones)||
      !Number.isFinite(data.time)||data.units.length>plan.length||data.rounds.length>150||data.zones.length>100||
      !data.units.every(row=>Array.isArray(row)&&row.length>=9)||!data.zones.every(Array.isArray)||
      !data.rounds.every(Array.isArray)||!syncRoster(data.serial,data.units.map(row=>row[0]),data.total,data.expanded,true))return
    dt=clamp(dt,.001,.2)
    time=data.time
    light.count=0
    list.forEach((e,i)=>{
      const [,x,z,yaw,hp,maxHp,flash,recoil,status,attack='',charge=0,duration=1,dash=0,volley=0,
        tx=0,ty=0,tz=0]=data.units[i]
      const speed=Math.min(9,Math.hypot(e.position.x-x,e.position.z-z)/dt)
      e.position.x=x
      e.position.z=z
      e.model.rotation.y=yaw
      e.target.set(tx,ty,tz)
      Object.assign(e,{hp,maxHp,flash:flash+dt,recoil:recoil+dt*4.4,boosted:!!(status&1),chill:((status>>1)&127)/20,frozen:!!(status&256),
        attack,charge,duration,dash,volley})
      animate(e,dt,speed,10)
      if(charge>0)drawAim(e)
    })
    syncZones(data.zones,playerId)
    for(const z of zones){
      if(!z.active)drawWarning(z)
      else if(z.type==='wave')perimeter(z.shape.position,z.shape.scale.x,52,.48,z.owner.cfg.color)
      else perimeter(z.shape.position,z.radius,20,.17+.08*Math.sin(z.age*6),0x92ff21,z.age*.5)
    }
    for(const [x,y,z,vx,vy,vz,color,r] of data.rounds){
      replica.p.set(x,y,z)
      replica.v.set(vx,vy,vz)
      replica.q.setFromUnitVectors(forward,tmp.copy(replica.v).normalize())
      replica.color=color
      replica.r=r
      drawRound(replica)
    }
    light.instanceMatrix.needsUpdate=true
    if(light.instanceColor)light.instanceColor.needsUpdate=true
  }
  function dispose() {
    if (disposed) return
    disposed=true
    queue.length=0
    scene.remove(root)
    list.length=rounds.length=debris.length=zones.length=flashes.length=0
    for (const resource of resources) resource.dispose()
    resources.clear()
    geometry.clear()
  }
  return {list, setPlayers, meteor, damagePlayer, removeObstacle, get remaining(){return list.length+queue.length},
    get secondsLeft(){return Math.max(0,Math.ceil(INVASION_TIME-time))}, update, previewBoss, shoot, injure, nudge, melee, threat,
    snapshot,restore,frame,applyFrame,updateFragments:fragments.update,dispose}
}
