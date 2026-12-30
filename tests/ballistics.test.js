import test from 'node:test'
import assert from 'node:assert/strict'
import {Color,Matrix4,Scene,Vector3} from 'three'
import {createArena} from '../src/arena.js'
import {createBallistics} from '../src/ballistics.js'
import {WEAPONS} from '../src/weapons.js'

const start=new Vector3(.1,1.5,6)
test('rendered wall faces, floor and sky resolve from the camera even above the old two-metre limit',()=>{
  const scene=new Scene(),arena=createArena(scene,1,9831)
  const normal=new Vector3(),color=new Color()
  const origin=new Vector3(0,1.65,arena.spawn.z)
  const floor=new Vector3(0,-80,arena.spawn.z)
  assert.ok(arena.impact(origin,floor,normal,color))
  assert.ok(Math.abs(floor.y)<1e-6&&normal.y>.999)
  const sky=new Vector3(0,90,arena.spawn.z)
  assert.equal(arena.impact(origin,sky,normal,color),false)
  const outer=new Vector3(0,2.95,153)
  origin.y=2.95
  assert.ok(arena.impact(origin,outer,normal,color))
  assert.ok(outer.z<=arena.bounds.maxZ+.002&&outer.z>arena.bounds.maxZ-1.25)
  assert.ok(normal.z<-.99)
  arena.dispose()
})

function range(theme='market'){
  const scene=new Scene()
  const arena={
    theme,bounds:{minX:-25,maxX:25,minZ:-28,maxZ:28},
    obstacles:[{x:0,z:-1,w:4,d:2,h:2.5}],
  }
  const fx=createBallistics(scene,arena)
  const [root]=scene.children
  const [blocks,glow]=root.children
  return {scene,root,blocks,glow,fx}
}

test('only solid surfaces emit ricochets and dust, leaving aim and muzzle coordinates intact',()=>{
  for(const [name,target,impact] of [
    ['cover',[0,1.5,0],true],['ground',[4,-20,-65],true],
    ['perimeter',[125,1.5,6],true],['harbor',[125,1.5,6],false],
    ['sky',[0,80,-80],false],['enemy',[0,1.5,0],false],
  ]){
    const {fx,root,blocks,scene}=range(name)
    const muzzle=start.clone(),end=new Vector3(...target)
    fx.shot(muzzle,end,'pistol',name==='enemy')
    fx.update(.04)
    assert.ok(blocks.count>0,name)
    assert.deepEqual(end.toArray(),target)
    assert.deepEqual(muzzle,start)
    fx.update(.14)
    assert.equal(root.visible,impact,name)
    fx.update(1)
    assert.equal(root.visible,false)
    assert.equal(scene.getObjectByName('Przestrzeliny').children.length,Number(impact),name)
    fx.dispose()
  }
})

test('all weapon tracers reach the contact point and fade towards it',()=>{
  const colors=new Set()
  for(const gun of WEAPONS){
    const {fx,root,blocks}=range()
    const end=new Vector3(-1,1.3,1)
    fx.shot(start,end,gun.id,true)
    const transform=new Matrix4()
    let remaining=Infinity,opacity=Infinity
    for(let i=0;i<3;i++){
      fx.update(.016)
      blocks.getMatrixAt(0,transform)
      const tip=new Vector3(0,0,.5).applyMatrix4(transform)
      const tail=new Vector3(0,0,-.5).applyMatrix4(transform)
      const tint=blocks.geometry.attributes.tint
      colors.add([tint.getX(0),tint.getY(0),tint.getZ(0)].join())
      assert.ok(tip.distanceTo(end)<.00001,gun.id)
      assert.ok(tail.distanceTo(end)<remaining,gun.id)
      assert.ok(tint.getW(0)<opacity,gun.id)
      remaining=tail.distanceTo(end)
      opacity=tint.getW(0)
    }
    fx.update(.2)
    assert.equal(root.visible,false)
    fx.dispose()
  }
  assert.equal(colors.size,WEAPONS.length)
})

test('a shotgun blast shares one muzzle bloom and repeated fire stays inside the reusable batches',()=>{
  const {scene,root,fx,blocks,glow}=range()
  for(let i=0;i<9;i++)fx.shot(start,new Vector3(i*.07,1.5,0),'shotgun',false)
  fx.update(.016)
  assert.equal(glow.count,10)
  const buffers=[blocks.instanceMatrix,glow.instanceMatrix]
  for(let frame=0;frame<24;frame++){
    for(let i=0;i<8;i++)fx.shot(start,new Vector3(i*.1,1.2,0),'plasma',false)
    fx.update(.016)
  }
  assert.equal(root.children.length,2)
  for(const [i,mesh] of root.children.entries()){
    assert.equal(mesh.instanceMatrix,buffers[i])
    assert.ok(mesh.count>0&&mesh.count<=mesh.instanceMatrix.count)
    assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
    assert.ok(mesh.geometry.attributes.tint.array.every(Number.isFinite))
  }
  let disposed=0
  for(const mesh of root.children)for(const resource of [mesh,mesh.geometry,mesh.material]){
    resource.addEventListener('dispose',()=>disposed++)
  }
  fx.dispose()
  fx.dispose()
  assert.equal(disposed,6)
  assert.equal(scene.children.length,0)
})

