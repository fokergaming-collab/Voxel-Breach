import './reward.css'
import {rarities,colors,weaponStats,isStarterChest} from './progression.js'
import {sfx} from './audio.js'
import {icon} from './ui.js'
import {weaponIcon} from './sprites.js'
import {WEAPONS} from './arsenal.js'
import {planReel} from './reel.js'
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
  return `<i style="background-image:url('${atlasUrl}');background-size:600% ${rows*100}%;background-position:${i%6*20}% ${Math.floor(i/6)*100/(rows-1)}%"></i>`
}

const format=n=>String(Math.round(n*10)/10).replace('.',',')
const star='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 1 15.4 8.2 23 9.2 17.5 14.5 18.8 22 12 18.5 5.2 22 6.5 14.5 1 9.2 8.6 8.2Z"/></svg>'

function particles(){
  return '<div class="drop-dust" aria-hidden="true">'+Array.from({length:42},(_,i)=>
    `<i style="left:${(i*38.3)%98+1}%;top:${(i*23.2)%95+3}%;animation-delay:-${i*.23}s"></i>`).join('')+'</div>'
}

export function startReel(root,item,run){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const {first,last,start,stop,duration,entries}=planReel(item,run.stage,reduced)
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
  const sparks=Array.from({length:24},(_,i)=>
    `<i style="--angle:${i*137.5}deg;--reach:${.66+i%7*.067}em"></i>`).join('')
  root.innerHTML=`${particles()}
    <header>${icon('PackageOpen')} Skrzynia ${isStarterChest(run.stage)?'minibossa':'bossa'} <b>${run.stage}</b></header>
    <div class="reel-frame" aria-hidden="true">
      <div class="reel-window"><div class="reel-track">${cards}</div></div>
      <div class="reel-target"><i></i><i></i></div>
      <div class="reel-sparks">${sparks}</div>
    </div>
    <button data-action="reveal">Pomiń <kbd>Spacja</kbd>${icon('ChevronsRight')}</button>`
  const track=root.querySelector('.reel-track'),slots=track.children
  const target=root.querySelector('.reel-target')
  root.style.setProperty('--shift',last-stop)
  // The track is one slot wide. Percentage keyframes survive rotation and zoom.
  // Read eased progress from the compositor so pointer, sound and card agree.
  const keyframe=p=>({transform:`translate3d(${-100*(p+.5)}%,0,0)`})
  const spin=track.animate([keyframe(start),keyframe(stop)],{
    delay:reduced?0:180,duration,fill:'both',
    easing:reduced?`steps(${last-first},end)`:'cubic-bezier(.23,.72,.55,1)'
  })
  let current=first,lockedAt=null
  slots[first].classList.add('focus')
  sfx('reel')
  function update(t){
    if(document.hidden)return false
    if(lockedAt!==null)return t-lockedAt>=(reduced?440:780)
    const progress=spin.effect.getComputedTiming().progress
    const next=Math.round(start+(stop-start)*progress)
    if(next!==current){
      slots[current].classList.remove('focus')
      slots[next].classList.add('focus')
      current=next
      const click=sfx('tick')
      if(click)click.playbackRate.value=.83+.43*(current-first)/(last-first)
      if(!reduced){
        // A short mechanical recoil, more pronounced as the ticks spread out.
        const lift=next>=last-3?.11:.055
        target.animate([{transform:'scaleY(1)'},{transform:`scaleY(${1+lift})`},{transform:'scaleY(1)'}],
          {duration:next>=last-3?165:50,easing:'ease-out'})
      }
    }
    if(progress===1){
      lockedAt=t
      root.style.setProperty('--loot',colors[item.rarity])
      root.classList.add('locked')
      sfx('lockIn')
    }
    return false
  }
  return {
    update,
    cancel(){spin.cancel()},
    setHidden(hidden){
      if(lockedAt===null&&spin.playState!=='finished'){
        if(hidden)spin.pause()
        else spin.play()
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
