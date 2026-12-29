import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {scorePlan} from '../src/score.js'
import {FLIGHT_TIME} from '../src/flyover.js'
import {BOSS_TIME,REVEAL} from '../src/bossIntro.js'

const checksum=id=>createHash('sha256').update(readFileSync(new URL('../public/audio/score-'+id+'.mp3',import.meta.url))).digest('hex')

test('the original Golden Bazaar flyover keeps its exact audio, edit and level',()=>{
  assert.equal(checksum(0),'675b32f373f52e5f4d8cdd9305e6b6b7280dbb57c703bc579a1695b1d548f6cb')
  assert.deepEqual(scorePlan({chapter:1,duration:FLIGHT_TIME}),
    {id:0,from:.02,rate:(5.84-.02)/FLIGHT_TIME,level:.41,attack:.03,fade:.28})
})

test('all twenty introductions have distinct recordings, with valid short and full cuts',()=>{
  const files=new Set()
  for(let chapter=1;chapter<=10;chapter++){
    for(const scene of [false,true]){
      const full=scene?BOSS_TIME:FLIGHT_TIME
      const id=scorePlan({chapter,duration:full,scene}).id
      files.add(checksum(id))
      for(const duration of scene?[full,2.8]:[full,2.8,1.43,2.36]){
        for(let offset=0;offset<4;offset+=.5){
          const t=scorePlan({chapter,duration,scene,short:duration<2.8,offset})
          assert.equal(t.id,id)
          assert.ok(t.from>=0&&t.from+t.rate*duration<=(scene?5:6))
          assert.ok(t.attack+t.fade<duration)
          if(scene)assert.ok(Math.abs(REVEAL-t.from-(duration===full?REVEAL:.29))<1e-8)
        }
      }
    }
  }
  assert.equal(files.size,20)
})
