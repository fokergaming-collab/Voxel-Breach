import {WEAPONS} from '../src/arsenal.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {createEnemies} from '../src/enemies.js'
import {factions} from '../src/bestiary.js'

// A small deterministic arena isolates enemy timing and hit tests from the
// procedural scenery. The normal camera looks along -Z at eye height.
const forward=new Vector3(0,0,-1)
function fight(stage,count=1,obstacles=[]){
  const scene=new Scene()
  const player=new Vector3(0,1.65,7)
  const arena={
    spawn:player,obstacles,bounds:{minX:-25,maxX:25,minZ:-28,maxZ:28},
    enemySpawns:Array.from({length:count},(_,i)=>({x:i%4*5,z:-Math.floor(i/4)*6})),
  }
  const damage=[],kills=[]
  const units=createEnemies(scene,arena,stage,{onDamage:n=>damage.push(n),onKill:e=>kills.push(e)})
  const advance=(frames,feet=0)=>{
    for(let i=0;i<frames;i++)units.update(.04,player,feet)
  }
  const finish=()=>{
    units.dispose()
    assert.equal(scene.children.length,0)
  }
  return {player,units,first:units.list[0],advance,damage,kills,finish}
}

test('all 100 encounters have the intended ranks and a gradual increase in troop strength',()=>{
  const infantry=new Set(),bosses=new Set(),elites=new Set()
  const habitats=Array.from({length:10},()=>new Set())
  let prevHP=0
  for(let stage=1;stage<=100;stage++){
    const {units,first,finish}=fight(stage,16)
    assert.equal(units.list.filter(e=>e.boss).length,Number(stage%10===0))
    assert.equal(units.list.filter(e=>e.elite).length,Number(stage%10===5))
    assert.ok(units.list.length<=16)
    const guardian=factions[Math.floor((stage-1)/10)].guardian
    assert.equal(units.list.filter(e=>e.kind===guardian.kind).length,Number(stage>1&&stage%5!==0))
    if(stage%5===3)assert.equal(first.kind,guardian.kind)
    if(stage%10===0)bosses.add(first.name)
    if(stage%10===5)elites.add(first.kind)
    for(const e of units.list)if(!e.elite&&!e.boss){
      infantry.add(e.kind)
      habitats[Math.floor((stage-1)/10)].add(e.kind)
    }
    if(stage%10===1){
      assert.ok(first.maxHp>prevHP)
      prevHP=first.maxHp
    }
    if(stage===1){
      assert.equal(infantry.size,3)
      assert.equal(units.list.length,8)
    }
    if(stage===99)assert.equal(units.list.length,16)
    finish()
  }
  assert.equal(infantry.size,90)
  assert.ok(habitats.every(types=>types.size===9))
  assert.equal(elites.size,10)
  assert.equal(bosses.size,10)
})

test('all local species and captains have hittable bodies and exposed weak points',()=>{
  const names=new Set()
  for(let stage=5;stage<100;stage+=10){
    for(const n of [stage,stage+4]){
      const {units,player,finish}=fight(n,16)
      const line=units.list.slice()
      // Move the other troops clear of the test ray.
      for(const e of line)e.position.x+=100
      for(const e of line){
        if(names.has(e.name))continue
        names.add(e.name)
        const twin=line.find(other=>other!==e&&other.kind===e.kind&&other.elite===e.elite)
        if(twin)assert.equal(twin.rig.weak.geometry,e.rig.weak.geometry)
        e.model.rotation.y=0
        e.position.set(0,e.cfg.fly||0,0)
        assert.ok(e.rig.targets.length<=6)
        const aim=e.rig.weak.getWorldPosition(new Vector3()).sub(player).normalize()
        const result=units.shoot(player,aim,9,10)
        assert.equal(result?.headshot,true,e.name)
        assert.equal(result.damage,16.5)
        const from=e.position.clone().add(new Vector3(0,e.aimHeight,7))
        assert.equal(units.shoot(from,forward,10,e.maxHp)?.killed,true,e.name)
      }
      finish()
    }
  }
  assert.equal(names.size,100)
})

