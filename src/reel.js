import {chestWeapons} from './progression.js'

// Loot is assigned by the host or save. Only the presentation is random here.
export function planReel(item,stage,reduced,random=Math.random){
  const first=4
  const last=first+(reduced?5:23+Math.floor(random()*4))
  const duration=reduced?1500:4050+random()*450
  // Keep the tip inside the card face (including at the smallest phone size).
  const offset=(random()<.5?-1:1)*(.035+random()*.39)
  const pool=chestWeapons(stage).filter(w=>w.id!==item.id)
  for(let i=pool.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1))
    ;[pool[i],pool[j]]=[pool[j],pool[i]]
  }
  const entries=Array.from({length:last+5},(_,i)=>{
    if(i===last)return item
    const r=random()
    return {id:pool[i%pool.length].id,rarity:r<.62?2:r<.91?3:4}
  })
  // With reduced motion all cards share the same offset and swap in place.
  return {first,last,start:reduced?first+offset:first,stop:last+offset,entries,duration}
}
