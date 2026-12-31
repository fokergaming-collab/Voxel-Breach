import {MathUtils} from 'three'
import {chapterIndex} from './campaign.js'

export const FLIGHT_TIME=5.95
export const CUTS=[2.25,4.23]
const {smoothstep,lerp,clamp}=MathUtils

// A high orbit, a low tracking shot along the clear approach, then a crane
// down to the player. Keep movement flowing into the two masked cuts.
export function flyover(camera,arena,stage,t,fov,gentle=false){
  const landmark=arena.mapDetails?.landmark??arena.obstacles[0], side=chapterIndex(stage)%2===0?1:-1
  const p=camera.position, extra=(1-Math.min(1,camera.aspect))*10
  const amplitude=gentle?.32:1
  if(t<CUTS[0]){
    const u=.5+(t/CUTS[0]-.5)*amplitude
    const phi=side*(1.12-.92*u), distance=32-6*u
    const canopy=arena.theme==='jungle'?3:0
    p.set(Math.sin(phi)*distance,26+canopy+extra*.45-10*u,Math.cos(phi)*distance)
    camera.lookAt(landmark.x,1.8+u*1.9,landmark.z)
    camera.rotateZ(side*.046*amplitude*Math.sin(u*Math.PI))
    camera.fov=55+extra+7*(1-u)
  }else if(t<CUTS[1]){
    const u=.5+((t-CUTS[0])/(CUTS[1]-CUTS[0])-.5)*amplitude
    // Cross just below the banners. On tall forest layouts, follow the
    // opposite boulevard so the canopy frames the shot from behind.
    const reverse=['jungle','alpine','neon','fungus','void'].includes(arena.theme)
    if(reverse){
      p.set(lerp(-3.45,3.55,u)*side,lerp(2.7,7.8,u),-27+8.8*u)
      const tall=arena.theme==='fungus'||arena.theme==='void'
      camera.lookAt(landmark.x,lerp(4.4,6.1,u)+(tall?2:0),landmark.z)
    }else{
      p.set(side*lerp(-3.77,3.6,u),2.6+3.45*u*u,16-7.5*u)
      camera.lookAt(landmark.x,3.35+2.52*u,landmark.z)
    }
    camera.rotateZ(-side*.045*amplitude*Math.sin(u*Math.PI))
    camera.fov=59+extra+u*4
  }else{
    const u=clamp((t-CUTS[1])/(FLIGHT_TIME-CUTS[1]),0,1)
    const v=(1-u)**2*amplitude
    p.set(arena.spawn.x+side*3.5*v,1.65+v*5.7,arena.spawn.z+v*4.85)
    camera.rotation.set(-.31*v,.21*v*side,-.053*v*side,'YXZ')
    camera.fov=lerp(fov,69,v)
  }
}
export function cutState(t){
  const offset=t-(t<(CUTS[0]+CUTS[1])/2?CUTS[0]:CUTS[1])
  return {
    strength:1-smoothstep(Math.abs(offset),.046,.19),
    wipe:smoothstep(offset,-.195,.195),
  }
}
