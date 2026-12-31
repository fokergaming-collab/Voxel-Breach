import * as T from 'three'
import {claimCrystals} from './revenge.js'
import {sfx} from './audio.js'

// Each player's share arcs from the defeated enemy into their own camera.
export function crystals(g){
  const geometry=new T.OctahedronGeometry(.28)
  const material=new T.MeshStandardMaterial({color:0xffde37,emissive:0xc57900,roughness:.21,flatShading:true})
  const drops=[]
  const destination=new T.Vector3()
  return {
    collect(id,position){
      if(!g.run.sandbox&&!claimCrystals(g.seed,g.run.stage,id))return
      for(let i=-1;i<=1;i++){
        const mesh=new T.Mesh(geometry,material)
        mesh.scale.y=1.38
        mesh.position.copy(position)
        g.world.add(mesh)
        drops.push({mesh,start:position.clone(),age:0,i})
      }
    },
    update(dt){
      if(!drops.length)return
      destination.set(-.19,.08,-.56).applyQuaternion(g.camera.quaternion).add(g.pos)
      for(let n=drops.length-1;n>=0;n--){
        const d=drops[n],{mesh,start,i}=d
        const t=Math.min(1,(d.age+=dt)/(1.1+i*.11))
        const travel=T.MathUtils.smoothstep(t,.44,1)
        mesh.position.copy(start).lerp(destination,travel)
        mesh.position.y+=Math.sin(t*Math.PI)*(2.2-.4*Math.abs(i))
        mesh.position.x+=i*Math.sin(t*Math.PI)*.83
        mesh.rotation.set(.3,t*10,i*t)
        mesh.scale.set(1,1.38,1).multiplyScalar(1-travel*.98)
        if(t===1){
          if(!i)sfx('skill',4)
          g.world.remove(mesh)
          drops.splice(n,1)
        }
      }
    },
    dispose(){
      for(const {mesh} of drops)g.world.remove(mesh)
      geometry.dispose()
      material.dispose()
    }
  }
}
