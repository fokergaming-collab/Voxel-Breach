import {BOSS_TIME,REVEAL} from './bossIntro.js'

// Each complete scene has a dedicated stereo mix. The opening bazaar is
// the original cut, including its tempo, fades and short title selection.
export function scorePlan({chapter,duration,scene,short,offset=0,event}){
  if(event)return {id:'theme-'+event,from:0,rate:1,level:.58,attack:.012,fade:.18}
  const i=chapter-1
  if(scene){
    // Full-length mixes land on REVEAL. In still mode the title is already
    // visible, so keep just a short lead-in before the matching accent.
    const from=duration<BOSS_TIME?REVEAL-.29:0
    return {id:10+i,from,rate:1,level:.61,attack:.02,fade:.23}
  }
  if(i===0){
    if(short||duration<=2.8){
      const from=short ? .02+offset%Math.max(.1,5.84-.02-duration):2.95
      return {id:0,from,rate:1,level:short ? .41*.58:.41,attack:.045,fade:.22}
    }
    return {id:0,from:.02,rate:(5.84-.02)/duration,level:.41,attack:.03,fade:.28}
  }
  // Alternate excerpts on ordinary arenas without starting on a quiet tail.
  const from=short?offset%2.85:0
  return {id:i,from,rate:1,level:short ? .265:.46,attack:short ? .045:.018,fade:short ? .22:.26}
}
