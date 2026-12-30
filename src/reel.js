import {chestWeapons} from './progression.js'

// The Bezier's time axis is linear. Invert the distance once per tooth so
// Web Audio can play every click even when rendering misses a frame.
const bend=.9
const easing=`cubic-bezier(${1/3},${bend},${2/3},1)`
export function reelTicks({start,stop,last,duration}){
  return Array.from({length:last-start},(_,i)=>{
    const distance=(i+.5)/(stop-start)
    let lo=0,hi=1
    for(let j=0;j<20;j++){
      const t=(lo+hi)/2,u=1-t
      if(3*u*u*t*bend+3*u*t*t+t*t*t<distance)lo=t
      else hi=t
    }
    return duration*(lo+hi)/2
  })
}

// Loot is assigned by the host or save. Only the presentation is random here.
export function planReel(item,stage,reduced,random=Math.random){
  const first=4
  const last=first+(reduced?8:34+Math.floor(random()*6))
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
  return {first,last,start:first,stop,entries,duration:5400,hold:600,easing}
}
