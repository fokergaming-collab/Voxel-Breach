import './style.css'
import './hud.css'
import './clay.css'
import {MouseLook,movement} from './motion.js'
import {defaults,configPage,paintSight} from './settings.js'
import {lootPage} from './reward.js'
import {Game} from './game.js'
import {WEAPONS} from './weapons.js'
import {deal,equipDrop,weaponStats} from './progression.js'
import {previewer} from './objects.js'
import {sfx,unlockSound,mix,stopScore,playScore} from './audio.js'
import { $,initUI,tools,btn,panel,controlsPage,scorePage,armoryPage,cardsPage,pausePage,endPage } from './ui.js'

function read(key,defaults){
  try{return {...defaults,...JSON.parse(localStorage.getItem('vb1.'+key))}}catch{return defaults}
}
function persist(key,obj){
  try{localStorage.setItem('vb1.'+key,JSON.stringify(obj))}catch{}
}
const stats=read('stats',{runs:0,best:0,lvl:0,bosses:0,kills:0,unlocked:['pistol']})
const prefs=read('settings',defaults)
let scope=false
const mouse=new MouseLook()
const cancelFire=()=>{input.tap=input.fire=false}
const trigger=()=>{
  if(game.reloading||game.opening||game.transition||game.slash||game.item.ammo<=0)return
  input.tap=input.fire=true
}
const save=()=>persist('stats',stats)
const savePrefs=()=>{
  mix(prefs.volume/100,prefs.muted)
  tools(prefs.muted)
  persist('settings',prefs)
}
const input={keys:new Set(),tap:false,fire:false,aim:false,x:0,z:0,touch:matchMedia('(pointer:coarse)').matches}
const reset=()=>{
  input.keys.clear()
  mouse.reset()
  cancelFire()
  input.jump=input.slide=input.aim=false
  input.x=input.z=0
  $('stick').firstChild.style.transform=''
}
let game,state='home',returnPage='home',index=0,cards,locked=false,timer,frame=0
let cardPress=null, cardsReadyAt=0
const auditionTimers=[]
function stopAudition(){
  for(const id of auditionTimers)clearTimeout(id)
  auditionTimers.length=0
}
const preview=previewer()
initUI(prefs.muted)
paintSight(prefs)
savePrefs()
function notice(s){
  $('notice').textContent=s
  clearTimeout(timer)
  timer=setTimeout(()=>$('notice').textContent='',2900)
}
function show(next,html=''){
  stopAudition()
  preview.stop()
  reset()
  state=next
  const playing=next==='playing'
  if(!playing)stopScore()
  else playScore(game?.transition||game?.stinger)
  $('menu').hidden=next!=='home'
  $('cover').hidden=next!=='home'&&returnPage!=='home'
  $('screen').hidden=!html
  $('screen').innerHTML=html
  $('screen').scrollTop=0
  $('hud').hidden=!playing
  $('touch').hidden=!playing||!input.touch
  $('touch').style.visibility=game?.transition||game?.opening?'hidden':''
  document.body.style.cursor=playing&&!input.touch?'none':''
  if(!playing&&document.pointerLockElement)document.exitPointerLock()
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur()
}
async function lock(){
  if(input.touch||document.pointerLockElement||state!=='playing')return
  try{await $('world').requestPointerLock({unadjustedMovement:true})}
  catch{
    if(state!=='playing')return
    try{await $('world').requestPointerLock()}
    catch{notice('Kliknij w grę, aby przejąć kursor.')}
  }
}
function resume(){
  returnPage='pause'
  show('playing')
  lock()
}
function pause(){
  show('pause',pausePage(game.run,game.arena.name))
}
function back(){
  if(returnPage==='pause')pause()
  else show('home')
}
function home(){
  game?.cleanup()
  returnPage='home'
  show('home')
}
function level(){
  const r=game.run
  cards=deal(r)
  sfx('level')
  show('cards',cardsPage(r,cards))
  cardPress=null
  cardsReadyAt=performance.now()+240
}
function loot(){
  const item=game.drop
  sfx('reward',item.rarity)
  show('loot',lootPage(weaponStats(game.run,item),item,game.gun))
  preview.show($('preview'),item,game.run.mods)
}
function start(){
  try{
    if(!game)game=new Game($('world'),prefs,{
      kill(e){
        stats.kills++
        if(e.boss)stats.bosses++
        stats.lvl=Math.max(stats.lvl,game.run.level)
        save()
      },
      stage(){
        stats.best=Math.max(stats.best,game.run.stage)
        save()
      },
      cancelFire,level,loot,
      won(){show('won',endPage(game.run,true));sfx('level')},
      dead(){show('dead',endPage(game.run));sfx('death')}
    })
    game.start(stats.unlocked)
    stats.runs++
    stats.lvl=Math.max(1,stats.lvl)
    save()
    resume()
  }catch(error){
    console.error(error)
    home()
    notice('Nie udało się uruchomić gry. Sprawdź obsługę WebGL 2 w przeglądarce.')
  }
}
function armory(i){
  index=(i+WEAPONS.length)%WEAPONS.length
  show('arsenal',armoryPage(index,stats))
  try{preview.show($('preview'),{id:WEAPONS[index].id,rarity:0})}
  catch{notice('Podgląd 3D wymaga WebGL 2.')}
}
function cycle(dir){
  if(state!=='playing')return
  const r=game.run,n=r.inventory.length
  if(n>1)game.equip((r.active+dir+n)%n)
}
function activate(a){
  unlockSound()
  if(a.startsWith('listen-')&&state==='arsenal'){
    stopAudition()
    const w=WEAPONS[index], name=a.slice(7)
    sfx(name,w.id)
    if(name==='reload'){
      auditionTimers.push(setTimeout(()=>sfx('insert',w.id),w.reload*720),
        setTimeout(()=>sfx('ready',w.id),w.reload*1000))
    }
    return
  }
  if(a!=='play')sfx('click')
  if(a.startsWith('card')&&state==='cards'){
    cards[Number(a.slice(4))].select()
    if(game.run.pending){level();return}
    game.equip(game.run.active)
    resume()
    return
  }
  if(a.startsWith('view')){armory(Number(a.slice(4)));return}
  switch(a){
    case 'play':start();break
    case 'controls':show('controls',controlsPage());break
    case 'stats':show('stats',scorePage(stats));break
    case 'settings':case 'general':case 'sight':
      scope=a==='sight'
      show('settings',configPage(prefs,scope))
      break
    case 'restore':
      for(const [key,value] of Object.entries(defaults)){
        if((key.startsWith('cross')||key.startsWith('dot'))===scope)prefs[key]=value
      }
      savePrefs()
      paintSight(prefs)
      show('settings',configPage(prefs,scope))
      break
    case 'arsenal':armory(0);break
    case 'next':armory(index+1);break
    case 'prev':armory(index-1);break
    case 'back':back();break
    case 'leave':show('leave',panel('Zakończyć grę?',`<p>Stracisz broń i ulepszenia z tej rozgrywki. Wyniki pozostaną zapisane.</p><br><nav>${btn('resume','Graj dalej','Play','primary')}${btn('home','Zakończ','DoorOpen')}</nav>`));break
    case 'home':home();break
    case 'pause':pause();break
    case 'resume':resume();break
    case 'cycle':cycle(1);break
    case 'skip':case 'take':{
      if(state!=='loot')return
      const r=game.run
      if(a==='take'){
        equipDrop(r,game.drop)
        if(!stats.unlocked.includes(game.drop.id))stats.unlocked.push(game.drop.id)
        save()
      }
      game.objects.claim()
      game.opening=0
      game.drop=null
      game.motion=movement()
      game.equip(r.active)
      resume()
      if(a==='take')sfx('ready')
      break
    }
    case 'sound':prefs.muted=!prefs.muted;savePrefs();if(!prefs.muted)sfx('ready');break
    case 'fullscreen':
      if(document.fullscreenElement)document.exitFullscreen()
      else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>notice('Pełny ekran jest niedostępny.'))
      else notice('Ta przeglądarka nie obsługuje pełnego ekranu.')
      break
  }
}
document.addEventListener('fullscreenchange',()=>tools(prefs.muted))
document.addEventListener('input',e=>{
  const el=e.target
  if(!(el instanceof HTMLInputElement)||state!=='settings')return
  if(el.type==='checkbox')prefs[el.id]=el.checked
  else{
    prefs[el.id]=Number(el.value)
    el.previousElementSibling.textContent=el.value+el.dataset.suffix
    if(el.id==='volume')prefs.muted=false
  }
  savePrefs()
  if(scope)paintSight(prefs)
})
document.addEventListener('change',()=>sfx('click'))
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-action]')
  if(!b)return
  const {action,key}=b.dataset
  // Pointer lock can release in the middle of a burst. Require a fresh
  // press on this exact card, including between consecutive level-ups.
  if(action.startsWith('card')){
    if(performance.now()<cardsReadyAt||e.detail>0&&cardPress!==b)return
    cardPress=null
  }
  if(action==='paint'||action==='shape'){
    prefs[key||'crossShape']=b.value
    for(const option of b.parentNode.querySelectorAll('button'))option.setAttribute('aria-pressed',String(option===b))
    paintSight(prefs)
    savePrefs()
    sfx('click')
  }else activate(action)
})
document.addEventListener('pointerover',e=>{
  if(e.target.closest('button[data-action]')&&e.pointerType==='mouse')sfx('hover')
})
document.addEventListener('pointerlockchange',()=>{
  const was=locked
  locked=document.pointerLockElement===$('world')
  if(locked)mouse.acquired(performance.now())
  else mouse.reset()
  if(was&&!locked&&state==='playing')pause()
  if(locked&&state!=='playing')document.exitPointerLock()
})
window.addEventListener('blur',()=>{if(state==='playing')pause()})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='playing')pause()})
window.addEventListener('resize',()=>game?.resize())
window.addEventListener('contextmenu',e=>e.preventDefault())
document.addEventListener('mousemove',e=>{
  if(state==='playing'&&locked&&!input.touch){
    mouse.add(e.movementX,e.movementY,performance.now())
  }
})
// Pointer lock can emit a recentering mousemove with an empty buttons mask
// during a burst. Only button events, focus loss and overlays change the trigger.
document.addEventListener('mousedown',e=>{
  if(state!=='playing'||input.touch)return
  if(!locked){lock();return}
  if(e.button===0)trigger()
  if(e.button===2)input.aim=true
})
document.addEventListener('mouseup',e=>{
  if(input.touch)return
  if(e.button===0)input.fire=false
  if(e.button===2)input.aim=false
})
document.addEventListener('pointerdown',e=>{
  if(state==='cards'){
    cardPress=e.button===0&&performance.now()>=cardsReadyAt?e.target.closest('.cards button'):null
  }
  if(e.pointerType==='touch'&&state==='playing'&&game.transition&&!game.transition.leaving&&!e.target.closest('#touch')){
    game.transition.skipped=true
  }
})
document.addEventListener('wheel',e=>{
  if(state==='playing'){e.preventDefault();cycle(Math.sign(e.deltaY))}
},{passive:false})
document.addEventListener('keyup',e=>input.keys.delete(e.code))
document.addEventListener('keydown',e=>{
  const code=e.code
  if(e.repeat)return
  if(state==='playing'){
    if(code==='Space'&&game.transition){
      e.preventDefault()
      if(!game.transition.leaving)game.transition.skipped=true
      return
    }
    input.keys.add(code)
    if(code==='KeyP'||code==='Escape')pause()
    if(code==='KeyR')game.reload()
    if(code==='KeyV')game.melee()
    if(code==='Space'){e.preventDefault();input.jump=true}
    if(code==='KeyC')input.slide=true
    if(code==='KeyE')game.interact()
    if(code.startsWith('Digit'))game.equip((Number(code.slice(5))+9)%10)
    return
  }
  if(code==='Escape'){
    if(state==='pause')resume()
    else if(['settings','stats','arsenal','controls','leave'].includes(state))back()
  }else if(state==='pause'&&code==='KeyP')resume()
  else if(state==='home'&&code==='Enter'&&document.activeElement===document.body)activate('play')
  else if(state==='arsenal'&&code.startsWith('Arrow'))activate(code==='ArrowLeft'?'prev':'next')
  else if(state==='cards'&&/^[1-3]$/.test(e.key)&&performance.now()>=cardsReadyAt)activate('card'+(Number(e.key)-1))
  else if(state==='loot'&&code==='KeyE')activate('take')
  else if(state==='loot'&&code==='KeyQ')activate('skip')
  else if((state==='home'||state==='cards')&&code.startsWith('Arrow')){
    const list=[...document.querySelectorAll(state==='home'?'#front .btn':'.cards button')]
    const i=list.indexOf(document.activeElement)
    list[(i+(code==='ArrowDown'||code==='ArrowRight'?1:-1)+list.length)%list.length].focus()
  }
})
for(const id of ['look','stick','aim','shoot','refill','use','jump','slide','knife']){
  const el=$(id)
  let x=0,y=0,pointer
  el.onpointerdown=e=>{
    if(state!=='playing'||pointer!=null)return
    pointer=e.pointerId
    el.setPointerCapture(pointer)
    x=e.clientX;y=e.clientY
    if(id==='shoot')trigger()
    if(id==='jump'||id==='slide')input[id]=true
    if(id==='aim')input.aim=!input.aim
    if(id==='refill')game.reload()
    if(id==='knife')game.melee()
    if(id==='use')game.interact()
  }
  el.onpointermove=e=>{
    if(e.pointerId!==pointer||state!=='playing')return
    const dx=e.clientX-x,dy=e.clientY-y
    if(id==='stick'){
      const d=Math.max(32,Math.hypot(dx,dy))
      input.x=dx/d;input.z=dy/d
      el.firstChild.style.transform='translate('+input.x*30+'px,'+input.z*30+'px)'
    }else if(id==='look'||id==='shoot'){
      game.look(dx*3.5,dy*3.5)
      x=e.clientX;y=e.clientY
    }
  }
  el.onlostpointercapture=el.onpointercancel=el.onpointerup=e=>{
    if(e.pointerId!==pointer)return
    pointer=null
    if(id==='shoot')input.fire=false
    if(id==='stick'){input.x=input.z=0;el.firstChild.style.transform=''}
  }
}
function loop(t){
  requestAnimationFrame(loop)
  const dt=Math.min(game?.transition ? .15 : .05,(t-frame)*.001)
  frame=t
  if(state==='playing'&&locked)mouse.apply(game,dt)
  if(state==='playing')game.update(dt,input)
  else if(state==='arsenal'||state==='loot')preview.draw(t*.001)
}
requestAnimationFrame(loop)
