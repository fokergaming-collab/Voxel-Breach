import * as T from 'three'
import {WEAPONS,createViewmodel,SLASH_DURATION} from './weapons.js'
import {isEvolved} from './evolutions.js'
import {equipDrop,weaponStats,rarities,colors,loot,weaponRarity} from './progression.js'
import {CHAPTER_SIZE,chapterIndex,isEliteLevel,isBossLevel,startsChapter} from './campaign.js'
import {palettes} from './arena.js'
import {events} from './arenaEvents.js'
import {createTeammate,TEAM_COLORS} from './teammate.js'
import {lighting} from './objects.js'
import {weaponIcon,skull,flag,star} from './sprites.js'
import {icon} from './ui.js'
import {sfx} from './audio.js'
import './admin.css'

const tabs=[['guns','Rifle','Broń'],['warp','Scan','Teleport'],['clips','Play','Animacje'],['preview','PackageOpen','Podgląd']]
const clips=[
  ['idle','Target','Postawa'],['walk','Footprints','Chód'],['run','ChevronsRight','Sprint'],
  ['jump','ChevronsUp','Skok'],['crouch','ShieldPlus','Kucanie'],['slide','MoveRight','Wślizg'],
  ['aim','Focus','Celowanie'],['fire','Crosshair','Strzał'],['reload','RotateCw','Przeładowanie'],['knife','Knife','Cios nożem'],
]
const {smoothstep}=T.MathUtils
const two=n=>String(n).padStart(2,'0')
const control=(key,label,image,cl='')=>`<button data-admin="${key}" class="${cl}">${icon(image)}${label}</button>`

function grant(game,w,rarity,all,evolved){
  const run=game.run
  run.sandbox=true
  function give(g){
    if(evolved)(run.trainingForms??={})[g.id]=true
    else if(run.trainingForms)delete run.trainingForms[g.id]
    const current=run.inventory.find(item=>item.id===g.id)
    equipDrop(run,{...current,id:g.id,rarity:Math.max(current?.rarity??0,rarity)},undefined,true)
  }
  if(all)for(const g of WEAPONS)if(g!==w)give(g)
  give(w)
  // Keep the new loadout in sync even when a flyover is in progress.
  game.slash=0
  game.applyWeapon()
}

// Restore an empty roster (including queued waves), without invoking a kill,
// boss reward or stage event. This preview uses the normal chest interaction.
function previewChest(game,stage){
  if(game.coop||!isBossLevel(stage))return
  const {run}=game
  run.sandbox=run.preview=run.chestPreview=true
  run.stage=stage
  run.pending=0
  run.ability.left=0
  game.load(true)
  const state=game.enemies.snapshot()
  game.enemies.restore({...state,serial:state.total,units:[]})
  game.boss=null
  game.clearArena(loot(run,game.discovered))
  game.chestLanding=0
  game.landChest()
  game.objects.update(.9,game.time,false)
  const {x,z}=game.arena.chest
  game.pos.set(x,1.65,z+2.7)
  game.pitch=-.22
}

