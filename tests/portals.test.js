import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Scene} from 'three'
import {createObjects} from '../src/objects.js'
import {CHAPTERS} from '../src/campaign.js'

const themes=['market','jungle','crater','harbor','alpine','sakura','neon','desert','fungus','void']
const exit={x:2,z:-32}

function visibleMeshes(root) {
  const meshes=[]
  root.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
  return meshes
}

test('every gate fits the exit lane and its field powers up only when the arena is clear',()=>{
  const models=new Set(), lights=new Set(), scene=new Scene()
  for(const theme of themes) {
    const objects=createObjects(scene,{theme,exit})
    const gate=scene.getObjectByName('Portal')
    assert.deepEqual(gate.position.toArray(),[exit.x,0,exit.z])
    objects.update(1,1)
    const inactive=visibleMeshes(gate)
    assert.equal(inactive.length,2)
    const frame=inactive[0].geometry
    const box=new Box3().setFromBufferAttribute(frame.attributes.position)
    // Layout leaves a 4 m radius around the exit.
    assert.ok(box.min.x>-4&&box.max.x<4&&box.min.z>-4&&box.max.z<4)
    models.add(frame.attributes.position.count+':'+box.max.y)
    objects.clear()
    objects.update(.2,1.2)
    const active=visibleMeshes(gate)
    assert.equal(active.length,5)
    const field=active.find(o=>o.material.isShaderMaterial)
    const {opening,hue,time}=field.material.uniforms
    lights.add(hue.value.getHex())
    assert.ok(opening.value>0&&opening.value<1)
    const before=time.value
    objects.update(.5,1.7)
    assert.ok(time.value>before)
    assert.equal(opening.value,1)
    const particles=active.find(o=>o.isInstancedMesh)
    assert.ok(particles.instanceMatrix.array.every(Number.isFinite))
    const disposed=[]
    const resources=[particles,...active.flatMap(o=>[o.geometry,o.material])]
    for(const resource of resources)resource.addEventListener('dispose',()=>disposed.push(resource))
    objects.dispose()
    assert.equal(scene.children.length,0)
    assert.equal(disposed.length,resources.length)
    assert.equal(new Set(disposed).size,resources.length)
  }
  assert.equal(models.size,CHAPTERS)
  assert.equal(lights.size,CHAPTERS)
})

test('reduced motion skips the flash but keeps a slower current and moving motes',t=>{
  const original=globalThis.matchMedia
  t.after(()=>{
    if(original)globalThis.matchMedia=original
    else delete globalThis.matchMedia
  })
  globalThis.matchMedia=()=>({matches:true})
  const scene=new Scene()
  const objects=createObjects(scene,{theme:'sakura',exit})
  objects.clear()
  const open=visibleMeshes(scene)
  const {time,opening}=open.find(o=>o.material.isShaderMaterial).material.uniforms
  assert.equal(opening.value,1)
  const particles=open.find(o=>o.isInstancedMesh)
  const before=particles.instanceMatrix.array.slice()
  objects.update(.1,.1)
  objects.update(.55,.65)
  assert.ok(time.value>0&&time.value<.325)
  assert.notDeepEqual(particles.instanceMatrix.array,before)
  objects.dispose()
})
