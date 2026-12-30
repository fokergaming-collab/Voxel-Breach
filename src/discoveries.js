import {arsenalById} from './arsenal.js'
import {isEvolved} from './evolutions.js'
import {rarityRank} from './rarity.js'

const ids=list=>Array.isArray(list)?[...new Set(list.filter(id=>arsenalById.has(id)))]:[]
const startingList=list=>['pistol',...ids(list).filter(id=>id!=='pistol')]

// Keep the catalogue after a run ends, including prizes waiting for a reveal.
// The lifetime list still scores a model just once across all slots.
export function loadCollections(stats,readSlot){
  stats.unlocked=startingList(stats.unlocked)
  stats.evolutions=ids(stats.evolutions)
  const collections={}
  for(const slot of [1,2,3]){
    const saved=stats.collections?.[slot]
    // Older profiles only tell us which models were in each real inventory.
    // A pre-rolled prize in an unopened chest is not a discovery.
    const run=!saved&&readSlot(slot)?.run
    const legacy=run&&!run.sandbox?run.inventory.map(item=>item.id):[]
    const unlocked=startingList(saved?.unlocked??legacy)
    const evolutions=ids(saved?.evolutions??legacy.filter(id=>isEvolved(run,id))).filter(id=>unlocked.includes(id))
    const pending=ids(saved?.pending).filter(id=>id!=='pistol'&&unlocked.includes(id))
    collections[slot]={unlocked,evolutions,pending}
  }
  stats.collections=collections
}

export function discoverDrop(stats,slot,run,id){
  const collection=stats.collections[slot]
  if(!collection||run.sandbox||run.chestPreview||!arsenalById.has(id)||collection.unlocked.includes(id))return false
  collection.unlocked.push(id)
  collection.pending.push(id)
  if(!stats.unlocked.includes(id))stats.unlocked.push(id)
  return true
}

export function discoverEvolution(stats,slot,run,id){
  const collection=stats.collections[slot]
  if(!collection||run.sandbox||!collection.unlocked.includes(id)||collection.evolutions.includes(id))return false
  collection.evolutions.push(id)
  if(!stats.evolutions.includes(id))stats.evolutions.push(id)
  return true
}

export function revealOrder(collection){
  return [...collection.pending].sort((a,b)=>rarityRank(a)-rarityRank(b))
}

export function resetCollection(stats,slot){
  stats.collections[slot]={unlocked:['pistol'],evolutions:[],pending:[]}
}
