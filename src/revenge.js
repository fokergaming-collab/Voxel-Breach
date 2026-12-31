import {gameStorage} from './profileStore.js'
import {classes,CLASS_PRICE} from './classes.js'
// The contract travels with a run, while the balance belongs to the profile.
// Only numeric name indexes and catalogue keys cross the network.
const storage='vb1.revenge', reward=250
const names=["Khar'Zul","Vex'Ar","Malek","Vor'Kesh","Orrak","Kryss","Dra'Kor","Erebus","Nox","Ner'Val","Rhaz","Drek"]
const titles=['Pogromca Wędrowców','Łowca Dusz','Strażnik Blizn','Łamacz Przysiąg','Pożeracz Światła','Żniwiarz','Zwiastun Zmierzchu','Pan Popiołów']
const validMark=v=>Number.isInteger(v)&&v>=0&&v<names.length*titles.length
const validKey=v=>typeof v==='string'&&/^[a-zA-Z0-9._-]{1,48}$/.test(v)
const arenaFor=stage=>Math.max(2,Math.min(4,stage))
export function validRevenge(r){
  return validMark(r?.mark)&&validKey(r.key)&&validKey(r.id)&&Number.isInteger(r.stage)&&r.stage>=1&&r.stage<=100
}
export const revengeName=r=>names[r.mark%names.length]
const title=r=>titles[Math.floor(r.mark/names.length)]
function read(){
  try{
    const data=JSON.parse(gameStorage.getItem(storage))
    if(Number.isSafeInteger(data?.balance)&&data.balance>=0&&Array.isArray(data.claimed)){
      if(!validRevenge(data.pending))data.pending=null
      return data
    }
  }catch{}
  return {balance:0,claimed:[],pending:null}
}
function write(data){
  try{gameStorage.setItem(storage,JSON.stringify(data));return true}catch{return false}
}
export function diamonds(){return read().balance}
// One bit per enemy, including when a checkpoint is replayed with a new party.
export function claimCrystals(seed,stage,id){
  if(!Number.isInteger(id)||id<0||id>=30)return false
  const data=read(),key=seed+'-'+stage,bit=1<<id
  data.gold??={}
  if(data.gold[key]&bit)return false
  data.gold[key]=(data.gold[key]||0)|bit
  data.balance+=5
  return write(data)
}
// Keep old purchases recorded in vb1.stats. Store new unlocks alongside their
// payment so a failed localStorage write cannot take diamonds without the class.
export function ownedClasses(stats){
  const legacy=Array.isArray(stats.classes)?stats.classes:[]
  const paid=read().purchased
  return classes.filter(c=>c.id!=='titan'&&(legacy.includes(c.id)||Array.isArray(paid)&&paid.includes(c.id))).map(c=>c.id)
}
export function purchaseClass(id,stats){
  const data=read()
  const owned=ownedClasses(stats)
  if(!classes.some(c=>c.id===id)||id==='titan'||owned.includes(id)||data.balance<CLASS_PRICE)return false
  data.purchased=[...owned,id]
  data.balance-=CLASS_PRICE
  if(!write(data))return false
  stats.classes=data.purchased
  return true
}
export function beginRevenge(run){
  const {pending}=read()
  if(pending&&!run.sandbox)run.revenge=pending
}
// A team wipe sends one identity to every peer, including when a previous
// nemesis earns a second bounty by killing someone again.
export function killerIdentity(key,mark){
  return {key,mark:validMark(mark)?mark:Math.floor(Math.random()*names.length*titles.length),
    id:crypto.getRandomValues(new Uint32Array(3)).join('-')}
}
export function loseRevenge(killer,stage){
  if(!validKey(killer?.key))return false
  const data=read()
  const {key,mark,id}=validMark(killer.mark)&&validKey(killer.id)?killer:killerIdentity(killer.key,killer.mark)
  data.pending={key,stage,mark,id}
  return validRevenge(data.pending)&&write(data)
}
export function winRevenge(r){
  if(!validRevenge(r))return false
  const data=read()
  // Two saves can share a target. Reloading either never pays twice.
  if(data.claimed.includes(r.id))return false
  data.claimed.push(r.id)
  if(data.pending?.id===r.id)data.pending=null
  data.balance+=reward
  if(!write(data))return false
  showBanner(r,true)
  return true
}
export function revengeConfig(run,stage,catalogue){
  const r=run?.revenge
  if(run?.sandbox||!validRevenge(r)||arenaFor(r.stage)!==stage)return
  const base=catalogue.get(r.key)
  if(!base)return
  return {...base,revenge:r,royal:base.boss,boss:false,elite:true,
    name:revengeName(r),hint:'Omiń krzyż ognia',color:0xff284f,shell:0x821334,trim:0xffdba4,
    hp:370+stage*40,xp:75,scale:base.body==='seraph'?.78:1.32,
    moves:['vendetta',...base.moves.slice(0,2)],counter:'vendetta'}
}

