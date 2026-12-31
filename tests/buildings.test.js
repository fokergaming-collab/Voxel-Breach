import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3, Group } from 'three'
import { placeBuildings, createBuildings } from '../src/buildings.js'
import { arenaLayout } from '../src/arenaLayout.js'
import { randomSource } from '../src/random.js'
import { movement, movePlayer } from '../src/motion.js'
import { freshRun } from '../src/progression.js'

function layout(stage){
  const random=randomSource('terrace:'+stage)
  const data=arenaLayout(random,stage)
  placeBuildings(data,random,stage)
  return data
}

function walker(data,b,u,v){
  const walls=data.obstacles.map(source=>{
    const {x,z,w,d,h,bottom=0}=source
    const box=new Box3(new Vector3(x-w/2,bottom,z-d/2),new Vector3(x+w/2,h,z+d/2))
    box.source=source
    return box
  })
  const axis=(u,v)=>b.turn?{x:b.sign*v,z:-b.sign*u}:{x:b.sign*u,z:b.sign*v}
  const offset=axis(u,v)
  const g={pos:new Vector3(b.x+offset.x,1.65,b.z+offset.z),arena:data,walls,
    motion:movement(),run:freshRun(),prefs:{shake:false},yaw:0}
  const sounds=new Set()
  function walk(x,z,meters,jump=false){
    const input={keys:new Set(),...axis(.8*x,.8*z),jump}
    for(let i=0;i<Math.round(meters/(.01*5.9*.8));i++)movePlayer(g,.01,input,name=>sounds.add(name))
  }
  return {g,walk,sounds}
}

test('all 100 arenas have traversable interiors and stairs leading to walkable rooftops',()=>{
  for(let stage=1;stage<=100;stage++){
    const data=layout(stage)
    assert.ok(data.mapDetails.buildings.length>=2,'stage '+stage)
    for(const b of data.mapDetails.buildings){
      const {length:L,depth:D,stair:S,lane:A,landing,h}=b
      const hall=walker(data,b,-L/2-1,-S/2)
      const start=hall.g.pos.clone()
      hall.walk(1,0,L+2)
      assert.ok(hall.g.pos.distanceTo(start)>L+1.93,'clear hall '+stage)
      assert.ok(hall.sounds.has('hallBoot'))
      const roof=walker(data,b,-L/2-1,(D-S)/2)
      roof.walk(1,0,L+1-landing/2)
      assert.equal(roof.g.motion.feet,h,'landing '+stage)
      assert.ok(roof.sounds.has('stairBoot'))
      roof.walk(0,-1,D/2)
      roof.walk(-1,0,L/2-landing/2)
      assert.equal(roof.g.motion.feet,h,'deck '+stage)
      assert.ok(roof.sounds.has('deckBoot'))
      assert.ok(Math.hypot(roof.g.pos.x-b.x,roof.g.pos.z-b.z)<A/2)
    }
  }
})

test('a bridge connects opposite decks and leaves the boulevard below passable',()=>{
  for(let stage=1;stage<=100;stage++){
    const data=layout(stage)
    if(data.mapDetails.district!=='arcade')continue
    const [left,right]=data.mapDetails.buildings
    const b=data.mapDetails.bridge
    const top=walker(data,left,0,-left.stair/2)
    top.g.motion.feet=b.h
    top.walk(0,-1,b.w+left.lane)
    assert.ok(Math.abs(top.g.pos.x-right.x+right.stair/2)<.05)
    assert.equal(top.g.motion.feet,b.h)
    const below=walker(data,left,0,-left.stair/2)
    below.g.pos.set(b.x,1.65,4)
    below.walk(-1,0,8)
    assert.ok(below.g.pos.z< -3.95)
    assert.equal(below.g.motion.feet,0)
  }
})

test('ceiling arrests high jumps, stair descent follows treads, lit panels animate in two batches',()=>{
  const data=layout(22), b=data.mapDetails.buildings[0]
  const hall=walker(data,b,0,-b.stair/2)
  hall.g.arenaEvent='gravity'
  hall.walk(0,0,.72,true)
  assert.ok(hall.g.pos.y>2&&hall.g.pos.y<b.h-.36)
  hall.walk(0,0,4)
  assert.equal(hall.g.motion.feet,0)
  const down=walker(data,b,b.length/2-.6,(b.depth-b.stair)/2)
  down.g.motion.feet=b.h
  down.walk(-1,0,b.length+.5)
  assert.equal(down.g.motion.feet,0)
  assert.ok(down.g.motion.grounded)
  const root=new Group()
  const update=createBuildings(root,{theme:'neon',walls:[0xeeeedd],trim:0xaaaaaa,
    accent:0x33ccff,base:0x333333,shutter:0x666666},data)
  assert.equal(root.children.length,2)
  update(.01,1)
  const first=root.children[1].instanceColor.array.slice()
  update(.01,1.5)
  assert.notDeepEqual(first,root.children[1].instanceColor.array)
})

test('roof edges catch falls, the firing slit blocks vaults and the stairs do not push players through ceilings',()=>{
  const data=layout(40)
  for(const b of data.mapDetails.buildings){
    const ledge=walker(data,b,b.length/2-.55,-b.depth/2+.24)
    ledge.g.motion.feet=8
    ledge.g.motion.grounded=false
    ledge.walk(0,0,5)
    assert.equal(ledge.g.motion.feet,b.h+.82)
    const hall=walker(data,b,0,-b.stair/2)
    hall.g.arenaEvent='gravity'
    hall.walk(0,-1,b.lane,true)
    const rearDistance=b.turn ? hall.g.pos.x-b.x : hall.g.pos.z-b.z
    assert.ok(b.sign*rearDistance>=-b.depth/2+.61)
    assert.ok(hall.g.pos.y<=b.h-.52)
    const near=walker(data,b,-b.length/2-1,-b.stair/2)
    for(let i=0;i<165;i++){
      near.walk(1,i>23?1:0,.047,i===55)
      const {pos,motion}=near.g
      assert.ok(!near.g.walls.some(({min,max})=>
        pos.x>min.x-.359&&pos.x<max.x+.359&&pos.z>min.z-.359&&pos.z<max.z+.359&&
        motion.feet<max.y-.001&&motion.feet+1.86>min.y+.001))
    }
  }
})
