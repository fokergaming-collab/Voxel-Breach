import './reward.css'
export {startDropEffects} from './dropEffects.js'
import {rarities,colors,weaponStats,isStarterChest,rarityIndex,needsSwap} from './progression.js'
import {evolutionArt} from './evolutionArt.js'
import {sfx,reelAudio} from './audio.js'
import {icon} from './ui.js'
import {weaponIcon} from './sprites.js'
import {WEAPONS} from './arsenal.js'
import {planReel,reelTicks} from './reel.js'
import {mountReelEffects} from './reelEffects.js'
import atlasUrl from './reel.webp'

// Decode once, before the first chest. No WebGL builds or readbacks while rolling.
const atlas=new Image()
atlas.fetchPriority='low'
atlas.src=atlasUrl
atlas.decode().catch(()=>{})
const tiles=new Map(WEAPONS.map(({id},i)=>[id,i]))
const rows=Math.ceil(tiles.size/6)
function tile(id){
  const i=tiles.get(id)
  if(atlas.naturalHeight!==rows*192||i==null)return weaponIcon(id)
  return `<i style="background-size:600% ${rows*100}%;background-position:${i%6*20}% ${Math.floor(i/6)*100/(rows-1)}%"></i>`
}

const format=n=>String(Math.round(n*10)/10).replace('.',',')
const star='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 1 15.4 8.2 23 9.2 17.5 14.5 18.8 22 12 18.5 5.2 22 6.5 14.5 1 9.2 8.6 8.2Z"/></svg>'

function particles(){
  return '<div class="drop-dust" aria-hidden="true">'+Array.from({length:42},(_,i)=>
    `<i style="left:${(i*38.3)%98+1}%;top:${(i*23.2)%95+3}%;animation-delay:-${i*.23}s"></i>`).join('')+'</div>'
}

export function startReel(root,item,run,reveal,reduced=false){
  root.toggleAttribute('data-calm',reduced)
  const plan=planReel(item,run.stage,reduced)
  const {first,last,start,stop,duration,hold,easing,entries}=plan
  const ticks=reelTicks(plan)
  const cards=entries.map(entry=>{
    const tint=colors[entry.rarity]
    const name=weaponStats(run,entry).name
    return `<div class="reel-slot" data-stars="${entry.rarity+1}" style="--tint:${tint}">
      <div class="reel-card">
        <div>${star.repeat(entry.rarity+1)}</div>
        <div class="reel-art">${tile(entry.id)}</div>
        <b class="${name.length>11?'long':''}">${name}</b>
        <span class="reel-tier">${rarities[entry.rarity]}</span>
        <span class="drop-chance"><strong>${rarityIndex(entry.id)}</strong></span>
      </div>
    </div>`
  }).join('')
  const sparks=Array.from({length:36},(_,i)=>
    `<i style="--angle:${i*137.5}deg;--reach:${.75+i%7*.13}em"></i>`).join('')
  const trails=Array.from({length:20},(_,i)=>
    `<i style="top:${(i+.5)*5}%;width:${8+i%6*4}%;animation-delay:-${i*.137}s"></i>`).join('')
  root.style.setProperty('--spin-time',duration+'ms')
  root.style.setProperty('--shift',last-stop)
  root.innerHTML=`${particles()}
    <div class="reel-trails" aria-hidden="true">${trails}</div>
    <header>${icon('PackageOpen')} ${run.showcase?'Podgląd losowania':`Skrzynia ${isStarterChest(run.stage)?'minibossa':'bossa'} <b>${run.stage}</b>`}</header>
    <div class="reel-frame" aria-hidden="true">
      <div class="reel-window"><div class="reel-track">${cards}</div></div>
      <div class="reel-target"><i></i><i></i></div>
      <div class="reel-sparks">${sparks}</div>
    </div>
    <button data-action="reveal">Pomiń <kbd>Spacja</kbd>${icon('ChevronsRight')}</button>`
  const track=root.querySelector('.reel-track')
  // Standalone builds embed the atlas as a data URL. Share it once.
  track.style.setProperty('--reel-atlas',`url("${atlasUrl}")`)
  const target=root.querySelector('.reel-target')
  const fx=mountReelEffects(root,reduced)
  // One composited strip. The window lights the centre continuously, so
  // crossing the pointer never triggers a card resize or repaint.
  const keyframe=p=>({transform:`translate3d(${-100*(p+.5)}%,0,0)`})
  const spin=track.animate([keyframe(start),keyframe(stop)],{duration,fill:'both',easing})
  let current=first,locked=false,timer,deadline,lastSpark=0
  let stopAudio=reelAudio(duration,ticks)
  // Keep the stop and reveal on one clock, even when the browser
  // throttles animation frames while compositing the flash.
  function schedule(remaining){
    deadline=performance.now()+remaining
    timer=setTimeout(endPhase,remaining)
  }
  function endPhase(){
    if(document.hidden)return
    if(locked){reveal();return}
    locked=true
    spin.finish()
    schedule(Math.max(0,deadline+hold-performance.now()))
    track.children[last].classList.add('focus')
    root.dataset.stars=item.rarity+1
    root.style.setProperty('--loot',colors[item.rarity])
    root.classList.add('locked')
    fx.lock()
    sfx('lockIn')
  }
  schedule(duration)
  function update(){
    if(document.hidden||locked)return
    const progress=spin.effect.getComputedTiming().progress
    const next=Math.round(start+(stop-start)*progress)
    if(next!==current){
      current=next
      // Give each shower time to travel even during the opening rush.
      if(spin.currentTime-lastSpark>=50){
        fx.tick()
        lastSpark=spin.currentTime
      }
      if(!reduced&&next>=last-4){
        target.animate([{transform:'scaleY(1.08)'},{transform:'scaleY(1)'}],
          {duration:145,easing:'ease-out'})
      }
    }
  }
  let remaining
  return {
    update,reveal,
    cancel(){clearTimeout(timer);spin.cancel();fx.dispose();stopAudio?.()},
    setHidden(hidden){
      fx.pause(hidden)
      root.classList.toggle('paused',hidden)
      if(hidden){
        clearTimeout(timer)
        remaining=Math.max(0,deadline-performance.now())
        stopAudio?.()
        stopAudio=null
        if(!locked)spin.pause()
      }else if(remaining!=null){
        if(!locked){
          spin.currentTime=duration-remaining
          spin.play()
          stopAudio=reelAudio(duration,ticks,duration-remaining)
        }
        schedule(remaining)
        remaining=null
      }
    }
  }
}

