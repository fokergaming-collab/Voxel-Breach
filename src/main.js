import './style.css'
import './evolutions.css'
import './discoveries.css'
import './hud.css'
import './clay.css'
import './session.css'
import './saves.css'
import './classes.css'
import './touch.css'
import './revenge.css'
import {ranking} from './ranking.js'
import {modeForSize,rankModes} from './rankRules.js'
import {loadRecords,rankRecords,recordArena,recordKills} from './rankProgress.js'
import {loginPage,mountLogin,accountButton,accountPage,mountAccount,updateAccount} from './rankLogin.js'
import {gameStorage,profile,activateProfile} from './profileStore.js'
import {mountRanking,rankingPage,mountDetails} from './rankView.js'
import {skillPage,mountSkills} from './skillTree.js'
import {skillProfile,skillValues,earnedPoints} from './skills.js'
import {skillToast,evolutionToast} from './hud.js'
import {loseRevenge,diamonds,ownedClasses,purchaseClass} from './revenge.js'
import {classMenu} from './classMenu.js'
import {CLASS_PRICE,classes,selectedClass,available,classFor,setClass} from './classes.js'
import {classArt} from './classArt.js'
import {classPreview} from './classPreview.js'
import {mountMastery} from './masteryUI.js'
import {slotsPage,resetPage,fitsMode,readSlot,saveSlot,eraseSlot,restoreGame} from './saves.js'
import {Coop} from './coop.js'
import {Room,normalizeCode} from './room.js'
import {openAdmin} from './admin.js'
import {radar,paintKey} from './radar.js'
import {MouseLook,movement} from './motion.js'
import {migrateSound,defaults,configPage,paintSight} from './settings.js'
import {lootPage,startReel,startDropEffects,mountSwap,chooseSwap,swapFeedback} from './reward.js'
import {equippedSkin,loadMastery} from './mastery.js'
import {Game} from './game.js'
import {WEAPONS} from './weapons.js'
import {isEvolved} from './evolutions.js'
import {loadCollections,discoverDrop,discoverEvolution,resetCollection} from './discoveries.js'
import {playDiscoveries} from './revealQueue.js'
import {freshRun,deal,equipDrop,weaponStats,applySkills,weaponRarity} from './progression.js'
import {previewer} from './objects.js'
import {sfx,unlockSound,mix,stopScore,playScore,menuMusic} from './audio.js'
import { $,initUI,updateFullscreen,btn,icon,panel,controlsPage,scorePage,catalogWeapons,armoryPage,cardsPage,pausePage,endPage,coopPage,lobbyPage } from './ui.js'

