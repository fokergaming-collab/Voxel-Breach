import {WEAPONS} from './arsenal.js'
import {LAST_LEVEL} from './campaign.js'
import {classes} from './classes.js'
import {nodes} from './skills.js'

export const MAX_KILLS=2147483647
export const MIN_PASSWORD_LENGTH=10
export const rankModes=Object.freeze({solo:'Solo',duo:'Duo',trio:'Trio',quad:'Czwórki'})
const modes=Object.keys(rankModes)
export const modeForSize=size=>modes[size-1]
export const sizeForMode=mode=>modes.indexOf(mode)+1
export const rankPoints={arena:100,kill:5,discovery:25,boss:25}
export const unlocks=r=>r.weapons+r.classes+r.skills+r.skins
const limits={
  best:LAST_LEVEL,
  weapons:WEAPONS.length-1, // Sęp-12 and Tytan are available from the start.
  classes:classes.length-1,
  skills:nodes.length,
  skins:WEAPONS.length*6, // One finish every five mastery levels, up to 30.
  kills:MAX_KILLS,
  bosses:MAX_KILLS
}
const fields=Object.keys(limits)

export function normalizeName(value){
  if(typeof value!=='string')return ''
  const name=value.trim().normalize('NFC')
  return /^[a-zA-ZĄĆĘŁŃÓŚŹŻąćęłńóśźż0-9_-]{3,16}$/.test(name)&&/[^0-9_-]/.test(name)?name:''
}
export const nameKey=value=>normalizeName(value).toLowerCase()

export function validateProgress(value){
  if(!value||typeof value!=='object'||Array.isArray(value))return null
  const progress={}
  for(const key of fields){
    const n=value[key]
    if(!Number.isInteger(n)||n<0||n>limits[key])return null
    progress[key]=n
  }
  return progress.bosses<=progress.kills?progress:null
}

// An older tab or a retried request must never undo a personal best.
export function mergeProgress(a,b){
  return Object.fromEntries(fields.map(key=>[key,Math.max(a[key],b[key])]))
}

function byName(a,b){
  const left=a.name.toLowerCase(),right=b.name.toLowerCase()
  return left<right?-1:left>right?1:0
}

export function rankPlayers(players){
  const rows=[]
  for(const player of players){
    const name=normalizeName(player?.name),progress=validateProgress(player)
    if(!name||!progress)continue
    // Bosses already count as kills. Their bonus is added once per boss.
    const score=progress.best*rankPoints.arena+progress.kills*rankPoints.kill+
      unlocks(progress)*rankPoints.discovery+progress.bosses*rankPoints.boss
    rows.push({name,...progress,score})
  }
  rows.sort((a,b)=>b.score-a.score||b.bosses-a.bosses||b.kills-a.kills||byName(a,b))
  rows.forEach((row,i)=>row.rank=i+1)
  return rows
}
