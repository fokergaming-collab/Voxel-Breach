import {rankModes,modeForSize} from './rankRules.js'
import {gem,revengeStats,revengeEnd} from './revenge.js'
import {classFor} from './classes.js'
import {logo} from './logo.js'
import {Network,Users,Save,Copy,Clock3,Radio,LockKeyhole} from 'lucide'
import {TEAM_COLORS} from './teammate.js'
import {WEAPONS} from './weapons.js'
import {colors,rarities,weaponRarity,rarityIndex,rarityRank} from './rarity.js'
import {mastery} from './mastery.js'
import {weaponFamily,families} from './skills.js'
import {perkIcon} from './perkArt.js'
import {EVOLUTIONS,coreKey,evolutionColor} from './evolutions.js'
import {evolutionArt} from './evolutionArt.js'
import {freshRun,perkNames,weaponStats} from './progression.js'
import {arsenalById} from './arsenal.js'
import {chapterIndex,enemyHealthScale} from './campaign.js'
import {heart,star,skull,flag,rounds,weaponIcon} from './sprites.js'
import {Volume2,VolumeX,Maximize,Minimize,Keyboard,Settings,ChartNoAxesColumn,ChevronsRight,ChevronLeft,ChevronRight,Mouse,Heart,Pause,Plus,X,PackageOpen,Target,Skull,ArrowLeft,ShieldPlus,Flame,Crosshair,Footprints,Droplet,Focus,Cross,BatteryCharging,Scan,Zap,RotateCw,ChevronsUp,Trophy,MoveRight,DoorOpen} from 'lucide'

