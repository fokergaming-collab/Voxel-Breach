import {logo} from './logo.js'
import {WEAPONS} from './weapons.js'
import {colors,rarities} from './progression.js'
import {perkIcon} from './perkArt.js'
import {chapterIndex} from './campaign.js'
import {heart,star,skull,flag,rounds,weaponIcon} from './sprites.js'
import {Volume2,VolumeX,Maximize,Minimize,Keyboard,Settings,ChartNoAxesColumn,ChevronsRight,ChevronLeft,ChevronRight,Mouse,Heart,Pause,Plus,X,PackageOpen,Target,Skull,ArrowLeft,ShieldPlus,Flame,Crosshair,Footprints,Droplet,Focus,Cross,BatteryCharging,Scan,Zap,RotateCw,ChevronsUp,Trophy,MoveRight,DoorOpen} from 'lucide'

const icons={Volume2,VolumeX,Maximize,Minimize,Keyboard,Settings,ChartNoAxesColumn,ChevronsRight,ChevronLeft,ChevronRight,Mouse,Heart,Pause,Plus,X,PackageOpen,Target,Skull,ArrowLeft,ShieldPlus,Flame,Crosshair,Footprints,Droplet,Focus,Cross,BatteryCharging,Scan,Zap,RotateCw,ChevronsUp,Trophy,MoveRight,DoorOpen}
icons.Play=[['path',{d:'M5 3V21L21 12Z',fill:'currentColor'}]]
icons.Knife=[['path',{d:'M3 19 9 13M6 11l7 7M10 12l5-6 7-4-2 7-7 6M2 19l3 3 6-6',fill:'currentColor'}]]
icons.Rifle=[['path',{d:'M1 7h5l2 1h2V6h6v2h5v1h3v2h-7l2 4-3 1-2-5h-3l-1 5H7l1-5H6l-4 3H1Z',fill:'currentColor','stroke-width':.8,transform:'rotate(-28,12,12)'}]]
export const $=id=>document.getElementById(id)
export function icon(name){
  return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[name].map(([tag,attr])=>'<'+tag+' '+Object.entries(attr).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</svg>'
}
export function btn(action,name,img,style=''){
  return `<button data-action="${action}" class="btn ${style}">${img?icon(img):''}<span>${name}</span>${style.includes('primary')?icon('ChevronsRight'):''}</button>`
}
export const square=(action,img,name)=>`<button class="square" title="${name}" aria-label="${name}" data-action="${action}">${icon(img)}</button>`
export function tools(muted){
  $('tools').innerHTML=square('sound',muted?'VolumeX':'Volume2',muted?'Włącz dźwięk':'Wycisz')+square('fullscreen',document.fullscreenElement?'Minimize':'Maximize',document.fullscreenElement?'Zamknij pełny ekran':'Pełny ekran')
}
export function initUI(muted){
  $('menu').innerHTML=`<div id="front">${logo}<nav>
    ${btn('play','Graj','Play','primary')}
    ${btn('arsenal','Arsenał','Rifle')}
    ${btn('stats','Statystyki','ChartNoAxesColumn')}
    ${btn('settings','Ustawienia','Settings')}
  </nav></div>
  <div id="tools"></div>
  <footer><button data-action="controls">${icon('Keyboard')} Sterowanie</button><small>V 1.6.0</small></footer>`
  tools(muted)
  $('sparks').innerHTML=Array.from({length:34},()=>`<i style="left:${Math.random()*65}%;animation-delay:-${Math.random()*8}s;animation-duration:${4+Math.random()*7}s;bottom:${Math.random()*52}%"></i>`).join('')
  $('hud').innerHTML=`
    <div id="shade"></div><div id="danger"></div><div id="damageDir"></div>
    <div id="radar"><canvas width="352" height="384" id="map" aria-label="Minimapa areny"></canvas></div>
    <div id="stageBox" class="outlined">
      <div id="stageLine">${flag}<span class="stage-label">Poziom</span><span id="stage"></span></div>
      <div id="threats">${skull}<span id="objective"></span></div>
    </div>
    <div id="experience">
      <div id="xpTrack"><div class="bar"><i id="exp"></i></div><span id="xp" class="outlined"></span></div>
      <div id="badge">${star}<span id="level"></span></div>
      <span class="outlined" id="gain"></span>
    </div>
    <div id="boss" hidden><span class="outlined"></span><div class="bar"><i></i></div></div>
    <div id="status" class="outlined"><div id="heart">${heart}<div id="life">${heart}</div></div><span id="hp"></span></div>
    <div id="weapon" class="outlined"><div id="gun"></div><span id="ammo"></span><span id="mag"></span>${rounds}</div>
    <div id="reticle"></div><div id="optic" class="optic"></div>
    <div id="mobility" class="outlined"><div id="slideDial">${icon('ChevronsRight')}</div><span id="slideState"></span></div>
    <div id="marker"></div><div id="reload" hidden>Przeładowanie<div class="bar thin"><i></i></div></div>
    <div id="messages" class="outlined"></div><div id="prompt" class="outlined"></div><div id="intro"></div>
    <div id="transition" hidden></div>`
  $('touch').innerHTML=`<div id="stick"><i></i></div><div id="look"></div><div class="touch-top">${square('pause','Pause','Pauza')}${square('cycle','Rifle','Zmień broń')}</div>
    <button id="shoot">${icon('Crosshair')}</button><button id="aim">${icon('Focus')}</button>
    <button id="jump" aria-label="Skok">${icon('ChevronsUp')}</button>
    <button id="knife" aria-label="Cios nożem">${icon('Knife')}</button>
    <button id="slide" aria-label="Wślizg">${icon('ChevronsRight')}</button><button id="refill">${icon('RotateCw')}</button><button id="use" hidden>E</button>`
}
export function panel(title,content,subtitle='',cls='',close=true){
  return `<section class="panel ${cls}">${close?square('back','X','Wróć'):''}
    ${subtitle?'<small>'+subtitle+'</small>':''}<h2>${title}</h2>${content}</section>`
}
export function controlsPage(){
  const controls=[['W A S D','Ruch'],['Shift','Sprint'],['Spacja','Skok / pomiń film'],['C','Wślizg'],['LPM','Strzał'],['PPM','Celowanie'],['V','Cios nożem'],['R','Przeładowanie'],['1–0 / Rolka','Zmiana broni'],['E','Skrzynia / portal'],['Q','Zostaw broń'],['Esc / P','Pauza']]
  return panel('Sterowanie',`<div class="keys">${controls.map(([key,desc])=>'<div><span>'+desc+'</span><kbd>'+key+'</kbd></div>').join('')}</div>
    <p>W połowie każdego etapu czeka elita, a na końcu boss i skrzynia z bronią. Gdy zdobędziesz awans, pokonaj pozostałych wrogów i wybierz kartę (1–3). Potem przejdź przez portal.</p>
    <p class="mobileInfo">Na ekranie dotykowym poruszaj się lewym kciukiem. Przeciągaj po prawej stronie, aby celować. Przytrzymaj celownik, aby strzelać.</p>`)
}
export function scorePage(stats){
  return panel('Statystyki',`<div class="records">${[['Trophy','Najwyższy poziom gry',stats.best],['ChevronsUp','Najwyższy poziom postaci',stats.lvl],['Skull','Eliminacje',stats.kills],['Target','Pokonani bossowie',stats.bosses],['Play','Rozgrywki',stats.runs],['Rifle','Odkryte bronie',stats.unlocked.length+' / '+WEAPONS.length]].map(([i,k,v])=>'<div>'+icon(i)+k+'<b>'+v+'</b></div>').join('')}</div><p>Wyniki zapisane w tej przeglądarce.</p>`)
}
export function armoryPage(index,stats){
  const w=WEAPONS[index]
  return panel('Arsenał',`<div class="spin">${square('prev','ChevronLeft','Poprzednia broń')}<canvas id="preview"></canvas>${square('next','ChevronRight','Następna broń')}</div>
    <small>${w.type} &nbsp; / &nbsp; ${stats.unlocked.includes(w.id)?'Odkryto':'Do odkrycia'}</small><h3>${w.name}</h3>
    <div class="numbers"><div>Obrażenia<b>${w.damage}${w.pellets>1?' × '+w.pellets:''}</b></div><div>Strzały / s<b>${(1/w.interval).toFixed(1)}</b></div><div>Magazynek<b>${w.mag}</b></div></div>
    <div class="audition">${[['fire','Strzał'],['reload','Przeładuj'],['aim','Celuj']].map(([key,title])=>`<button data-action="listen-${key}">${icon('Volume2')}${title}</button>`).join('')}</div>
    <div class="catalog">${WEAPONS.map((g,i)=>`<button aria-label="${g.name}" title="${g.name}" aria-pressed="${i===index}" style="--paint:#${g.color.toString(16).padStart(6,'0')}" data-action="view${i}">${weaponIcon(g.id)}</button>`).join('')}</div>`,'','wide centered armory')
}
export function cardsPage(r,cards){
  const progress=r.pending>1?`<span>Pozostało ${r.pending}</span>`:''
  return `<section class="upgrades" aria-labelledby="perk-title">
    <div class="perk-progress"><span>${flag} Arena ${r.stage} ukończona</span>
      <span>${star} Poziom postaci ${r.level-r.pending+1}</span>${progress}</div>
    <h2 id="perk-title" class="outlined">Wybierz <span>ulepszenie</span></h2>
    <div class="cards">${cards.map((c,i)=>`<button data-action="card${i}" aria-keyshortcuts="${i+1}"
      style="--rarity:${colors[c.rarity]};--order:${i}">
      <span class="perk-frame">
        <span class="perk-rank">${rarities[c.rarity]}</span>
        <span class="perk-scene">${perkIcon(c.key)}<i></i><i></i><i></i><i></i></span>
        <span class="perk-name">${c.name}</span>
        <b>${c.bonus}</b><span class="perk-label">${c.label}</span>
        <span class="perk-type">${c.mod?'Moduł broni · '+(r.mods[c.key]+1)+'/3':'Cecha gracza'}<kbd>${i+1}</kbd></span>
      </span>
    </button>`).join('')}</div>
  </section>`
}
export function pausePage(r,name){
  return panel('Pauza',`<nav>${btn('resume','Wznów','Play','primary')}${btn('controls','Sterowanie','Keyboard')}${btn('settings','Ustawienia','Settings')}${btn('leave','Zakończ grę','DoorOpen')}</nav>`,`Etap ${chapterIndex(r.stage)+1} · ${name}<br>Poziom gry ${r.stage} · Postać ${r.level}`,'',false)
}
export function endPage(r,won=false){
  const t=Math.floor(r.elapsed)
  return panel(won?'Zwycięstwo!':'Koniec gry',`${won?'<div class="victory">'+icon('Trophy')+' 10 etapów · 10 bossów</div>':''}
    <div class="numbers"><div>Poziom gry<b>${r.stage}</b></div><div>Eliminacje<b>${r.kills}</b></div><div>Czas<b>${Math.floor(t/60)}:${('0'+t%60).slice(-2)}</b></div></div>
    <nav>${btn('play','Zagraj ponownie','RotateCw','primary')}${btn('home','Menu główne','ArrowLeft')}</nav>`,'Poziom postaci '+r.level,'centered',false)
}