function read(key,defaults){
  try{return {...defaults,...JSON.parse((key==='stats'?gameStorage:localStorage).getItem('vb1.'+key))}}catch{return defaults}
}
function persist(key,obj){
  try{(key==='stats'?gameStorage:localStorage).setItem('vb1.'+key,JSON.stringify(obj));return true}catch{return false}
}
const stats={}
const prefs=migrateSound(read('settings',defaults))
let scope=false
const mouse=new MouseLook()
const cancelFire=()=>{input.tap=input.fire=false}
const trigger=()=>{
  if(game.reloading||game.opening||game.transition||game.slash||game.item.ammo<=0)return
  input.tap=input.fire=true
}
function loadStats(){
  for(const key of Object.keys(stats))delete stats[key]
  Object.assign(stats,read('stats',{runs:0,best:0,lvl:0,bosses:0,kills:0,streak:0,unlocked:['pistol']}))
  stats.classes=ownedClasses(stats)
  loadCollections(stats,readSlot)
  stats.newClasses=Array.isArray(stats.newClasses)?stats.newClasses.filter(id=>stats.classes.includes(id)):[]
  loadMastery()
  loadRecords(stats)
}
loadStats()
function save(){
  rankRecords(stats)
  return persist('stats',stats)
}
function saveProgress(previous){
  const gained=earnedPoints(stats)-previous
  if(persist('stats',stats)&&gained>0)skillToast(gained,skillProfile(stats).points)
}
const lockMessage='Klasę i stałe umiejętności możesz zmienić po zakończeniu podejścia.'
const campaignSave=saved=>!!saved&&!saved.run.sandbox
function showBalance(){
  const amount=diamonds()
  $('wallet').querySelector('b').textContent=amount.toLocaleString('pl-PL')
  $('wallet').setAttribute('aria-label','Diamenty • '+amount+' • '+$('wallet').title)
}
const savePrefs=()=>{
  mix(prefs.volume/100,prefs.muted,prefs.scoreVolume/100,prefs.scoreMuted)
  updateMusic()
  persist('settings',prefs)
}
const input={keys:new Set(),tap:false,fire:false,aim:false,x:0,z:0,touch:matchMedia('(pointer:coarse)').matches}
const reset=()=>{
  input.keys.clear()
  mouse.reset()
  cancelFire()
  input.jump=input.slide=input.aim=input.crouch=false
  for(const id of ['aim','crouch'])$(id).setAttribute('aria-pressed','false')
  input.x=input.z=0
  $('stick').firstChild.style.transform=''
  $('stick').classList.remove('sprint')
}
let game,state='home',returnPage='home',index=0,cards,locked=false,timer,frame=0
let slot=0,room,admin,lastSave=0,running=false
let cardPress=null, cardsReadyAt=0
const preview=previewer()
let roll,stopPreview,chosen,confirmPurchase,previewGun
initUI()
$('menuTools').insertAdjacentHTML('afterbegin',accountButton())
const status=()=>updateAccount($('accountButton'))
const board=ranking(stats,mountRanking($('menu'),openRanking,mode=>{
  board.selectMode(mode)
  board.refresh()
}),status)
$('accountButton').onclick=account
function account(){
  if(running)return
  if(!profile())return login()
  show('account',accountPage())
  mountAccount($('screen'),board,{login,exit:enterProfile,reload:account})
}
function enterProfile(){
  slot=0
  loadStats()
  board.selectMode(stats.lastMode||'solo')
  status()
  if(profile()?.conflict)return account()
  show('slots',slotsPage(0,stats.collections))
  board.flush()
}
function openRanking(){
  if(running)return
  sfx('click')
  show('ranking',rankingPage())
  mountDetails($('screen'),board.load,board.name()?null:()=>login(),board.mode(),board.selectMode)
}
function login(reason){
  slot=0
  board.unlock()
  activateProfile(null)
  loadStats()
  show('login',loginPage())
  mountLogin($('screen'),board,enterProfile,()=>{
    board.skip()
    enterProfile()
  },reason)
}
// Batch writes during long games. Local stats survive a failed sync and are
// resubmitted when the browser reconnects or the player returns to the menu.
setInterval(()=>{
  if(document.hidden)return
  if(state==='home')board.refresh()
  else board.flush()
},300000)
window.addEventListener('online',()=>state==='home'?board.refresh(true):board.flush())
function showMixer(open){
  $('menuAudio').hidden=!open
  $('speaker').setAttribute('aria-expanded',String(open))
  if(open)$('menuVolume').focus()
}
function updateMusic(){
  const percent=prefs.menuVolume+'%'
  $('menuVolume').value=prefs.menuVolume
  $('menuVolume').style.setProperty('--level',percent)
  $('menuPercent').value=percent
  $('speaker').dataset.silent=!prefs.menuVolume||!prefs.volume||prefs.muted
  const active=slot&&returnPage==='home'&&!document.hidden&&!prefs.muted&&prefs.volume
  menuMusic(active?prefs.menuVolume/100:0)
}
paintSight(prefs)
savePrefs()
if(board.skipped())enterProfile()
else if(board.returning()){
  show('login','<section class="panel centered">Wczytywanie profilu…</section>')
  board.restore().then(enterProfile,error=>login(error.message))
}
else login()
function notice(s){
  $('notice').textContent=s
  clearTimeout(timer)
  timer=setTimeout(()=>$('notice').textContent='',2900)
}
function show(next,html=''){
  stopPreview?.()
  stopPreview=null
  admin?.dispose()
  admin=null
  preview.stop()
  roll?.cancel()
  roll=null
  reset()
  state=next
  showMixer(false)
  updateMusic()
  const playing=next==='playing'
  if(next==='home'){
    status()
    board.refresh()
    const saved=readSlot(slot)
    const frozen=campaignSave(saved)
    const skills=document.querySelector('#front [data-action=skills]')
    const button=document.querySelector('#front [data-action=classes]')
    for(const entry of [button,skills,$('wallet')]){
      entry.setAttribute('aria-disabled',String(frozen))
      entry.title=frozen?lockMessage:entry===$('wallet')?'Otwórz klasy':''
    }
    skills.querySelector('svg').outerHTML=icon(frozen?'LockKeyhole':'Network')
    showBalance()
    const pending=stats.collections[slot].pending.length
    $('newWeapons').hidden=!pending
    $('newWeapons').textContent='+'+pending
    const points=skillProfile(stats).points
    $('skillPoints').textContent=points
    $('skillPoints').hidden=!points
    const c=frozen?classFor(saved.run.classId):selectedClass(stats)
    button.style.setProperty('--tone',c.color)
    button.innerHTML=(frozen?icon('LockKeyhole'):classArt(c.id))+'<span>Klasy</span><em>'+c.name+'</em>'
    button.classList.toggle('hasNew',!frozen&&!!stats.newClasses?.length)
    document.querySelector('#front [data-action=play] span').textContent=!saved?'Graj solo':
      saved.mode==='solo'?'Kontynuuj':'Wznów · '+(rankModes[saved.mode]??'Kooperacja')
    document.querySelector('footer [data-action=slots] span').textContent='Zapis 0'+slot
  }
  if(!playing&&!game?.coop)stopScore()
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
  show('pause',pausePage(game,slot))
  radar(game,game.transition?.from,game.transition?.yaw)
  $('pauseMap').getContext('2d').drawImage($('map'),0,0)
  paintKey($('pauseKey'),game.arena)
}
function back(){
  if(state==='account'&&!slot){
    if(profile()?.conflict)return
    show('slots',slotsPage(0,stats.collections))
    return
  }
  if(state==='reset'){show('slots',slotsPage(slot,stats.collections));return}
  if(state==='slots'&&!slot)return
  if(state==='surrender'&&!running){activate('coop');return}
  if(state==='lobby'||state==='connecting'){closeRoom();activate('coop');return}
  if(returnPage==='pause')pause()
  else show('home')
}
function closeRoom(){
  room?.close()
  room=null
  if(game?.coop){
    game.coop.dispose()
    game.coop=null
  }
}
function home(){
  running=false
  closeRoom()
  game?.cleanup()
  returnPage='home'
  show('home')
}
function checkpoint(announce=false){
  if(!running||game.coop?.guest)return false
  lastSave=performance.now()
  if(game.run.preview)return true
  const ok=saveSlot(slot,game)
  if(ok&&(announce||profile()?.storageError)&&profile()){
    board.sync().then(()=>{if(announce)notice('Zapisano w chmurze • Zapis 0'+slot)},error=>notice(error.message))
  }else if(announce)notice(ok?'Zapisano grę • Zapis 0'+slot:
    game.run.hp<=0?'Poczekaj na powrót do walki.':'Nie udało się zapisać gry. Sprawdź pamięć przeglądarki.')
  return ok
}
function finish(won,killer=game.lastKiller){
  if(!running)return
  running=false
  const guest=game.coop?.guest
  if(!guest){
    if(!game.run.preview)eraseSlot(slot)
    room?.send({type:'end',won,killer})
  }
  if(!won&&!game.run.sandbox)loseRevenge(killer,game.run.stage)
  board.flush()
  const result=endPage(game.run,won,guest)
  closeRoom()
  show(won?'won':'dead',result)
  sfx(won?'level':'death')
}
function connect(code){
  const saved=code?null:readSlot(slot)
  if(saved&&(saved.mode==='solo'||saved.run.sandbox))return activate('coop')
  show('connecting',panel('Łączenie…','<p id="connectionStatus">Trwa nawiązywanie połączenia z pokojem.</p>'))
  const session=room=new Room(code,{
    relay(){
      if(room===session&&state==='connecting')$('connectionStatus').textContent='Próbuję połączyć przez serwer gry…'
    },
    changed(){
      if(room!==session)return
      if(!session.playing)show('lobby',lobbyPage(session))
      else{
        game.coop.roster()
        notice('Gracz opuścił drużynę • Gracze w pokoju ×'+session.members.length)
        if(state==='pause')pause()
      }
    },
    receive(id,m){
      if(room!==session)return
      try{
        if(!session.playing){
          if(!session.host&&m.type==='begin')start(m)
        }else if(!session.host&&m.type==='end')finish(!!m.won,m.killer)
        else game.coop.receive(id,m)
      }catch(error){
        console.error(error)
        if(session.host)session.drop(id)
        else session.fail('lost')
      }
    },
    error(reason){
      if(room!==session)return
      if(session.playing)home()
      else{
        closeRoom()
        activate('coop')
        if(code)$('roomCode').value=code
        const error=document.createElement('p')
        error.setAttribute('role','alert')
        error.textContent=reason
        $('roomCode').parentElement.after(error)
        return
      }
      notice(reason)
    }
  },saved?.mode)
  session.open()
}
function level(){
  const r=game.run
  cards=game.coop?game.coop.cards():deal(r)
  sfx('level')
  show('cards',cardsPage(r,cards))
  cardPress=null
  cardsReadyAt=performance.now()+240
}
function adminPanel(selected){
  previewGun=selected
  show('admin','<div id="admin"></div>')
  admin=openAdmin(game,{back:pause,resume,selected,showcase,teleport(stage,event){
    if(event)game.run.preview=true
    game.run.sandbox=true
    game.run.stage=stage
    game.load(false,event)
    resume()
  }})
}
function showcase(weapon){
  if(!['admin','showcase'].includes(state)||!running||room)return
  previewGun=weapon
  const {id}=weapon
  spin({id,rarity:weaponRarity(id),skin:equippedSkin(id)},{...freshRun(),stage:20,showcase:true,mods:game.run.mods},true)
}
function loot(){spin(game.drop,game.run,false)}
function spin(item,run,demo){
  // Size the WebGL buffer before the spin, while the GPU is idle. Measuring
  // in the actual panel accounts for the mobile layout and weapon note.
  // Snapshot the chest setting once for both the strip and its prize.
  const calm=prefs.calmChests===true
  const html=lootPage(weaponStats(run,item),item,demo?null:game.gun,demo,calm,run)
  show(demo?'previewReel':'reel',html)
  preview.warm($('preview'))
  const screen=$('screen')
  screen.innerHTML=`<section class="reel" aria-label="${demo?'Podgląd losowania':'Losowanie broni'}"></section>`
  roll=startReel(screen.firstElementChild,item,run,()=>{
    if(!demo&&discoverDrop(stats,slot,run,item.id)){
      game.discovered.add(item.id)
      save()
    }
    show(demo?'showcase':'loot',html)
    mountSwap(screen)
    preview.show($('preview'),item,{...run.mods,evolved:isEvolved(run,item.id)})
    stopPreview=startDropEffects($('preview'))
  },calm)
}
// A disconnect must not reclassify the remaining players mid-match.
function reachedArena(stage){
  recordArena(stats,game.matchMode,stage)
  board.selectMode(game.matchMode)
  save()
}
function start(packet){
  try{
    const matchMode=modeForSize(room?.members.length??1)
    const saved=packet?null:readSlot(slot)
    if(!packet&&room&&!room.canLaunch)return
    if(!fitsMode(saved,matchMode)||room&&saved?.run.sandbox){
      closeRoom()
      activate('coop')
      return notice('Wybierz tryb zgodny z zapisem.')
    }
    if(!game)game=new Game($('world'),prefs,{
      teamStage:reachedArena,
      teamProgress(team){
        const previous=earnedPoints(stats)
        recordKills(stats,team.kills-game.run.kills,team.bosses-game.run.bosses)
        stats.lvl=Math.max(stats.lvl,team.level)
        saveProgress(previous)
      },
      kill(e){
        if(game.run.sandbox)return
        const previous=earnedPoints(stats)
        recordKills(stats,1,e.boss?1:0)
        if(!game.coop)stats.streak=Math.max(stats.streak,game.run.streak)
        stats.lvl=Math.max(stats.lvl,game.run.level)
        saveProgress(previous)
      },
      stage(){
        game.coop?.begin()
        if(game.run.sandbox)return
        reachedArena(game.run.stage)
      },
      cancelFire,level,loot,
      won(){finish(true)},
      dead(){finish(false)}
    })
    game.matchMode=matchMode
    // Every campaign keeps its original build. Other slots can still spend
    // points or change the profile's default class for their next game.
    const classId=campaignSave(saved)?classFor(saved.run.classId).id:selectedClass(stats).id
    game.coop=room?new Coop(game,room,classId,stats.collections[slot].unlocked):null
    if(packet)game.coop.load(packet)
    else if(saved){
      if(saved.run.sandbox){
        setClass(saved.run,classId)
        applySkills(saved.run,skillValues(stats))
      }
      restoreGame(game,saved,stats.collections[slot].unlocked)
      if(Boolean(game.run.teamStreak)!==Boolean(game.coop))game.run.streak=game.run.streakUntil=0
      game.coop?.begin(true)
      if(!game.run.sandbox)reachedArena(game.run.stage)
    }else{
      game.start(stats.collections[slot].unlocked,classId,skillValues(stats))
      stats.runs++
      stats.lvl=Math.max(1,stats.lvl)
      save()
    }
    running=true
    checkpoint()
    resume()
  }catch(error){
    console.error(error)
    home()
    notice('Nie udało się uruchomić gry. Sprawdź obsługę WebGL 2 w przeglądarce.')
  }
}
const fittings={scope:0,barrel:0,grip:0,mag:0}
let weaponFilter='',weaponSort='rarity'
function availableWeapons(){
  const {unlocked,pending}=stats.collections[slot]
  return catalogWeapons(weaponFilter,weaponSort,unlocked).filter(w=>unlocked.includes(w.id)&&!pending.includes(w.id))
}
function stepCatalog(dir){
  if(state!=='arsenal')return
  const list=availableWeapons()
  if(list.length<2)return
  const i=(list.indexOf(WEAPONS[index])+dir+list.length)%list.length
  armory(WEAPONS.indexOf(list[i]))
}
function armory(i,evolved=false){
  const collection=stats.collections[slot]
  const list=availableWeapons()
  const base=list.includes(WEAPONS[i])?WEAPONS[i]:list[0]
  index=WEAPONS.indexOf(base)
  const form=evolved&&base&&collection.evolutions.includes(base.id)
  show('arsenal',armoryPage(index,collection,fittings,weaponFilter,weaponSort,form,slot))
  $('weaponSort').onchange=e=>{
    weaponSort=e.target.value
    armory()
    $('weaponSort').focus({preventScroll:true})
  }
  $('weaponFilter').onchange=e=>{
    weaponFilter=e.target.value
    armory(index)
    $('weaponFilter').focus({preventScroll:true})
  }
  if(!base)return
  $('evolutionPreview').onclick=()=>{
    sfx('click')
    armory(index,!form)
    $('evolutionPreview').focus({preventScroll:true})
  }
  if(list.length===1&&!collection.pending.length){
    for(const arrow of document.querySelectorAll('.armory .spin button'))arrow.disabled=true
  }
  const refreshChallenges=mountMastery(base.id,previewWeapon,collection)
  previewWeapon()
  if(collection.pending.length){
    stopPreview=playDiscoveries(collection,()=>{
      save()
      refreshChallenges()
    })
  }
}
function previewWeapon(skin=Number(document.querySelector('.gun-bench')?.dataset.finish)||0){
  if(state!=='arsenal'||!availableWeapons().includes(WEAPONS[index]))return
  const evolved=$('evolutionPreview').getAttribute('aria-pressed')==='true'
  try{preview.show($('preview'),{id:WEAPONS[index].id,rarity:weaponRarity(WEAPONS[index].id),skin},{...fittings,evolved})}
  catch{notice('Podgląd 3D wymaga WebGL 2.')}
}
function cycle(dir){
  if(state!=='playing')return
  const r=game.run,n=r.inventory.length
  if(n>1)game.equip((r.active+dir+n)%n)
}
function browseClasses(c,confirm=false){
  chosen=c
  confirmPurchase=confirm
  show('classes',classMenu(stats,c,confirm))
  try{stopPreview=classPreview($('soldier'),c.id)}
  catch{notice('Podgląd 3D wymaga WebGL 2.')}
}
function activate(a){
  unlockSound()
  if(running&&['play','slots','coop','create','join','launch','arsenal','stats'].includes(a))return
  if(['skills','classes','wallet','buyClass','selectClass'].includes(a)&&
    (running||campaignSave(readSlot(slot))))return notice(lockMessage)
  if(a==='reveal'){
    roll?.reveal()
    return
  }
  if(state==='loot'&&/^swap[012]$/.test(a)){
    chooseSwap($('screen'),game.run,game.drop,Number(a.at(-1)))
    return
  }
  if(a.startsWith('fit-')&&state==='arsenal'){
    const key=a.slice(4)
    if(!Object.hasOwn(fittings,key)||!availableWeapons().includes(WEAPONS[index]))return
    fittings[key]=(fittings[key]+1)%4
    document.querySelector('[data-action="'+a+'"] b').textContent=fittings[key]
    sfx('click')
    previewWeapon()
    return
  }
  if(a!=='play')sfx('click')
  if(/^slot[123]$/.test(a)&&state==='slots'){
    if(document.querySelector('[data-action="'+a+'"]').disabled)return
    slot=Number(a.at(-1))
    show('home')
    return
  }
  if(/^reset[123]$/.test(a)&&state==='slots'){
    show('reset',resetPage(Number(a.at(-1))))
    return
  }
  if(/^erase[123]$/.test(a)&&state==='reset'){
    const target=Number(a.at(-1))
    if(eraseSlot(target)){
      resetCollection(stats,target)
      if(!save())notice('Nie udało się zapisać zmian w arsenale.')
    }else notice('Nie udało się usunąć zapisu.')
    board.flush()
    show('slots',slotsPage(slot,stats.collections))
    return
  }
  if(a.startsWith('card')&&state==='cards'){
    const choice=Number(a.slice(4))
    if(!cards[choice])return
    game.coop?.choose(choice)
    cards[choice].select()
    const id=cards[choice].evolution
    if(id){
      evolutionToast(id)
      if(discoverEvolution(stats,slot,game.run,id))save()
    }
    if(game.run.pending){level();return}
    game.equip(game.run.active)
    checkpoint()
    resume()
    return
  }
  if(state==='classes'){
    if(a.startsWith('pick-'))return browseClasses(classFor(a.slice(5)))
    if(a==='buyClass'&&!available(chosen,stats)){
      if(!confirmPurchase)return browseClasses(chosen,true)
      if(!purchaseClass(chosen.id,stats)){
        stats.classes=ownedClasses(stats)
        browseClasses(chosen)
        return notice(diamonds()<CLASS_PRICE?'Za mało diamentów.':'Zakup nie został zapisany.')
      }
      stats.newClasses.push(chosen.id)
      notice('Odblokowano klasę • '+chosen.name)
      save()
      sfx('level')
      return browseClasses(chosen)
    }
    if(a==='selectClass'&&available(chosen,stats)){
      stats.newClasses=stats.newClasses?.filter(id=>id!==chosen.id)
      stats.selectedClass=chosen.id
      save()
      show('home')
      return
    }
  }
  if(a.startsWith('view')&&state==='arsenal'){
    const target=Number(a.slice(4))
    if(availableWeapons().includes(WEAPONS[target]))armory(target)
    return
  }
  switch(a){
    case 'account':account();break
    case 'wallet':browseClasses(classes.find(c=>!available(c,stats))??selectedClass(stats));break
    case 'skills':
      show('skills',skillPage())
      mountSkills(stats,()=>!running&&!campaignSave(readSlot(slot))&&save(),notice)
      break
    case 'classes':browseClasses(stats.newClasses?.length?classFor(stats.newClasses[0]):selectedClass(stats));break
    case 'play':
      if(fitsMode(readSlot(slot),'solo'))start()
      else activate('coop')
      break
    case 'slots':show('slots',slotsPage(slot,stats.collections));break
    case 'coop':show('coop',coopPage(slot,readSlot(slot)));break
    case 'create':connect();break
    case 'join':{
      const code=normalizeCode($('roomCode').value)
      if(code)connect(code)
      else notice('Wpisz siedmioznakowy kod pokoju.')
      break
    }
    case 'copy':
      navigator.clipboard?.writeText(room.code).then(()=>notice('Skopiowano kod pokoju.')).catch(()=>notice('Kod pokoju • '+room.code))
      break
    case 'launch':if(room?.canLaunch)start();break
    case 'controls':show('controls',controlsPage());break
    case 'stats':show('stats',scorePage(stats,board.name()));break
    case 'settings':case 'general':case 'sight':
      scope=a==='sight'
      show('settings',configPage(prefs,scope))
      break
    case 'restore':
      for(const [key,value] of Object.entries(defaults)){
        if(key!=='menuVolume'&&(key.startsWith('cross')||key.startsWith('dot'))===scope)prefs[key]=value
      }
      savePrefs()
      paintSight(prefs)
      show('settings',configPage(prefs,scope))
      break
    case 'showcase':if(state==='showcase')showcase(previewGun);break
    case 'catalog':if(state==='showcase')adminPanel(previewGun);break
    case 'arsenal':weaponFilter='';weaponSort='rarity';armory();break
    case 'next':stepCatalog(1);break
    case 'prev':stepCatalog(-1);break
    case 'back':back();break
    case 'save':checkpoint(true);break
    case 'surrender':{
      const run=running?game.run:readSlot(slot)?.run
      if(!run||run.sandbox||game?.coop?.guest||state!==(running?'pause':'coop'))return
      show('surrender',panel('Zakończyć podejście?',`<p>${room?'Zakończysz grę całej drużyny i zamkniesz pokój. ':''}Nie będzie można wznowić tej rozgrywki. Zachowasz odkrycia w arsenale, punkty umiejętności i diamenty.</p>
        <nav>${btn('back','Anuluj','ArrowLeft','primary')}${btn('abandon','Poddaj się','Skull')}</nav>`,
        'Zapis 0'+slot+' · Arena '+run.stage,'save-confirm',false))
      break
    }
    case 'abandon':
      if(state!=='surrender')return
      if(running)finish(false,null)
      else if(eraseSlot(slot)){board.flush();home()}
      else notice('Nie udało się usunąć zapisu.')
      break
    case 'leave':
      if(state!=='pause'||!game.coop?.guest&&!game.run.sandbox)return
      if(game.coop?.guest||checkpoint(true))home()
      else show('leave',panel('Wyjść bez zapisu?',`<p>Nie zapisano bieżącej chwili. Wcześniejszy zapis pozostanie bez zmian.</p><br><nav>${btn('resume','Graj dalej','Play','primary')}${btn('home','Wyjdź bez zapisu','DoorOpen')}</nav>`))
      break
    case 'home':if(!running||state==='leave'&&game.run.sandbox)home();break
    case 'pause':pause();break
    case 'resume':resume();break
    case 'cycle':cycle(1);break
    case 'skip':case 'take':{
      if(state!=='loot')return
      const r=game.run,take=a==='take'
      const selected=take&&$('screen').querySelector('.swap-slots [aria-pressed=true]')
      const replacement=selected?Number(selected.dataset.action.at(-1)):undefined
      if(take&&!equipDrop(r,game.drop,replacement))return
      const origin=selected&&$('preview').getBoundingClientRect()
      const calm=selected&&selected.closest('[data-calm]')
      game.claimChest()
      game.opening=0
      game.drop=null
      game.motion=movement()
      game.equip(r.active)
      game.coop?.resolveChest(take,replacement)
      checkpoint()
      resume()
      if(selected)swapFeedback(origin,game.item,calm)
      else if(take)sfx('ready')
      break
    }
    case 'sound':showMixer($('menuAudio').hidden);break
    case 'fullscreen':
      if(document.fullscreenElement)document.exitFullscreen()
      else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>notice('Pełny ekran jest niedostępny.'))
      else notice('Ta przeglądarka nie obsługuje pełnego ekranu.')
      break
  }
}
window.addEventListener('storage',e=>{
  if(profile()&&e.key==='vb1.signedIn'&&!e.newValue){
    checkpoint()
    running=false
    closeRoom()
    game?.cleanup()
    returnPage='home'
    login('Wylogowano w innej karcie.')
    return
  }
  if(profile())return
  if(e.key!=='vb1.revenge')return
  stats.classes=ownedClasses(stats)
  if(state==='home')showBalance()
  if(state==='classes')browseClasses(chosen)
})
document.addEventListener('fullscreenchange',updateFullscreen)
for(const event of ['pointerdown','focusin'])document.addEventListener(event,e=>{
  if(!$('menuAudio').hidden&&!$('menuMixer').contains(e.target))showMixer(false)
})
document.addEventListener('input',e=>{
  const el=e.target
  if(state==='home'&&el===$('menuVolume')){
    prefs.menuVolume=el.valueAsNumber
    updateMusic()
    persist('settings',prefs)
    return
  }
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
let leavingPage=false
document.addEventListener('visibilitychange',()=>{
  updateMusic()
  roll?.setHidden(document.hidden)
  // Chrome can hide the page after pagehide. A second checkpoint there
  // would write a newer local timestamp after the final cloud sync began.
  if(!document.hidden||leavingPage)return
  if(state==='playing')pause()
  checkpoint()
})
window.addEventListener('pagehide',()=>{leavingPage=true;checkpoint();board.flush(true);room?.close()})
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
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
  if(e.pointerType==='touch'&&state==='playing'&&game.transition&&!game.coop?.guest&&!game.transition.leaving&&!e.target.closest('#touch')){
    game.transition.skipped=true
  }
})
document.addEventListener('wheel',e=>{
  if(state==='playing'){e.preventDefault();cycle(Math.sign(e.deltaY))}
},{passive:false})
document.addEventListener('keyup',e=>input.keys.delete(e.code))
document.addEventListener('keydown',e=>{
  if($('screen').inert||state==='login')return
  const code=e.code
  if(!$('menuAudio').hidden){
    if(code==='Escape'){
      showMixer(false)
      $('speaker').focus()
    }
    return
  }
  if(roll&&code==='Space'){
    e.preventDefault()
    if(!e.repeat)activate('reveal')
    return
  }
  if(e.repeat)return
  if(code==='F7'){
    e.preventDefault()
    if(state==='previewReel'||state==='showcase'){adminPanel(previewGun);return}
    if(state==='admin'){pause();return}
    if(!running||room||!['playing','pause'].includes(state))return
    checkpoint()
    adminPanel()
    return
  }
  if(state==='slots'&&/^[1-3]$/.test(e.key)){activate('slot'+e.key);return}
  if(state==='coop'&&code==='Enter'&&e.target===$('roomCode')){activate('join');return}
  if(state==='playing'){
    if(code==='Space'&&game.transition){
      e.preventDefault()
      if(!game.coop?.guest&&!game.transition.leaving)game.transition.skipped=true
      return
    }
    input.keys.add(code)
    if(code==='KeyP'||code==='Escape')pause()
    if(code==='KeyR')game.reload()
    if(code==='KeyQ')game.swapWeapon()
    if(code==='KeyF')game.useAbility()
    if(code==='KeyV')game.melee()
    if(code==='Space'){e.preventDefault();input.jump=true}
    if(code==='KeyC')input.slide=true
    if(code==='KeyE')game.interact()
    if(code.startsWith('Digit'))game.equip((Number(code.slice(5))+9)%10)
    return
  }
  if(code==='Escape'){
    if(state==='showcase'||state==='previewReel')adminPanel(previewGun)
    else if(state==='pause')resume()
    else if(['ranking','account','skills','classes','settings','stats','arsenal','controls','leave','surrender','admin','slots','reset','coop','lobby','connecting'].includes(state))back()
  }else if(state==='pause'&&code==='KeyP')resume()
  else if(state==='home'&&code==='Enter'&&document.activeElement===document.body)activate('play')
  else if(state==='classes'&&code.startsWith('Arrow')){
    e.preventDefault()
    browseClasses(classes[(classes.indexOf(chosen)+(['ArrowLeft','ArrowUp'].includes(code)?-1:1)+classes.length)%classes.length])
  }
  else if(state==='arsenal'&&code.startsWith('Arrow')&&!(e.target instanceof HTMLSelectElement))activate(code==='ArrowLeft'?'prev':'next')
  else if(state==='cards'&&/^[1-3]$/.test(e.key)&&performance.now()>=cardsReadyAt)activate('card'+(Number(e.key)-1))
  else if(state==='loot'&&/^[1-3]$/.test(e.key))activate('swap'+(Number(e.key)-1))
  else if(state==='loot'&&code==='KeyE')activate('take')
  else if(state==='loot'&&code==='KeyQ')activate('skip')
  else if((state==='home'||state==='cards')&&code.startsWith('Arrow')){
    const list=[...document.querySelectorAll(state==='home'?'#front .btn':'.cards button')]
    const i=list.indexOf(document.activeElement)
    list[(i+(code==='ArrowDown'||code==='ArrowRight'?1:-1)+list.length)%list.length].focus()
  }
})
for(const id of ['look','stick','aim','shoot','refill','use','jump','slide','knife','crouch','powerTouch']){
  const el=$(id)
  let x=0,y=0,pointer,radius
  el.onpointerdown=e=>{
    if(state!=='playing'||pointer!=null)return
    pointer=e.pointerId
    el.setPointerCapture(pointer)
    x=e.clientX;y=e.clientY
    if(id==='stick')radius=el.clientWidth*.3
    if(id==='shoot')trigger()
    if(id==='jump'||id==='slide')input[id]=true
    if(id==='aim'||id==='crouch'){
      input[id]=!input[id]
      el.setAttribute('aria-pressed',String(input[id]))
    }
    if(id==='refill')game.reload()
    if(id==='knife')game.melee()
    if(id==='powerTouch')game.useAbility()
    if(id==='use')game.interact()
  }
  el.onpointermove=e=>{
    if(e.pointerId!==pointer||state!=='playing')return
    const dx=e.clientX-x,dy=e.clientY-y
    if(id==='stick'){
      const length=Math.hypot(dx,dy)
      const d=Math.max(radius,length)
      input.x=dx/d;input.z=dy/d
      el.classList.toggle('sprint',length>radius*.92)
      el.firstChild.style.transform='translate('+input.x*radius+'px,'+input.z*radius+'px)'
    }else if(id==='look'||id==='shoot'){
      game.look(dx*3.5,dy*3.5)
      x=e.clientX;y=e.clientY
    }
  }
  el.onlostpointercapture=el.onpointercancel=el.onpointerup=e=>{
    if(e.pointerId!==pointer)return
    pointer=null
    if(id==='shoot')input.fire=false
    if(id==='stick'){input.x=input.z=0;el.firstChild.style.transform='';el.classList.remove('sprint')}
  }
}
function loop(t){
  requestAnimationFrame(loop)
  const dt=Math.min(game?.transition ? .15 : .05,(t-frame)*.001)
  frame=t
  if(state==='playing'&&locked)mouse.apply(game,dt)
  if(state==='playing'){
    if(input.touch&&game.transition&&input.aim)$('aim').setAttribute('aria-pressed','false')
    game.update(dt,input)
  }
  else if(running&&game.coop){
    // Local menus release the controls while the host keeps simulating.
    game.update(dt,input,true)
  }
  roll?.update()
  if(state==='arsenal'||state==='loot'||state==='showcase')preview.draw(t*.001)
  else if(state==='admin')admin?.draw(t*.001)
  if(running&&(state==='playing'||room?.host)&&t-lastSave>10000)checkpoint()
}
requestAnimationFrame(loop)
