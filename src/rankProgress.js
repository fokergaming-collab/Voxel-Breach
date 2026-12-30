import {WEAPONS} from './arsenal.js'
import {LAST_LEVEL} from './campaign.js'
import {mastery} from './mastery.js'
import {MAX_KILLS} from './rankRules.js'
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
