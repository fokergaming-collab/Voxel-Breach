import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { WEAPONS,createViewmodel,createWeaponModel } from '../src/weapons.js'
import {EVOLUTIONS} from '../src/evolutions.js'

// A depth buffer can't choose between two differently painted triangles on
// the same plane. Test their edge normals to exclude mere contact at seams.
function overlaps(a,b,normal) {
  const axis=new T.Vector3()
  for(const tri of [a,b])for(let i=0;i<3;i++){
    axis.subVectors(tri[(i+1)%3],tri[i]).cross(normal).normalize()
    const min=t=>Math.min(axis.dot(t[0]),axis.dot(t[1]),axis.dot(t[2]))
    const max=t=>Math.max(axis.dot(t[0]),axis.dot(t[1]),axis.dot(t[2]))
    if(Math.min(max(a),max(b))-Math.max(min(a),min(b))<.2)return false
  }
  return true
}

test('receiver paint, brake rings and attachments have no overlapping coplanar faces',()=>{
  const n=new T.Vector3(), paint=new T.Color()
  const kits=[0,1,2,3].map(n=>({scope:n,grip:n,barrel:n,mag:n}))
  // Every pair of slots at every pair of ranks. An overlap requires only
  // two surfaces, so we can exercise mixed kits without building 256 per gun.
  for(let scope=0;scope<4;scope++)for(let grip=0;grip<4;grip++){
    if(scope||grip)kits.push({scope,grip,barrel:scope^grip,mag:scope^[0,2,3,1][grip]})
  }
  for(const w of WEAPONS)for(const kit of [...kits,...kits.map(k=>({...k,evolved:true}))]){
    const gun=createWeaponModel(w.id,0,kit)
    // All batches have the same centering offset, so compare raw millimetres.
    const planes=new Map()
    for(const mesh of gun.children){
      const {position,normal,color}=mesh.geometry.attributes
      for(let i=0;i<position.count;i+=3){
        n.fromBufferAttribute(normal,i)
        const points=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(position,i+j))
        const plane=[Math.round(n.x*1e4),Math.round(n.y*1e4),Math.round(n.z*1e4),Math.round(points[0].dot(n)*100)].join()
        const hex=paint.fromBufferAttribute(color,i).getHex()
        const faces=planes.get(plane)||[]
        for(const face of faces){
          if(hex!==face.hex && overlaps(points,face.points,n))
            assert.fail(w.id+' '+JSON.stringify(kit)+' '+mesh.name+' / '+face.name+' '+plane)
        }
        faces.push({points,hex,name:mesh.name})
        planes.set(plane,faces)
      }
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
  }
})

test('every evolution has distinct geometry, a clear sight line and pooled hand effects',()=>{
  const scene=new T.Scene(),vm=createViewmodel(scene)
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,-1))
  const shape=gun=>gun.children.map(m=>m.geometry.attributes.position.count)
  for(const {id} of WEAPONS){
    const base=createWeaponModel(id),form=createWeaponModel(id,2,{evolved:true},3)
    assert.equal(form.name,EVOLUTIONS[id].name)
    assert.equal(form.userData.skin,3)
    assert.notDeepEqual(shape(base),shape(form),id)
    const bounds=new T.Box3().setFromObject(form).getSize(new T.Vector3())
    assert.ok(bounds.x<.6 && bounds.y<.7 && bounds.z<1.3,id+' dimensions')
    for(const gun of [base,form])for(const mesh of gun.children){
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
    for(const rank of [0,3]){
      vm.equip(id,3,{evolved:true,scope:rank,grip:rank,mag:rank,barrel:rank})
      vm.update(.48)
      const aura=scene.getObjectByName('Aura')
      assert.ok(aura?.visible && aura.isInstancedMesh,id)
      assert.ok(aura.count>=16 && aura.count<=aura.instanceMatrix.count,id+' pooled particles')
      assert.ok(aura.instanceMatrix.array.every(Number.isFinite),id+' valid transforms')
      assert.ok(!aura.material.depthWrite && aura.material.transparent,id+' glow')
      const version=aura.instanceMatrix.version
      vm.update(.03)
      assert.ok(aura.instanceMatrix.version>version,id)
      vm.update(.4,{aim:1})
      assert.ok(!aura.visible,id)
      scene.updateMatrixWorld()
      const visible=scene.children[0].children.filter(m=>m.visible)
      assert.equal(ray.intersectObjects(visible).length,0,id+' ADS')
      vm.fire()
      vm.update(.03)
      scene.updateMatrixWorld()
      assert.ok(scene.children[0].matrixWorld.elements.every(Number.isFinite),id)
    }
  }
  vm.dispose()
  assert.equal(scene.children.length,0)
})

test('reduced motion retains the glow and a gentler evolution effect',t=>{
  const original=globalThis.matchMedia
  t.after(()=>{
    if(original)globalThis.matchMedia=original
    else delete globalThis.matchMedia
  })
  const scene=new T.Scene(),vm=createViewmodel(scene)
  globalThis.matchMedia=()=>({matches:true})
  for(const id of ['pistol','tesla','abyss','frost']){
    vm.equip(id,0,{evolved:true})
    vm.update(.48)
    const aura=scene.getObjectByName('Aura')
    assert.ok(aura?.visible,id)
    vm.update(.03,{aim:.5})
    assert.ok(aura.material.uniforms.opacity.value<1)
    vm.equip(id)
    assert.equal(scene.getObjectByName('Aura'),undefined)
  }
  vm.dispose()
})

test('the compass cross rotates one step per shot, independently of frame rate',()=>{
  const scene=new T.Scene(),vm=createViewmodel(scene)
  for(const dt of [.01,.03,.18]){
    vm.equip('compass')
    vm.update(.48)
    vm.fire()
    for(let i=0;i<.21;i+=dt)vm.update(dt)
    assert.ok(Math.abs(scene.getObjectByName('Bęben').rotation.z-Math.PI/4)<1e-6)
  }
  vm.dispose()
})

test('upgraded parts seat on the receiver, then follow rotating or moving barrels',()=>{
  const scene=new T.Scene(), vm=createViewmodel(scene)
  for(const w of WEAPONS){
    vm.equip(w.id)
    for(const rank of [1,2,3]){
      vm.equip(w.id,1,{scope:rank,grip:rank,mag:rank,barrel:rank})
      const parts=['Celownik','Chwyt taktyczny','Magazynek','Lufa wzmacniana'].map(name=>scene.getObjectByName(name))
      vm.update(.15)
      for(const part of parts)assert.ok(part.position.length()>30,w.id+' mount '+part.name)
      vm.update(.31)
      for(const part of parts)assert.ok(part.position.length()<1e-8,w.id+' seated '+part.name)
      vm.fire()
      vm.update(.03)
      if((w.frame||w.id)==='minigun')assert.equal(parts[3].rotation.z,scene.getObjectByName('Bęben').rotation.z)
      if(w.id==='mortar')assert.equal(parts[3].position.z,scene.getObjectByName('Zamek').position.z)
      if(w.id==='saw'){
        const disc=scene.getObjectByName('Tarcza')
        assert.ok(!disc.visible)
        vm.update(.5)
        assert.ok(disc.visible)
        scene.updateMatrixWorld()
        const hub=new T.Vector3(0,25,-483)
        const root=scene.children[0]
        assert.ok(root.worldToLocal(disc.localToWorld(hub.clone())).distanceTo(hub)<1e-7)
      }
    }
  }
  vm.dispose()
  assert.equal(scene.children.length,0)
})