// Each crest mirrors one half: fractured red crystal for mythic,
// ivory feathers for divine. Keep the silhouette and active skin clear.
function crest(rarity){
  if(rarity<4)return ''
  const wing=rarity===5?`
    <path d="M25 42 184 68 245 118 380 141 251 158 135 118 140 94Z
      M85 13 209 39 305 114 232 84Z M0 132 212 187 371 169 226 227 144 202Z
      M86 216 185 231 307 216 197 273Z" fill="url(#quill)"/>
    <path d="M25 42 184 68 245 118 167 78Z M0 132 212 187 144 180Z
      M86 216 185 231 130 232Z M73 109 98 133 65 121Z M229 0 249 19 246 34Z" fill="#ffd4cc"/>
    <path d="M140 94 280 140 181 121Z M144 202 225 214 184 217Z" fill="#491343"/>
  `:Array.from({length:5},(_,i)=>
    `<g transform="translate(${i*35} ${i*45}) scale(${1-i*.115} ${1-i*.09})">
        <path d="M0 0 170 63H255L337 147 165 114 94 82 104 73 43 47Z" fill="url(#quill)"/>
        <path d="M0 0 170 63H255L243 70H165ZM94 82 165 100 337 147 165 114Z" fill="#fff" opacity=".82"/>
        <path d="M43 47 190 86 110 75Z" fill="#122144"/>
     </g>`).join('')
  return `<div class="drop-crest" aria-hidden="true">
    <div class="drop-orbit"></div>
    ${rarity>=5?`<svg viewBox="0 0 1000 300" fill="none">
      <defs>
        <linearGradient id="quill" x2="1" y2=".3">
          <stop stop-color="white"/><stop offset=".37" stop-color="var(--loot)"/>
          <stop offset=".65" stop-color="var(--plume)"/><stop offset="1" stop-color="var(--plume)" stop-opacity="0"/>
        </linearGradient>
        <g id="lootWing">${wing}</g>
      </defs>
      <use href="#lootWing"/><use href="#lootWing" transform="translate(1000 0) scale(-1 1)"/>
    </svg>`:''}
  </div>`
}

function comparison(w,currentGun){
  function stat(label,read,value=read){
    const diff=currentGun?Math.round((read(w)-read(currentGun))*10)/10:0
    const change=!currentGun?'':diff===0?'—':(diff>0?'+':'−')+format(Math.abs(diff))
    return `<div><dt>${label}</dt><dd>${value(w)}<span class="${diff===0?'':diff>0?'gain':'loss'}">${change}</span></dd></div>`
  }
  return `${stat('Obrażenia',v=>v.damage*v.pellets,v=>v.pellets>1?v.damage+'×'+v.pellets:v.damage)}
    ${stat('Strzały / s',v=>1/v.interval,v=>format(1/v.interval))}
    ${stat('Magazynek',v=>v.mag)}`
}

