import {chestWeapons} from './progression.js'

// Share the control points between the compositor and Web Audio. The
// initial slope is y1/x1 and the horizontal final tangent brings it to rest.
const fast=[.2,.96,.56,1]
const gentle=[1/3,.9,2/3,1]
function bezier(t,a,b){
  const u=1-t
  return 3*u*u*t*a+3*u*t*t*b+t*t*t
}
export function reelTicks({start,stop,last,duration,curve}){
  const [x1,y1,x2,y2]=curve
  return Array.from({length:last-start},(_,i)=>{
    // Invert the distance axis, then read the time at that crossing.
    const distance=(i+.5)/(stop-start)
    let lo=0,hi=1
    for(let j=0;j<20;j++){
      const t=(lo+hi)/2
      if(bezier(t,y1,y2)<distance)lo=t
      else hi=t
    }
    return duration*bezier((lo+hi)/2,x1,x2)
  })
}

// Loot is assigned by the host or save. Only the presentation is random here.
export function planReel(item,stage,reduced,random=Math.random){
  const first=4
  const curve=reduced?gentle:fast
  const last=first+(reduced?8:61+Math.floor(random()*4))
  // Sample the full usable face, leaving a margin for the gutter and rim.
  const stop=last+(random()-.5)*.88
  const pool=chestWeapons(stage).filter(w=>w.id!==item.id)
  let remaining=0,previous
  const entries=Array.from({length:last+5},(_,i)=>{
    if(i===last)return item
    // Reshuffle each lap, especially for the small miniboss pool.
    if(!remaining){
      for(let j=pool.length-1;j>0;j--){
        const k=Math.floor(random()*(j+1))
        ;[pool[j],pool[k]]=[pool[k],pool[j]]
      }
      remaining=pool.length
      if(pool[remaining-1]===previous){
        ;[pool[remaining-1],pool[0]]=[pool[0],pool[remaining-1]]
      }
    }
    previous=pool[--remaining]
    const r=random()
    return {id:previous.id,rarity:r<.62?2:r<.91?3:4}
  })
  return {first,last,start:first,stop,entries,duration:5400,hold:600,curve,easing:`cubic-bezier(${curve})`}
}