test('launcher gas, shell trail, fireball and smoke stay in the shared batches and expire',()=>{
  const {root,fx,blocks,glow}=range()
  const v=new Vector3(0,1,-31)
  fx.launch(start,v.clone().normalize())
  fx.update(.016)
  assert.ok(glow.count&&blocks.count)
  fx.update(.5)
  assert.equal(root.visible,false)
  const p=new Vector3(0,1.3,-2)
  fx.flights([{id:'mortar',p,v,age:.31}])
  fx.update(.016)
  assert.ok(blocks.count>12)
  assert.deepEqual(p.toArray(),[0,1.3,-2])
  fx.flights([])
  fx.blast('mortar',p)
  fx.update(.016)
  assert.ok(glow.count>=2&&blocks.count>70)
  fx.update(.54)
  assert.equal(glow.count,0)
  assert.ok(blocks.count>0)
  fx.update(.7)
  assert.equal(root.visible,false)
  assert.equal(root.children.length,2)
  fx.dispose()
})

test('orbital pillars and solar bursts fit in the two pooled batches and fade out completely',()=>{
  const {fx,root,blocks,glow}=range()
  for(const id of ['seraph','judgement']){
    const p=new Vector3(1,.9,-2)
    fx.shot(start,p,id,true)
    fx.blast(id,p)
    for(let i=0;i<5;i++){
      const q=p.clone().add(new Vector3(i+1,0,1))
      fx.shot(id==='seraph'?p:q.clone().add(new Vector3(0,15,0)),q,id,true)
    }
    fx.update(.016)
    assert.ok(blocks.count>70&&blocks.count<blocks.instanceMatrix.count)
    assert.ok(glow.count>2&&glow.count<glow.instanceMatrix.count)
    for(const mesh of [blocks,glow])assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
    assert.equal(root.children.length,2)
    fx.update(.55)
    assert.equal(root.visible,false)
  }
  fx.dispose()
})

test('evolved fields, orbiting blades and secondary impacts share bounded batches and expire',()=>{
  const {fx,root,blocks,glow}=range()
  const p=new Vector3(1,.9,-2)
  fx.flights([{id:'tesla',p},{id:'saw',p,orbit:true},{id:'vortex',p,pulses:1,evolved:true},
    {id:'mortar',p,age:.31,v:new Vector3(1,2,-3),small:true}])
  fx.update(.016)
  assert.ok(blocks.count>100&&glow.count===4)
  for(const id of ['pistol','mortar','vortex','tesla','frost','revolver','viper'])fx.evolution(id,p)
  fx.evolution('ember',p,start)
  fx.evolution('frost',p,start)
  fx.update(.016)
  assert.ok(blocks.count>200&&glow.count>4)
  assert.deepEqual(p.toArray(),[1,.9,-2])
  for(const mesh of [blocks,glow]){
    assert.ok(mesh.count<=mesh.instanceMatrix.count)
    assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
    assert.ok(mesh.geometry.attributes.tint.array.every(Number.isFinite))
  }
  assert.equal(root.children.length,2)
  fx.flights([])
  fx.update(.8)
  assert.equal(root.visible,false)
  fx.dispose()
})

test('crater relief and old impacts survive burst pool rollover, then release on arena disposal',()=>{
  const {scene,fx}=range()
  const marks=scene.getObjectByName('Przestrzeliny')
  fx.shot(start,new Vector3(0,1,0),'pistol',false)
  const first=marks.children[0]
  const initial=first.instanceMatrix.array.slice(0,16)
  first.geometry.computeBoundingBox()
  const {min,max}=first.geometry.boundingBox
  assert.ok(min.z<0&&max.z>0)
  for(let i=0;i<320;i++)fx.shot(start,new Vector3(Math.sin(i),1.6,0),'plasma',false)
  fx.update(300)
  assert.equal(marks.children.reduce((sum,m)=>sum+m.count,0),321)
  assert.deepEqual(first.instanceMatrix.array.slice(0,16),initial)
  let freed=0
  for(const part of [...marks.children,first.material,first.geometry]){
    part.addEventListener('dispose',()=>freed++)
  }
  fx.dispose()
  assert.equal(freed,5)
  assert.equal(marks.parent,null)
})
