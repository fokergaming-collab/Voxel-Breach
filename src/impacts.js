import * as T from 'three'

// Movement boxes are deliberately simpler than the rendered façades. Find
// the actual front face along the player's ray, not along the muzzle tracer.
// The arena is static and built in world coordinates. Group its instances
// once so a shotgun volley only tests triangles on plausible surfaces.
export function impactQuery(root) {
  const regions=new Map(), caster=new T.Raycaster(), hits=[]
  const matrix=new T.Matrix4(), basis=new T.Matrix3(), point=new T.Vector3()
  for(const mesh of root.children){
    if(!mesh.isInstancedMesh&&mesh.geometry?.type!=='PlaneGeometry')continue
    const geometry=mesh.geometry
    geometry.computeBoundingBox()
    const probe=new T.Mesh(geometry,mesh.material)
    for(let i=0;i<(mesh.count??1);i++){
      if(mesh.isInstancedMesh)mesh.getMatrixAt(i,matrix)
      else {mesh.updateMatrix();matrix.copy(mesh.matrix)}
      const box=geometry.boundingBox.clone().applyMatrix4(matrix)
      box.getCenter(point)
      if(Math.abs(point.x)>41||Math.abs(point.z)>44)continue
      const key=Math.floor(point.x/8)+','+Math.floor(point.z/8)
      if(!regions.has(key))regions.set(key,{bounds:new T.Box3(),parts:[]})
      const region=regions.get(key)
      region.bounds.union(box)
      region.parts.push({mesh,probe,box,i})
    }
  }
  return (origin,end,normal,color)=>{
    const ray=caster.ray
    ray.origin.copy(origin)
    ray.direction.subVectors(end,origin).normalize()
    caster.far=origin.distanceTo(end)+1.4
    let found=false
    for(const {bounds,parts} of regions.values()){
      if(!ray.intersectsBox(bounds))continue
      for(const {mesh,probe,box,i} of parts){
        if(!ray.intersectBox(box,point)||point.distanceTo(origin)>caster.far)continue
        if(mesh.isInstancedMesh)mesh.getMatrixAt(i,probe.matrixWorld)
        else probe.matrixWorld.copy(mesh.matrix)
        hits.length=0
        probe.raycast(caster,hits)
        for(const hit of hits){
          if(hit.distance>=caster.far)continue
          caster.far=hit.distance
          end.copy(hit.point)
          normal.copy(hit.face.normal).applyNormalMatrix(basis.getNormalMatrix(probe.matrixWorld))
          if(mesh.instanceColor)mesh.getColorAt(i,color)
          else color.setHex(0x988b80)
          found=true
        }
      }
    }
    return found
  }
}

// A chipped lip, fractured slopes, a recessed bore and fine radial cracks.
// Local +Z points out of the hit surface. Keep hard edges between splinters.
function crater(){
  const pos=[],rgb=[]
  const tri=(a,b,c,k)=>{
    pos.push(...a,...b,...c)
    for(let i=0;i<3;i++)rgb.push(k,k,k)
  }
  const sizes=[1,.78,1.12,.91,.85,1.18,.97,1.12,.82,1.06,.9,.86,1.15]
  const at=(i,r,z)=>{
    const a=2*Math.PI*i/sizes.length
    return [r*Math.cos(a),r*Math.sin(a),z]
  }
  const rings=sizes.map((r,i)=>[
    at(i,r,0),at(i,r*.81,.05+(i*7%5)*.032),at(i,.51*r,0),
    at(i,.29+.052*r,-.32),at(i,.24,-.81)
  ])
  for(let i=0;i<rings.length;i++){
    const a=rings[i],b=rings[(i+1)%rings.length]
    for(const [j,k] of [.36,.81,.21,.035].entries()){
      tri(a[j],b[j],b[j+1],k*sizes[i])
      tri(a[j],b[j+1],a[j+1],k*(.55+(i*7%5)*.13))
    }
    tri(a[4],b[4],[0,0,-.87],.005)
    if(i%3===0){
      const kink=at(i+.23,1.24,.006)
      const corner=at(i+.31,1.26,.006)
      tri(at(i-.1,.88,.006),kink,at(i+.1,.88,.006),.09)
      tri(at(i+.1,.88,.006),kink,corner,.09)
      tri(kink,at(i+.1,1.42+.4*(i%4)/3,.006),corner,.09)
    }
  }
  const shape=new T.BufferGeometry()
  shape.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  shape.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  shape.computeVertexNormals()
  return shape
}

export function createImpacts(scene){
  const root=new T.Group()
  root.name='Przestrzeliny'
  scene.add(root)
  const geometry=crater()
  const material=new T.MeshLambertMaterial({vertexColors:true,polygonOffset:true,polygonOffsetUnits:-2})
  // Project only the buried vertices back to the wall along the viewing
  // direction, retaining the cavity's parallax and original facet normals.
  // Limit lateral displacement at grazing angles to stay inside the lip.
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed = position;
      if (position.z < 0.) {
        mat4 frame = modelMatrix * instanceMatrix;
        vec3 eye = normalize(cameraPosition - frame[3].xyz);
        vec2 lateral = vec2(dot(eye,normalize(frame[0].xyz)),dot(eye,normalize(frame[1].xyz)));
        transformed.xy += lateral * position.z * .24;
        transformed.z = 0.;
      }`)
  }
  const stamp=new T.Object3D(), axis=new T.Vector3(0,0,1), tint=new T.Color()
  const stone=new T.Color(0xaca295),bounds=new T.Sphere(new T.Vector3(),.25)
  const capacity=128
  let mesh
  return {
    add(point,normal,radius,color){
      // Never recycle a visible hit. Once a batch fills it remains immutable
      // until the arena is released, independent of the spark/dust pool.
      if(!mesh||mesh.count===capacity){
        mesh=new T.InstancedMesh(geometry,material,capacity)
        mesh.count=0
        mesh.receiveShadow=true
        mesh.boundingSphere=new T.Sphere()
        root.add(mesh)
      }
      stamp.position.copy(point).addScaledVector(normal,.0018+Math.random()*.0006)
      stamp.quaternion.setFromUnitVectors(axis,normal)
      stamp.rotateZ(Math.random()*Math.PI*2)
      stamp.scale.setScalar(radius*(.88+.24*Math.random()))
      stamp.updateMatrix()
      mesh.setMatrixAt(mesh.count,stamp.matrix)
      mesh.setColorAt(mesh.count++,tint.copy(color).lerp(stone,.29))
      bounds.center.copy(stamp.position)
      mesh.boundingSphere.union(bounds)
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
    },
    dispose(){
      root.removeFromParent()
      for(const batch of root.children)batch.dispose()
      geometry.dispose()
      material.dispose()
    }
  }
}
