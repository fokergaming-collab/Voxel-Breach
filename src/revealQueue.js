import {arsenalById} from './arsenal.js'
import {weaponRarity,colors,rarities} from './rarity.js'
import {catalogCard,$} from './ui.js'
import {revealOrder} from './discoveries.js'
import {burst} from './discoveryBurst.js'
import {arsenalReveal} from './audio.js'

// Each card is acknowledged at impact. Closing the menu leaves the rest
// pending, and a background tab never silently plays through the queue.
export function playDiscoveries(collection,save){
  const queue=revealOrder(collection)
  // #screen's backdrop filter otherwise turns it into the containing block
  // for fixed positioning, offsetting the label when the grid scrolls.
  const label=document.createElement('output')
  label.id='discoveryName'
  label.setAttribute('aria-live','polite')
  document.body.append(label)
  const controls=document.querySelectorAll('.catalog-tools select')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let frame,cancelBurst,at=performance.now()+320,primed=false
  for(const control of controls)control.disabled=true
  function tick(now){
    if(document.hidden||now<at){
      frame=requestAnimationFrame(tick)
      return
    }
    const id=queue[0]
    const sealed=document.querySelector('[data-reveal="'+id+'"]')
    if(!sealed){
      for(const control of controls)control.disabled=false
      return
    }
    const tier=weaponRarity(id),gun=arsenalById.get(id)
    const bounds=sealed.getBoundingClientRect()
    if(bounds.bottom>innerHeight-35||bounds.top<80)sealed.scrollIntoView({block:'center',behavior:'instant'})
    if(!primed){
      primed=true
      sealed.classList.add('breaking')
      at=now+(reduced?50:190)
    }else{
      queue.shift()
      collection.pending.splice(collection.pending.indexOf(id),1)
      $('weaponCount').textContent=collection.unlocked.length-collection.pending.length
      sealed.insertAdjacentHTML('afterend',catalogCard(gun,collection))
      const card=sealed.nextElementSibling
      sealed.remove()
      cancelBurst?.()
      cancelBurst=burst(card,tier)
      arsenalReveal(tier)
      label.style.setProperty('--grade',colors[tier])
      label.textContent=gun.name+' · '+rarities[tier]
      const rect=card.getBoundingClientRect()
      label.style.left=Math.max(110,Math.min(innerWidth-110,rect.left+rect.width/2))+'px'
      label.style.top=rect.top-8+'px'
      label.animate([{opacity:0},{opacity:1,offset:.12},{opacity:1,offset:.77},{opacity:0}],
        {duration:queue.length?675:1450,easing:'ease-out'})
      save()
      if(!queue.length){
        for(const control of controls)control.disabled=false
        return
      }
      at=now+(reduced?625:510)
      primed=false
    }
    frame=requestAnimationFrame(tick)
  }
  frame=requestAnimationFrame(tick)
  return ()=>{cancelAnimationFrame(frame);cancelBurst?.();label.remove()}
}
