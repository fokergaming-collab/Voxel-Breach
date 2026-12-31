import {paintAbility} from './classArt.js'
import {events} from './arenaEvents.js'
import {eventArt} from './eventArt.js'
import {inStreak,wounded} from './classes.js'
import {announceRevenge} from './revenge.js'
import {terrain,radar,paintKey} from './radar.js'
import {displayThreat} from './enemyWarning.js'
import {SLIDE_RECOVERY} from './motion.js'
import {spreadCone} from './accuracy.js'
import {$} from './ui.js'
import {bonus} from './skills.js'
import {colors,rarities,STREAK_WINDOW,streakXP,MAX_STREAK_XP} from './progression.js'
import {startsChapter,isBossLevel,LAST_LEVEL} from './campaign.js'
import {weaponIcon} from './sprites.js'
import {token} from './skillArt.js'
import {EVOLUTIONS,evolutionColor} from './evolutions.js'
import {evolutionArt} from './evolutionArt.js'
const text=(id,v)=>{if($(id).textContent!==String(v))$(id).textContent=v}
const describe=(id,v)=>{
  const el=$(id)
  if(el.getAttribute('aria-label')!==v)el.setAttribute('aria-label',v)
}
const width=(id,ratio)=>$(id).style.transform='scaleX('+Math.min(1,ratio)+')'
const floats=new Set()
export const tactics={
  mortar:'Wybiegnij z czerwonego kręgu',
  charger:'Uskocz w bok przed szarżą',
  sniper:'Zejdź z linii strzału',
  sultan:'Omiń salwę i wybiegnij z kręgu',
  jade:'Unikaj szarży i kałuż jadu',
  furnace:'Przeskakuj fale uderzeniowe',
  admiral:'Schowaj się za osłoną przed salwą',
  frost:'Unikaj szarży i przeskakuj fale',
  ronin:'Uważaj na podwójną szarżę',
  matrix:'Zejdź z linii strzału',
  ra:'Przeskocz falę i unikaj ostrzału',
  spore:'Trzymaj się z dala od jadu',
  abyss:'Wybiegnij z kręgu i przeskocz falę',
}
let side=1
export function damageText(enemy,{amount,critical}){
  const node=document.createElement('div')
  node.className='number'+(critical?' critical':'')
  node.innerHTML='<span>'+Math.round(amount)+'</span>'
  const p=enemy.position.clone()
  p.y+=enemy.aimHeight+.16
  side*=-1
  $('hud').append(node)
  const data={node,p}
  floats.add(data)
  // Project the anchor in display(), animate the digits independently in
  // screen pixels. Alternating arcs keep a sustained burst readable.
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const dx=side*(critical?1.18:1)*(57+Math.random()*42)
  const rise=Math.min(115,innerHeight*.112)*(critical?1.24:1)*(.87+Math.random()*.32)
  const arc=(offset,x,y,scale,tilt,opacity=1)=>({offset,opacity,
    transform:'translate('+dx*x+'px,'+(-rise*y)+'px) scale('+scale+') rotate('+side*tilt+'deg)'})
  const frames=reduced?[
    arc(0,.42,.18,1,0),arc(.55,.42,.18,1,0),arc(1,.42,.18,1,0,0)
  ]:[
    arc(0,.12,0,.52,-11,.28),arc(.10,.39,.33,1.3,-5),
    arc(.23,.58,.66,1.03,1),arc(.43,.79,.93,1.06,5),
    arc(.58,.91,1,1,6,.94),arc(.76,1.05,.96,.91,9,.63),
    arc(1,1.23,.69,.65,13,0)
  ]
  const flight=node.firstElementChild.animate(frames,{duration:critical?1050:840,fill:'both'})
  flight.onfinish=()=>{node.remove();floats.delete(data)}
}
export function message(s){
  const node=document.createElement('div')
  node.textContent=s
  const feed=$('messages')
  if(feed.childElementCount>=(innerHeight<550?2:4))feed.firstChild.remove()
  feed.appendChild(node)
  setTimeout(()=>node.remove(),1800)
}
// Only the front item animates. A hidden HUD (e.g. picking several cards)
// postpones the animation until gameplay resumes, without running a timer.
function rewardToast(kind,color,art,body){
  const toast=document.createElement('div')
  toast.className='reward-toast '+kind
  toast.style.setProperty('--accent',color)
  toast.innerHTML=`<div class="reward-medal">${art}</div>${body}`
  toast.onanimationend=e=>{
    if(e.target===toast&&!e.pseudoElement)toast.remove()
  }
  return toast
}
export function skillToast(gain,balance){
  const feed=$('rewards'),previous=feed.querySelector('.skill-toast')
  const amount=gain+Number(previous?.dataset.amount||0)
  const toast=rewardToast('skill-toast','#ffbd32',token,
    `<strong>+${amount}</strong><div>Pkt umiejętności<span>Do wydania · ${balance} pkt</span></div>`)
  toast.dataset.amount=amount
  if(previous)previous.replaceWith(toast)
  else feed.append(toast)
}
export function evolutionToast(id){
  $('rewards').append(rewardToast('evolution-toast',evolutionColor(id),evolutionArt(id),
    `<div><span>Ewolucja broni</span>${EVOLUTIONS[id].name}</div>`))
}
function pop(el,keyframes,ms){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
  for(const a of el.getAnimations())a.cancel()
  el.animate(keyframes,{duration:ms,easing:'ease-out'})
}
export function gainHealth(amount){
  const label=document.createElement('span')
  label.className='healed'
  label.textContent='+'+amount+' PZ'
  $('status').append(label)
  pop(label,[{opacity:0,transform:'translateY(12px)'},{opacity:1,offset:.12},
    {opacity:1,offset:.68},{opacity:0,transform:'translateY(-28px)'}],935)
  pop($('status'),[{filter:'drop-shadow(0 0 16px #2aff7b)'},{filter:'var(--drop)'}],600)
  setTimeout(()=>label.remove(),930)
}
export function gainXP(amount){
  const node=$('gain')
  text('gain','+'+amount)
  pop(node,[{opacity:1,transform:'translateY(-8px) scale(1.35)'},{opacity:1,offset:.55},{opacity:0,transform:'translateY(12px)'}],740)
  pop($('badge'),[{transform:'rotate(-10deg) scale(1.22)'},{transform:'rotate(6deg) scale(.96)'},{transform:'none'}],340)
  pop($('objective'),[{color:'#ff7665',transform:'scale(1.3)'},{color:'#fff',transform:'none'}],280)
}
export function pulse(kill,crit){
  const m=$('marker')
  m.style.color=kill?'#ff4924':crit?'#ffde28':'#fff'
  for(const a of m.getAnimations())a.cancel()
  m.classList.toggle('burst',kill||crit)
  m.animate([{opacity:1,transform:'rotate(45deg) scale(1.55)'},{opacity:1,transform:'rotate(45deg) scale(.9)',offset:.38},{opacity:0,transform:'rotate(45deg) scale(1.13)'}],{duration:kill?290:185})
}
export function prepareStage(g){
  $('streak').hidden=true
  const badge=$('eventBadge'),event=events[g.arenaEvent]
  badge.hidden=!event
  $('meteorAlarm').hidden=true
  if(event){
    badge.style.setProperty('--event',event.color)
    badge.innerHTML=eventArt(g.arenaEvent)+'<b>'+event.name+'</b><em id="eventInfo"></em>'
    describe('eventBadge',event.name+'. '+event.tip)
  }
  for(const el of $('status').querySelectorAll('.healed'))el.remove()
  $('messages').replaceChildren()
  $('rewards').replaceChildren()
  for(const {node} of floats)node.remove()
  floats.clear()
  const stage=g.run.stage
  text('stage',String(stage).padStart(2,'0'))
  $('stageLine').setAttribute('aria-label','Poziom gry '+stage+' · '+g.arena.name)
  terrain(g)
  paintKey($('radarKey'),g.arena)
  for(const a of $('gain').getAnimations())a.cancel()
  for(const a of $('intro').getAnimations())a.cancel()
  $('intro').replaceChildren()
  $('hud').style.opacity=1
}
export function stageIntro(g){
  if(g.arenaEvent)return
  const stage=g.run.stage
  if(startsChapter(stage)||g.boss?.boss)return
  if(g.boss?.revenge)return announceRevenge(g.boss.revenge)
  const intro=$('intro')
  intro.innerHTML='<b>Poziom '+stage+'</b>'+(g.boss?.cfg.hint||tactics[g.boss?.kind]||g.arena.mapDetails.name)
  intro.animate([{opacity:0,transform:'translate(-50%,10px)'},{opacity:1,offset:.12},{opacity:1,offset:.68},{opacity:0,transform:'translate(-50%,-6px)'}],g.boss?2600:1500)
}
export function display(g,input){
  const {run:r,gun:w,item,boss,injury,opening}=g
  if(g.arenaEvent){
    const timer=g.arenaEvent==='invasion'
    const info=timer?g.enemies.secondsLeft+' s':g.arenaEvent==='blood'?'×2 EXP':g.arenaEvent==='gold'?'+5 ♦':''
    text('eventInfo',g.clear?'✓':info)
    $('eventBadge').classList.toggle('urgent',timer&&!g.clear&&g.enemies.secondsLeft<=10)
  }
  if(g.shower)$('meteorAlarm').hidden=!g.meteorDanger
  $('power').hidden=input.touch
  paintAbility(r,input.touch,g.clear)
  $('hud').style.opacity=opening?0:1
  $('touch').style.visibility=opening?'hidden':''
  $('danger').style.opacity=injury*1.6+(r.hp/r.maxHp<.25?.18:0)
  $('damageDir').style.opacity=injury*2
  if(injury)$('damageDir').style.transform='rotate('+(g.direction+g.yaw)+'rad)'
  $('boss').hidden=!boss||boss.hp<=0
  if(!$('boss').hidden){
    $('boss').classList.toggle('elite',!!boss.elite)
    const label=$('boss').querySelector('span'),name=(boss.elite?'Elita · ':'Boss · ')+boss.name
    if(label.textContent!==name)label.textContent=name
    $('boss').querySelector('i').style.transform='scaleX('+boss.hp/boss.maxHp+')'
  }
  if($('hp').textContent!==String(r.hp)){
    text('hp',r.hp)
    if(injury)pop($('status'),[{transform:'scale(1.14) rotate(-4deg)'},{transform:'none'}],230)
  }
  $('status').classList.toggle('wounded',wounded(r))
  $('status').classList.toggle('guarded',wounded(r)&&!!bonus(r,'guard'))
  $('life').style.clipPath='inset('+((1-r.hp/r.maxHp)*74+12)+'% 0 0)'
  describe('status','Zdrowie '+r.hp+' z '+r.maxHp+(wounded(r)&&bonus(r,'guard')?' · Ostatni bastion −'+bonus(r,'guard')+'% obrażeń':''))
  text('level',r.level)
  $('badge').classList.toggle('pending',r.pending>0)
  describe('badge','Poziom postaci '+r.level+(r.pending?' · Ulepszenie po walce':''))
  text('xp',r.xp+' / '+r.goal+' EXP')
  const unlimited=g.arenaEvent==='ammo'
  const ammo=unlimited?'∞':item.ammo
  if($('ammo').textContent!==String(ammo)){
    text('ammo',ammo)
    pop($('ammo'),[{transform:'translateY(-.05em) scale(1.1)'},{transform:'none'}],115)
  }
  text('mag',unlimited?'':'/ '+w.mag)
  const gun=$('gun')
  gun.classList.toggle('multiple',r.inventory.length>1)
  if(gun.dataset.id!==item.id||gun.dataset.rarity!==String(item.rarity)||gun.classList.contains('evolved')!==!!w.evolved){
    gun.dataset.id=item.id
    gun.dataset.rarity=item.rarity
    gun.classList.toggle('evolved',!!w.evolved)
    gun.setAttribute('aria-label',w.name+' · '+rarities[item.rarity])
    const paint=item.rarity?colors[item.rarity]:'#'+w.color.toString(16).padStart(6,'0')
    gun.style.setProperty('--paint',w.evolved?evolutionColor(item.id):paint)
    const graphic=w.evolved?evolutionArt(item.id)+'<span>'+EVOLUTIONS[item.id].name+'</span>':weaponIcon(item.id)
    gun.innerHTML=graphic+'<b class="gun-tier">'+'★'.repeat(item.rarity+1)+'</b>'
    pop(gun,[{transform:'translateX(.5em) rotate(-14deg)',opacity:0},{transform:'none',opacity:1}],220)
  }
  $('weapon').classList.toggle('low',item.ammo<=w.mag*.25)
  width('exp',r.xp/r.goal)
  $('reload').hidden=!g.reloading
  if(g.reloading)$('reload').querySelector('i').style.transform='scaleX('+(1-g.reloading/w.reload)+')'
  // Keep the user's centre dot. Project the angular drift into screen pixels,
  // limiting the resting offset so even a scoped shotgun can show movement.
  const {radius,drift}=spreadCone(g)
  const focal=innerHeight/(2*Math.tan(g.camera.fov*Math.PI/360))
  const restGap=Math.max(2-g.prefs.crossGap,(radius-w.spread/r.precision)*focal)
  const offset=Math.min(20,restGap+drift*focal)
  $('reticle').style.setProperty('--drift',offset.toFixed(2)+'px')
  $('reticle').style.opacity=Math.max(0,1-g.aim*1.6)
  $('optic').style.opacity=Math.min(1,Math.max(0,(g.aim-.2)*1.6))
  const {cd,slide}=g.motion
  const rest=1-cd/(SLIDE_RECOVERY*r.slideRecovery)
  $('mobility').style.setProperty('--ready',rest*360+'deg')
  $('mobility').classList.toggle('cooling',cd>0)
  $('slide').classList.toggle('cooling',cd>0)
  $('knife').classList.toggle('cooling',g.knifeCooldown>0)
  text('slideState',slide>0?'Wślizg':cd>0?(Math.ceil(cd*10)/10).toFixed(1)+' s':'')
  const remain=g.arenaEvent==='invasion'?g.enemies.list.length:g.enemies.remaining
  const chest=g.drop&&!g.nearExit
  $('threats').hidden=g.clear
  text('objective',remain)
  describe('threats','Pozostali wrogowie '+remain)
  const streak=$('streak'),wasHidden=streak.hidden
  streak.hidden=!inStreak(r)
  if(!streak.hidden){
    const label=streak.querySelector('span')
    const power=bonus(r,'momentum'),boost=power?' +'+power+'%':''
    const count='×'+r.streak+boost
    if(wasHidden||label.textContent!==count){
      const xp=streakXP(r.streak)
      label.textContent='×'+r.streak
      if(boost){
        const damage=document.createElement('em')
        damage.textContent=boost
        label.append(damage)
      }
      text('streakXP','+'+xp+'% EXP')
      streak.dataset.tier=xp===MAX_STREAK_XP?'max':xp>=6?'hot':'warm'
      describe('streak',(g.coop?'Seria drużyny':'Seria eliminacji')+' '+r.streak+', +'+xp+'% EXP'+(boost?','+boost+' obrażeń broni':''))
      pop(streak,[{transform:'scale(.84)'},{transform:'scale(1.09)',offset:.37},{transform:'scale(1)'}],240)
      pop(streak.querySelector('svg'),[{transform:'rotate(-9deg)'},{transform:'scale(1.08) rotate(8deg)',offset:.38},{transform:'none'}],310)
    }
    streak.classList.toggle('held',g.clear)
    streak.querySelector('i').style.transform='scaleX('+Math.min(1,(r.streakUntil-r.elapsed)/(r.streakSpan||STREAK_WINDOW))+')'
  }
  $('use').hidden=!g.nearby
  let hint=''
  if(g.choosingSoon)hint='Arena oczyszczona'
  else if(g.clear){
    const d=Math.round(Math.hypot(g.target.x-g.pos.x,g.target.z-g.pos.z))
    const exit=r.stage===LAST_LEVEL?'Ukończ grę':isBossLevel(r.stage)?'Następny etap':'Następny poziom'
    hint=g.nearby?'[E] '+(chest?'Otwórz skrzynię':exit):(chest?'Skrzynia':'Portal')+' • '+d+' m'
  }else if(g.lockedChest&&Math.hypot(g.arena.chest.x-g.pos.x,g.arena.chest.z-g.pos.z)<3.15){
    hint='Pokonaj wrogów, aby otworzyć skrzynię'
  }else if(!input.touch&&r.stage===1&&g.time<6&&!r.kills&&!g.moving&&!g.aim&&!g.slash){
    hint=g.time<3?'WASD   Ruch     LPM   Strzał     PPM   Celuj':'Spacja   Skok     X   Kucnij     C   Wślizg     V   Nóż     R   Przeładuj'
  }
  if(g.coop&&g.clear&&!g.choosingSoon&&!chest){
    if(g.coop.guest){
      $('use').hidden=!g.drop||!g.nearExit
      hint=g.drop?'[E] Pomiń swoją skrzynię':'Gospodarz prowadzi do portalu'
    }else if(g.coop.choosing){
      hint='Wybierają nagrody • '+g.coop.choosing
    }
  }
  text('prompt',hint)
  const guide=$('prompt')
  const navigate=g.clear&&!g.choosingSoon&&!g.nearby&&!opening&&
    (chest||(!g.coop?.guest&&!g.coop?.choosing))
  guide.classList.toggle('navigate',navigate)
  if(navigate){
    const angle=Math.atan2(g.target.x-g.pos.x,g.pos.z-g.target.z)+g.yaw
    guide.style.setProperty('--bearing',angle+'rad')
    guide.style.setProperty('--pointer',chest?'#ffc348':'#69f9ff')
  }
  displayThreat(g)
  const meds=radar(g)
  text('medCount',meds)
  const key=$('radarKey'),goal=g.drop||g.lockedChest?'chest':g.clear?'portal':'terrain'
  if(key.dataset.goal!==goal)key.dataset.goal=goal
  key.classList.toggle('available',meds>0)
  if(floats.size){
    g.camera.updateMatrixWorld()
    for(const {node,p} of floats){
      const v=g.point.copy(p).project(g.camera)
      node.hidden=v.z>1||v.z<0
      node.style.left=(50+50*v.x)+'%'
      node.style.top=Math.max(node.classList.contains('critical')?26:20,50-50*v.y)+'%'
    }
  }
}
