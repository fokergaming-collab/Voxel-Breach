import './mastery.css'
import {arsenalById} from './arsenal.js'
import {mastery,equipSkin,onMastery,challenges,challengeProgress,challengeXP,finishes} from './mastery.js'

const badge='<svg viewBox="0 0 36 40" aria-hidden="true"><path fill="#723c1a" d="M1 4h34v23l-17 12L1 27z"/><path fill="#ffb237" d="M2 1h32v24L18 36 2 25z"/><path fill="#322539" d="M5 5h26v18l-13 9-13-9z"/><path fill="#ffdb67" d="m18 7 3.2 6.1 6.8 1.1-4.9 5 1.1 6.7-6.2-3.1-6.2 3.1 1.1-6.7-4.9-5 6.8-1.1z"/></svg>'
const lock='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.6 7V5a3.4 3.4 0 1 1 6.8 0v2" stroke="white" fill="none" stroke-width="2"/><rect x="2" y="6" width="12" height="9" rx="2" fill="white"/><path stroke="#151b2d" stroke-width="2" d="M8 9v3"/></svg>'

onMastery(({weapon,level,unlock,won,gain})=>{
  const hud=document.getElementById('hud')
  if(!hud)return
  hud.querySelector('.mastery-toast')?.remove()
  const toast=document.createElement('div')
  toast.className='mastery-toast'
  toast.setAttribute('role','status')
  const subtitle=won.length?won.join(' + ')+' · +'+gain+' XP':'Mistrzostwo broni'
  toast.innerHTML=badge+'<span>'+subtitle+'<b>'+arsenalById.get(weapon).name+' · poz. '+level+'</b>'+
    (unlock?'<em>Nowa skórka · '+unlock+'</em>':'')+'</span>'
  if(matchMedia('(pointer:coarse)').matches){
    // Queue promotions with other loot instead of covering the fire button.
    toast.onanimationend=e=>{if(e.target===toast)toast.remove()}
    hud.querySelector('#rewards').append(toast)
  }else{
    hud.append(toast)
    setTimeout(()=>toast.remove(),3100)
  }
})

function challengeList(id,{unlocked,pending}){
  const ordered=challenges.filter(c=>!c.id||(unlocked.includes(c.id)&&!pending.includes(c.id)))
    .sort((a,b)=>Number(b.id===id)-Number(a.id===id))
  const hint=ordered.length<challenges.length?
    '<li class="more-tasks">'+lock+'Odkrywaj broń w skrzyniach, aby odsłonić kolejne wyzwania.</li>':''
  return ordered.map(c=>{
    const value=challengeProgress(c)
    const done=value===c.target
    return `<li class="${done?'done':''}">
      <div><b>${c.name}</b> <span>${done?'✓ ':''}${value}/${c.target}</span></div>
      ${c.text}
    </li>`
  }).join('')+hint
}

export function mountMastery(id,preview,collection){
  const panel=document.querySelector('.armory')
  const bench=document.createElement('article')
  bench.className='gun-bench'
  bench.append(...panel.querySelectorAll('.spin,small,h3,.weapon-note,.fittings,.numbers,#evolutionPreview'))
  const area=document.createElement('aside')
  area.className='mastery'
  panel.querySelector('.catalog-tools').before(bench,area)
  const {level,earned,needed,skin}=mastery(id)
  const max=level===30
  area.innerHTML=`
    <div class="mastery-head" title="Eliminacja +10 XP · Elita +30 XP · Boss +100 XP">${badge}
      <div><div>Mistrzostwo <strong>poz. ${level}</strong>
      <span>${max?'MAX':earned+' / '+needed+' XP'}</span></div>
      <div class="mastery-track"><i style="width:${max?100:100*earned/needed}%"></i></div></div>
    </div>
    <div class="finishes" role="group" aria-label="Skórki broni">${finishes.map((name,i)=>{
      const locked=i*5>level
      const title=name+(locked?' · od poziomu '+i*5:'')
      return `<button data-finish="${i}" title="${title}" aria-label="${title}" aria-pressed="${i===skin}">
        <i>${locked?lock:''}</i>${i?i*5:'—'}</button>`
    }).join('')}</div>
    <div class="finish-select" aria-live="polite"><b></b><button></button></div>
    <div class="mastery-heading">Wyzwania <span>+ ${challengeXP} XP za każde</span></div>
    <ul>${challengeList(id,collection)}</ul>
  `
  const use=area.querySelector('.finish-select button')
  const title=area.querySelector('.finish-select b')
  const controls=area.querySelectorAll('[data-finish]')
  let selected=skin,equipped=skin
  function select(index){
    selected=index
    bench.dataset.finish=index
    for(const [i,el] of controls.entries()){
      el.setAttribute('aria-pressed',String(i===index))
      el.classList.toggle('equipped',i===equipped)
    }
    const locked=index*5>level
    title.textContent=finishes[index]
    use.disabled=locked||index===equipped
    use.textContent=locked?'Od poz. '+index*5:index===equipped?'✓ Założona':'Załóż'
  }
  select(skin)
  for(const [i,el] of controls.entries())el.onclick=()=>{
    select(i)
    preview(i)
  }
  use.onclick=()=>{
    if(!equipSkin(id,selected))return
    equipped=selected
    select(selected)
  }
  const tasks=area.querySelector('ul')
  return ()=>{
    const updated=challengeList(id,collection)
    if(tasks.innerHTML!==updated)tasks.innerHTML=updated
  }
}
