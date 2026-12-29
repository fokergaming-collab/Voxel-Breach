import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

// Connect distinct browser contexts via real signaling and WebRTC. The local
// Vite-only probe allows deterministic tests against a live game instance.
const url=process.argv[2]||process.env.VB_URL||'http://127.0.0.1:5187/'
const probe=url.startsWith('http://127.0.0.1:')
const count=Number(process.argv[3]||2)
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const errors=[],pages=[]
const click=(p,a)=>p.locator('[data-action="'+a+'"]:visible').first().click({timeout:15000})
const shot=(p,name)=>p.screenshot({path:'test-results/'+name+'.jpg',quality:90,animations:'disabled'})
async function open(){
  const p=await browser.newPage({viewport:{width:960,height:540}})
  pages.push(p)
  p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))})
  if(probe)await p.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:await response.text()+'\nwindow.readGame=()=>game;\n'})
  })
  await p.goto(url,{waitUntil:'networkidle'})
  await click(p,'slot1')
  await click(p,'coop')
  return p
}
async function join(p,code){
  await p.fill('#roomCode',code.toLowerCase())
  await click(p,'join')
}
try{
  await mkdir('test-results',{recursive:true})
  const host=await open()
  await shot(host,'room')
  await click(host,'create')
  await host.waitForSelector('.copyCode')
  const code=await host.locator('.copyCode strong').innerText()
  assert.match(code,/^[A-Z2-9]{7}$/)
  for(let n=2;n<=count;n++){
    const p=await open()
    await join(p,code)
    await p.waitForSelector('.copyCode')
    await host.waitForFunction(n=>document.querySelector('.roomPanel small')?.textContent.includes(n+'/4'),n)
    console.log('Connected',n)
  }
  if(count===4){
    const extra=await open()
    await join(extra,code)
    await extra.waitForFunction(()=>document.querySelector('#notice').textContent.includes('czterech'))
    await extra.close()
    pages.pop()
  }
  await shot(host,'lobby')
  await click(host,'launch')
  const guest=pages[1]
  await Promise.all(pages.map(p=>p.waitForFunction(n=>document.querySelector('#team b')?.textContent.includes('×'+n)&&document.querySelector('#hp').textContent,count)))
  console.log('Started all players')
  if(probe){
    const seeds=await Promise.all(pages.map(p=>p.evaluate(()=>readGame().seed)))
    assert.equal(new Set(seeds).size,1)
    await host.waitForFunction(n=>readGame().enemies.list.every(e=>e.maxHp===e.baseHp*n),count)
    await guest.waitForFunction(n=>readGame().enemies.list.every(e=>e.maxHp===e.baseHp*n),count)
    await guest.evaluate(()=>{readGame().yaw=Math.PI*.5})
    await host.waitForFunction(()=>Math.abs(readGame().coop.others[0].pose.yaw-Math.PI/2)<.01)
    await shot(guest,'coop-model')
    await guest.evaluate(()=>{
      const g=readGame(),e=g.enemies.list[0],v=e.rig.weak.getWorldPosition(g.point)
      g.pos.set(v.x,1.65,v.z+1.6)
      g.camera.lookAt(v)
      g.camera.updateMatrixWorld()
      g.shoot()
    })
    await host.waitForFunction(()=>readGame().enemies.list.some(e=>e.hp<e.maxHp)||readGame().run.kills>0)
    await guest.waitForFunction(()=>readGame().enemies.list.some(e=>e.hp<e.maxHp)||readGame().run.kills>0)
    console.log('Guest shot registered on both sides')
  }
  await host.keyboard.press('p')
  await guest.waitForFunction(()=>document.querySelector('#teamNotice').textContent.includes('Pauza'))
  await shot(host,'coop-pause')
  await click(host,'resume')
  await guest.waitForFunction(()=>!document.querySelector('#teamNotice').textContent)
  if(probe){
    await host.evaluate(()=>{
      const g=readGame()
      // Force one respawn while the host is alive, then place a heal at
      // the guest's feet. The authoritative simulation must grant it once.
      const unit=g.coop.others[0]
      unit.run.hp=0
      unit.down=.15
    })
    await guest.waitForFunction(()=>readGame().run.hp===50)
    await host.evaluate(()=>{
      const g=readGame(),unit=g.coop.others[0]
      g.health.spawn(g.enemies.list[0],0)
      const item=g.health.items.at(-1)
      item.to.copy(unit.pos).setY(.56)
      item.time=.6
    })
    await guest.waitForFunction(()=>readGame().run.hp===55)
    await host.evaluate(()=>{
      const g=readGame()
      g.run.pending=1
      g.run.level++
      g.enemies.restore({...g.enemies.snapshot(),units:[],serial:g.enemies.snapshot().serial+g.enemies.remaining-g.enemies.list.length,zones:[],rounds:[]})
    })
    await host.waitForSelector('.cards')
    await guest.waitForFunction(()=>readGame().coop.waiting.includes('ulepszenie'))
    await host.waitForTimeout(300)
    await click(host,'card0')
    await guest.waitForFunction(()=>Object.keys(readGame().run.bonuses).length>0)
    assert.deepEqual(await guest.evaluate(()=>readGame().run.bonuses),await host.evaluate(()=>readGame().run.bonuses))
    await host.evaluate(()=>{
      const g=readGame()
      g.pos.set(g.arena.exit.x,1.65,g.arena.exit.z+2)
      g.interact()
    })
    await guest.waitForFunction(()=>readGame().run.stage===2&&!readGame().coop.waiting)
    await host.waitForFunction(()=>!readGame().coop.loading)
    console.log('Revive, healing, team upgrade and portal OK')
    assert.equal(await guest.evaluate(()=>localStorage.getItem('vb1.slot1')),null)
  }
  for(let i=pages.length-1;i>=1;i--){
    await pages[i].keyboard.press('p')
    await click(pages[i],'leave')
    await host.waitForFunction(n=>document.querySelector('#team b')?.textContent.includes('×'+n),i)
    if(probe)assert.ok(await host.evaluate(n=>readGame().enemies.list.every(e=>e.maxHp===e.baseHp*n),i))
  }
  await host.keyboard.press('p')
  await click(host,'leave')
  await host.waitForSelector('#front')
  assert.ok(await host.evaluate(()=>JSON.parse(localStorage.getItem('vb1.slot1')).run.stage===(window.readGame?2:1)))
  assert.deepEqual(errors,[])
  console.log('OK, WebRTC co-op, squad scaling, pause, disconnect and host save',url)
}catch(e){
  for(const p of pages)if(!p.isClosed())console.log((await p.locator('body').innerText()).slice(0,420))
  throw e
}finally{await browser.close()}
