import './reward.css'
import {rarities,colors} from './progression.js'
import {icon} from './ui.js'

const format=n=>String(Math.round(n*10)/10).replace('.',',')
const star='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 1 15.4 8.2 23 9.2 17.5 14.5 18.8 22 12 18.5 5.2 22 6.5 14.5 1 9.2 8.6 8.2Z"/></svg>'

export function lootPage(w,item,currentGun){
  function stat(label,read,value=read){
    const diff=currentGun?Math.round((read(w)-read(currentGun))*10)/10:0
    const change=diff===0?'—':(diff>0?'+':'−')+format(Math.abs(diff))
    return `<div><dt>${label}</dt><dd>${value(w)}<span class="${diff===0?'':diff>0?'gain':'loss'}">${change}</span></dd></div>`
  }
  const stars=star.repeat(item.rarity+1)
  const sparks=Array.from({length:18},(_,i)=>`<i style="left:${(i*38.3)%94+3}%;top:${(i*23.2)%78+13}%;animation-delay:-${i*.23}s"></i>`).join('')
  return `<section class="drop-panel" aria-label="Nowa broń" style="--loot:${colors[item.rarity]}">
    <div class="drop-medal">${stars}<b>${rarities[item.rarity]}</b>${stars}</div>
    <h2>${w.name}</h2>
    <div class="drop-type">${w.type}</div>
    ${w.effect?`<div class="weapon-note">${w.effect}</div>`:''}
    <div class="drop-view"><div aria-hidden="true">${sparks}</div><canvas id="preview"></canvas></div>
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
  </section>`
}
