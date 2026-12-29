import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {WEAPONS, createViewmodel, shotPattern} from '../src/weapons.js'
import {weaponIcon} from '../src/sprites.js'

test('every weapon has a distinct silhouette and a valid projectile cone',()=>{
  assert.equal(new Set(WEAPONS.map(w=>weaponIcon(w.id))).size,WEAPONS.length)
  assert.equal(new Set(WEAPONS.map(w=>w.id)).size,WEAPONS.length)
  for(const w of WEAPONS){
    for (const zoom of [0,.5,1]){
      const rays=[]
      for(let i=0;i<w.pellets;i++){
        const v=shotPattern(new T.Vector3(),w,i,zoom)
        assert.ok(v.z<0&&Math.abs(v.length()-1)<1e-10,w.id)
        assert.ok(Math.hypot(v.x,v.y)/-v.z<=w.spread*(1-.63*zoom)+1e-10,w.id)
        rays.push(v)
      }
      if(!w.pattern)continue
      assert.equal(new Set(rays.map(v=>v.toArray().join())).size,w.pellets,w.id)
      const center=rays.reduce((sum,v)=>sum.add(v),new T.Vector3())
      assert.ok(Math.hypot(center.x,center.y)<1e-10,w.id)
      if(w.pattern==='ring')assert.deepEqual(rays[0].toArray(),[0,0,-1])
      if(w.pattern==='fan')assert.ok(rays.every(v=>v.y===0))
    }
  }
})

test('idle sights have a clear axis and the world tracer lines up with its muzzle',()=>{
  const scene=new T.Scene(), vm=createViewmodel(scene)
  const world=new T.PerspectiveCamera(83,16/9,.055,320)
  const hands=new T.PerspectiveCamera(60,16/9,.01,10)
  const axis=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,-1))
  const worldMuzzle=new T.Vector3(), handsMuzzle=new T.Vector3()
  world.position.set(7,2.1,-28)
  world.rotation.set(.19,-1.23,.04)
  world.updateMatrixWorld()
  for(const w of WEAPONS)for(const level of [0,1,2,3]){
    vm.equip(w.id,2,{barrel:level,scope:level,mag:level,grip:level})
    vm.update(.48,{aim:1})
    scene.updateMatrixWorld()
    const hits=axis.intersectObject(scene).filter(h=>h.object.visible)
    assert.deepEqual(hits.map(h=>h.object.name),[],w.id+' '+level)
    const flash=scene.getObjectByName('Rozbłysk')
    for(const aim of [1,.5,0]){
      vm.update(.016,{aim,moving:true})
      vm.muzzle(worldMuzzle,world,hands)
      worldMuzzle.project(world)
      flash.getWorldPosition(handsMuzzle).project(hands)
      assert.ok(Math.abs(worldMuzzle.x-handsMuzzle.x)<1e-9,w.id)
      assert.ok(Math.abs(worldMuzzle.y-handsMuzzle.y)<1e-9,w.id)
    }
  }
  vm.dispose()
  assert.equal(scene.children.length,0)
})

test('bolt, cylinder, hands and casings reset after a shot and an interrupted reload',()=>{
  const scene=new T.Scene(), vm=createViewmodel(scene)
  for(const w of WEAPONS){
    vm.equip(w.id)
    vm.update(.4)
    const group=scene.children[0]
    vm.fire()
    vm.update(.04)
    assert.equal(group.getObjectByName('Rozbłysk').visible,true)
    const brass=group.getObjectByName('Łuski')
    if(brass){
      vm.update(.16)
      assert.equal(brass.count,1,w.id)
    }
    vm.update(.3,{reload:.47})
    const hand=group.getObjectByName('Lewa dłoń')
    assert.ok(hand.position.length()>30,w.id)
    vm.update(.6,{reload:0})
    assert.ok(hand.position.length()<1e-8,w.id)
    for(const name of ['Bęben','Zamek','Magazynek']){
      const mesh=group.getObjectByName(name)
      if(mesh)assert.ok(mesh.position.length()<1e-8,w.id+' '+name)
    }
    if(brass)assert.equal(brass.visible,false)
    const remaining=new Set()
    group.traverse(mesh=>{
      if(!mesh.isMesh)return
      for(const resource of [mesh.geometry,mesh.material,...(mesh.isInstancedMesh?[mesh]:[])]){
        remaining.add(resource)
        resource.addEventListener('dispose',()=>remaining.delete(resource))
      }
    })
    vm.dispose()
    assert.equal(remaining.size,0,w.id)
  }
})