const sigil=`<svg viewBox="0 0 42 46" aria-hidden="true" fill="currentColor">
  <path d="M1 0l11 9h18l11-9v12l-6 7v11l-6 4v5l-8 7-8-7v-5l-6-4V19l-6-7z"/>
  <path fill="#280e26" d="M7 11l7 4h14l7-4-4 9v8l-5 3v6l-5 4-5-4v-6l-5-3v-8z"/>
  <path fill="#fff2de" d="M12 19l7 3v4l-7-2zm18 0l-7 3v4l7-2zM21 27l2 4h-4z"/>
</svg>`
export const gem=`<svg class="diamond" viewBox="0 0 36 32" width="23" aria-hidden="true">
  <path fill="#081629" stroke="#081629" stroke-width="3" stroke-linejoin="round" d="M2 12 9 3H27L34 12 18 30Z"/>
  <path fill="#22a7ff" d="M2 12 9 3H27L34 12 18 30Z"/>
  <path fill="#2974e8" d="M2 12H11L18 30ZM25 12H34L18 30Z"/>
  <path fill="#82faff" d="M2 12 9 3H27L34 12Z"/>
  <path fill="#38dcff" d="M9 3 11 12 18 3 25 12 27 3Z"/>
  <path fill="#dcffff" d="M11 12 18 3 25 12 18 30Z"/>
  <path fill="#6aecff" d="M11 12H25L18 30Z"/>
  <path fill="#fff" d="M9 3H27L26 5H10L5 12H2ZM11 12H25L18 15Z"/>
</svg>`
export function revengeEnd(){
  const {pending:r}=read()
  return r?`<div class="vendetta-card">${sigil}<div><strong>${revengeName(r)} · ${title(r)}</strong>
    <span>Wróci na arenie ${arenaFor(r.stage)} w nowej grze</span></div><b>${gem}${reward}</b></div>`:''
}
export function revengeStats(){
  const {balance,claimed}=read()
  return `<div class="vendetta-stats"><span>${sigil} Zemsty <b>${claimed.length}</b></span><span>${gem} Diamenty <b>${balance}</b></span></div>${revengeEnd()}`
}
export function announceRevenge(r){
  if(validRevenge(r))showBanner(r,false)
}
function showBanner(r,won){
  const hud=globalThis.document?.getElementById?.('hud')
  if(!hud)return
  hud.querySelector('.vendetta-banner')?.remove()
  const box=document.createElement('div')
  box.className='vendetta-banner'+(won?' paid':'')
  box.setAttribute('role','status')
  const paid=won||!read().claimed.includes(r.id)
  box.innerHTML=`<section>${sigil}<div>
    <span>${won?'Zemsta dokonana':'Powrócił twój oprawca'}</span>
    <strong>${revengeName(r)} · ${title(r)}</strong>
    <div>${won?'Nagroda za zemstę':'Zabił cię na arenie '+r.stage}
    ${paid?`<b>${gem} +${reward} diamentów</b>`:' · Nagroda odebrana'}</div>
    </div></section>`
  hud.append(box)
  box.onanimationend=e=>{if(e.target===box)box.remove()}
}