function guardianFight(stage,obstacles=[]){
  const f=fight(stage,3,obstacles)
  const enemy=f.units.list[2]
  f.units.list.splice(0,2)
  enemy.position.set(0,enemy.cfg.fly||0,0)
  enemy.model.rotation.y=0
  enemy.timer=0
  f.advance(1)
  return {...f,enemy}
}

test('all guardians wind up with distinct silhouettes, move their limbs and expose a weak point',()=>{
  const sequences=new Set()
  for(let stage=2;stage<100;stage+=10){
    const {units,enemy,player,advance,damage,finish}=guardianFight(stage)
    const {rig,cfg}=enemy
    assert.equal(enemy.attack,cfg.moves[0])
    sequences.add(cfg.moves.join('/'))
    const angle=rig.arms[0].quaternion.clone()
    advance(13)
    assert.deepEqual(damage,[])
    assert.ok(angle.angleTo(rig.arms[0].quaternion)>.01,enemy.name)
    const aim=rig.weak.getWorldPosition(new Vector3()).sub(player).normalize()
    assert.equal(units.shoot(player,aim,9,5000)?.headshot,true,enemy.name)
    advance(90)
    assert.deepEqual(damage,[])
    finish()
  }
  assert.equal(sequences.size,10)
})

test('sweeps and closing volleys lock to the original target',()=>{
  for(const [stage,attack] of [[2,'sweep'],[62,'pinch']])for(const dodge of [false,true]){
    const {enemy,player,advance,damage,finish}=guardianFight(stage)
    assert.equal(enemy.attack,attack)
    if(dodge)player.x=4.5
    advance(25)
    assert.deepEqual(damage,[])
    advance(34)
    assert.equal(damage.length,dodge?0:1,attack)
    finish()
  }
})

test('mantis charges end at first contact and leave the camera outside the head',()=>{
  for(const dt of [.016,.04,.05]){
    const {units,enemy,player,damage,finish}=guardianFight(12)
    for(let i=0;i<120&&!damage.length;i++){
      units.update(dt,player)
      const aim=enemy.rig.weak.getWorldPosition(new Vector3()).sub(player).normalize()
      assert.equal(units.shoot(player,aim,9,0)?.headshot,true)
    }
    assert.equal(damage.length,1)
    assert.equal(enemy.dash,0)
    assert.ok(Math.abs(player.z-enemy.position.z-enemy.radius-.3)<1e-6)
    finish()
  }
})

test('the fire line punishes strafing, the remote pulse can be jumped or blocked',()=>{
  for(const sidestep of [false,true]){
    const {enemy,player,advance,damage,finish}=guardianFight(22)
    assert.equal(enemy.attack,'hedge')
    if(sidestep)player.x+=3.25
    else player.z+=3.25
    advance(34)
    assert.equal(damage.length,sidestep?1:0)
    finish()
  }
  for(const mode of ['stand','jump','cover']){
    const wall={x:0,z:2,w:3,d:.5,h:.85}
    const {enemy,advance,player,damage,finish}=guardianFight(32,mode==='cover'?[wall]:[])
    assert.equal(enemy.attack,'pulse')
    advance(33)
    assert.deepEqual(damage,[])
    if(mode==='jump')player.y+=1.3
    advance(20,mode==='jump'?1.3:0)
    assert.equal(damage.length,mode==='stand'?1:0)
    finish()
  }
})

