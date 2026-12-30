import {WEAPONS} from './arsenal.js'
import {LAST_LEVEL} from './campaign.js'
import {mastery} from './mastery.js'
import {MAX_KILLS,rankModes,unlocks,validateProgress} from './rankRules.js'
import {ownedClasses} from './revenge.js'
import {skillProfile} from './skills.js'

const counter=(value,limit)=>Number.isInteger(value)&&value>=0&&value<=limit?value:0

// The same permanent collection is shared across all three save slots.
export function rankProgress(stats){
  const kills=counter(stats.kills,MAX_KILLS),bosses=counter(stats.bosses,kills)
  const discovered=new Set(Array.isArray(stats.unlocked)?stats.unlocked:[])
  return {
    best:counter(stats.best,LAST_LEVEL),
    weapons:WEAPONS.filter(w=>w.id!=='pistol'&&discovered.has(w.id)).length,
    classes:ownedClasses(stats).length,
    skills:Object.keys(skillProfile({kills,bosses,skills:stats.skills}).ranks).length,
    skins:WEAPONS.reduce((sum,w)=>sum+Math.floor(mastery(w.id).level/5),0),
    kills,bosses
  }
}

const blank=()=>({best:0,weapons:0,classes:0,skills:0,skins:0,kills:0,bosses:0})
const discoveries=['weapons','classes','skills','skins']

export function loadRecords(stats){
  const stored=stats.records
  const records=stats.records={}
  if(stored&&typeof stored==='object'){
    for(const mode of Object.keys(rankModes)){
      const row=validateProgress(stored[mode])
      if(row)records[mode]=row
    }
  }else{
    // Older saves have a single lifetime total with no team size.
    const old=rankProgress(stats)
    if(old.best||old.kills||unlocks(old))records.solo=old
  }
  if(!Object.hasOwn(records,stats.lastMode))stats.lastMode=Object.keys(records)[0]
}

// Unlocks are account-wide. Each new one scores once in the last played
// mode, never in the tab currently being viewed. Pre-game unlocks wait for
// the first match. Reconcile again on sync for mastery earned after a kill.
export function rankRecords(stats){
  const {records,lastMode}=stats
  const current=records[lastMode]
  if(current){
    const total=rankProgress(stats)
    const rows=Object.values(records)
    for(const key of discoveries){
      const awarded=rows.reduce((sum,row)=>sum+row[key],0)
      current[key]+=Math.max(0,total[key]-awarded)
    }
  }
  return records
}

export function recordArena(stats,mode,stage){
  if(!Object.hasOwn(rankModes,mode))return
  if(stats.lastMode!==mode)rankRecords(stats)
  stats.lastMode=mode
  const row=stats.records[mode]??=blank()
  row.best=Math.max(row.best,stage)
  stats.best=Math.max(stats.best,stage)
}

export function recordKills(stats,kills,bosses){
  const row=stats.records[stats.lastMode]
  if(!row||!Number.isSafeInteger(kills)||kills<1||kills>MAX_KILLS||
      !Number.isSafeInteger(bosses)||bosses<0||bosses>kills)return
  for(const counter of [row,stats]){
    counter.kills=Math.min(MAX_KILLS,counter.kills+kills)
    counter.bosses=Math.min(MAX_KILLS,counter.bosses+bosses)
  }
}
