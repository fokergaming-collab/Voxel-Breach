import {Color,InstancedMesh,MeshLambertMaterial,Object3D,Vector3,DynamicDrawUsage} from 'three'

// Sample the original coloured blocks in their final animated pose. The
// fragments have one draw call and recycle the oldest slots on large kills.
export function createFragments(root,cube,keep){
  const max=384, parts=[], stamp=new Object3D(), tint=new Color()
  const mesh=keep(new InstancedMesh(cube,keep(new MeshLambertMaterial()),max))
  mesh.name='Odłamki pancerza'
  mesh.frustumCulled=false
  mesh.count=0
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  root.add(mesh)

  function shatter(e,origin){
    e.model.updateWorldMatrix(true,true)
    const center=e.position.clone()
    center.y+=e.aimHeight
    const impulse=origin?center.clone().sub(origin).normalize().multiplyScalar(1.9):new Vector3()
    const targets=e.rig.targets
    const count=targets.reduce((n,m)=>n+m.geometry.userData.blocks.length,0)
    const stride=Math.max(1,count/(e.boss?120:e.elite?70:42))
    let i=Math.random()*stride
    for(const part of targets){
      const blocks=part.geometry.userData.blocks
      for(;i<blocks.length;i+=stride){
        const [color,x,y,z,w,h,d]=blocks[Math.floor(i)]
        const p=new Vector3(x,y,z).applyMatrix4(part.matrixWorld)
        const v=p.clone().sub(center).add(new Vector3().randomDirection().multiplyScalar(.47))
        v.normalize().multiplyScalar((1.6+Math.random()*3)*(e.boss?1.32:1)).add(impulse)
        v.y=Math.abs(v.y)*.65+1.1+Math.random()*2.2
        const scale=e.model.scale.x
        const size=Math.max(.083,Math.min(e.boss?.53:.29,Math.cbrt(w*h*d)*scale*.86))
        const shape=new Vector3(w,h,d).multiplyScalar(scale).clampScalar(size*.54,size*1.35)
        parts.push({p,v,shape,color,age:0,spin:Math.random()*16-8,
          life:(e.boss?1.3:.89)+Math.random()*.54})
      }
      i-=blocks.length
    }
    if(parts.length>max)parts.splice(0,parts.length-max)
  }

  function update(dt){
    mesh.count=0
    for(let i=parts.length-1;i>=0;i--){
      const f=parts[i],{p,v,shape}=f
      f.age+=dt
      if(f.age>=f.life){parts.splice(i,1);continue}
      v.y-=19*dt
      p.addScaledVector(v,dt)
      if(p.y<shape.y*.5){
        p.y=shape.y*.5
        v.y=Math.abs(v.y)>.9?-v.y*.33:0
        v.x*=.63
        v.z*=.63
        f.spin*=.56
      }
      stamp.position.copy(p)
      stamp.scale.copy(shape).multiplyScalar(Math.min(1,(f.life-f.age)*3.2))
      const a=f.spin*f.age
      stamp.rotation.set(a,a*.67,a*1.3)
      stamp.updateMatrix()
      mesh.setMatrixAt(mesh.count,stamp.matrix)
      tint.setHex(f.color).addScalar(Math.max(0,1-f.age*7)**2*.68)
      mesh.setColorAt(mesh.count++,tint)
    }
    if(mesh.count)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
  }
  return {shatter,update}
}
