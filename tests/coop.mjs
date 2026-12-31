import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

// Connect distinct browser contexts via real signaling and WebRTC. The local
// Vite-only probe allows deterministic tests against a live game instance.
const url=process.argv[2]||process.env.VB_URL||'http://127.0.0.1:5187/'
const probe=url.startsWith('http://127.0.0.1:')
const count=Number(process.argv[3]||2)
const forceRelay=process.argv.includes('--relay')
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const errors=[],pages=[]
const click=(p,a)=>p.locator('[data-action="'+a+'"]:visible').first().click({timeout:15000})
const shot=(p,name)=>p.screenshot({path:'test-results/'+name+'.jpg',quality:90,animations:'disabled'})
async function open(){
  const p=await browser.newPage({viewport:count===4?{width:720,height:405}:{width:960,height:540}})
  p.setDefaultTimeout(60000)
  pages.push(p)
  if(probe&&pages.length===1)await p.addInitScript(()=>{
    localStorage.setItem('vb1.revenge',JSON.stringify({pending:{id:'probe-opponent',key:'sentry',stage:2,mark:3},balance:0,claimed:[]}))
  })
  if(probe&&pages.length===2)await p.addInitScript(()=>{
    localStorage.setItem('vb1.stats',JSON.stringify({classes:['ghost']}))
    localStorage.setItem('vb1.mastery',JSON.stringify({pistol:{xp:5000,skin:6}}))
  })
  if(forceRelay)await p.addInitScript(()=>{
    // Keep PeerJS signaling but prevent all direct ICE candidates.
    window.RTCPeerConnection=class extends RTCPeerConnection {
      constructor(config){super({...config,iceServers:[],iceTransportPolicy:'relay'})}
    }
    window.relays=[]
    window.WebSocket=class extends WebSocket {
      constructor(...args){
        super(...args)
        if(new URL(this.url).pathname==='/api/relay')window.relays.push(this)
      }
    }
  })
  await p.addInitScript(()=>{
    window.tracks=[]
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer.duration>4.8)tracks.push(args[2])
      return start.apply(this,args)
    }
  })
  p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))})
  if(probe)await p.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:await response.text()+'\nwindow.readGame=()=>game;\n'})
  })
  await p.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await p.goto(url,{waitUntil:'networkidle'})
  await click(p,'slot1')
  assert.equal(await p.textContent('footer small'),'V 3.3.0')
  if(probe&&pages.length===2){
    await click(p,'classes')
    await click(p,'pick-ghost')
    await click(p,'selectClass')
  }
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
    await extra.getByRole('alert').filter({hasText:'W pokoju jest już czterech graczy.'}).waitFor()
    console.log('Fifth player rejected by full room')
    await extra.close()
    pages.pop()
  }
  await shot(host,'lobby')
  if(forceRelay){
    for(const p of pages)assert.ok(await p.evaluate(()=>relays.some(ws=>ws.readyState===1)))
    const guest=pages[1]
    await guest.evaluate(()=>relays.find(ws=>ws.readyState===1).close())
    await guest.waitForFunction(()=>relays.length>1&&relays.at(-1).readyState===1)
    console.log('Relay used, reconnecting before launch')
  }
  await click(host,'launch')
  const guest=pages[1]
  const guestShot=()=>guest.evaluate(()=>{
    const g=readGame(),e=g.enemies.list[0],v=e.rig.weak.getWorldPosition(g.point)
    g.pos.set(v.x,1.65,v.z+1.6)
    g.camera.lookAt(v)
    g.camera.updateMatrixWorld()
    g.shoot()
  })
  if(probe){
    await Promise.all(pages.map(p=>p.waitForFunction(()=>window.readGame()?.transition&&tracks.length)))
    await guest.keyboard.press('Space')
    assert.ok(await guest.evaluate(()=>!readGame().transition?.skipped))
    await host.keyboard.press('Space')
  }
  await Promise.all(pages.map(p=>p.waitForFunction(n=>document.querySelector('#team b')?.textContent.includes('×'+n)&&document.querySelector('#hp').textContent,count)))
  console.log('Started all players')
  if(probe){
    const seeds=await Promise.all(pages.map(p=>p.evaluate(()=>readGame().seed)))
    assert.equal(new Set(seeds).size,1)
    await host.waitForFunction(n=>readGame().enemies.list.every(e=>e.maxHp===Math.round(e.baseHp*[0,1,1.7,2.4,3.1][n])),count)
    await guest.waitForFunction(n=>readGame().enemies.list.every(e=>e.maxHp===Math.round(e.baseHp*[0,1,1.7,2.4,3.1][n])),count)
    await host.waitForFunction(()=>readGame().coop.others[0].run.classId==='ghost')
    await guest.waitForFunction(()=>readGame().run.classId==='ghost')
    await guest.evaluate(()=>{readGame().yaw=Math.PI*.5})
    await host.waitForFunction(()=>Math.abs(readGame().coop.others[0].pose.yaw-Math.PI/2)<.01)
    await host.waitForFunction(()=>readGame().coop.others[0].model.root.children.some(child=>child.userData.skin===6))
    await shot(guest,'coop-model')
    const startZ=await guest.evaluate(()=>{readGame().yaw=0;return readGame().pos.z})
    await guest.keyboard.press('f')
    await guest.waitForFunction(z=>readGame().pos.z<z-.4&&readGame().run.ability.cd>0,startZ)
    await host.waitForFunction(z=>readGame().coop.others[0].pos.z<z-.4&&readGame().coop.others[0].run.ability.cd>0,startZ)
    await host.keyboard.press('f')
    await guest.waitForFunction(()=>readGame().coop.others[0].run.ability.left>0)
    console.log('Host shield and guest blink synced')
    await host.waitForFunction(z=>readGame().coop.others[0].pose.z<z-.4,startZ)

    await guestShot()
    await host.waitForFunction(()=>readGame().enemies.list.some(e=>e.hp<e.maxHp)||readGame().run.kills>0)
    await guest.waitForFunction(()=>readGame().enemies.list.some(e=>e.hp<e.maxHp)||readGame().run.kills>0)
    console.log('Guest shot registered on both sides')
  }
  await host.keyboard.press('p')
  if(probe){
    const t=await host.evaluate(()=>readGame().run.elapsed)
    await host.waitForFunction(t=>readGame().run.elapsed>t+.1,t)
    assert.equal(await guest.evaluate(()=>readGame().coop.waiting),'')
  }
  await shot(host,'coop-menu')
  await click(host,'resume')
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
      g.run.goal+=70
      g.run.xp=43
      g.enemies.restore({...g.enemies.snapshot(),units:[],serial:g.enemies.snapshot().serial+g.enemies.remaining-g.enemies.list.length,zones:[],rounds:[]})
    })
    await Promise.all(pages.map(p=>p.waitForSelector('.cards')))
    for(const p of pages){
      assert.deepEqual(await p.evaluate(()=>{const {xp,goal,level}=readGame().run;return [xp,goal,level]}),[43,590,2])
    }
    await host.waitForTimeout(300)
    await click(host,'card0')
    const portal=()=>host.evaluate(()=>{
      const g=readGame()
      g.pos.set(g.arena.exit.x,1.65,g.arena.exit.z+2)
      g.interact()
    })
    await portal()
    assert.equal(await host.evaluate(()=>readGame().run.stage),1)
    for(const p of pages.slice(1)){
      assert.equal(await p.evaluate(()=>readGame().run.pending),1)
      await click(p,'card1')
    }
    await host.waitForFunction(()=>!readGame().coop.choosing)
    const perks=await Promise.all(pages.map(p=>p.evaluate(()=>readGame().run.bonuses)))
    assert.notDeepEqual(perks[0],perks[1])
    await portal()
    await Promise.all(pages.map(p=>p.waitForFunction(()=>readGame().run.stage===2&&!readGame().coop.waiting&&tracks.length>=2)))
    assert.deepEqual(await Promise.all(pages.map(p=>p.evaluate(()=>readGame().run.bonuses))),perks)
    assert.equal(await guest.evaluate(()=>readGame().run.classId),'ghost')
    console.log('Revive, healing, personal upgrades and portal OK')
    await Promise.all(pages.map(p=>p.waitForFunction(()=>readGame().boss?.revenge?.id==='probe-opponent')))
    await host.evaluate(()=>{
      const g=readGame()
      g.enemies.injure(g.boss,g.pos,g.boss.position,99999,false,g.run)
    })
    await Promise.all(pages.map(p=>p.waitForFunction(()=>JSON.parse(localStorage.getItem('vb1.revenge'))?.balance===250)))
    console.log('Equipped guest skin, shared nemesis and payout OK')
    // Exercise the new room protocol through the connected guest. The
    // host must remove the same object and start the same pressure pad.
    const plan=await Promise.all(pages.map(p=>p.evaluate(()=>{
      const {mapDetails,mechanics,obstacles}=readGame().arena
      return [mapDetails.buildings,mechanics.sites.map(s=>s.toArray()),obstacles.filter(o=>o.kind==='barrel')]
    })))
    assert.ok(plan[0][0].length>=2 && plan[0][1].length===3 && plan[0][2].length)
    for(const entry of plan.slice(1))assert.deepEqual(entry,plan[0])
    const barrel=plan[0][2][0]
    await guest.evaluate(o=>{
      const g=readGame()
      g.pos.set(o.x,1.65,o.z+o.d/2+1)
      g.coop.attack([[0,-.6,-.8]],true)
    },barrel)
    await Promise.all(pages.map(p=>p.waitForFunction(o=>{
      const g=readGame()
      return !g.walls.some(b=>b.source?.kind==='barrel'&&b.source.x===o.x&&b.source.z===o.z)
    },barrel)))
    await guest.evaluate(()=>{
      const g=readGame(),s=g.arena.mechanics.sites[0]
      g.pos.set(s.x,1.65,s.z)
    })
    await Promise.all(pages.map(p=>p.waitForFunction(()=>readGame().arena.mechanics.sites[0].left>0)))
    console.log('Guest barrel explosion and spice carpet synced across the team')
    const openCase=p=>p.evaluate(()=>{
      const g=readGame()
      g.pos.set(g.arena.chest.x,1.65,g.arena.chest.z+2)
      g.interact()
      if(!g.opening)throw Error('Missing local animation')
      if(g.coop.room.members.length>2)g.opening=2.4
    })
    await host.evaluate(()=>{const g=readGame();g.run.stage=5;g.load()})
    await Promise.all(pages.map(p=>p.waitForFunction(()=>readGame().run.stage===5&&!readGame().coop.waiting&&readGame().boss?.elite)))
    await host.evaluate(()=>{
      // Kill the elite through the combat system while its escort is still alive.
      const g=readGame()
      if(g.drop||g.chestBox||g.clear)throw Error('Premature chest')
      const escort=new Set(g.enemies.list.filter(e=>e!==g.boss))
      const origin=g.boss.rig.weak.getWorldPosition(g.point)
      origin.z+=3
      const hit=g.enemies.shoot(origin,g.ray.direction.set(0,0,-1),6,999999,0,false,g.run,escort)
      if(!hit?.killed||!hit.enemy.elite)throw Error('Elite survived')
    })
    await Promise.all(pages.map(p=>p.waitForFunction(()=>readGame().chestBox)))
    await Promise.all(pages.map(p=>p.evaluate(()=>{
      const g=readGame()
      g.pos.set(g.arena.chest.x,1.65,g.arena.chest.z+2)
      g.interact()
      if(!g.enemies.remaining||g.clear||g.drop||g.opening)throw Error('Chest unlocked before clearing the escort')
      window.eliteCase=g.chestBox
    })))
    await host.evaluate(()=>{
      const g=readGame(),s=g.enemies.snapshot()
      g.enemies.restore({...s,units:[],serial:s.total,zones:[],rounds:[]})
    })
    await Promise.all(pages.map(p=>p.waitForFunction(()=>readGame().clear&&readGame().chestBox)))
    const earlyDrops=await Promise.all(pages.map(p=>p.evaluate(()=>{
      const g=readGame()
      if(g.chestBox!==window.eliteCase||g.chestLanding>0)throw Error('Duplicate chest')
      return g.drop.id
    })))
    assert.ok(earlyDrops.every(id=>id&&id!=='pistol'))
    assert.equal(new Set(earlyDrops).size,count)
    await Promise.all(pages.map(openCase))
    await Promise.all(pages.map(p=>p.waitForSelector('[data-action=take]')))
    await click(host,'take')
    await portal()
    assert.equal(await host.evaluate(()=>readGame().run.stage),5)
    await Promise.all(pages.slice(1).map(p=>click(p,'take')))
    await host.waitForFunction(()=>!readGame().coop.choosing)
    await portal()
    await Promise.all(pages.map(p=>p.waitForFunction(()=>readGame().run.stage===6&&!readGame().coop.waiting)))
    const loadouts=await Promise.all(pages.map(p=>p.evaluate(()=>{
      const g=readGame()
      return [g.item.id,...g.run.inventory.map(w=>w.id)]
    })))
    assert.deepEqual(loadouts,earlyDrops.map(id=>[id,'pistol',id]))
    console.log('Arena 5 elite defeated, personal weapons retained on arena 6',earlyDrops)
    const preBossTracks=await Promise.all(pages.map(p=>p.evaluate(()=>tracks.length)))
    await host.evaluate(()=>{const g=readGame();g.run.stage=10;g.load()})
    await Promise.all(pages.map((p,i)=>p.waitForFunction(n=>readGame().transition?.scene&&tracks.length>n,preBossTracks[i])))
    await host.keyboard.press('Space')
    await Promise.all(pages.map(p=>p.waitForFunction(()=>!readGame().transition&&!readGame().coop.waiting)))
    await host.evaluate(()=>{
      const g=readGame(),s=g.enemies.snapshot()
      g.enemies.restore({...s,units:[],serial:s.total,zones:[],rounds:[]})
    })
    await Promise.all(pages.map(p=>p.waitForFunction(()=>readGame().chestBox)))
    const drops=await Promise.all(pages.map(p=>p.evaluate(()=>readGame().drop.id)))
    assert.equal(new Set(drops).size,count)
    await openCase(host)
    await host.waitForSelector('[data-action=take]')
    assert.equal(await guest.evaluate(()=>readGame().opening),0)
    const before=await host.evaluate(()=>readGame().run.elapsed)
    await host.waitForFunction(t=>readGame().run.elapsed>t+.1,before)
    await Promise.all(pages.slice(1).map(openCase))
    await Promise.all(pages.slice(1).map(p=>p.waitForSelector('[data-action=take]')))
    await click(host,'take')
    await portal()
    assert.equal(await host.evaluate(()=>!!readGame().transition),false)
    for(const [i,p] of pages.entries()){
      if(!i)continue
      if(i===3){
        await click(p,'skip')
        drops[i]=earlyDrops[i]
      }else await click(p,'take')
    }
    await host.waitForFunction(()=>!readGame().coop.choosing)
    await portal()
    await Promise.all(pages.map(p=>p.waitForFunction(()=>readGame().run.stage===11&&readGame().transition)))
    await host.keyboard.press('Space')
    await Promise.all(pages.map(p=>p.waitForFunction(()=>!readGame().transition&&!readGame().coop.waiting)))
    assert.deepEqual(await Promise.all(pages.map(p=>p.evaluate(()=>readGame().item.id))),drops)
    assert.deepEqual(await Promise.all(pages.map(p=>p.evaluate(()=>readGame().run.bonuses))),perks)
    const kills=await host.evaluate(()=>readGame().run.kills)
    await guestShot()
    await host.waitForFunction(([id,kills])=>{
      const g=readGame(),p=g.coop.others[0]
      return p.pose.weapon===id&&p.fireAt>0&&(g.run.kills>kills||g.enemies.list.some(e=>e.hp<e.maxHp))
    },[drops[1],kills])
    console.log('Synced boss, personal chests, retained gear and new guest weapon firing',drops)
    assert.equal(await guest.evaluate(()=>localStorage.getItem('vb1.slot1')),null)
  }
  for(let i=pages.length-1;i>=1;i--){
    await pages[i].keyboard.press('p')
    await click(pages[i],'leave')
    await host.waitForFunction(n=>document.querySelector('#team b')?.textContent.includes('×'+n),i)
    if(probe)assert.ok(await host.evaluate(n=>readGame().enemies.list.every(e=>e.maxHp===Math.round(e.baseHp*[0,1,1.7,2.4,3.1][n])),i))
  }
  await host.keyboard.press('p')
  await click(host,'save')
  assert.ok(await host.isVisible('.pauseBoard'))
  assert.equal(await host.locator('[data-action=leave]').count(),0)
  assert.ok(await host.evaluate(()=>JSON.parse(localStorage.getItem('vb1.slot1')).run.stage===(window.readGame?11:1)))
  assert.deepEqual(errors,[])
  console.log('OK, WebRTC co-op, squad scaling, local menus, disconnect and host save',url)
}catch(e){
  for(const p of pages)if(!p.isClosed())console.log((await p.locator('body').innerText()).slice(0,420))
  throw e
}finally{await browser.close()}
