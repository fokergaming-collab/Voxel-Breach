import test from 'node:test'
import assert from 'node:assert/strict'
import {scorePlan} from '../src/score.js'
import {FLIGHT_TIME} from '../src/flyover.js'
import {BOSS_TIME,REVEAL} from '../src/bossIntro.js'

test('all chapter and boss edits cover the shot within their source recordings',()=>{
  for(let chapter=1;chapter<=10;chapter++){
    for(const scene of [false,true])for(const duration of [scene?BOSS_TIME:FLIGHT_TIME,2.8,1.43,2.36]){
      const short=duration<2.8
      if(scene&&short)continue
      for(let offset=0;offset<4;offset+=.5){
        const tracks=scorePlan({chapter,duration,scene,short,offset})
        assert.equal(tracks[0].id,chapter-1)
        let end=0
        for(const t of tracks){
          assert.ok(t.at<=end&&t.until>t.at&&t.from>=0)
          assert.ok(t.from+t.rate*(t.until-t.at)<=(t.id>=10?5.04:6.024))
          assert.ok(t.attack+t.fade<t.until-t.at)
          end=t.until
        }
        assert.equal(end,duration)
        if(scene&&duration===BOSS_TIME){
          const [theme,battle]=tracks
          assert.ok(theme.until>REVEAL&&battle.id>=10)
          assert.ok(Math.abs(battle.at+battle.attack-REVEAL)<1e-8)
        }
      }
    }
  }
})
