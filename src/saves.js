import {gameStorage,accountName} from './profileStore.js'
import {rankModes} from './rankRules.js'
import {WEAPONS} from './arsenal.js'
import {LAST_LEVEL} from './campaign.js'
import {freshRun,isStarterChest,loot,stageHasChest,migrateLoadout} from './progression.js'
import {movement} from './motion.js'
import {btn,icon,panel,square} from './ui.js'
import {heart,star} from './sprites.js'
import {logo} from './logo.js'

const slots=[1,2,3]
const key=slot=>'vb1.slot'+slot
const format=2

// Format 1 had no party size. A team streak is written by the host after
// a co-op kill. Use a single matching team record if one exists. Otherwise
// keep a confirmed team save co-op only until its first new checkpoint.
export function saveMode(data,records={}){
  if(!data?.run)return null
  if(data.format===format)return typeof data.mode==='string'&&Object.hasOwn(rankModes,data.mode)?data.mode:null
  if(data.format!==1)return null
  if(data.run.sandbox||data.run.teamStreak!==true)return 'solo'
  const candidates=Object.keys(rankModes).filter(mode=>mode!=='solo'&&records?.[mode]?.best>=data.run.stage)
  return candidates.length===1?candidates[0]:'team'
}
export function fitsMode(saved,mode){
  if(!Object.hasOwn(rankModes,mode))return false
  if(!saved)return true
  const required=saved.mode??saveMode(saved)
  return required===mode||required==='team'&&mode!=='solo'
}
const two=n=>String(n).padStart(2,'0')
const runDefaults=freshRun(),motionDefaults=movement()
const fields=['yaw','pitch','time','sceneryTime','aim','kick','injury','direction',
  'knifeCooldown','slash','cooldown','reloading','opening','clearTime','chestLanding']

// Keep scene objects, DOM references, network peers and audio outside the
// save. During a flyover the camera is away from the playable position.
export function snapshotGame(g){
  return {
    format,mode:g.matchMode??'solo',written:Date.now(),seed:g.seed,run:structuredClone(g.run),
    arenaEvent:g.arenaEvent??null,shower:g.shower?structuredClone(g.shower):undefined,
    legacyPlan:g.arena?.legacyPlan??false,cover:g.arena?.breakables?.snapshot(),sites:g.arena?.mechanics?.snapshot(),
    position:(g.transition?.from??g.pos).toArray(),motion:{...g.motion},
    ...Object.fromEntries(fields.map(k=>[k,g[k]??0])),
    clear:g.clear,drop:g.drop?{...g.drop}:null,startView:g.opening?{...g.startView}:null,
    chestClaimed:g.clear&&stageHasChest(g.run.stage)&&!g.drop,
    enemies:g.enemies.snapshot(),ordnance:g.ordnance?.snapshot(),health:g.health.snapshot()
  }
}

function validWeapon(w){
  return WEAPONS.some(g=>g.id===w?.id)&&Number.isInteger(w.rarity)&&w.rarity>=0&&w.rarity<=6&&
    (w.mk===undefined||Number.isSafeInteger(w.mk)&&w.mk>=0)
}
const vector=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)
function validFields(obj,defaults){
  return obj&&Object.keys(defaults).every(k=>typeof defaults[k]==='boolean'?typeof obj[k]==='boolean':
    typeof defaults[k]==='number'?Number.isFinite(obj[k]):obj[k]&&typeof obj[k]==='object')
}
function valid(data){
  if(!data?.run||!saveMode(data)||!Number.isSafeInteger(data.seed)||!Number.isSafeInteger(data.written))return false
  const {run:r,enemies:e}=data
  return validFields(r,runDefaults)&&validFields(r.mods,runDefaults.mods)&&validFields(data.motion,motionDefaults)&&
    Number.isInteger(r.stage)&&r.stage>=1&&r.stage<=LAST_LEVEL&&r.hp>0&&r.hp<=r.maxHp&&
    Number.isInteger(r.active)&&Array.isArray(r.inventory)&&r.inventory[r.active]&&
    r.inventory.length<=WEAPONS.length&&r.inventory.every(w=>validWeapon(w)&&Number.isInteger(w.ammo)&&w.ammo>=0)&&
    (r.retired===undefined||Array.isArray(r.retired)&&r.retired.length<=WEAPONS.length&&r.retired.every(id=>WEAPONS.some(w=>w.id===id)))&&
    vector(data.position)&&fields.every(k=>Number.isFinite(data[k]))&&typeof data.clear==='boolean'&&
    (!data.drop||validWeapon(data.drop))&&(!data.opening||data.drop&&['x','y','z','yaw','pitch'].every(k=>Number.isFinite(data.startView?.[k])))&&
    Array.isArray(data.health)&&Array.isArray(e?.units)&&Number.isInteger(e.serial)&&
    e.units.every(u=>Number.isInteger(u.id)&&u.health>0&&u.health<=1&&vector(u.position)&&vector(u.target))&&
    Array.isArray(e.zones)&&Array.isArray(e.rounds)&&vector(e.velocity)&&(!e.player||vector(e.player))&&
    e.rounds.every(s=>vector(s.p)&&vector(s.v)&&vector(s.source))
}

