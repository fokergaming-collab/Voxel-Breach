import './reward.css'
import {rarities,colors,weaponStats,isStarterChest,chestWeapons} from './progression.js'
import {sfx} from './audio.js'
import {icon} from './ui.js'
import {weaponIcon} from './sprites.js'

const format=n=>String(Math.round(n*10)/10).replace('.',',')
const star='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 1 15.4 8.2 23 9.2 17.5 14.5 18.8 22 12 18.5 5.2 22 6.5 14.5 1 9.2 8.6 8.2Z"/></svg>'

function particles(){
  return '<div class="drop-dust" aria-hidden="true">'+Array.from({length:42},(_,i)=>
    `<i style="left:${(i*38.3)%98+1}%;top:${(i*23.2)%95+3}%;animation-delay:-${i*.23}s"></i>`).join('')+'</div>'
}

export function startReel(root,item,run,preview){
  // The host (or saved game) already assigned this reward. All other
  // entries are for presentation only, including after a resize or skip.
  const pool=chestWeapons(run.stage).filter(w=>w.id!==item.id)
  // Shuffle once, then wrap the shorter arena 5 reel without adjacent repeats.
  for(let i=pool.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[pool[i],pool[j]]=[pool[j],pool[i]]
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const first=4,last=reduced?9:26
  const entries=Array.from({length:last+5},(_,i)=>{
    if(i===last)return item
    const weapon=pool[i%pool.length]
    const r=Math.random()
    return {id:weapon.id,rarity:r<.62?2:r<.91?3:4}
  })
  const cards=entries.map(entry=>{
    const tint=colors[entry.rarity]
    return `<div class="reel-slot" style="--tint:${tint}">
      <div class="reel-card">
        <div>${star.repeat(entry.rarity+1)}</div>
        <div class="reel-art">${weaponIcon(entry.id)}</div>
        <b>${weaponStats(run,entry).name}</b>
        <span>${rarities[entry.rarity]}</span>
      </div>
    </div>`
  }).join('')
  root.innerHTML=`${particles()}
    <header>${icon('PackageOpen')} Skrzynia ${isStarterChest(run.stage)?'minibossa':'bossa'} <b>${run.stage}</b></header>
    <div class="reel-frame" aria-hidden="true">
      <div class="reel-window"><div class="reel-track">${cards}</div></div>
      <div class="reel-target"></div>
    </div>
    <button data-action="reveal">Pomiń <kbd>Spacja</kbd>${icon('ChevronsRight')}</button>`
  const track=root.querySelector('.reel-track'),slots=track.children
  // The track is exactly one slot wide. Percentage motion keeps the pointer
  // centred even when a phone is rotated halfway through the roll.
  let previous=-1,painted=0,render3d=true
  function move(position,paint=true){
    track.style.transform=`translate3d(${-100*(position+.5)}%,0,0)`
    const current=Math.round(position)
    if(current!==previous){
      if(previous>=0){
        slots[previous].classList.remove('focus')
        sfx('tick')
      }
      slots[current].classList.add('focus')
      previous=current
    }
    // At most one GPU readback per frame. The silhouettes keep slow devices
    // playable and let users skip immediately, even while models compile.
    painted=Math.max(painted,current-3)
    if(paint&&render3d&&painted<entries.length&&painted<=current+5){
      const canvas=document.createElement('canvas')
      canvas.width=384
      canvas.height=192
      try{
        preview.thumbnail(canvas,entries[painted],run.mods)
        slots[painted].querySelector('.reel-art').replaceChildren(canvas)
        painted++
      }catch{
        render3d=false
        preview.stop()
      }
    }
  }
  move(first,false)
  sfx('reel')
  const duration=reduced?1700:3700
  let elapsed=0,previousFrame
  return t=>{
    // A throttled tab or an expensive WebGL frame must not skip the spin.
    if(!document.hidden&&previousFrame!=null)elapsed+=Math.min(100,Math.max(0,t-previousFrame))
    previousFrame=t
    const u=Math.min(1,Math.max(0,(elapsed-240)/duration))
    // Reduced motion still shows the draw, one stationary choice at a time.
    move(reduced?first+Math.floor((last-first)*u):last-(last-first)*(1-u)**2.32)
    if(u===1&&!root.classList.contains('locked')){
      root.style.setProperty('--loot',colors[item.rarity])
      root.classList.add('locked')
      sfx('lockIn')
    }
    return elapsed>=240+duration+650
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