test('a boss close-up moves the rig but never spends the opening attack or runs combat',()=>{
  for(let stage=10;stage<=100;stage+=10){
    const {units,first,advance,damage,finish}=fight(stage,10)
    const state=()=>units.list.map(e=>[e.hp,e.timer,e.pattern,e.charge,e.attack])
    const before=state()
    const initial=first.rig.weak.rotation.x
    const gear=first.rig.mobile[0].mesh
    for(let i=0;i<80;i++)units.previewBoss(.04,i/141)
    assert.notEqual(first.rig.weak.rotation.x,initial)
    gear.updateMatrix()
    const pose=gear.matrix.clone()
    assert.deepEqual(state(),before)
    assert.deepEqual(damage,[])
    advance(1) // skip halfway through the pose
    assert.ok(first.rig.arms.every(a=>a.rotation.z===0))
    gear.updateMatrix()
    assert.ok(!gear.matrix.equals(pose))
    assert.equal(first.timer,before[0][1]-.04)
    finish()
  }
})

test('the first elite and Sultan both survive a full magazine of accurate pistol fire',()=>{
  for(const [stage,shots] of [[5,19],[10,58]]){
    const {player,units,first,finish}=fight(stage)
    const aim=first.rig.weak.getWorldPosition(new Vector3()).sub(player).normalize()
    for(let i=1;i<=shots;i++){
      const hit=units.shoot(player,aim,9,24)
      assert.equal(hit.headshot,true)
      assert.equal(hit.killed,i===shots)
      assert.ok(Math.abs(first.hp-Math.max(0,first.maxHp-i*24*1.65))<1e-8)
    }
    finish()
  }
})

test('every leader counterattacks at half health without interrupting an existing wind-up',()=>{
  for(let stage=5;stage<=100;stage+=5){
    const {player,units,first,advance,finish}=fight(stage)
    first.timer=0
    advance(1)
    const opening=first.attack
    const aim=first.rig.weak.getWorldPosition(new Vector3()).sub(player).normalize()
    units.shoot(player,aim,9,first.hp*.55)
    assert.ok(first.counter&&first.hp>0,first.name)
    assert.equal(first.attack,opening)
    for(let i=0;i<100&&first.counter;i++)advance(1)
    assert.equal(first.counter,false,first.name)
    assert.equal(first.attack,first.cfg.counter,first.name)
    assert.equal(first.pattern,1)
    finish()
  }
})

test('the opening lane is contested and a sidestep never moves a committed attack',()=>{
  for(const stage of [5,10]){
    const {player,units,first,advance,finish}=fight(stage)
    player.z=27
    const aim=first.rig.weak.getWorldPosition(new Vector3()).sub(player).normalize()
    units.shoot(player,aim,35,24)
    advance(19)
    assert.ok(Math.abs(first.position.x)>1.5)
    const initial=first.position.clone()
    assert.ok(first.charge>0)
    advance(9)
    assert.deepEqual(first.position,initial)
    finish()
  }
})

test('only ground danger and charges raise the warning, including persistent or moving zones',()=>{
  for(const [stage,kind] of [[1,null],[5,'mortar'],[15,'dash'],[25,null],[35,'wave'],[90,'venom'],[95,'fissure'],[100,'storm']]){
    const {player,units,first,advance,finish}=fight(stage)
    assert.equal(units.threat(player),null)
    first.timer=0
    advance(5)
    assert.equal(units.threat(player)?.kind??null,kind,first.name)
    if(kind){
      const left=units.threat(player).left
      advance(8)
      assert.ok(units.threat(player).left<left)
      if(kind==='wave'||kind==='venom'||kind==='dash'){
        advance(kind==='dash'?10:20)
        assert.equal(units.threat(player)?.kind,kind)
      }
      player.x=23
      assert.equal(units.threat(player),null)
      player.x=0
      const aim=first.rig.weak.getWorldPosition(new Vector3()).sub(player).normalize()
      assert.ok(units.shoot(player,aim,16,9999)?.killed)
      assert.equal(units.threat(player),null)
    }
    finish()
  }
})

test('new ranged attacks lock in a direction and can be sidestepped',()=>{
  for(const [stage,move,hits] of [[11,'twins',1],[12,'needle',2],[42,'shards',1],[62,'twins',1]]){
    for(const dodge of [false,true]){
      const {player,first,advance,damage,finish}=fight(stage)
      first.timer=0
      advance(1)
      assert.equal(first.attack,move)
      if(dodge)player.x=3.45
      advance(10)
      assert.deepEqual(damage,[])
      advance(40)
      assert.equal(damage.length,dodge?0:hits,move)
      finish()
    }
  }
})

