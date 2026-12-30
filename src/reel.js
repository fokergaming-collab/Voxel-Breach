import {chestWeapons,weaponRarity} from './progression.js'
import {arsenalById} from './arsenal.js'

// Old saves have only the winning item, so never invent historical odds.
// Validate the optional presentation data before it reaches any markup.
export function savedPool(item){
  if(!Array.isArray(item.odds)||item.odds.length>arsenalById.size)return
  const pool=item.odds
  if(!pool.every(w=>arsenalById.has(w?.id)&&Number.isInteger(w.rarity)&&w.rarity>=0&&w.rarity<=6&&
    (w.mk===undefined||Number.isSafeInteger(w.mk)&&w.mk>=0)&&Number.isFinite(w.chance)&&w.chance>0&&w.chance<=1))return
  if(new Set(pool.map(w=>w.id)).size!==pool.length||Math.abs(pool.reduce((n,w)=>n+w.chance,0)-1)>1e-8)return
  if(!pool.some(w=>w.id===item.id&&w.mk===item.mk&&w.rarity===item.rarity&&w.chance===item.chance))return
  return [...pool]
}

// Share the control points between the compositor and Web Audio. The
// initial slope is y1/x1 and the horizontal final tangent brings it to rest.
const fast=[.29,.87,.56,1]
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
  // Shorten the trip in proportion to the time so the launch speed is unchanged.
  const duration=reduced?3375:6000
  const last=first+(reduced?5:127+Math.floor(random()*4))
  // Sample the full usable face, leaving a margin for the gutter and rim.
  const stop=last+(random()-.5)*.88
  const saved=savedPool(item)
  // With the final undiscovered gun guaranteed, present it directly.
  if(saved?.length===1)return {first:0,last:0,start:0,stop:0,entries:[item],duration:800,hold:600,curve,easing:'linear'}
  const pool=saved??chestWeapons(stage).filter(w=>w.id!==item.id).map(({id})=>({id,rarity:weaponRarity(id)}))
  let remaining=0,previous
  const entries=Array.from({length:last+5},(_,i)=>{
    if(i===last){previous=item;return item}
    if(pool.length===2)return (last-i)%2?pool.find(w=>w.id!==item.id):item
    // Reshuffle each lap, especially for the small miniboss pool.
    if(!remaining){
      for(let j=pool.length-1;j>0;j--){
        const k=Math.floor(random()*(j+1))
        ;[pool[j],pool[k]]=[pool[k],pool[j]]
      }
      remaining=pool.length
    }
    // Keep the intended winner clear of immediate duplicates, even if a
    // small discovery pool has to loop repeatedly.
    const available=w=>w.id!==previous?.id&&(i!==last-1||w.id!==item.id)
    if(!available(pool[remaining-1])){
      const swap=pool.findIndex(available)
      ;[pool[remaining-1],pool[swap]]=[pool[swap],pool[remaining-1]]
    }
    previous=pool[--remaining]
    return previous
  })
  return {first,last,start:first,stop,entries,duration,hold:reduced?600:900,curve,easing:`cubic-bezier(${curve})`}
}
