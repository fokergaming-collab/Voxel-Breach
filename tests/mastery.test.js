import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {mastery,equipSkin,equippedSkin,receiveMastery,challenges,challengeProgress} from '../src/mastery.js'
import {createOrdnance} from '../src/ordnance.js'
import {arsenalById} from '../src/arsenal.js'

test('weapon levels and unlocked finishes are individual, capped, and validate awards',()=>{
  const weapon='rifle'
  assert.equal(equipSkin(weapon,1),false)
  assert.equal(receiveMastery({weapon,kills:18}).level,5)
  assert.equal(equipSkin(weapon,1),true)
  assert.equal(equippedSkin(weapon),1)
  assert.equal(equippedSkin('pistol'),0)
  assert.equal(receiveMastery({weapon,kills:-1}),undefined)
  assert.equal(receiveMastery({weapon,kills:1,bosses:1,elites:1}),undefined)
  assert.equal(receiveMastery({weapon:'__proto__',kills:4}),undefined)
  for(let i=0;i<5;i++)receiveMastery({weapon,kills:100})
  assert.equal(mastery(weapon).level,30)
  assert.equal(equipSkin(weapon,6),true)
  assert.equal(equipSkin(weapon,7),false)
  assert.equal(equipSkin(weapon,0),true)
})

test('slide challenge spans weapons, saw tracks one return and achievements pay only once',()=>{
  receiveMastery({weapon:'saw',returning:2})
  receiveMastery({weapon:'saw',returning:2})
  assert.equal(challengeProgress(challenges[2]),2)
  assert.equal(receiveMastery({weapon:'saw',returning:3}).xp,250)
  assert.equal(receiveMastery({weapon:'saw',returning:3}).xp,250)
  receiveMastery({weapon:'smg',kills:99,sliding:true})
  assert.equal(receiveMastery({weapon:'echo',kills:1,sliding:true}).xp,260)
  assert.equal(receiveMastery({weapon:'echo',kills:1,sliding:true}).xp,270)
})

function setup(count,hp,boss=false){
  const pos=new Vector3(0,0,9),direction=new Vector3(0,0,-1)
  const list=Array.from({length:count},(_,i)=>({id:i,boss,hp,maxHp:hp,position:new Vector3(i*2,0,0),aimHeight:0}))
  function injure(enemy,origin,p,damage){
    enemy.hp=Math.max(0,enemy.hp-damage)
    if(!enemy.hp)list.splice(list.indexOf(enemy),1)
    return {enemy,damage,killed:!enemy.hp,distance:9}
  }
  const g={pos,run:{crit:0},walls:[],arena:{bounds:{}},boss:boss?list[0]:null,
    enemies:{list,injure,shoot:(o,d,r,damage)=>injure(list[0],o,d,damage)},
    traces:{shot(){},arc(){},flights(){}}}
  const fire=(id,unit=g,ord=shots)=>ord.fire(unit,arsenalById.get(id),direction,pos,[])
  const shots=createOrdnance(g)
  return {g,shots,fire}
}

test('Cewka can eliminate five in one shot, sandbox kills give no mastery',()=>{
  const {fire}=setup(5,1)
  fire('tesla')
  assert.equal(mastery('tesla').xp,300)
  const training=setup(5,1)
  training.g.run.sandbox=true
  training.fire('tesla')
  assert.equal(mastery('tesla').xp,300)
})

test('pistol boss challenge rejects mixed attacks and survives mid-fight saves',()=>{
  const mixed=setup(1,50,true)
  mixed.fire('pistol')
  mixed.fire('smg')
  mixed.fire('pistol')
  assert.equal(mastery('pistol').xp,100)
  const {g,shots,fire}=setup(1,48,true)
  fire('pistol')
  const restored=createOrdnance(g)
  restored.restore(JSON.parse(JSON.stringify(shots.snapshot())))
  fire('pistol',g,restored)
  assert.equal(mastery('pistol').xp,450)
})

test('guest awards go only to their shooter and rift lucky shots chill non-boss targets',()=>{
  const before=mastery('pistol').xp
  const {g,fire}=setup(1,80)
  const events=[]
  g.coop={trace(){},room:{send:(event,owner)=>events.push({event,owner})}}
  const guest={...g,id:2,run:{crit:1,classId:'rift'}}
  fire('pistol',guest)
  assert.equal(g.enemies.list[0].chill,.8)
  fire('pistol',guest)
  assert.equal(events.length,1)
  assert.equal(events[0].owner,2)
  assert.equal(events[0].event.weapon,'pistol')
  assert.equal(events[0].event.kills,1)
  assert.equal(mastery('pistol').xp,before)
})