// The preview owns its rig, camera and timeline. Previewing a shot never
// consumes ammo or dispatches events to the arena.
let renderer
function studio(mods,classId){
  renderer??=new T.WebGLRenderer({alpha:true,antialias:true})
  const canvas=renderer.domElement
  canvas.setAttribute('aria-label','Podgląd 3D')
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.01,30)
  lighting(scene)
  const rim=new T.DirectionalLight(0x94d8ff,3.8)
  rim.position.set(1,3,-4)
  const fill=new T.DirectionalLight(0xffffff,1.3)
  fill.position.set(2,1,6)
  scene.add(fill,rim)
  const vm=createViewmodel(scene)
  let mate,previous,weapon,first,slot,clip,rarity,elapsed=0,shot=0,volley=0
  let yaw=2.4,lastX
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId)
    lastX=e.clientX
  }
  canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId))return
    yaw+=(e.clientX-lastX)*.013
    lastX=e.clientX
  }
  function select(g,rank,animation,pov,color,evolved){
    if(first!==pov||slot!==color){
      mate?.dispose()
      vm.dispose()
      mate=pov?null:createTeammate(scene,color,{marker:false,classId})
    }
    const changed=mods.evolved!==evolved
    mods={...mods,evolved}
    if(pov&&(!first||g!==weapon||rank!==rarity||changed)){
      vm.equip(g.id,rank,mods,classId)
      vm.update(.48)
    }
    first=pov
    slot=color
    weapon=g
    rarity=rank
    if(clip!==animation){
      elapsed=volley=0
      clip=animation
    }
    previous=undefined
  }
  function draw(time,speed){
    const width=canvas.clientWidth,height=canvas.clientHeight
    if(!width||!height)return
    const dt=previous===undefined?0:Math.min(.075,time-previous)*speed
    previous=time
    elapsed+=dt
    const ratio=Math.min(2,devicePixelRatio)
    if(canvas.width!==Math.floor(width*ratio)||canvas.height!==Math.floor(height*ratio))
      renderer.setSize(width*ratio,height*ratio,false)
    const t=elapsed%2.1
    const pulse=(rise,fall)=>smoothstep(t,0,rise)-smoothstep(t,fall,fall+rise)
    const jump=clip==='jump'&&t<.72
    const cycle=weapon.reload+.58
    const anim={
      weapon:weapon.id,rarity,yaw,aspect:width/height,
      moving:clip==='walk'||clip==='run',sprinting:clip==='run',
      vy:jump?8.64-24*t:0,feet:jump?t*(8.64-12*t):0,
      aim:clip==='aim'?pulse(.36,1.19):0,
      slide:clip==='slide'?pulse(.17,.79):0,
      crouch:clip==='crouch'?pulse(.31,1.13):0,
      slash:clip==='knife'&&t<SLASH_DURATION?t/SLASH_DURATION:0,
      reload:clip==='reload'?Math.min(1,(elapsed%cycle)/weapon.reload):0,
    }
    if(clip==='fire'&&dt>0){
      const current=Math.floor(elapsed/Math.max(.25,weapon.interval))
      if(current!==volley){
        volley=current
        shot++
        if(first)vm.fire()
      }
    }
    anim.shot=shot
    camera.aspect=anim.aspect
    camera.fov=first?60:32
    camera.updateProjectionMatrix()
    if(first){
      camera.position.set(0,0,0)
      camera.rotation.set(0,0,0)
      vm.update(dt,{...anim,slash:anim.slash*SLASH_DURATION,vertical:anim.vy})
    }else{
      mate.update(dt,{...anim,mods})
      const lift=clip==='jump'?.69:0
      camera.position.set(0,1.53+lift,Math.max(4.4+lift*3,4.33/anim.aspect))
      camera.lookAt(0,1.02+lift,0)
    }
    renderer.render(scene,camera)
  }
  function dispose(){
    mate?.dispose()
    vm.dispose()
    canvas.onpointerdown=canvas.onpointermove=null
    canvas.remove()
    renderer.renderLists.dispose()
  }
  return {canvas,select,draw,dispose}
}