test('a fissure punishes backpedalling, a short tide can be jumped and acid dies with its caster',()=>{
  for(const sideways of [false,true]){
    const {player,first,advance,damage,finish}=fight(95)
    first.timer=0
    advance(1)
    assert.equal(first.attack,'fissure')
    if(sideways)player.x+=3.8
    else player.z+=3.8
    advance(33)
    assert.equal(damage.length,sideways?0:1)
    finish()
  }
  for(const jump of [false,true]){
    const {player,first,advance,damage,finish}=fight(35)
    first.timer=0
    advance(34)
    assert.equal(first.attack,'ripple')
    if(jump)player.y+=1.3
    advance(12,jump?1.3:0)
    assert.equal(damage.length,jump?0:1)
    finish()
  }
  const {player,units,advance,damage,finish}=fight(14,12)
  const orchid=units.list.find(e=>e.kind==='orchid')
  units.list.splice(0,units.list.length,orchid)
  orchid.position.set(0,orchid.cfg.fly,0)
  orchid.timer=0
  advance(46)
  assert.equal(orchid.attack,'acid')
  assert.equal(damage.length,2)
  const aim=orchid.rig.weak.getWorldPosition(new Vector3()).sub(player).normalize()
  assert.equal(units.shoot(player,aim,9,5000)?.killed,true)
  advance(90)
  assert.equal(damage.length,2)
  finish()
})

test('every boss has a reachable weak point, a distinct attack sequence and one kill callback',()=>{
  const rotations=new Set()
  for(let stage=10;stage<=100;stage+=10){
    const {player,units,first,advance,kills,finish}=fight(stage)
    const aim=first.rig.weak.getWorldPosition(new Vector3()).sub(player).normalize()
    const hit=units.shoot(player,aim,8,20)
    assert.equal(hit?.headshot,true,first.name)
    assert.equal(hit.damage,33)
    rotations.add(first.cfg.moves.join('/'))
    advance(350)
    assert.ok(first.pattern>=first.cfg.moves.length)
    const from=first.position.clone().add(new Vector3(0,first.aimHeight,7))
    first.model.rotation.y=0
    assert.equal(units.shoot(from,forward,10,first.maxHp)?.killed,true,first.name)
    assert.equal(units.shoot(from,forward,10,first.maxHp),null)
    assert.deepEqual(kills,[first])
    finish()
  }
  assert.equal(rotations.size,10)
})

test('stepping aside dodges marked artillery, charges and rail shots',()=>{
  for(const [stage,move] of [[5,'mortar'],[15,'dash'],[25,'laser']]){
    for(const dodge of [false,true]){
      const {player,first,advance,damage,finish}=fight(stage)
      first.timer=0
      advance(1)
      assert.equal(first.attack,move)
      assert.ok(first.charge>.7)
      if(dodge)player.x+=4
      advance(15)
      assert.equal(damage.length,0)
      advance(30)
      assert.equal(damage.length,dodge?0:1,move)
      finish()
    }
  }
})

test('a spreading shockwave can be jumped and venom stops on the death of its owner',()=>{
  for(const jump of [false,true]){
    const {player,first,advance,damage,finish}=fight(80)
    first.timer=0
    advance(34)
    assert.equal(first.attack,'wave')
    assert.equal(damage.length,0)
    if(jump)player.y+=1.3
    advance(11,jump?1.3:0)
    assert.equal(damage.length,jump?0:1)
    finish()
  }
  const {player,first,units,advance,damage,finish}=fight(90)
  first.timer=0
  advance(46)
  assert.equal(first.attack,'venom')
  assert.equal(damage.length,2)
  assert.equal(units.shoot(player,forward,10,first.maxHp)?.killed,true)
  advance(110)
  assert.equal(damage.length,2)
  finish()
})

