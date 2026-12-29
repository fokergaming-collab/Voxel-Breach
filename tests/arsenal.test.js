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

test('pinwheel and slash change orientation between shots without losing their centre',()=>{
  const ray=(gun,index,n)=>shotPattern(new T.Vector3(),WEAPONS.find(w=>w.id===gun),index,0,n)
  const axis=new T.Vector3(0,0,-1)
  for(let n=0;n<8;n++){
    assert.ok(ray('shuriken',0,n).equals(axis))
    assert.ok(ray('eclipse',2,n).equals(axis))
    const r=ray('shuriken',1,n)
    assert.ok(Math.abs(Math.atan2(r.y,r.x)-n*Math.PI/8)<1e-8)
    assert.equal(Math.sign(ray('eclipse',4,n).y),n%2?-1:1)
  }
})

test('hip fire keeps the barrel below and to the right of the crosshair on phones and desktops',()=>{
  const scene=new T.Scene(), vm=createViewmodel(scene)
  const camera=new T.PerspectiveCamera(60,1,.01,10), tip=new T.Vector3()
  for(const w of WEAPONS)for(const level of [0,3]){
    vm.equip(w.id,2,{barrel:level,scope:level,mag:level,grip:level})
    const flash=scene.getObjectByName('Rozbłysk')
    for(const aspect of [390/844,1,4/3,16/9,21/9]){
      camera.aspect=aspect
      camera.updateProjectionMatrix()
      vm.update(1,{aspect})
      flash.getWorldPosition(tip).project(camera)
      const label=w.id+' '+level+' '+aspect
      assert.ok(tip.x>.26&&tip.x<.4&&tip.y<-.2&&tip.y>-.75,label)
      vm.fire()
      vm.update(.02,{aspect})
      flash.getWorldPosition(tip).project(camera)
      assert.ok(tip.x>.25&&tip.y<0,label+' recoil')
      vm.update(.6,{aspect,reload:.6})
      flash.getWorldPosition(tip).project(camera)
      assert.ok(tip.x>.17&&tip.y<-.1,label+' reload')
    }
  }
  vm.dispose()
})

test('the support sleeve stays on the wrist and the elbow stays below the frame throughout reloads',()=>{
  const scene=new T.Scene(), vm=createViewmodel(scene)
  const camera=new T.PerspectiveCamera(60,1,.01,10)
  const point=new T.Vector3(), wrist=new T.Vector3()
  for(const w of WEAPONS)for(const level of [0,3]){
    vm.equip(w.id,2,{barrel:level,scope:level,mag:level,grip:level})
    vm.update(.48)
    const arm=scene.getObjectByName('Przedramię')
    const hand=scene.getObjectByName('Lewa dłoń')
    const joint=wrist.subVectors(arm.position,hand.position)
    for(const aspect of [390/844,1,16/9,2560/1272,21/9]){
      camera.aspect=aspect
      camera.updateProjectionMatrix()
      for(let step=0;step<=50;step++){
        vm.update(.02,{aspect,reload:step/50,moving:true})
        scene.updateMatrixWorld()
        const label=w.id+' '+level+' '+aspect+' '+step
        point.setFromMatrixPosition(arm.matrixWorld)
        hand.worldToLocal(point)
        assert.ok(point.distanceTo(joint)<1e-6,label+' wrist')
        point.set(0,0,500).applyMatrix4(arm.matrixWorld).project(camera)
        assert.ok(point.y < -1.5 && point.z < 1,label+' elbow')
      }
    }
  }
  vm.dispose()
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