export function restoreGame(g,data,discovered=[]){
  if(!valid(data))throw Error('Nie można odczytać zapisu')
  if(!fitsMode(data,g.matchMode??'solo'))
    throw Error('Tryb zapisu nie pasuje do rozgrywki.')
  g.discovered=new Set(discovered)
  g.seed=data.seed
  g.run=structuredClone(data.run)
  migrateLoadout(g.run)
  // Keep the original floor plan until the next portal on pre-update saves.
  g.load(true,data.arenaEvent,data.shower,data.legacyPlan!==false)
  if(data.cover)g.arena.breakables.restore(data.cover)
  if(data.sites)g.arena.mechanics.restore(data.sites)
  g.enemies.restore(data.enemies)
  g.ordnance?.restore(data.ordnance)
  g.boss=g.enemies.list.find(e=>e.boss||e.elite)
  g.health.restore(data.health)
  for(const field of fields)g[field]=data[field]
  g.motion={...data.motion}
  g.pos.fromArray(data.position)
  if(data.cover===undefined&&g.arena?.breakables){
    // New props may overlap saved positions. Remove them without a blast.
    const overlaps=(o,p,r)=>Math.abs(o.x-p.x)<o.w/2+r&&Math.abs(o.z-p.z)<o.d/2+r
    const props=g.arena.obstacles.filter(o=>o.kind==='barrel'||o.kind==='crate')
    const hp=g.arena.breakables.snapshot()
    props.forEach((o,i)=>{
      if((g.motion.feet<o.h&&overlaps(o,g.pos,.36))||
          g.enemies.list.some(e=>overlaps(o,e.position,e.boss?1.15:.57))||
          g.health.items.some(item=>overlaps(o,item.to,.3)))hp[i]=0
    })
    g.arena.breakables.restore(hp)
    // A former ledge may now be a slightly higher rooftop or parapet.
    for(const o of g.arena.obstacles){
      if(o.kind!=='building'||!overlaps(o,g.pos,.36)||g.motion.feet>=o.h||g.motion.feet+1.86<=o.bottom)continue
      g.motion.feet=o.h
      g.motion.vy=0
      g.pos.y=o.h+g.motion.eye
    }
  }
  g.camera.rotation.set(g.pitch,g.yaw,0,'YXZ')
  g.startView=data.startView?{...data.startView}:null
  g.clear=data.clear
  g.drop=data.drop?{...data.drop}:null
  if(!g.clear&&isStarterChest(g.run.stage)&&!g.boss){
    g.objects.dropChest()
    g.objects.update(.58-Math.max(0,g.chestLanding),g.time,false)
    if(g.chestLanding<=0)g.landChest()
  }
  if(g.clear){
    // Older builds never offered a reward on arena 5. Once the new case
    // is taken or declined, chestClaimed distinguishes it from those saves.
    if(isStarterChest(g.run.stage)&&!g.drop&&data.chestClaimed===undefined){
      g.drop=loot(g.run,g.discovered)
    }
    // A claimed case still has a solid lid. Its discarded reward must
    // neither return to the player nor become available a second time.
    const claimed=stageHasChest(g.run.stage)&&!g.drop
    g.objects.clear(claimed?g.item:g.drop,g.run.mods)
    const age=isStarterChest(g.run.stage)?Math.max(g.clearTime,.58-g.chestLanding):g.clearTime
    g.objects.update(age,g.time,false)
    if(g.opening)g.objects.update(g.opening,g.time,true)
    if((g.drop||claimed)&&g.chestLanding<=0)g.landChest()
    if(claimed)g.claimChest()
  }
}

export function readSlot(slot){
  if(!slots.includes(slot))return null
  try{
    const data=JSON.parse(gameStorage.getItem(key(slot)))
    if(!valid(data))return null
    if(data.format===1){
      let records
      try{records=JSON.parse(gameStorage.getItem('vb1.stats'))?.records}catch{}
      data.mode=saveMode(data,records)
    }
    return data
  }catch{return null}
}
export function saveSlot(slot,game){
  if(!slots.includes(slot))return false
  try{
    const data=snapshotGame(game)
    if(!valid(data))return false
    gameStorage.setItem(key(slot),JSON.stringify(data))
    return true
  }catch{return false}
}
export function eraseSlot(slot){
  if(!slots.includes(slot))return false
  try{
    gameStorage.removeItem(key(slot))
    return true
  }catch{return false}
}