test('escaping the final storm in phase two requires a second dodge or a jump',()=>{
  for(const [wounded,jump,expected] of [[false,false,0],[true,false,1],[true,true,0]]){
    const {player,first,advance,damage,finish}=fight(100)
    if(wounded)first.hp=first.maxHp*.4
    first.timer=0
    advance(1)
    assert.equal(first.attack,'storm')
    player.x+=3.5
    player.z+=3.5
    advance(47)
    assert.equal(damage.length,0)
    if(jump)player.y+=1.2
    advance(16,jump?1.2:0)
    assert.equal(damage.length,expected)
    finish()
  }
})

test('knife sweeps the nearest three bodies, respects walls, height, reach and facing',()=>{
  const {units,player,kills,finish}=fight(1,8)
  const locations=[
    [0,0,5.6],[-.65,1.8,5],[.55,0,5.8],[0,0,4.6], // four within reach
    [0,4,5.8],[0,0,8],[0,0,3.8],[2,1.7,6.7],     // above, behind, far, off-axis
  ]
  units.list.forEach((e,i)=>e.position.set(...locations[i]))
  const expected=units.list.slice(0,3)
  const results=units.melee(player,forward,2.35,{crit:1})
  assert.equal(results.length,3)
  assert.ok(expected.every(e=>kills.includes(e)))
  assert.ok(results.every(h=>h.killed&&h.headshot&&h.distance<=2.35))
  assert.equal(units.melee(player,forward,2.35).length,1)
  finish()
  const blocked=fight(1,1,[{x:0,z:6,w:3,d:.2,h:2.5}])
  blocked.first.position.z=5
  assert.deepEqual(blocked.units.melee(blocked.player,forward,2.35),[])
  blocked.finish()
})

test('knives halve maximum HP through arena 50 even with perks and scaled co-op health',()=>{
  for(const stage of [1,20,49,50,51,100]){
    const {units,first,player,finish}=fight(stage)
    units.setPlayers(3)
    first.position.set(.98,0,5.6)
    const strike=()=>units.melee(player,forward,2.35,{damage:5,weakBonus:2})[0]
    const hit=strike()
    assert.ok(!hit.killed&&!hit.headshot)
    assert.equal(hit.damage,first.maxHp*(.5-.003*Math.max(0,stage-50)))
    assert.equal(strike().killed,stage<=50)
    finish()
  }
})

test('a knife aimed at a weak point kills without any critical chance',()=>{
  const {units,first,player,finish}=fight(1)
  first.position.set(0,0,5.1)
  const dir=first.rig.weak.getWorldPosition(new Vector3()).sub(player).normalize()
  const [hit]=units.melee(player,dir,2.35,{crit:0})
  assert.ok(hit.headshot&&hit.killed)
  finish()
})

test('all bosses punish close range with a marked heavy slam that can be dodged',()=>{
  for(let stage=10;stage<=100;stage+=10){
    for(const dodge of [true,false]){
      const {units,first,player,advance,damage,finish}=fight(stage)
      player.z=3.5
      advance(1)
      assert.equal(first.attack,'slam')
      assert.equal(units.threat(player).kind,'slam')
      assert.equal(first.pattern,0)
      advance(8)
      assert.deepEqual(damage,[])
      if(dodge)player.z+=2
      advance(8)
      if(dodge)assert.deepEqual(damage,[])
      else assert.ok(damage.length===1&&damage[0]>=38)
      finish()
    }
  }
})

test('Jade Fang survives a full magazine from each rare starter reward',()=>{
  const {first,finish}=fight(20)
  for(const w of WEAPONS.filter(w=>['tesla','mortar','saw','vortex'].includes(w.id))){
    // Include both passes of each disc and a fully upgraded magazine.
    const magazine=Math.ceil(w.mag*1.5)*Math.round(w.damage*1.2*1.21)*(w.id==='saw'?2:1)
    assert.ok(first.maxHp>magazine,w.id)
  }
  finish()
})