function swapChoices(run){
  return `<div class="swap-heading"><span>Ekwipunek 3/3</span> Którą broń wymienić?</div>
    <div class="swap-slots" role="group" aria-label="Wybierz broń do wymiany">
      ${run.inventory.map((item,i)=>{
        const w=weaponStats(run,item)
        return `<button data-action="swap${i}" aria-pressed="false" aria-keyshortcuts="${i+1}"
            style="--tint:${colors[item.rarity]};--slot:${i}">
          <span class="swap-index">${i+1}</span><span class="swap-stars" aria-label="${rarities[item.rarity]}">${star.repeat(item.rarity+1)}</span>
          <span class="reel-art">${w.evolved?evolutionArt(item.id):tile(item.id)}</span>
          <span class="swap-name">${w.name}</span>
        </button>`
      }).join('')}
    </div>`
}

export function chooseSwap(panel,run,item,slot){
  const slots=panel.querySelectorAll('.swap-slots button')
  if(!slots[slot])return
  for(const [i,button] of slots.entries())button.setAttribute('aria-pressed',String(i===slot))
  slots[slot].focus({preventScroll:true})
  const old=weaponStats(run,run.inventory[slot]),next=weaponStats(run,item)
  panel.querySelector('p').innerHTML='Wymiana · <strong>'+old.name+'</strong> → <strong>'+next.name+'</strong>'
  panel.querySelector('dl').innerHTML=comparison(next,old)
  panel.querySelector('[data-action="take"]').disabled=false
  sfx('slotSelect')
}
export function mountSwap(panel){
  panel.querySelector('.swap-slots')?.style.setProperty('--reel-atlas',`url("${atlasUrl}")`)
}

// Keep the confirmation click available for pointer lock. Fly a copy of the
// prize into the live HUD while the new viewmodel is drawing.
export function swapFeedback(origin,item,calm){
  sfx('slotLock')
  if(calm)return
  const hud=document.getElementById('hud')
  const badge=document.createElement('div')
  badge.className='swap-flight reel-art'
  badge.style.setProperty('--loot',colors[item.rarity])
  badge.style.setProperty('--reel-atlas',`url("${atlasUrl}")`)
  badge.innerHTML=tile(item.id)
  hud.append(badge)
  const target=document.getElementById('gun').getBoundingClientRect()
  const center=rect=>`translate(${rect.left+rect.width/2}px,${rect.top+rect.height/2}px) translate(-50%,-50%)`
  badge.animate([
    {transform:center(origin)+' scale(1.35) rotate(-12deg)',opacity:0},
    {transform:center(origin)+' scale(1.12) rotate(-6deg)',opacity:1,offset:.21},
    {transform:center(target)+' scale(.65) rotate(4deg)',opacity:1,offset:.8},
    {transform:center(target)+' scale(.32)',opacity:0}
  ],{duration:570,easing:'cubic-bezier(.27,.65,.45,1)'}).onfinish=()=>badge.remove()
}

export function lootPage(w,item,currentGun,showcase=false,calm=false,run){
  const swap=!showcase&&run&&needsSwap(run,item)
  const stars=Array.from({length:item.rarity+1},(_,i)=>`<i style="--n:${i}">${star}</i>`).join('')
  const shards=Array.from({length:8+item.rarity*5},(_,i)=>`<i style="--angle:${i*137.5}deg;--reach:${25+i%7*4}vmax;animation-delay:${i%5*.03}s"></i>`).join('')
  return `<section class="drop-panel${swap?' swap-panel':''}" ${calm?'data-calm ':''}data-stars="${item.rarity+1}" aria-label="Nowa broń" style="--loot:${colors[item.rarity]}">
    ${particles()}
    <div class="drop-burst" aria-hidden="true">${shards}</div>
    <header>
      <div class="drop-medal"><b>${rarities[item.rarity]}</b>${stars}</div>
      <h2>${w.name}</h2>
      <div class="drop-type">${showcase?'Podgląd · ':''}${w.type}</div>
    </header>
    <div class="drop-view">${crest(item.rarity)}<canvas id="preview"></canvas></div>
    <div class="drop-details">
      <div class="drop-odds">
        <span>Rzadkość <strong>${rarityIndex(item.id)}</strong></span>
      </div>
      ${w.effect?`<div class="weapon-note">${w.effect}</div>`:''}
      ${currentGun?`<p aria-live="polite">${swap?'Wybierz broń, aby porównać statystyki.':'Porównanie z bronią <strong>'+currentGun.name+'</strong>'}</p>`:''}
      <dl>${comparison(w,swap?null:currentGun)}</dl>
      ${swap?swapChoices(run):''}
      <div class="drop-actions">
        ${showcase?`<button data-action="catalog">Panel admina</button>
        <button data-action="showcase">${icon('RotateCw')} Powtórz</button>`:`
        <button data-action="skip">Zostaw <kbd>Q</kbd></button>
        <button data-action="take" ${swap?'disabled':''}>${icon('Rifle')} ${swap?'Wymień':'Wyposaż'} <kbd>E</kbd></button>`}
      </div>
    </div>
  </section>`
}