export function openAdmin(game,{back,resume,teleport,showcase,selected:previous}){
  const {run}=game
  const root=document.getElementById('admin')
  const preview=studio(run.mods,run.classId)
  let tab=previous?'preview':'guns',weapon=previous??WEAPONS.find(g=>g.id===game.item.id)
  let simulate=!!run.trainingForms?.[weapon.id]
  let rank=previous?weaponRarity(weapon.id):game.item.rarity,stage=run.stage
  let clip='fire',pov=false,color=0,paused=false,speed=1,pending
  const timers=[]
  function stopAudition(){
    for(const id of timers)clearTimeout(id)
    timers.length=0
  }
  function audition(sound){
    const {id,reload}=weapon
    sfx(sound,id,0,simulate||isEvolved(run,id))
    if(sound==='reload'){
      timers.push(setTimeout(()=>sfx('insert',id),reload*720),
        setTimeout(()=>sfx('ready',id),reload*1000))
    }
  }
  root.innerHTML=`<section class="panel" aria-labelledby="admin-title">
    <header><h2 id="admin-title">Panel administratora</h2>
      <button class="square" data-admin="back" aria-label="Wróć">${icon('X')}</button></header>
    <div class="configTabs">${tabs.map(([key,img,name])=>control(key,name,img)).join('')}</div>
    <div class="admin-body"><div class="admin-options"></div><div class="admin-detail"></div></div>
    <p class="admin-notice">${icon('ShieldPlus')}<span>${run.preview?'Podgląd. Wyjście do menu przywróci dostęp do poprzedniego zapisu.':run.sandbox?'Trening. Z tego zapisu nie można ustanawiać rekordów, zdobywać osiągnięć ani tworzyć pokoi.':
      'Dodanie broni lub teleport włączy trening i wyłączy rekordy, osiągnięcia oraz tworzenie pokoi z tego zapisu.'}</span></p>
    <dialog aria-labelledby="admin-confirm"><h3 id="admin-confirm">Włączyć trening?</h3>
      <p>Z tej rozgrywki nie będzie można ustanawiać rekordów, zdobywać osiągnięć ani tworzyć pokoi. Pozostałe zapisy zachowają te możliwości.</p>
      <nav>${control('confirm','Włącz trening','Play','btn primary')}${control('cancel','Anuluj','ArrowLeft','btn')}</nav>
    </dialog>
  </section>`
  const find=s=>root.querySelector(s)
  const notice=find('.admin-notice span'),defaultNotice=notice.textContent
  const options=find('.admin-options'),detail=find('.admin-detail'),dialog=find('dialog')
  function renderTab(){
    for(const button of root.querySelectorAll('.configTabs button'))
      button.setAttribute('aria-pressed',String(button.dataset.admin===tab))
    const guns=tab==='guns'||tab==='preview'
    options.className='admin-options '+(guns?'guns':tab)
    if(guns)options.innerHTML=WEAPONS.map((g,i)=>
      `<button data-gun="${i}" style="--accent:#${g.color.toString(16).padStart(6,'0')}">
        ${weaponIcon(g.id)}<span>${g.name}</span></button>`).join('')
    else if(tab==='warp')options.innerHTML=palettes.map((p,i)=>
      `<button data-chapter="${i}" style="--accent:${p.mapColors.accent}"><b>${two(i+1)}</b><span>${p.name}</span></button>`).join('')
    else options.innerHTML=clips.map(([key,img,label])=>control(key,label,img)).join('')
    renderDetail()
    const active=options.querySelector('[aria-pressed=true]')
    options.scrollTop=active.offsetTop-options.firstElementChild.offsetTop-(options.clientHeight-active.offsetHeight)/2
  }
  function renderDetail(){
    notice.textContent=defaultNotice
    const chapter=chapterIndex(stage)
    for(const [i,button] of [...options.children].entries()){
      const on=tab==='warp'?chapter===i:tab==='clips'?clip===clips[i][0]:weapon===WEAPONS[i]
      button.setAttribute('aria-pressed',String(on))
    }
    if(tab==='warp'){
      const p=palettes[chapter]
      const arenaType=isBossLevel(stage)?'Boss':isEliteLevel(stage)?'Elita':startsChapter(stage)?'Początek etapu':'Walka z falami'
      detail.innerHTML=`<div class="destination" style="--accent:${p.mapColors.accent}">
        <div>${isBossLevel(stage)?skull:isEliteLevel(stage)?star:flag}</div>
        <small>Etap ${two(chapter+1)}</small><h3>${p.name}</h3>
        <strong>Arena ${stage} · ${arenaType}</strong>
        ${startsChapter(stage)||isBossLevel(stage)||isEliteLevel(stage)?'':`<select id="testEvent" aria-label="Wydarzenie w treningu">
          <option value="">Bez wydarzenia</option>
          ${Object.entries(events).map(([id,e])=>`<option value="${id}">${e.name}</option>`).join('')}
        </select>`}</div>
        <div class="admin-stages">${Array.from({length:CHAPTER_SIZE},(_,i)=>{
          const level=chapter*CHAPTER_SIZE+i+1
          return `<button data-stage="${level}" aria-pressed="${level===stage}">${level}${isBossLevel(level)?skull:isEliteLevel(level)?star:''}</button>`
        }).join('')}</div>
        ${control('go','Teleportuj na arenę '+stage,'Scan','btn primary')}
        ${control('chest','Skrzynia bez walki · '+((chapter+1)*CHAPTER_SIZE),'PackageOpen','btn admin-chest')}`
      return
    }
    const owned=run.inventory.find(item=>item.id===weapon.id)
    const selected=tab==='preview'?weaponRarity(weapon.id):Math.max(rank,owned?.rarity??0)
    const earned=isEvolved({...run,sandbox:false},weapon.id)
    const evolved=simulate||earned
    const sample={...run,sandbox:true,trainingForms:{[weapon.id]:evolved}}
    const stats=weaponStats(sample,{...owned,id:weapon.id,rarity:selected})
    const first=tab==='clips'&&pov
    detail.innerHTML=`<div class="admin-scene ${first?'first':''}">
      ${first?'':`<div class="uniform">${TEAM_COLORS.map((c,i)=>`<button aria-label="Gracz ${i+1}" data-color="${i}" aria-pressed="${i===color}" style="--accent:${c}"></button>`).join('')}</div>`}
      ${first?'':`<span>${icon('RotateCw')} Przeciągnij</span>`}</div>
      <div class="admin-name"><h3>${evolved?stats.name:weapon.name}</h3>
        ${tab!=='clips'?`<label class="admin-evo"><input type="checkbox" ${evolved?'checked':''} ${earned?'disabled':''}> Ewolucja</label>`:`<span>${weapon.type}</span>`}</div>`
    if(tab==='guns')detail.insertAdjacentHTML('beforeend',`
      <label class="admin-rarity">Rzadkość<select style="color:${colors[selected]}">
        ${rarities.map((title,i)=>`<option value="${i}" ${i===selected?'selected':''} ${i<owned?.rarity?'disabled':''}>${i+1} ★ · ${title}</option>`).join('')}</select>
        <b>${icon('Target')} ${stats.damage}${stats.pellets>1?' × '+stats.pellets:''}</b></label>
      <div class="admin-grant">${control('give','Wyposaż','Rifle','btn primary')}${control('all','Dodaj wszystkie','Plus','btn')}</div>`)
    else if(tab==='preview')detail.insertAdjacentHTML('beforeend',`
      <div class="audition" role="group" aria-label="Odsłuch dźwięków broni">
        ${[['fire','Strzał'],['reload','Przeładuj'],['aim','Celuj']].map(([key,title])=>control('listen-'+key,title,'Volume2')).join('')}
      </div>
      <button class="btn admin-chest" data-admin="showcase">${icon('PackageOpen')} Podgląd losowania
        <b style="color:${colors[selected]}">${selected+1} ★</b>
      </button>`)
    else detail.insertAdjacentHTML('beforeend',`
      <div class="admin-views">${control('player','Postać','Footprints')}${control('hands','Widok gracza','Focus')}</div>
      <div class="admin-rate">${control('pause',paused?'Odtwórz':'Pauza',paused?'Play':'Pause')}
        ${[.25,.5,1].map(value=>`<button data-speed="${value}" aria-pressed="${value===speed}">${String(value).replace('.',',')}×</button>`).join('')}</div>`)
    find('.admin-scene').prepend(preview.canvas)
    preview.select(weapon,selected,tab==='clips'?clip:'idle',first,color,evolved)
    if(tab==='clips')for(const button of root.querySelectorAll('.admin-views button'))
      button.setAttribute('aria-pressed',String((button.dataset.admin==='hands')===pov))
  }
  function apply(action){
    if(action==='go')teleport(stage,find('#testEvent')?.value)
    else if(action==='chest'){
      previewChest(game,(chapterIndex(stage)+1)*CHAPTER_SIZE)
      resume()
    }
    else{
      grant(game,weapon,Number(find('.admin-rarity select').value),action==='all',simulate)
      resume()
    }
  }
  root.onchange=e=>{
    if(e.target.id==='testEvent'&&!run.sandbox){
      notice.textContent=e.target.value
        ?'Podgląd wydarzenia nie zmienia zapisu kampanii i nie przyznaje nagród.'
        :defaultNotice
    }
    if(e.target.matches('.admin-evo input')){
      simulate=e.target.checked
      renderDetail()
    }
    if(e.target.matches('.admin-rarity select')){
      rank=Number(e.target.value)
      renderDetail()
    }
  }
  root.onclick=e=>{
    const button=e.target.closest('button')
    if(!button)return
    const {admin,gun,chapter,stage:level,speed:rate,color:tint}=button.dataset
    stopAudition()
    if(tab==='preview'&&admin?.startsWith('listen-'))return audition(admin.slice(7))
    if(tab==='preview'&&admin==='showcase')return showcase(weapon)
    sfx('click')
    if(admin==='back')return back()
    if(admin==='confirm'){dialog.close();return apply(pending)}
    if(admin==='cancel')return dialog.close()
    if(['give','all','go','chest'].includes(admin)){
      if(run.sandbox)return apply(admin)
      pending=admin
      const chest=admin==='chest'
      find('#admin-confirm').textContent=chest?'Przetestować skrzynię?':'Włączyć trening?'
      find('dialog p').textContent=admin==='go'&&find('#testEvent')?.value
        ?'Przetestujesz wydarzenie bez nagród i zmiany zapisu. Po wyjściu do menu możesz wznowić kampanię.'
        :chest
        ?'Trafisz przed skrzynię na oczyszczonej arenie. Test nie zmienia zapisu ani statystyk. Aby wrócić do kampanii, wyjdź do menu.'
        :'Z tej rozgrywki nie będzie można ustanawiać rekordów, zdobywać osiągnięć ani tworzyć pokoi. Pozostałe zapisy zachowają te możliwości.'
      return dialog.showModal()
    }
    if(tabs.some(([id])=>id===admin)){tab=admin;return renderTab()}
    if(gun!==undefined){weapon=WEAPONS[gun];rank=weaponRarity(weapon.id)}
    if(chapter!==undefined)stage=Number(chapter)*CHAPTER_SIZE+1
    if(level!==undefined)stage=Number(level)
    if(tint!==undefined)color=Number(tint)
    if(rate!==undefined)speed=Number(rate)
    if(admin==='pause')paused=!paused
    if(admin==='hands'||admin==='player')pov=admin==='hands'
    if(clips.some(([id])=>id===admin)){
      clip=admin
      paused=false
    }
    renderDetail()
  }
  // Close the confirmation first, keeping the in-game menu open.
  dialog.onkeydown=e=>{if(e.key==='Escape')e.stopPropagation()}
  renderTab()
  return {
    draw(t){if(tab!=='warp')preview.draw(t,paused&&tab==='clips'?0:speed)},
    dispose(){
      stopAudition()
      root.onclick=root.onchange=dialog.onkeydown=null
      dialog.close()
      preview.dispose()
    }
  }
}
