import {createHash} from 'node:crypto'
import {nameKey,rankPlayers,validateProgress} from '../src/rankRules.js'

// Exact, case-insensitive exclusions. Keep these account names out of the
// repository and leave their private saves and reserved logins intact.
const excluded=new Set([
  'f86df7e074337154737108ad6bb86a85db8c669cab2279891ba9271b90db47e4',
  'bd6407772fbdb28952244297e07387d667a5ca1ec61c575b0f684b3e04c0448a'
])
function eligible(player){
  return !excluded.has(createHash('sha256').update(nameKey(player?.name)).digest('hex'))
}

// Fold spelling variants only for moderation, never for account identity.
const digits={0:'o',1:'i',2:'z',3:'e',4:'a',5:'s',6:'g',7:'t',8:'b',9:'g'}
const polish=/kur[wv]|kor[wv][aoy]|kurew|kutas|huj|jeb(?:[aieuoynl]|$)|piz[dg]|pierd[oa]|suk[aiy]|szmat[ao]|dup[aeoy]|gown|cip[aeoy]|ciul|fiut|dziwk|pedal|cwel|ruchac|ruchaj|sukinsyn/
const english=/fuck|shit|bitch|dickhead|as+hole|cunt|motherfuk|nig+(?:a|er)|whore/
export function displayName(name){
  const plain=nameKey(name).normalize('NFD').replace(/\p{M}|[_-]/gu,'').replaceAll('ł','l')
  for(const spelling of [plain.replace(/\d/g,d=>digits[d]),plain.replace(/\d/g,'')]){
    const folded=spelling.replace(/(.)\1+/g,'$1')
    if(polish.test(folded)||english.test(folded))return '*****'
  }
  return name
}

// Older profiles had one flat score. An explicit empty map, however, means
// the account has not yet started a ranked game.
export function recordsOf(player){
  if(player?.records)return player.records
  const solo=validateProgress(player)
  return solo?{solo}:{}
}

function publicRow(row){
  return {...row,name:displayName(row.name)}
}
export function rankingPage(players,active,offset,limit,mode='solo'){
  // Filter before ranking. Identify the owner before several names can turn
  // into the same mask, including when their row is on a different page.
  const entries=[]
  for(const player of players){
    const record=recordsOf(player)[mode]
    if(record&&eligible(player))entries.push({...record,name:player.name})
  }
  const ranked=rankPlayers(entries)
  const mine=active&&ranked.find(row=>row.name===active.name)
  const rows=ranked.slice(offset,offset+limit).map(publicRow)
  const data={rows,offset,total:ranked.length,me:mine?publicRow(mine):null}
  if(active&&!mine){
    if(eligible(active))data.notPlayed=true
    else data.unranked=true
  }
  return data
}
