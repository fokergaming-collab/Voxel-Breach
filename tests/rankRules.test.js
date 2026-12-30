import test from 'node:test'
import assert from 'node:assert/strict'
import {mergeProgress,nameKey,normalizeName,rankPlayers,validateProgress,modeForSize} from '../src/rankRules.js'
import {rankProgress,rankRecords,recordArena,recordKills,loadRecords} from '../src/rankProgress.js'
import {receiveMastery,equipSkin} from '../src/mastery.js'

const zero={best:0,weapons:0,classes:0,skills:0,skins:0,kills:0,bosses:0}
const max={best:100,weapons:59,classes:6,skills:60,skins:360,kills:2147483647,bosses:2147483647}

test('names preserve display case but compare without case or Unicode composition differences',()=>{
  assert.equal(normalizeName(' KamilKOX '),'KamilKOX')
  assert.equal(nameKey('Z\u0307OŁNIERZ-1_'),'żołnierz-1_')
  assert.equal(nameKey('Żołnierz-1_'),'żołnierz-1_')
  assert.equal(normalizeName('a'.repeat(16)),'a'.repeat(16))
  for(const name of [undefined,0,[],{},'','ab','a'.repeat(17),'_123-','Ａlice','Jan X','abc\ndef','<b>Jan</b>','A\u200bBC']){
    assert.equal(normalizeName(name),'')
    assert.equal(nameKey(name),'')
  }
})

test('progress is bounded by the campaign and catalogue and cannot supply its own score',()=>{
  assert.deepEqual(validateProgress({...zero,score:999999,rank:1}),zero)
  assert.deepEqual(validateProgress(max),max)
  for(const bad of [null,undefined,[],{},'0',{...zero,bosses:1}])assert.equal(validateProgress(bad),null)
  for(const [key,limit] of Object.entries(max)){
    for(const n of [undefined,'0',-1,0.5,NaN,Infinity,limit+1])assert.equal(validateProgress({...max,[key]:n}),null)
  }
})

test('retries and out-of-order saves preserve each record without adding it twice',()=>{
  const early={...zero,weapons:4,best:20,kills:90,bosses:1}
  const late={...zero,weapons:2,best:12,kills:120,classes:2,skills:3,skins:4}
  const merged={...late,weapons:4,best:20,bosses:1}
  assert.deepEqual(mergeProgress(early,late),merged)
  assert.deepEqual(mergeProgress(late,early),merged)
  assert.deepEqual(mergeProgress(merged,early),merged)
})

test('points for arenas, kills, discoveries and boss bonuses add up across all runs',()=>{
  const score=stats=>rankPlayers([{...zero,name:'Adam',...stats}])[0].score
  assert.equal(score({best:1}),100)
  assert.equal(score({kills:1}),5)
  assert.equal(score({kills:1,bosses:1}),30)
  for(const key of ['weapons','classes','skills','skins'])assert.equal(score({[key]:1}),25)
  assert.equal(score({best:10,kills:100,weapons:2,classes:1,skills:3,skins:4,bosses:2}),1800)
  assert.ok(Number.isSafeInteger(score(max)))
})

test('total points decide rank, ties use bosses, kills and then names',()=>{
  const players=[
    {...zero,name:'Adam',best:100,kills:2,bosses:1,skins:1},
    {...zero,name:'Borys',best:100,kills:7,bosses:1},
    {...zero,name:'celina',best:100,kills:2,bosses:2},
    {...zero,name:'Dora',best:100,kills:2,bosses:2},
    {...zero,name:'Ewa',best:100,weapons:1,classes:2,skills:3,skins:4,token:'private',score:0,rank:30},
    {...zero,name:'Filip',best:99,kills:50},
  ]
  const rows=rankPlayers(players)
  assert.deepEqual(rows.map(p=>p.name),['Ewa','Filip','celina','Dora','Borys','Adam'])
  assert.deepEqual(rows.map(p=>p.rank),[1,2,3,4,5,6])
  assert.deepEqual(rows[0],{...zero,name:'Ewa',best:100,weapons:1,classes:2,skills:3,skins:4,score:10250,rank:1})
  assert.deepEqual(rows,rankPlayers(players.reverse()))
  assert.deepEqual(rankPlayers([{...zero,name:'<x>'},{name:'John'},null]),[])
})

test('different team sizes keep independent best arenas, team kills, bosses and discoveries across saves',()=>{
  const stats={best:0,kills:0,bosses:0,unlocked:['pistol']}
  loadRecords(stats)
  assert.deepEqual([1,2,3,4].map(modeForSize),['solo','duo','trio','quad'])
  stats.skills={luck:1}
  assert.deepEqual(rankRecords(stats),{})
  recordArena(stats,'duo',10)
  recordKills(stats,14,1)
  stats.unlocked.push('smg')
  recordArena(stats,'solo',2)
  recordKills(stats,4,0)
  stats.skills.power=1
  const restored=JSON.parse(JSON.stringify(stats))
  loadRecords(restored)
  recordArena(restored,'trio',8)
  recordKills(restored,20,0)
  recordArena(restored,'quad',11)
  recordKills(restored,42,1)
  recordArena(restored,'duo',1)
  recordKills(restored,2,0)
  assert.deepEqual(rankRecords(restored),{
    duo:{...zero,best:10,kills:16,bosses:1,skills:1,weapons:1},
    solo:{...zero,best:2,kills:4,skills:1},
    trio:{...zero,best:8,kills:20},
    quad:{...zero,best:11,kills:42,bosses:1}
  })
  assert.deepEqual([restored.best,restored.kills,restored.bosses],[11,82,2])
})

test('old totals seed solo once, even if the next game starts with a team',()=>{
  const stats={best:3,kills:33,bosses:0}
  loadRecords(stats)
  recordArena(stats,'quad',1)
  recordKills(stats,5,0)
  loadRecords(stats)
  assert.deepEqual(rankRecords(stats),{solo:{...zero,best:3,kills:33},quad:{...zero,best:1,kills:5}})
})

test('browser snapshot counts permanent unlocks once, ignoring starting gear, invalid IDs and unearned skills',()=>{
  assert.deepEqual(rankProgress({unlocked:['pistol'],classes:['titan']}),zero)
  assert.deepEqual(rankProgress({best:101,kills:-1,bosses:3,skills:{grip:1}}),zero)
  const stats={best:24,kills:100,bosses:2,unlocked:['pistol','rifle','rifle','smg','fake'],
    classes:['titan','ghost','ghost','fake'],skills:{power:3,grip:1,boss:1,unknown:1}}
  receiveMastery({weapon:'pistol',kills:18})
  for(let i=0;i<5;i++)receiveMastery({weapon:'rifle',kills:100})
  const expected={best:24,kills:100,bosses:2,weapons:2,classes:1,skills:2,skins:7}
  assert.deepEqual(validateProgress(rankProgress(stats)),expected)
  assert.ok(equipSkin('rifle',1))
  assert.deepEqual(rankProgress(stats),expected)
})
