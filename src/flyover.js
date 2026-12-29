import {MathUtils} from 'three'
import {chapterIndex} from './campaign.js'

export const FLIGHT_TIME=5.45
export const CUTS=[2.15,3.98]
const {smoothstep,lerp,clamp}=MathUtils

// The first track stays above the roofline. The last follows the clear spawn
// lane under the overhead cables and ends exactly at the player's eye.
export function flyover(camera,arena,stage,t,fov){
  const landmark=arena.obstacles[0],chapter=chapterIndex(stage)
  const side=chapter%2===0?1:-1
  const p=camera.position
  const portrait=Math.min(1,camera.aspect)
  const extra=(1-portrait)*9
  if(t<CUTS[0]){
    const u=t/CUTS[0], phi=side*(.91-.69*u), distance=32-3*u
    const canopy=arena.theme==='jungle'?3:0
    p.set(Math.sin(phi)*distance,24+canopy+extra*.45-6*u,Math.cos(phi)*distance)
    camera.lookAt(landmark.x,2.4+u*1.1,landmark.z)
    camera.rotateZ(side*.026*Math.sin(u*Math.PI))
    camera.fov=55+extra+4*(1-u)
  }else if(t<CUTS[1]){
    const u=(t-CUTS[0])/(CUTS[1]-CUTS[0])
    // The jungle canopy and tall spires can hide the central structure from
    // the side. Use the guaranteed clear exit lane on those layouts.
    const reverse=['jungle','alpine','neon','fungus','void'].includes(arena.theme)
    if(reverse){
      p.set(lerp(-2.87,2.77,u)*side,lerp(4.1,7.8,u),-26.7+5.45*u)
      const tall=arena.theme==='fungus'||arena.theme==='void'
      camera.lookAt(landmark.x,lerp(4.4,6.1,u)+(tall?2:0),landmark.z)
    }else{
      const phi=side*(-2.34+.63*u)
      p.set(Math.sin(phi)*(21-1.6*u),13.6-2*u+extra*.22,Math.cos(phi)*20)
      camera.lookAt(landmark.x,4.7+Math.sin(u*Math.PI)*.65,landmark.z+1)
    }
    camera.rotateZ(-side*.029*Math.sin(u*Math.PI))
    camera.fov=53+extra+u*4
  }else{
    const u=clamp((t-CUTS[1])/(FLIGHT_TIME-CUTS[1]),0,1)
    const v=(1-u)**2
    p.set(arena.spawn.x+side*2.35*v,1.65+v*1.9,arena.spawn.z+v*3.35)
    camera.rotation.set(-.065*v,.16*v*side,-.036*v*side,'YXZ')
    camera.fov=lerp(64,fov,smoothstep(u,0,1))
  }
}

export function cutState(t){
  const offset=t-(t<(CUTS[0]+CUTS[1])/2?CUTS[0]:CUTS[1])
  return {
    strength:1-smoothstep(Math.abs(offset),.046,.19),
    wipe:smoothstep(offset,-.195,.195),
  }
}
