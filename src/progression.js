import {WEAPONS,arsenalById} from './arsenal.js'
import {EVOLUTIONS,coreKey,isEvolved} from './evolutions.js'
import {isBossLevel,LAST_LEVEL} from './campaign.js'
import {bonus,weaponFamily,heal} from './skills.js'
import {weaponRarity} from './rarity.js'
export {rarities,colors,weaponRarity,rarityIndex} from './rarity.js'

const pick = (arr,random=Math.random) => arr[Math.floor(random()*arr.length)]
export const WEAPON_LIMIT=3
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
const PORTAL_GRACE=3
export const MAX_STREAK_XP=10
export const streakXP=count=>Math.min(MAX_STREAK_XP,Math.floor(Math.max(0,count)/2))

export function advanceClock(run,dt,clear){
  // Keep the run timer ticking while the player collects rewards. Moving
  // the deadline equally freezes only a live streak, including its first kill.
  if(clear&&run.elapsed<run.streakUntil)run.streakUntil+=dt
  run.elapsed+=dt
}
export function earn(run,enemy,xpMultiplier=1){
  // Use simulation time, so pausing or saving a solo run freezes the window.
  run.streak=run.elapsed<run.streakUntil?run.streak+1:1
  run.streakSpan=STREAK_WINDOW
  run.streakUntil=run.elapsed+run.streakSpan
  const s=run.skills
  const skillXP=(s?.xp||0)+(enemy.boss?s?.bossXP||0:enemy.elite?s?.eliteXP||0:0)
  // Carry hundredths across kills so +1% on small enemies is never rounded away.
  // Old saves start with no credit. Only whole XP go to the level bar.
  const carry=run.streakXPCarry
  const hundredths=enemy.xp*xpMultiplier*streakXP(run.streak)+
    (Number.isInteger(carry)&&carry>=0&&carry<100?carry:0)
  run.streakXPCarry=hundredths%100
  const gain=xpMultiplier*Math.round(enemy.xp*(1+skillXP/100))+Math.floor(hundredths/100)
  run.xp+=gain
  run.kills++
  if(enemy.boss) run.bosses++
  while(run.xp>=run.goal){
    run.xp-=run.goal
    run.level++
    run.goal+=70
    run.pending++
  }
  return gain
}
export function nextArena(r){
  if(r.stage>=LAST_LEVEL)return false
  for(const w of r.inventory)w.ammo=weaponStats(r,w).mag
  if(r.elapsed<r.streakUntil){
    r.streakSpan=Math.min(STREAK_WINDOW,r.streakUntil-r.elapsed)+PORTAL_GRACE
    r.streakUntil=r.elapsed+r.streakSpan
  }else r.streak=r.streakUntil=0
  heal(r,r.skills?.rest)
  r.stage++
  return true
}
export function weaponStats(r,item=r.inventory[r.active]){
  const base=arsenalById.get(item.id)
  const evo=isEvolved(r,item.id)?EVOLUTIONS[item.id]:null
  const w=evo?{...base,...evo.shot,name:evo.name,color:evo.color,effect:evo.effect,split:evo.split}:base
  const family=r.skills?.[weaponFamily(w)]||0
  const relic=item.rarity>=4?r.skills?.relic||0:0
  return {...w,evolved:!!evo,name:item.mk?w.name+' Mk '+(item.mk+1):w.name,
    damage: Math.round(w.damage*(1+item.rarity*.1+(item.mk||0)*.12)*r.damage*(1+(family+relic)/100)*(evo?.scale??1)),
    mag: Math.ceil(w.mag*r.capacity),
    interval: w.interval/r.rate/(evo?.tempo??1),
    spread: w.spread*r.precision,
    reload: w.reload*r.reload*(r.classId==='engineer'?.85:1)
  }
}
// One eligible edition per weapon. Bosses all draw from the full roster,
// excluding equipped weapons and, when possible, the squad's other offers.
function editions(r,offered){
  const models=chestWeapons(r.stage)
  const remaining=models.filter(w=>!r.inventory.some(i=>i.id===w.id)&&!r.retired?.includes(w.id))
  if(remaining.length){
    const distinct=remaining.filter(w=>!offered?.has(w.id))
    const pool=distinct.length?distinct:remaining
    return pool.map(({id})=>({id,rarity:weaponRarity(id)}))
  }
  const owned=r.inventory.filter(i=>models.some(w=>w.id===i.id))
  const min=Math.min(...owned.map(i=>i.mk||0))
  return owned.filter(i=>(i.mk||0)===min).map(({id,rarity})=>
    ({id,rarity:Math.max(rarity,weaponRarity(id)),mk:min+1}))
}
// Per model. The number of available models differs substantially by tier.
const baseWeight=[180,120,70,27,9,2.25,.66]
export function chestOdds(r,discovered,offered){
  if(!stageHasChest(r.stage))return []
  const pool=editions(r,offered)
  const luck=Number.isFinite(r.luck)?Math.max(0,Math.min(.4,r.luck)):0
  // A near-complete collection should still have to roll for its last Divine.
  const weights=pool.map(({id,rarity,mk})=>baseWeight[rarity]*(1+luck)**rarity*
    (discovered&&!mk&&!discovered.has(id)?1.5:1)*
    (rarity>=4?1+(r.skills?.rare||0)/100:1)*(rarity>=5?1+(r.skills?.divine||0)/100:1))
  const total=weights.reduce((sum,w)=>sum+w,0)
  return pool.map((item,i)=>({...item,chance:weights[i]/total}))
}
// Freeze the exact pool with the drop. Taking a perk, resuming a save or
// opening the chest on a guest machine must not change its probabilities.
export function loot(r,discovered,offered,random=Math.random){
  const odds=chestOdds(r,discovered,offered)
  if(!odds.length)return null
  let ticket=random()
  const winner=odds.find(item=>(ticket-=item.chance)<0)??odds.at(-1)
  return {...winner,odds}
}
export function selectWeapon(r,index){
  if(index!==r.active)r.previous=r.active
  r.active=index
}
// Legacy saves can include every accepted drop. Keep quick-swap intact,
// then prefer rarer and more recent items, preserving the original order.
export function migrateLoadout(r){
  if(r.sandbox||r.inventory.length<=WEAPON_LIMIT)return
  const rank=i=>i===r.active?10:i===r.previous?9:r.inventory[i].rarity
  const slots=r.inventory.map((_,i)=>i).sort((a,b)=>rank(b)-rank(a)||b-a)
  r.retired=slots.slice(WEAPON_LIMIT).map(i=>r.inventory[i].id)
  const keep=slots.slice(0,WEAPON_LIMIT).sort((a,b)=>a-b)
  r.inventory=keep.map(i=>r.inventory[i])
  r.active=keep.indexOf(r.active)
  if(keep.includes(r.previous))r.previous=keep.indexOf(r.previous)
  else delete r.previous
}
export function needsSwap(r,item){
  // F7 training saves with an expanded inventory keep their full catalogue.
  return r.inventory.length===WEAPON_LIMIT&&!r.inventory.some(w=>w.id===item.id)
}
export function equipDrop(r,item,slot,trainingGrant=false){
  let i=r.inventory.findIndex(w=>w.id===item.id)
  if(needsSwap(r,item)&&!(r.sandbox&&trainingGrant)){
    if(!Number.isInteger(slot)||!r.inventory[slot])return false
    i=slot
    r.retired=[...(r.retired??[]),r.inventory[i].id]
  }else if(slot!==undefined)return false
  selectWeapon(r,i<0?r.inventory.length:i)
  const {odds,chance,...weapon}=item
  r.inventory[r.active]={...weapon,ammo:weaponStats(r,item).mag}
  return true
}
// Bonuses are summed in the units printed on each card. Clip the last
// increment before showing the offer, so its label always matches the gain.
const upgrades=[
  ['scope','Celownik','Crosshair',10,45,'Celność broni', (r,n)=>r.precision=100/(100+n)],
  ['barrel','Lufa wzmacniana','Flame',5,21,'Obrażenia broni', (r,n)=>r.damage=1+(n+bonus(r,'power'))/100],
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
  ['power','Siła ognia','Target',4,14,'Obrażenia broni',(r,n)=>r.damage=1+(n+bonus(r,'barrel'))/100],
  ['charge','Kondensator','TimerReset',7,21,'Czas odnowy mocy klasy'],
  ['boost','Biostymulant','Syringe',2,5,'Leczenie z apteczki',null,' PZ'],
  ['magnet','Magnes','Magnet',30,90,'Zasięg zbierania apteczek'],
  ['momentum','Gorąca seria','Flame',10,30,'Obrażenia broni w serii ×2 lub wyższej'],
  ['guard','Ostatni bastion','Shield',12,36,'Otrzymane obrażenia przy ≤25% PZ'],
  ['gyro','Żyroskop','Orbit',20,60,'Dodatkowy rozrzut w ruchu i skoku'],
]
const reductions=new Set(['slide','charge','guard','gyro'])
export const perkNames=Object.fromEntries(upgrades.map(([key,name])=>[key,name]))
// Rebuild from the two independent ledgers. Reopening a save cannot
// stack permanent boosts, heal lost HP or reload a half-empty magazine.
export function applySkills(r,skills){
  const before=r.skills??{}
  const hpChange=(skills.hp||0)-(before.hp||0)
  r.maxHp+=hpChange
  r.hp=Math.min(r.maxHp,Math.max(1,r.hp+hpChange))
  const oldCaps=r.inventory.map(item=>weaponStats(r,item).mag)
  r.skills=skills
  r.luck=(skills.luck||0)/100
  for(const [key,,,,,,apply] of upgrades){
    if(key!=='hp'&&apply&&(before[key]||skills[key]))apply(r,bonus(r,key))
  }
  r.inventory.forEach((item,i)=>{
    const cap=weaponStats(r,item).mag
    item.ammo=Math.min(item.ammo===oldCaps[i]?cap:item.ammo,cap)
  })
}
function cardDetails(option,rarity,r){
  const [key,name,icon,base,cap,label,apply,suffix='%']=option
  const current=r.bonuses[key]||0
  const amount=Math.min(cap-current,Math.round(base*[1,1.12,1.25,1.4,1.6][rarity]))
  const mod=key in r.mods
  return {key,name,icon,label,mod,rarity,bonus:(reductions.has(key)?'−':'+')+amount+suffix,
    select(){
      if(mod)r.mods[key]++
      r.bonuses[key]=current+amount
      apply?.(r,bonus(r,key),amount)
      if(key==='mag')for(const item of r.inventory)item.ammo=weaponStats(r,item).mag
      r.pending--
    }
  }
}
export function deal(r,random=Math.random,active=r.active){
  const allowed=upgrades.filter(([k,,,,cap])=>!(r.mods[k]>=3 || r.bonuses[k]>=cap))
  const mods=allowed.filter(([k])=>k in r.mods)
  // Favor the gun used in combat. Once it evolves, rotate through backups.
  const level=r.level-r.pending+1
  const paths=r.inventory.map(w=>w.id).filter(id=>!isEvolved(r,id))
  const ready=paths.filter(id=>r.bonuses[EVOLUTIONS[id].requires]>0)
  const missing=paths.filter(id=>!ready.includes(id))
  const targets=ready.length?ready:missing
  const preferred=r.inventory[active].id
  const target=paths.includes(preferred)?preferred:targets.length?targets[level%targets.length]:null
  const recipe=EVOLUTIONS[target]
  const cards=[]
  const coreSlot=ready.includes(target)?Math.min(2,allowed.length):-1
  for(let i=0;i<3&&(allowed.length||i===coreSlot);i++){
    const choices=i===0&&mods.length?mods:
      i===1&&level===2&&allowed.some(([k])=>k==='speed')?allowed.filter(([k])=>k==='speed'):allowed
    // At level two, keep room for a random perk alongside the guaranteed
    // weapon fitting and movement card. Later offers always favor a path.
    const suggested=i===2&&recipe&&!r.bonuses[recipe.requires]&&(level>2||random()<.5)&&allowed.find(([k])=>k===recipe.requires)
    const opt=i===coreSlot?null:suggested||pick(choices,random)
    const weights=[48,31,15,5,1].map((w,n)=>cards.some(c=>c.rarity===n)?0:n>=3?w*(1+(r.skills?.card||0)/100):w)
    let ticket=random()*weights.reduce((a,b)=>a+b,0)
    const rarity=weights.findIndex(w=>(ticket-=w)<0)
    if(i===coreSlot){
      const key=coreKey(target)
      cards.push({key,evolution:target,name:recipe.core,label:recipe.effect,rarity,
        select(){
          r.bonuses[key]=1
          r.pending--
        }
      })
    }else{
      allowed.splice(allowed.indexOf(opt),1)
      const card=cardDetails(opt,rarity,r)
      card.path=recipe?.requires===card.key&&missing.includes(target)?target:missing.find(id=>EVOLUTIONS[id].requires===card.key)
      cards.push(card)
    }
  }
  return cards
}
