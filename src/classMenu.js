import {classes,available,selectedClass} from './classes.js'
import {classArt} from './classArt.js'
import {icon,square} from './ui.js'
import {crystals} from './revenge.js'
export const CLASS_PRICE=500
const gem='<svg viewBox="0 0 24 24" width="21" aria-hidden="true"><path fill="#66efff" d="M1 9 6 3H18L23 9 12 22Z"/><path fill="#467fe5" d="M1 9H23L12 22Z"/><path fill="#a0fbff" d="M7 9H17L12 22Z"/><path fill="white" d="M7 9H17L12 3Z"/></svg>'
const lock='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" width="16" aria-hidden="true"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 14v4"/></svg>'
export function classMenu(stats,c,confirm){
  const current=selectedClass(stats),open=available(c,stats),balance=crystals()
  const owned=classes.filter(k=>available(k,stats)).length
  const cost=confirm?'Potwierdź zakup':'Odblokuj za'
  const value=Math.min(c.target,Math.max(0,Number(stats[c.stat])||0))
  return `<section class="panel barracks" style="--tone:${c.color}">
    ${square('back','X','Wróć')}
    <header><h2>Klasy</h2><span>${owned} / 7</span><strong title="Kryształy za zemstę">${gem} ${balance}</strong></header>
    <div class="loadout">
      <nav aria-label="Klasy postaci">${classes.map(k=>`
        <button data-action="pick-${k.id}" aria-pressed="${c===k}" style="--accent:${k.color}">
          ${classArt(k.id)}<span>${k.name}</span>${k===current?icon('ChevronsRight'):stats.newClasses?.includes(k.id)?'<b class="newHero">+</b>':available(k,stats)?'':lock}
        </button>`).join('')}</nav>
      <div class="holo"><canvas id="soldier" aria-label="Obracany model 3D postaci"></canvas><span>${icon('RotateCw')} Przeciągnij, by obrócić</span></div>
      <article>
        <h3>${c.name}</h3>
        <div class="skill"><div>${classArt(c.id)}</div><div>${c.skill}<small><kbd>F</kbd> ${icon('Clock3')} ${c.cd} s</small></div></div>
        <p>${c.effect}</p>
        <div class="passive">${icon('Zap')} ${c.passive} <span>Pasywna</span></div>
        <p>${c.bonus}</p>
        <div class="deploy">
        ${open?`<button class="btn primary" data-action="selectClass">${c===current?'Wybrano':'Wybierz klasę'} ${icon('ChevronsRight')}</button>`:`
          <div class="require">${lock} ${c.goal} <b>${value}/${c.target}</b></div>
          <div class="classTrack"><i style="width:${100*value/c.target}%"></i></div>
          <button class="btn ${balance>=CLASS_PRICE?'primary':''}" data-action="buyClass" ${balance<CLASS_PRICE?'disabled':''}>${cost} ${gem} ${CLASS_PRICE}</button>
          <p>Za każdą zemstę otrzymasz 250 kryształów.</p>`}
        </div>
      </article>
    </div>
  </section>`
}
