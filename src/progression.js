import {WEAPONS} from './weapons.js'
import {isBossLevel,LAST_LEVEL} from './campaign.js'

export const rarities = ['Zwykła','Niepospolita','Rzadka','Epicka','Legendarna']
export const colors = ['#d4ddeb','#73ec98','#57baff','#c292ff','#ffb737']
const pick = (arr,random=Math.random) => arr[Math.floor(random()*arr.length)]
export const isStarterChest = stage => stage===5
export const stageHasChest = stage => isStarterChest(stage)||isBossLevel(stage)
// Give the first squad sustained fire, keeping the four arena 10 specials intact.
const starterWeapons=WEAPONS.filter(w=>w.auto&&(w.frame??w.id)!=='pistol'&&w.id!=='tesla')
export const chestWeapons = stage => isStarterChest(stage)?starterWeapons:WEAPONS

export function freshRun(){
  return {
    stage:1, level:1, xp:0, goal:520, pending:0, kills:0, bosses:0, elapsed:0,
    hp:100, maxHp:100, speed:1, damage:1, rate:1, resistance:0,
    reload:1, crit:0, capacity:1, precision:1, active:0,
    sprint:1, jumpHeight:1.55, slideRecovery:1, weakBonus:0,
    bonuses:{},mods:{scope:0,grip:0,barrel:0,mag:0}, inventory:[{id:'pistol',rarity:0,ammo:WEAPONS[0].mag}]
  }
}
export const STREAK_WINDOW=3
export function earn(run,enemy){
  // Use simulation time, so pausing or saving a solo run freezes the window.
  run.streak=run.elapsed<run.streakUntil?run.streak+1:1
  run.streakUntil=run.elapsed+STREAK_WINDOW
  run.xp+=enemy.xp
  run.kills++
  if(enemy.boss) run.bosses++
  while(run.xp>=run.goal){
    run.xp-=run.goal
    run.level++
    run.goal+=70
    run.pending++
  }
}
export function nextArena(r){
  if(r.stage>=LAST_LEVEL)return false
  for(const w of r.inventory)w.ammo=weaponStats(r,w).mag
  r.streak=r.streakUntil=0
  r.stage++
  return true
}
export function weaponStats(r,item=r.inventory[r.active]){
  const w=WEAPONS.find(w=>w.id===item.id)
  return {...w,name:item.mk?w.name+' Mk '+(item.mk+1):w.name,
    damage: Math.round(w.damage*(1+item.rarity*.1+(item.mk||0)*.12)*r.damage),
    mag: Math.ceil(w.mag*r.capacity),
    interval: w.interval/r.rate,
    spread: w.spread*r.precision,
    reload: w.reload*r.reload*(r.classId==='engineer'?.85:1)
  }
}
function roll(floor=0){
  const n=Math.random()
  return Math.max(floor,n<.31?0:n<.66?1:n<.86?2:n<.97?3:4)
}
// Prefer unseen models, then higher rarities, then new legendary editions.
export function loot(r,discovered,offered){
  if(!stageHasChest(r.stage))return null
  const models=chestWeapons(r.stage)
  const remaining=models.filter(w=>!r.inventory.some(i=>i.id===w.id))
  if(remaining.length){
    const distinct=remaining.filter(w=>!offered?.has(w.id))
    const pool=distinct.length?distinct:remaining
    const unseen=pool.filter(w=>!discovered?.has(w.id))
    // Introduce one new firing mechanic after the first boss. Once the four
    // are discovered, the entire remaining pool has equal priority again.
    const showcase=r.stage===10?unseen.filter(w=>['tesla','mortar','saw','vortex'].includes(w.id)):[]
    return {id:pick(showcase.length?showcase:unseen.length?unseen:pool).id,rarity:roll(2)}
  }
  const owned=r.inventory.filter(i=>models.some(w=>w.id===i.id))
  const eligible=owned.filter(i=>i.rarity<4)
  if(!eligible.length){
    const min=Math.min(...owned.map(i=>i.mk||0))
    const w=pick(owned.filter(i=>(i.mk||0)===min))
    return {id:w.id,rarity:4,mk:min+1}
  }
  const w=pick(eligible)
  return {id:w.id,rarity:roll(Math.max(w.rarity+1,2))}
}
export function selectWeapon(r,index){
  if(index!==r.active)r.previous=r.active
  r.active=index
}
export function equipDrop(r,item){
  const i=r.inventory.findIndex(w=>w.id===item.id)
  selectWeapon(r,i<0?r.inventory.length:i)
  r.inventory[r.active]={...item,ammo:weaponStats(r,item).mag}
}
// Bonuses are summed in the units printed on each card. Clip the last
// increment before showing the offer, so its label always matches the gain.
const upgrades=[
  ['scope','Celownik','Crosshair',10,45,'Celność broni', (r,n)=>r.precision=100/(100+n)],
  ['barrel','Lufa wzmacniana','Flame',5,21,'Obrażenia broni', (r,n)=>r.damage=1+(n+(r.bonuses.power||0))/100],
  ['mag','Magazynek','BatteryCharging',12,50,'Pojemność magazynka',(r,n)=>r.capacity=1+n/100],
  ['grip','Chwyt taktyczny','Focus',5,21,'Szybkostrzelność',(r,n)=>r.rate=1+n/100],
  ['hp','Witalność','Cross',10,60,'Maksymalne zdrowie',(r,n,gain)=>r.maxHp+=gain,' PZ'],
  ['regen','Pierwsza pomoc','Droplet',4,12,'Szansa na apteczkę',null,' p.p.'],
  ['speed','Lekki krok','Footprints',4,20,'Prędkość ruchu',(r,n)=>r.speed=1+n/100],
  ['sprint','Dopalacz','ChevronsRight',6,18,'Prędkość sprintu',(r,n)=>r.sprint=1+n/100],
  ['jump','Sprężyny','ChevronsUp',7,30,'Wysokość skoku',(r,n)=>r.jumpHeight=1.55*(1+n/100)],
  ['slide','Ślizgacz','RotateCw',7,30,'Czas odnowienia wślizgu',(r,n)=>r.slideRecovery=1-n/100],
  ['weak','Snajper','Scan',8,40,'Obrażenia w słabe punkty',(r,n)=>r.weakBonus=n/100],
  ['reload','Szybkie dłonie','Zap',6,30,'Szybkość przeładowania',(r,n)=>r.reload=1/(1+n/100)],
  ['crit','Czuły punkt','Scan',3,21,'Szansa na podwójne obrażenia',(r,n)=>r.crit=n/100,' p.p.'],
  ['armor','Pancerz','ShieldPlus',3,24,'Redukcja obrażeń',(r,n)=>r.resistance=n/100,' p.p.'],
  ['power','Siła ognia','Target',4,14,'Obrażenia broni',(r,n)=>r.damage=1+(n+(r.bonuses.barrel||0))/100],
  ['charge','Kondensator','TimerReset',7,21,'Czas odnowy mocy klasy'],
  ['boost','Biostymulant','Syringe',2,5,'Leczenie z apteczki',null,' PZ'],
  ['magnet','Magnes','Magnet',30,90,'Zasięg zbierania apteczek'],
  ['momentum','Gorąca seria','Flame',10,30,'Obrażenia broni w serii ×2 lub wyższej'],
  ['guard','Ostatni bastion','Shield',12,36,'Otrzymane obrażenia przy ≤25% PZ'],
  ['gyro','Żyroskop','Orbit',20,60,'Dodatkowy rozrzut w ruchu i skoku'],
]
const reductions=new Set(['slide','charge','guard','gyro'])
function cardDetails(option,rarity,r){
  const [key,name,icon,base,cap,label,apply,suffix='%']=option
  const current=r.bonuses[key]||0
  const amount=Math.min(cap-current,Math.round(base*[1,1.12,1.25,1.4,1.6][rarity]))
  const mod=key in r.mods
  return {key,name,icon,label,mod,rarity,bonus:(reductions.has(key)?'−':'+')+amount+suffix,
    select(){
      if(mod)r.mods[key]++
      r.bonuses[key]=current+amount
      apply?.(r,current+amount,amount)
      if(key==='mag')for(const item of r.inventory)item.ammo=weaponStats(r,item).mag
      r.pending--
    }
  }
}
export function deal(r,random=Math.random){
  const allowed=upgrades.filter(([k,,,,cap])=>!(r.mods[k]>=3 || r.bonuses[k]>=cap))
  const mods=allowed.filter(([k])=>k in r.mods)
  const cards=[]
  for(let i=0;i<3&&allowed.length;i++){
    const choices=i===0&&mods.length?mods:
      i===1&&r.level===2?allowed.filter(([k])=>k==='speed'):allowed
    const opt=pick(choices,random)
    allowed.splice(allowed.indexOf(opt),1)
    const weights=[48,31,15,5,1].map((w,n)=>cards.some(c=>c.rarity===n)?0:w)
    let ticket=random()*weights.reduce((a,b)=>a+b,0)
    const rarity=weights.findIndex(w=>(ticket-=w)<0)
    cards.push(cardDetails(opt,rarity,r))
  }
  return cards
}
