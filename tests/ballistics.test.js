import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Scene,Vector3} from 'three'
import {createBallistics} from '../src/ballistics.js'
import {WEAPONS} from '../src/weapons.js'

const start=new Vector3(.1,1.5,6)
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
    const {fx,root,blocks}=range(name)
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