// A numbered game cartridge, with a matching plastic shell on each file.
function cartridge(slot){
  const numeral=['M17 14H21V22H23V24H16V22H18V17H16V15H17Z',
    'M15 14H23V15H24V20H18V22H24V24H15V18H21V16H15Z',
    'M15 14H23V15H24V23H23V24H15V22H21V20H17V18H21V16H15Z'][slot-1]
  return `<svg viewBox="0 0 40 40" aria-hidden="true">
    <path d="M5 3H32V6H35V36H32V38H6V36H3V5H5Z" fill="#12172b" stroke="#101323" stroke-width="2"/>
    <path d="M6 4H31V7H34V34H31V36H7V34H5V6H6Z" fill="var(--slot-shadow)"/>
    <path d="M6 4H31V7H33V32H31V33H6Z" fill="var(--slot-color)"/>
    <path d="M6 4H31V6H8V31H6Z" fill="#fff" opacity=".6"/>
    <path fill="#12172b" d="M10 4H29V10H10ZM10 12H29V26H10ZM10 29H29V36H10Z"/>
    <path fill="#52607a" d="M12 4H27V8H12ZM12 14H27V24H12Z"/>
    <path fill="#1e2b43" d="M23 4H26V7H23ZM12 15H27V24H12Z"/>
    <path fill="var(--slot-color)" d="${numeral}"/>
    <path fill="#fcb545" d="M12 31H14V35H12ZM15 31H17V35H15ZM18 31H20V35H18ZM21 31H23V35H21ZM24 31H26V35H24Z"/>
    <path fill="#fff" d="M6 6H8V11H6ZM9 4H10V6H9ZM31 8H33V10H31Z"/>
    <path fill="var(--slot-shadow)" d="M6 26H9V28H6ZM6 30H9V32H6ZM30 26H33V28H30ZM30 30H33V32H30Z"/>
  </svg>`
}
function slotCard(slot,active,collection){
  const collected=collection?.unlocked.length>1||collection?.evolutions.length
  const data=readSlot(slot),r=data?.run
  let broken=false
  try{broken=!data&&gameStorage.getItem(key(slot))!==null}catch{}
  const stamp=new Date(data?.written)
  const label=r?.sandbox?'Trening':rankModes[data?.mode]??'Kooperacja'
  const date=r?`${two(stamp.getDate())}.${two(stamp.getMonth()+1)}.${stamp.getFullYear()} · ${two(stamp.getHours())}:${two(stamp.getMinutes())}`:''
  return `<div class="save-file${active===slot?' current':''}">
    <button class="save-pick" data-action="slot${slot}" aria-keyshortcuts="${slot}" ${broken?'disabled':''}>
      <span class="save-art">${cartridge(slot)}</span>
      <span class="save-label">Zapis ${two(slot)}${r?' · '+label:''}</span>
      <span class="save-title">${r?'Arena '+two(r.stage):broken?'Błąd odczytu':'Nowa gra'}</span>
      ${r?`<span class="save-status">${heart} ${r.hp}/${r.maxHp} ${star} Poz. ${r.level}</span>`:''}
      <span class="save-date">${date||(broken?'Zresetuj ten zapis':collected?'Arsenał · '+collection.unlocked.length+' / '+WEAPONS.length:'Wolne miejsce')}</span>
      <span class="save-go">${r?'Kontynuuj':'Wybierz'} ${icon('ChevronsRight')}</span>
    </button>
    ${r||broken||collected?`<button class="save-reset" data-action="reset${slot}" aria-label="Zresetuj zapis ${slot}">${icon('RotateCw')} Zresetuj</button>`:''}
  </div>`
}
export function slotsPage(active=0,collections={}){
  const title=logo.replaceAll('VOXEL','slotVOXEL').replaceAll('BREACH','slotBREACH')
  return `<section class="save-menu" aria-labelledby="save-head">
    ${active?square('back','ArrowLeft','Wróć do menu'):''}
    ${title}
    <h2 id="save-head">Wybierz zapis</h2>
    <div class="save-grid">${slots.map(n=>slotCard(n,active,collections[n])).join('')}</div>
    ${accountName()?`<p><button class="slotAccount" data-action="account">${icon('Users')} ${accountName()} · Moje konto</button></p>`:'<p>Zapisy są przechowywane w tej przeglądarce.</p>'}
  </section>`
}
export function resetPage(slot){
  if(!slots.includes(slot))return slotsPage()
  return panel('Zresetować zapis '+two(slot)+'?',
    `<p>Usuniesz postępy, ulepszenia i odkrycia w arsenale tego zapisu. Pozostałe zapisy i statystyki zostaną zachowane.</p>
    <nav>${btn('slots','Anuluj','ArrowLeft')}${btn('erase'+slot,'Zresetuj zapis','RotateCw','primary')}</nav>`,
    'Tej operacji nie można cofnąć','save-confirm',false)
}
