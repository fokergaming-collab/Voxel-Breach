import {chromium} from 'playwright'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'

// Use the game's local WebSocket relay. Replace only public matchmaking and
// the animation clock so both pages can inspect the same short-lived state.
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const token=randomUUID(),errors=[]
try{
  const open=async()=>{
    const page=await browser.newPage({viewport:{width:800,height:540}})
    page.setDefaultTimeout(25000)
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
    await page.route('**/src/main.js*',async route=>{
      const response=await route.fetch()
      const source=(await response.text()).replaceAll('requestAnimationFrame(loop)','')
      await route.fulfill({response,body:source+`
        Room.prototype.open=function(){
          if(this.host)this.roster()
          this.negotiate({on(){},close(){}},'${token}')
        }
        window.session={get game(){return game},get room(){return room},activate}
      `})
    })
    await page.goto(process.argv[2]||'http://127.0.0.1:5173/',{waitUntil:'networkidle'})
    await page.click('[data-action="slot1"]')
    await page.click('[data-action="coop"]')
    return page
  }
  const [host,guest]=await Promise.all([open(),open()])
  await host.click('[data-action="create"]')
  await guest.fill('#roomCode',await host.locator('.copyCode strong').innerText())
  await guest.click('[data-action="join"]')
  await host.waitForFunction(()=>session.room.canLaunch)
  await host.click('[data-action="launch"]')
  await Promise.all([host,guest].map(p=>p.waitForFunction(()=>session.game?.coop?.room.ready&&!session.game.coop.waiting&&session.game.transition)))
  const target=await host.evaluate(()=>{
    const g=session.game,r=g.coop.others[0].run
    g.transition=null
    r.inventory.push({id:'chronos',rarity:6,ammo:8})
    Object.assign(r.bonuses,{reload:6,evo_chronos:1})
    const [a,b]=g.enemies.list
    for(const e of g.enemies.list){
      e.position.set(13,0,0)
      e.hp=e.maxHp=10000
    }
    const {x,z}=g.arena.spawn
    a.position.set(x,0,z-3)
    b.position.set(x+2,0,z-3)
    g.coop.broadcast()
    return {x,z,y:a.aimHeight,ids:[a.id,b.id]}
  })
  await guest.evaluate(({x,z,y})=>{
    const g=session.game
    g.transition=null
    g.run.inventory.push({id:'chronos',rarity:6,ammo:8})
    Object.assign(g.run.bonuses,{reload:6,evo_chronos:1})
    g.equip(g.run.inventory.length-1)
    g.pos.set(x,1.65,z)
    g.camera.position.copy(g.pos)
    g.camera.lookAt(x,y,z-3)
    g.camera.updateMatrixWorld()
    g.shoot()
  },target)
  await host.waitForFunction(()=>session.game.coop.others[0].fireAt>0)
  const frozen=await host.evaluate(()=>{
    const g=session.game
    g.coop.broadcast()
    return g.enemies.list.filter(e=>e.frozen).map(e=>e.id)
  })
  assert.deepEqual(frozen,target.ids)
  await guest.waitForFunction(()=>session.game.enemies.list.some(e=>e.frozen))
  assert.deepEqual(await guest.evaluate(()=>session.game.enemies.list.filter(e=>e.frozen).map(e=>e.id)),target.ids)
  await host.evaluate(()=>{
    const g=session.game
    g.ordnance.update(.61)
    g.coop.broadcast()
  })
  await guest.waitForFunction(()=>!session.game.enemies.list.some(e=>e.frozen))
  for(const p of [host,guest])assert.equal(await p.evaluate(()=>session.game.run.hp),100)
  assert.deepEqual(errors,[])
  console.log('Chronos guest shot, host resolution, replicated freeze and expiry passed on two Chrome pages over the local relay.')
}finally{await browser.close()}
