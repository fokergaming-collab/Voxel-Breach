import './skillTree.css'
import {branches,bySkill,skillProfile,unlocked,cost,buySkill} from './skills.js'
import {skillArt,token} from './skillArt.js'
import {square,icon} from './ui.js'
import {sfx} from './audio.js'

const dots=(max,n)=>'<span class="rank-dots">'+Array.from({length:max},(_,i)=>'<i'+(i<n?' class="lit"':'')+'></i>').join('')+'</span>'
const pos=i=>i===0?[7,50]:i===9?[92,50]:[24+((i-1)%4)*16,i<5?26:74]
function track({nodes,name,color},ranks){
  const paths=nodes.flatMap(node=>node.parents.map(id=>{
    const [x,y]=pos(bySkill.get(id).i),[u,v]=pos(node.i)
    const line=y===v?'':`H${x+6}L${u-6} ${v}`
    return `<path class="${ranks[id]?'live':''}" d="M${x} ${y}${line}H${u}" />`
  })).join('')
  const tiles=nodes.map(node=>{
    const {id,title,i,max}=node,[x,y]=pos(i)
    const n=ranks[id]||0,open=unlocked(node,ranks)
    return `<button data-node="${id}" class="talent ${i===9?'ultimate':i===0?'base':''} ${n?'owned':open?'available':'locked'}"
      style="left:${x}%;top:${y}%" title="${title} · ${n}/${max}" aria-label="${title}, ${n} z ${max}${open?'':', zablokowane'}">
      <span class="art">${skillArt(id)}</span>${dots(max,n)}
    </button>`
  }).join('')
  return `<div class="track" style="--tint:${color}">
    <div class="branch"><span class="art">${skillArt(nodes[0].id)}</span><div>${name}
    <span>${nodes.filter(n=>ranks[n.id]).length} / 10</span></div></div>
    <div class="paths"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${paths}</svg>${tiles}</div>
  </div>`
}
function info(node,{ranks,points}){
  const {id,title,description,step,max,unit,branch,parents}=node
  const n=ranks[id]||0,price=cost(node,n),open=unlocked(node,ranks)
  const value=i=>(i?step>0?'+':'−':'')+Math.abs(i*step)+unit
  const need=parents.filter(k=>!ranks[k]).map(k=>bySkill.get(k).title)
  return `<div class="inspect" style="--tint:${branches[branch].color}">
    <div class="hero-art"><span class="art">${skillArt(id)}</span><i></i><i></i><i></i><i></i></div>
    <div class="inspect-title"><small>${branches[branch].name}${max===1?' · Finał':''}</small>
      <h3>${title}</h3><div class="rank">${dots(max,n)} ${n}/${max}</div></div>
    <div class="effect">${n===max?'':value(n)+icon('MoveRight')}<strong>${value(Math.min(n+1,max))}</strong></div>
    <p>${description}</p>
    <div class="invest">${open?'':`<span>Wymaga · ${need.join(' + ')}</span>`}
      <button class="btn primary" data-buy ${!open||n===max||price>points?'disabled':''}>
      ${n===max?'Maks. poziom':!open?'Zablokowano':(n?'Ulepsz':'Odblokuj')+'<b>'+token+price+' pkt</b>'}</button>
    </div>
  </div>`
}
export function skillPage(){
  return `<section class="skill-page" aria-label="Umiejętności">
    <header><h2>Umiejętności</h2><div class="skill-bank">${token}<b></b> pkt</div>${square('back','X','Wróć')}</header>
    <div class="tracks"></div>
    <aside aria-live="polite"></aside>
    <div class="point-guide"><span></span><i><b></b></i><span>+2 pkt za bossa</span></div>
  </section>`
}
export function mountSkills(stats,save,notice){
  const root=document.querySelector('.skill-page')
  const board=root.querySelector('.tracks'),aside=root.querySelector('aside')
  let selected=bySkill.get('luck')
  function inspect(){
    for(const tile of board.querySelectorAll('[data-node]'))tile.setAttribute('aria-pressed',String(tile.dataset.node===selected.id))
    aside.innerHTML=info(selected,skillProfile(stats))
  }
  function refresh(){
    const profile=skillProfile(stats)
    root.querySelector('.skill-bank b').textContent=profile.points
    root.querySelector('.point-guide span').textContent='Eliminacje · '+(stats.kills%12)+' / 12  (+1 pkt)'
    root.querySelector('.point-guide b').style.width=100*(stats.kills%12)/12+'%'
    board.innerHTML=branches.map(b=>track(b,profile.ranks)).join('')
    inspect()
  }
  refresh()
  board.onclick=e=>{
    const tile=e.target.closest('[data-node]')
    if(!tile)return
    selected=bySkill.get(tile.dataset.node)
    inspect()
    sfx('click')
  }
  aside.onclick=e=>{
    const buy=e.target.closest('[data-buy]')
    if(!buy||buy.disabled)return
    const old=stats.skills
    if(!buySkill(stats,selected.id))return
    if(!save()){
      stats.skills=old
      return notice('Nie udało się zapisać zakupu.')
    }
    const rank=stats.skills[selected.id]
    sfx('skill',rank)
    refresh()
    const tile=board.querySelector('[aria-pressed=true]')
    tile.classList.add('powered')
    aside.querySelector('.inspect').classList.add('powered')
    if(!e.detail){
      const next=aside.querySelector('[data-buy]')
      ;(next.disabled?tile:next).focus({preventScroll:true})
    }
  }
}