const icons={Volume2,VolumeX,Maximize,Minimize,Keyboard,Settings,ChartNoAxesColumn,ChevronsRight,ChevronLeft,ChevronRight,Mouse,Heart,Pause,Plus,X,PackageOpen,Target,Skull,ArrowLeft,ShieldPlus,Flame,Crosshair,Footprints,Droplet,Focus,Cross,BatteryCharging,Scan,Zap,RotateCw,ChevronsUp,Trophy,MoveRight,DoorOpen}
Object.assign(icons,{Network,Users,Save,Copy,Clock3,Radio,LockKeyhole})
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
export function updateFullscreen(){
  $('fullscreenTool').innerHTML=square('fullscreen',document.fullscreenElement?'Minimize':'Maximize',document.fullscreenElement?'Zamknij pełny ekran':'Pełny ekran')
}
function mapKey(paused=false,arena){
  const entries=[['terrain','Teren'],['chest','Skrzynia'],['portal','Portal'],['pickup',paused?'Apteczka':'Apteczki <b id="medCount">0</b>']]
  if(paused)entries.push(['barrel','Beczka'],['site',arena.mechanics.hint.split(' • ')[0]])
  return `<div class="map-key" id="${paused?'pauseKey':'radarKey'}">${entries.map(([key,label])=>
    `<span class="key-${key}"><canvas aria-hidden="true" width="36" height="36" data-symbol="${key}"></canvas>${label}</span>`).join('')}</div>`
}
export function initUI(){
  $('menu').innerHTML=`<div id="front">${logo}<nav>
    ${btn('play','Graj solo','Play','primary')}
    ${btn('coop','Kooperacja','Users')}
    ${btn('classes','Klasy','ShieldPlus')}
    <button class="btn" data-action="skills">${icon('Network')}<span>Umiejętności</span><b id="skillPoints"></b></button>
    <button class="btn" data-action="arsenal">${icon('Rifle')}<span>Arsenał</span><b id="newWeapons" hidden></b></button>
    ${btn('stats','Statystyki','ChartNoAxesColumn')}
    ${btn('settings','Ustawienia','Settings')}
  </nav></div>
  <div id="menuTools">
    <button id="wallet" class="square" title="Diamenty za zemstę · Otwórz klasy" data-action="wallet">${gem}<b>0</b></button>
    <div id="tools">
      <div id="menuMixer">
        <button id="speaker" data-action="sound" class="square" title="Głośność muzyki menu"
          aria-label="Głośność muzyki menu" aria-controls="menuAudio" aria-expanded="false">
          ${icon('Volume2')}${icon('VolumeX')}
        </button>
        <div id="menuAudio" hidden>
          <label for="menuVolume">Muzyka menu</label><output for="menuVolume" id="menuPercent"></output>
          <input type="range" min="0" max="100" id="menuVolume">
        </div>
      </div>
      <div id="fullscreenTool"></div>
    </div>
  </div>
  <footer><button data-action="controls">${icon('Keyboard')} Sterowanie</button><button data-action="slots">${icon('Save')} <span></span></button><small>V 3.3.0</small></footer>`
  updateFullscreen()
  $('sparks').innerHTML=Array.from({length:34},()=>`<i style="left:${Math.random()*65}%;animation-delay:-${Math.random()*8}s;animation-duration:${4+Math.random()*7}s;bottom:${Math.random()*52}%"></i>`).join('')
  $('hud').innerHTML=`
    <div id="shade"></div><div id="powerLight" hidden></div><div id="power" class="ability"></div><div id="danger"></div><div id="damageDir"></div>
    <div id="sideFeed"><div id="team" class="outlined"></div><div id="rewards" role="status" aria-atomic="true"></div></div><div id="teamNotice"></div>
    <div id="radar"><canvas width="352" height="384" id="map" aria-label="Minimapa areny"></canvas>${mapKey()}</div>
    <div id="stageBox" class="outlined">
      <div id="stageLine">${flag}<span class="stage-label">Poziom</span><span id="stage"></span></div>
      <div class="combatLine">
        <div id="threats">${skull}<span id="objective"></span></div>
      </div>
      <div id="eventBadge" hidden></div>
    </div>
    <div id="meteorAlarm" hidden>Uwaga, meteor!</div>
    <div id="experience">
      <div id="xpTrack"><div class="bar"><i id="exp"></i></div><span id="xp" class="outlined"></span></div>
      <div id="badge">${star}<span id="level"></span></div>
      <span class="outlined" id="gain"></span>
      <div id="streak" hidden>
        <svg viewBox="0 0 18 21" aria-hidden="true" shape-rendering="crispEdges">
          <path fill="#141126" d="M5 0h5v2h2v2h2v4h3v3h1v6h-2v2h-3v2H5v-2H2v-2H0v-7h2V6h3z"/>
          <path fill="var(--hot)" d="M7 2h2v1h2v3h1v5h2V9h1v3h1v4h-2v2h-2v1H6v-1H4v-2H2v-5h1V9h1v3h2V8h2V5H7z"/>
          <path fill="var(--flare)" d="M9 7h1v4h1v3h2v3h-2v2H7v-1H5v-4h2v-2h2z"/>
          <path fill="#fffdf0" d="M8 14h2v2h1v2h-1v1H8v-1H7v-2h1z"/>
        </svg>
        <span></span><b id="streakXP"></b><i></i>
      </div>
    </div>
    <div id="boss" hidden><span class="outlined"></span><div class="bar"><i></i></div></div>
    <div id="status" class="outlined"><div id="heart">${heart}<div id="life">${heart}</div></div><span id="hp"></span></div>
    <div id="weapon" class="outlined"><div id="gun"></div><span id="ammo"></span><span id="mag"></span>${rounds}</div>
    <div id="reticle"></div><div id="optic" class="optic"></div>
    <div id="mobility" class="outlined"><div id="slideDial">${icon('ChevronsRight')}</div><span id="slideState"></span></div>
    <div id="marker"></div><div id="reload" hidden>Przeładowanie<div class="bar thin"><i></i></div></div>
    <div id="messages" class="outlined"></div><div id="prompt" class="outlined"></div><div id="intro"></div>
    <div id="transition" hidden></div>`
  $('touch').innerHTML=`<div id="look"></div><div id="stick" role="group" aria-label="Ruch i sprint"><i></i></div><div class="touch-top">${square('pause','Pause','Pauza')}${square('cycle','Rifle','Zmień broń')}</div>
    <button id="powerTouch" class="ability" aria-label="Umiejętność klasy"></button><button id="shoot" aria-label="Strzelaj">${icon('Crosshair')}</button><button id="aim" aria-label="Celuj" aria-pressed="false">${icon('Focus')}</button>
    <button id="jump" aria-label="Skok">${icon('ChevronsUp')}</button>
    <button id="crouch" aria-label="Kucanie" aria-pressed="false">${icon('ChevronsUp')}</button>
    <button id="knife" aria-label="Cios nożem">${icon('Knife')}</button>
    <button id="slide" aria-label="Wślizg">${icon('ChevronsRight')}</button><button id="refill" aria-label="Przeładuj">${icon('RotateCw')}</button><button id="use" aria-label="Interakcja" hidden>E</button>`
}
export function panel(title,content,subtitle='',cls='',close=true){
  return `<section class="panel ${cls}">${close?square('back','X','Wróć'):''}
    ${subtitle?'<small>'+subtitle+'</small>':''}<h2>${title}</h2>${content}</section>`
}
export function controlsPage(){
  const controls=[['W A S D','Ruch'],['Shift','Sprint'],['Spacja','Skok / pomiń animację'],['C','Wślizg'],['X','Kucanie (przytrzymaj)'],['LPM','Strzał'],['PPM','Celowanie'],['V','Cios nożem'],['F','Umiejętność klasy'],['R','Przeładowanie'],['1–3 / Rolka','Zmiana broni'],['Q','Poprzednia broń'],['E','Skrzynia / portal'],['Q','Zostaw broń w skrzyni'],['Esc / P','Pauza']]
  return panel('Sterowanie',`<div class="keys">${controls.map(([key,desc])=>'<div><span>'+desc+'</span><kbd>'+key+'</kbd></div>').join('')}</div>
    <p>Drzewa i budynki na minimapie to stałe elementy terenu. Zielony plus oznacza apteczkę. Podejdź do niej, żeby odzyskać zdrowie. Liczba pod mapą pokazuje, ile apteczek zostało.</p>
    <p>Na arenie 5 miniboss zostawia skrzynię z bronią automatyczną. Kolejne skrzynie czekają po każdym bossie. Pokonaj wszystkich wrogów, wybierz karty za awanse (1–3) i otwórz skrzynię przed przejściem przez portal.</p>
    <p>Możesz nieść trzy bronie. Gdy zabraknie miejsca, kliknij kartę broni lub naciśnij 1–3, aby porównać ją z nagrodą. Potwierdź wymianę klawiszem E albo zostaw nagrodę w skrzyni klawiszem Q.</p>
    <p>Kucnij, celuj i strzelaj krótkimi seriami. Do 50. areny nóż zabija dwoma cięciami lub jednym trafieniem krytycznym. Potem słabnie.</p>
    <p>Wybierz klasę i wydaj punkty umiejętności przed startem. Te premie obowiązują od początku do końca podejścia, także po wczytaniu zapisu. Zaczynasz z 3 pkt. Co 12 eliminacji zdobywasz 1 pkt, a za każdego bossa kolejne 2 pkt.</p>
    <p>Każda broń ma ewolucję. Sprawdź w Arsenale parę kart, zakończ walkę z wybraną bronią i zbierz obie karty w jednej rozgrywce. Ewolucja działa do końca gry, a odkryty model zostaje w Arsenale. Stałe umiejętności nie zastępują kart.</p>
    <p>„1 na …” to stały indeks rzadkości broni. Szanse w danej skrzyni zależą od dostępnych modeli, odkryć i umiejętności z gałęzi Fortuna.</p>
    <p>Efekty dźwiękowe skrzyni powstały z użyciem ElevenLabs (elevenlabs.io).</p>
    <p class="mobileInfo">Na ekranie dotykowym poruszaj się lewym kciukiem. Przeciągaj po prawej stronie, aby celować. Przytrzymaj celownik, aby strzelać. Dotknij strzałek w dół, żeby kucnąć lub wstać.</p>`)
}
export function scorePage(stats,name){
  return panel('Statystyki',`<div class="records">${[['Trophy','Najwyższy poziom gry',stats.best],['ChevronsUp','Najwyższy poziom postaci',stats.lvl],['Skull','Eliminacje',stats.kills],['Flame','Najdłuższa seria solo',stats.streak||0],['Target','Pokonani bossowie',stats.bosses],['Play','Rozgrywki',stats.runs],['Rifle','Odkryte bronie',stats.unlocked.length+' / '+WEAPONS.length]].map(([i,k,v])=>'<div>'+icon(i)+k+'<b>'+v+'</b></div>').join('')}</div>${revengeStats()}<p>${name?'Wyniki tego konta są synchronizowane z chmurą.':'Wyniki zapisane w tej przeglądarce.'}</p>`,name)
}
const polishNames=new Intl.Collator('pl',{numeric:true})
export function catalogWeapons(filter,order='rarity',unlocked){
  const list=WEAPONS.filter(w=>!filter||weaponFamily(w)===filter||String(weaponRarity(w.id))===filter)
  const byRarity=(a,b)=>rarityRank(a.id)-rarityRank(b.id)
  if(order==='rarity')return list.sort(byRarity)
  const hidden=unlocked?list.filter(w=>!unlocked.includes(w.id)).sort(byRarity):[]
  const known=unlocked?list.filter(w=>unlocked.includes(w.id)):list
  if(order==='name')known.sort((a,b)=>polishNames.compare(a.name,b.name))
  else{
    const xp=new Map(known.map(g=>[g,mastery(g.id).xp]))
    known.sort((a,b)=>xp.get(b)-xp.get(a)||byRarity(a,b))
  }
  return known.concat(hidden)
}
const lockArt='<svg class="seal" viewBox="0 0 18 20" aria-hidden="true"><path fill="#0b1120" d="M4 0h10v2h2v5h2v13H0V7h2V2h2z"/><path fill="#dbeaff" d="M5 2h8v2h1v5h-3V5H7v4H4V4h1z"/><path fill="currentColor" d="M2 9h14v9H2z"/><path fill="#fff" opacity=".6" d="M2 9h14v1H2z"/><path fill="#14223a" d="M7 11h4v3h-1v2H8v-2H7z"/></svg>'
export function catalogCard(g,collection,selected=false){
  const {id}=g,tier=weaponRarity(id),grade=colors[tier],index=WEAPONS.indexOf(g)
  const pending=collection.pending.includes(id)
  if(pending||!collection.unlocked.includes(id)){
    const label=pending?'Nowe odkrycie':'Nieodkryta broń · Znajdź w skrzyni'
    return `<button disabled class="sealed" aria-label="${label}" title="${label}" style="--grade:${grade}" ${pending?'data-reveal="'+id+'"':''}>
      <i aria-hidden="true">${weaponIcon(id)}</i>${lockArt}</button>`
  }
  const evolved=collection.evolutions.includes(id)
  return `<button aria-label="${g.name}" title="${g.name} · ${rarities[tier]} · ${tier+1} ★${evolved?' · '+EVOLUTIONS[id].name:''}" aria-pressed="${selected}" style="--grade:${grade};--paint:#${g.color.toString(16).padStart(6,'0')}" data-action="view${index}">${weaponIcon(id)}${evolved?'<i class="evo-gem"></i>':''}</button>`
}
function armoryDetails(base,collection,mods,form){
  if(!base)return `<article class="empty-arsenal">${lockArt}<h3>Nieodkryta broń</h3>Otwieraj skrzynie w grze, aby odkryć broń z tej grupy.</article>`
  const {id}=base,tier=weaponRarity(id),recipe=EVOLUTIONS[id]
  const known=collection.evolutions.includes(id)
  form=known&&form
  const w=form?weaponStats({...freshRun(),bonuses:{[recipe.requires]:1,[coreKey(id)]:1}},{id,rarity:0}):base
  return `<div class="spin">${square('prev','ChevronLeft','Poprzednia broń')}<canvas id="preview"></canvas>${square('next','ChevronRight','Następna broń')}</div>
    <small class="armory-grade" style="color:${colors[tier]}"><span>${'★'.repeat(tier+1)}</span> ${rarities[tier]} <em>Rzadkość ${rarityIndex(w.id)}</em></small>
    <small>${w.type} &nbsp; / &nbsp; ${form?'Ewolucja':'Odkryto'}</small><h3>${w.name}</h3>
    <div class="weapon-note">${w.effect||(w.auto?'Ogień ciągły':'Ogień pojedynczy')}</div>
    <div class="fittings" role="group" aria-label="Podgląd dodatków od 0 do 3">${[['scope','Celownik'],['barrel','Lufa'],['grip','Chwyt'],['mag','Magazynek']].map(([key,title])=>
      `<button data-action="fit-${key}" title="Podgląd wyglądu dodatku (0–3)">${title} <b>${mods[key]||0}</b></button>`).join('')}</div>
    <div class="numbers" aria-label="Statystyki podstawowe"><div>Obrażenia<b>${w.damage}${w.pellets>1?' × '+w.pellets:''}</b></div><div>Strzały / s<b>${(1/w.interval).toFixed(1)}</b></div><div>Magazynek<b>${w.mag}</b></div></div>
    <button id="evolutionPreview" style="--evo:${evolutionColor(id)}" aria-pressed="${form}" ${known?'':'disabled'}>
      <span class="evo-seal">${evolutionArt(id)}</span>
      <span class="evo-hint"><strong>${known?(form?'Wróć do broni · '+base.name:'Zobacz ewolucję · '+recipe.name):'Ukryta ewolucja · ???'}</strong>
        <span>${perkIcon(recipe.requires)}${perkNames[recipe.requires]} <b>+</b> ${recipe.core}</span>
      </span>
      ${known?icon('ChevronRight'):'<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 14v4"/></svg>'}
    </button>`
}
export function armoryPage(index,collection,mods={},filter='',order='rarity',form=false,slot=1){
  const {unlocked,pending,evolutions}=collection
  const list=catalogWeapons(filter,order,unlocked)
  const base=list.find(w=>w===WEAPONS[index]&&unlocked.includes(w.id)&&!pending.includes(w.id))
  const options=(entries,selected=filter)=>entries.map(([key,name])=>`<option value="${key}" ${key===selected?'selected':''}>${name}</option>`).join('')
  return panel('Arsenał',`${armoryDetails(base,collection,mods,form)}
    <div class="catalog-tools"><label>Sortuj <select id="weaponSort" aria-label="Sortowanie broni">
      ${options([['rarity','Rzadkość'],['name','Nazwa'],['mastery','Mistrzostwo']],order)}</select></label>
      <label>Filtruj <select id="weaponFilter" aria-label="Rodzaj lub rzadkość broni"><option value="">Wszystkie bronie</option>
      <optgroup label="Rodzaj">${options(Object.entries(families))}</optgroup>
      <optgroup label="Rzadkość">${options(Object.entries(rarities.map((title,i)=>i+1+' ★ · '+title)))}</optgroup></select></label>
      <span>Zapis 0${slot}</span>
      <strong class="evo-score">Broń <b id="weaponCount">${unlocked.length-pending.length}</b> / ${WEAPONS.length} &nbsp; · &nbsp; Ewolucje ${evolutions.length} / ${WEAPONS.length}</strong></div>
    <div class="catalog">${list.map(g=>catalogCard(g,collection,g===base)).join('')}</div>`,'','wide centered armory')
}
function upgradeType(c,r){
  const id=c.path||c.evolution
  const type=c.mod?'Moduł broni · '+(r.mods[c.key]+1)+'/3':'Cecha gracza'
  if(!id)return type
  return `<span class="evo-step" style="--evo:${evolutionColor(id)}">${evolutionArt(id)} ${arsenalById.get(id).name} · ${c.path?'1':'2'}/2</span>`
}
export function cardsPage(r,cards){
  const progress=r.pending>1?`<span>Pozostało ${r.pending}</span>`:''
  return `<section class="upgrades" aria-labelledby="perk-title">
    <div class="perk-progress"><span>${flag} Arena ${r.stage} ukończona</span>
      <span>${star} Poziom postaci ${r.level-r.pending+1}</span>${progress}</div>
    <h2 id="perk-title" class="outlined">Wybierz <span>ulepszenie</span></h2>
    <div class="cards">${cards.map((c,i)=>`<button data-action="card${i}" aria-keyshortcuts="${i+1}"
      class="${c.evolution?'evo-card':''}" style="--rarity:${c.evolution?evolutionColor(c.evolution):colors[c.rarity]};--order:${i}">
      <span class="perk-frame">
        <span class="perk-rank">${c.evolution?'Ewolucja':rarities[c.rarity]}</span>
        <span class="perk-scene">${c.evolution?'<span class="perk-art">'+evolutionArt(c.evolution)+'</span>':perkIcon(c.key)}<i></i><i></i><i></i><i></i></span>
        <span class="perk-name">${c.evolution?EVOLUTIONS[c.evolution].name:c.name}</span>
        <b>${c.evolution?c.name:c.bonus}</b><span class="perk-label">${c.label}</span>
        <span class="perk-type">${upgradeType(c,r)}<kbd>${i+1}</kbd></span>
      </span>
    </button>`).join('')}</div>
  </section>`
}
export function pausePage(game,slot){
  const {run:r,arena,coop}=game, t=Math.floor(r.elapsed),two=n=>String(n).padStart(2,'0')
  const guest=coop?.guest
  const mode=coop?'Drużyna ×'+coop.room.members.length:r.sandbox?'Trening':'Solo'
  return `<section class="panel pauseBoard" aria-label="${coop?'Menu':'Pauza'}">
    <header><h2><i></i>${coop?'Menu':'Pauza'}</h2><div>${icon('Clock3')}${two(Math.floor(t/60))}:${two(t%60)}</div></header>
    <div class="mission">
      <small>Etap ${two(chapterIndex(r.stage)+1)} · Arena ${two(r.stage)}</small>
      <h3>${arena.name}</h3>
      <canvas id="pauseMap" width="352" height="384" aria-label="Mapa areny"></canvas>
      ${mapKey(true,arena)}
      <div class="vitals"><span>${heart}${r.hp}/${r.maxHp}</span><span>${star}Poz. ${r.level}</span><span>${skull}${r.kills}</span></div>
    </div>
    <nav>
      <div class="modeTag">${classFor(r.classId).name} · ${mode} <span>${coop?'Gra trwa':'Zapis 0'+slot}</span></div>
      ${btn('resume','Wznów','Play','primary')}
      ${guest||r.preview?'':btn('save','Zapisz grę','Save')}
      ${btn('settings','Ustawienia','Settings')}
      ${btn('controls','Sterowanie','Keyboard')}
      ${guest||r.sandbox?btn('leave',guest?'Opuść drużynę':r.preview?'Zakończ podgląd':'Zapisz i wyjdź','DoorOpen'):btn('surrender','Poddaj się','Skull')}
      ${coop?'<p>'+(guest?'Zapis rozgrywki prowadzi gospodarz.':'Poddanie zakończy grę całej drużyny.')+'</p>':''}
    </nav>
  </section>`
}
export function coopPage(slot,saved){
  const blocked=saved?.mode==='solo'||saved?.run.sandbox
  const label=saved?.run.sandbox?'Trening':rankModes[saved?.mode]??'Kooperacja'
  const info='Zapis 0'+slot+(saved?' · '+label+' · Arena '+saved.run.stage:' · Nowa gra')
  return panel('Kooperacja',`<div class="hostInfo">${info}</div>
    ${blocked?'<p>Ten zapis działa tylko solo. Aby utworzyć pokój, wybierz wolny zapis lub zapis drużyny.</p>'+btn('slots','Wybierz zapis','Save'):
      (saved?.mode==='team'?'<p>To starszy zapis drużyny. Liczba graczy przy wznowieniu ustali jego tryb na stałe.</p>':'')+btn('create','Utwórz pokój','Plus','primary')}
    ${saved&&!blocked?btn('surrender','Zakończ zapisane podejście','Skull'):''}
    <div class="divider">lub dołącz kodem</div>
    <div class="joinRow"><input id="roomCode" maxlength="9" placeholder="KOD GRY" aria-label="Kod pokoju" autocomplete="off" spellcheck="false">${btn('join','Dołącz','Users')}</div>
    <p>Zdobywacie XP razem. Każdy wybiera swoje ulepszenia i otwiera tę samą skrzynię po własną broń. Drużyna korzysta z drzewka umiejętności gospodarza. Gospodarz otwiera portal i zapisuje grę.</p>
    <p>Graj z zaufanymi osobami. WebRTC może ujawnić im Twój adres IP. W razie potrzeby dane gry prześle serwer Vercel.</p>`,
    '2–4 graczy · online','roomPanel')
}
export function lobbyPage(room){
  const n=room.members.length,limit=room.requiredSize||4
  const mode=rankModes[modeForSize(limit)]
  return panel('Drużyna',`<button data-action="copy" class="copyCode" title="Kopiuj kod"><span>Kod pokoju</span><strong>${room.code}</strong>${icon('Copy')}</button>
    <div class="squad">${[0,1,2,3].slice(0,limit).map(id=>{
      const active=room.members.includes(id)
      return `<div style="--unit:${active?TEAM_COLORS[id]:'#8694af'}">${icon(active?'Radio':'Plus')} ${active?(id?'Gracz '+(id+1):'Gospodarz'):'Wolne'}${id===room.id?'<b>Ty</b>':''}</div>`
    }).join('')}</div>
    <p>Przeciwnicy mają ${enemyHealthScale(n).toLocaleString("pl-PL")}× PZ. ${room.host?'Zaproś znajomych kodem przed startem.':'Czekaj na start gry u gospodarza.'}</p>
    ${room.requiredSize&&n<limit?'<p>Zapis '+mode+' wymaga '+limit+' graczy.</p>':''}
    ${room.canLaunch?btn('launch',room.requiredSize?'Wznów · '+mode:'Rozpocznij','Play','primary'):''}`,
    (room.requiredSize?mode:'Połączono')+' · '+n+'/'+limit,'roomPanel')
}
const secretFile=`<details class="secret-file">
  <summary>
    <svg viewBox="0 0 24 20" fill="#14152a" shape-rendering="crispEdges" aria-hidden="true">
      <path d="M1 1h9v2h2v1h10v2h2v12h-2v2H2v-2H0V2h1z"/>
      <path fill="#ed8734" d="M2 3h7v2h2v1h10v10H2z"/>
      <path fill="#fff3cd" d="M4 7h15v7H4z"/>
      <path fill="#ffb534" d="M2 10h10V9h2V8h8v9h-1v1H3v-1H2z"/>
      <path fill="#ffe783" d="M2 10h10V9h2V8h8v2h-8v1h-2v1H2z"/>
      <path fill="#d63b63" d="M9 13h2v1h2v-1h2v2h-1v1h-1v1h-2v-1h-1v-1H9z"/>
    </svg>
    <span>Akta 101<em>Odtajnij czat</em><em>Zwiń czat</em></span>
    <b>Freaky</b>${icon('ChevronRight')}
  </summary>
  <div class="secret-chat">
    <strong>Akta Epsteina · 03:17</strong>
    <div>Władca Otchłani</div>
    <q>jeff, k***a, chodziło mi o wyspę w minecrafcie</q>
    <i>Władca Otchłani opuścił grupę.</i>
  </div>
</details>`

export function endPage(r,won=false,guest=false){
  const t=Math.floor(r.elapsed)
  return panel(r.preview?'Koniec podglądu':won?'Zwycięstwo!':'Koniec gry',`${won&&!r.preview?'<div class="victory">'+icon('Trophy')+' 10 etapów · 10 bossów</div>':''}
    <div class="numbers"><div>Poziom gry<b>${r.stage}</b></div><div>Eliminacje<b>${r.kills}</b></div><div>Czas<b>${Math.floor(t/60)}:${('0'+t%60).slice(-2)}</b></div></div>
    ${won&&!r.preview?secretFile:''}
    ${!won&&!r.sandbox?revengeEnd():''}
    <nav>${guest||r.preview?'':btn('play','Zagraj ponownie','RotateCw','primary')}${btn('home','Menu główne','ArrowLeft')}</nav>`,'Poziom postaci '+r.level,'centered',false)
}
