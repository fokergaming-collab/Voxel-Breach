import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {Vector3} from 'three'
import {freshRun} from '../src/progression.js'
import {setClass} from '../src/classes.js'
import {movement} from '../src/motion.js'

const styles=registerHooks({load(url,ctx,next){
  return url.endsWith('.css')?{format:'module',source:'',shortCircuit:true}:next(url,ctx)
}})
const {Coop}=await import('../src/coop.js')
styles.deregister()

function peer(id,unlocked){
  const game={run:{...freshRun(),stage:10},matchMode:'duo',seed:7,arena:{spawn:{x:0,z:0}},
    pos:new Vector3(),motion:movement(),events:{},load(){},draw(){},
    get item(){return this.run.inventory[this.run.active]}}
  setClass(game.run,'titan',true)
  const messages=[]
  const coop=game.coop=new Coop(game,{host:id===0,id,send:m=>messages.push(structuredClone(m))},'titan',unlocked)
  coop.roster=coop.broadcast=coop.hud=()=>{}
  return {game,coop,messages}
}

test('guest chest weights follow their own discoveries across arenas and a restored clear',t=>{
  const host=peer(0),guest=peer(1,['pistol','smg'])
  host.game.discovered=new Set(['pistol','rook'])
  host.game.clear=true
  const prize=host.game.drop={id:'shotgun',rarity:0}
  const unit={id:1,run:structuredClone(host.game.run),pos:new Vector3(),pose:{shot:0},model:{root:{}}}
  host.coop.others=[unit]
  t.after(()=>clearTimeout(host.coop.loadingTimer))
  for(const stage of [10,20]){
    host.game.run.stage=unit.run.stage=stage
    host.coop.begin(true)
    assert.deepEqual(host.messages.map(m=>m.type),['begin'])
    guest.coop.load(host.messages.shift())
    host.coop.receive(1,guest.messages.shift())
    assert.deepEqual(host.messages.map(m=>m.type),['rewards','start'])
    const [{drop}]=host.messages.splice(0)
    assert.equal(host.game.drop,prize)
    assert.ok(!drop.odds.some(w=>w.id===prize.id))
    const chance=id=>drop.odds.find(w=>w.id===id).chance
    assert.ok(Math.abs(chance('rook')/chance('smg')-(stage===10?1.5:1))<1e-8)
    assert.ok(Math.abs(chance('rifle')/chance('smg')-1.5)<1e-8)
    guest.game.discovered.add('rook')
  }
})
