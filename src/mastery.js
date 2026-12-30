import {gameStorage} from './profileStore.js'
import {arsenalById} from './arsenal.js'

// Mastery follows the selected profile across all three slots.
const storageKey='vb1.mastery'
export const finishes=['Fabryczna','Pustynia','Wojsko','Neon','Złoto','Diament','Otchłań']
export const challenges=[
  {key:'chain',id:'tesla',name:'Piorun kulisty',target:5,text:'Zabij 5 wrogów jednym strzałem z Cewki.'},
  {key:'duel',id:'pistol',name:'Pojedynek',target:1,text:'Pokonaj bossa, zadając mu wszystkie obrażenia Sępem-12.'},
  {key:'return',id:'saw',name:'Rykoszet',target:3,text:'Traf 3 wrogów jedną wracającą tarczą Tartaka.'},
  {key:'slide',name:'Ślizgacz',target:100,text:'Zabij 100 wrogów z broni palnej podczas wślizgu.'},
]
export const challengeXP=250
// The first promotion costs 30 XP, then each costs another 10 XP.
const threshold=level=>(level-1)*(30+5*(level-2))
const cap=threshold(30)
const bounded=(n,max)=>Number.isInteger(n)&&n>=0?Math.min(n,max):0
let profile={},notify
export function loadMastery(){
  profile={}
  try{
    const data=JSON.parse(gameStorage.getItem(storageKey))
    profile=data&&typeof data==='object'&&!Array.isArray(data)?data:{}
  }catch{}
}
loadMastery()
globalThis.addEventListener?.('storage',e=>{if(e.key===storageKey||e.key===null)loadMastery()})
function save(){
  try{gameStorage.setItem(storageKey,JSON.stringify(profile))}catch{}
}
export function mastery(id){
  const xp=bounded(profile[id]?.xp,cap)
  let level=1
  while(level<30&&xp>=threshold(level+1))level++
  const earned=xp-threshold(level),needed=threshold(level+1)-threshold(level)
  const skin=bounded(profile[id]?.skin,Math.floor(level/5))
  return {xp,level,earned,needed,skin}
}
export function equippedSkin(id){return mastery(id).skin}
export function equipSkin(id,skin){
  const {xp,level}=mastery(id)
  if(!arsenalById.has(id)||!Number.isInteger(skin)||skin<0||skin*5>level)return false
  profile[id]={xp,skin}
  save()
  return true
}
export function challengeProgress({key,target}){
  return bounded(profile.challenges?.[key],target)
}
export function onMastery(callback){notify=callback}

// Accept host-confirmed outcomes only. XP and rewards are calculated locally,
// never provided in the message, and each milestone pays out just once.
export function receiveMastery({weapon,kills=0,elites=0,bosses=0,sliding,duel,returning=0}){
  if(!arsenalById.has(weapon)||![kills,elites,bosses,returning].every(n=>Number.isInteger(n)&&n>=0&&n<=128)||
    bosses>1||elites+bosses>kills||!kills&&(!returning||weapon!=='saw'))return
  const before=mastery(weapon),won=[]
  const progress={}
  for(const challenge of challenges){
    const {key,id,target}=challenge
    const old=challengeProgress(challenge)
    let updated=old
    if(!id||weapon===id){
      if(key==='slide'&&sliding)updated+=kills
      if(key==='duel'&&duel&&bosses)updated=1
      if(key==='chain')updated=Math.max(old,kills)
      if(key==='return')updated=Math.max(old,returning)
    }
    if(updated>=target&&old<target)won.push(challenge.name)
    progress[key]=Math.min(target,updated)
  }
  const gain=kills*10+elites*20+bosses*90+won.length*challengeXP
  profile.challenges=progress
  profile[weapon]={xp:Math.min(cap,before.xp+gain),skin:before.skin}
  save()
  const after=mastery(weapon)
  if(after.level>before.level||won.length){
    const tier=Math.floor(after.level/5)
    const unlock=tier>Math.floor(before.level/5)?finishes[tier]:''
    notify?.({weapon,level:after.level,unlock,won,gain})
  }
  return after
}
