import './reward.css'
import {rarities,colors,weaponStats,isStarterChest} from './progression.js'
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
  if(!atlas.naturalWidth||i==null)return weaponIcon(id)
  return `<i style="background-size:600% ${rows*100}%;background-position:${i%6*20}% ${Math.floor(i/6)*100/(rows-1)}%"></i>`
}

const format=n=>String(Math.round(n*10)/10).replace('.',',')
const star='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 1 15.4 8.2 23 9.2 17.5 14.5 18.8 22 12 18.5 5.2 22 6.5 14.5 1 9.2 8.6 8.2Z"/></svg>'

function particles(){
  return '<div class="drop-dust" aria-hidden="true">'+Array.from({length:42},(_,i)=>
    `<i style="left:${(i*38.3)%98+1}%;top:${(i*23.2)%95+3}%;animation-delay:-${i*.23}s"></i>`).join('')+'</div>'
}

export function startReel(root,item,run,reveal,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches){
  const plan=planReel(item,run.stage,reduced)
  const {first,last,start,stop,duration,hold,easing,entries}=plan
  const ticks=reelTicks(plan)
  const cards=entries.map(entry=>{
    const tint=colors[entry.rarity]
    return `<div class="reel-slot" style="--tint:${tint}">
      <div class="reel-card">
        <div>${star.repeat(entry.rarity+1)}</div>
        <div class="reel-art">${tile(entry.id)}</div>
        <b>${weaponStats(run,entry).name}</b>
        <span>${rarities[entry.rarity]}</span>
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
    <header>${icon('PackageOpen')} Skrzynia ${isStarterChest(run.stage)?'minibossa':'bossa'} <b>${run.stage}</b></header>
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
    update,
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

export function lootPage(w,item,currentGun){
  function stat(label,read,value=read){
    const diff=currentGun?Math.round((read(w)-read(currentGun))*10)/10:0
    const change=diff===0?'—':(diff>0?'+':'−')+format(Math.abs(diff))
    return `<div><dt>${label}</dt><dd>${value(w)}<span class="${diff===0?'':diff>0?'gain':'loss'}">${change}</span></dd></div>`
  }
  const stars=star.repeat(item.rarity+1)
  const shards=Array.from({length:32},(_,i)=>`<i style="--angle:${i*137.5}deg;--reach:${25+i%7*4}vmax;animation-delay:${i%5*.03}s"></i>`).join('')
  return `<section class="drop-panel" aria-label="Nowa broń" style="--loot:${colors[item.rarity]}">
    ${particles()}
    <div class="drop-burst" aria-hidden="true">${shards}</div>
    <header>
      <div class="drop-medal">${stars}<b>${rarities[item.rarity]}</b>${stars}</div>
      <h2>${w.name}</h2>
      <div class="drop-type">${w.type}</div>
    </header>
    <div class="drop-view"><canvas id="preview"></canvas></div>
    <div class="drop-details">
      ${w.effect?`<div class="weapon-note">${w.effect}</div>`:''}
      ${currentGun?`<p>Porównanie z bronią <strong>${currentGun.name}</strong></p>`:''}
      <dl>
        ${stat('Obrażenia',v=>v.damage*v.pellets,v=>v.pellets>1?v.damage+'×'+v.pellets:v.damage)}
        ${stat('Strzały / s',v=>1/v.interval,v=>format(1/v.interval))}
        ${stat('Magazynek',v=>v.mag)}
      </dl>
      <div class="drop-actions">
        <button data-action="skip">Zostaw <kbd>Q</kbd></button>
        <button data-action="take">${icon('Rifle')} Wyposaż <kbd>E</kbd></button>
      </div>
    </div>
  </section>`
}
