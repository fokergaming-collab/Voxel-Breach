// node tests/rankCoop.mjs — real accounts, rooms, gameplay and sync on loopback.
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {chromium} from 'playwright'
import {createServer} from 'vite'

// Playwright forwards ordered packets
// between isolated browser contexts without contacting a broker or ICE server.
function peerModule(){
  class Events extends EventTarget{
    on(type,fn){this.addEventListener(type,e=>fn(e.detail))}
    emit(type,detail){this.dispatchEvent(new CustomEvent(type,{detail}))}
  }
  class Link extends Events{
    constructor(id,metadata){
      super()
      this.id=id
      this.metadata=metadata
      this.open=true
      this.queue=Promise.resolve()
    }
    send(data){
      const packet=JSON.stringify(data)
      this.queue=this.queue.then(()=>window.forward(this.id,{packet}))
    }
    close(){this.open=false}
  }
  return class Peer extends Events{
    constructor(id){
      super()
      this.links=new Map()
      window.receive=(from,{metadata,packet})=>{
        if(metadata){
          const link=new Link(from,metadata)
          this.links.set(from,link)
          this.emit('connection',link)
          link.emit('open')
        }else this.links.get(from)?.emit('data',JSON.parse(packet))
      }
      window.registerPeer(id).then(()=>this.emit('open'))
    }
    connect(id,{metadata}){
      const link=new Link(id,metadata)
      this.links.set(id,link)
      window.forward(id,{metadata})
      return link
    }
    destroy(){this.links.clear()}
  }
}

process.env.VB_RANK_DB=':memory:'
const app=await createServer({
  // The local PeerJS stub changes Vite's dependency cache. Keep a running
  // developer server from replacing it during a host's mid-test reload.
  cacheDir:'node_modules/.vite-rank-coop',
  server:{host:'127.0.0.1',port:0,hmr:false},
  plugins:[{
    name:'local-coop-test',enforce:'pre',
    resolveId(id){if(id==='peerjs')return '\0local-peer'},
    load(id){if(id==='\0local-peer')return 'export const Peer=('+peerModule.toString()+')()'},
    transform(code,id){
      if(id.endsWith('/src/main.js'))return code+'\nwindow.readGame=()=>game;'
    }
  }]
})
const errors=[],modes=['solo','duo','trio','quad']
const click=(page,action)=>page.locator('[data-action="'+action+'"]:visible').first().click()
let browser,url

async function open(name,peers){
  const page=await browser.newPage({viewport:{width:860,height:480},deviceScaleFactor:.5,reducedMotion:'reduce'})
  page.setDefaultTimeout(25000)
  page.on('pageerror',error=>errors.push(name+': '+error.message))
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:)/,route=>route.abort())
  await page.addInitScript(()=>localStorage.setItem('vb1.settings',JSON.stringify({volume:0,shadows:false,flyovers:false})))
  let sender
  await page.exposeFunction('registerPeer',id=>{sender=id;peers.set(id,page)})
  await page.exposeFunction('forward',(id,message)=>peers.get(id).evaluate(
    ([from,data])=>window.receive(from,data),[sender,message]
  ))
  await page.goto(url)
  const password=randomBytes(16).toString('hex')
  await page.click('[data-auth=register]')
  await page.fill('#rankName',name)
  await page.fill('#rankPassword',password)
  await page.fill('#rankConfirm',password)
  await page.click('#rankSubmit')
  await page.click('#codeContinue')
  await click(page,'slot1')
  return page
}

async function launch(players,resuming){
  const host=players[0],size=players.length
  await click(host,resuming?'play':'coop')
  await click(host,'create')
  const code=await host.innerText('.copyCode strong')
  const roster=n=>host.waitForFunction(count=>document.querySelector('.roomPanel small')?.textContent.includes(count),
    n+'/'+(resuming?size:4))
  for(let i=1;i<size;i++){
    if(resuming){
      await roster(i)
      const start=host.locator('[data-action=launch]')
      assert.ok(await start.isHidden()||await start.isDisabled(),'Cannot resume a '+size+'-player run with '+i)
    }
    const guest=players[i]
    await click(guest,'coop')
    await guest.fill('#roomCode',code)
    await click(guest,'join')
    await guest.waitForSelector('.copyCode')
  }
  await roster(size)
  await click(host,'launch')
  if(!resuming){
    await host.waitForFunction(()=>readGame()?.transition||readGame()?.run.elapsed>0)
    await host.keyboard.press('Space')
  }
  await Promise.all(players.map(page=>page.waitForFunction(n=>{
    const g=readGame()
    return g?.coop?.room.members.length===n&&!g.coop.waiting&&!g.transition&&g.run.elapsed>0
  },size)))
  // Keep the remaining squad alive during sequential browser reloads.
  // Otherwise the last guest can leave a downed host and end the run.
  await Promise.all(players.map(page=>page.evaluate(()=>{
    const g=readGame()
    g.draw=()=>{}
    if(!g.coop.guest)g.enemies.update=()=>{}
  })))
}

async function leaveAndCheck(players,names,mode){
  const host=players[0],size=players.length
  // Disconnect one by one so that the host saves with an empty guest list.
  for(let i=size-1;i>=0;i--){
    const page=players[i]
    await page.keyboard.press('KeyP')
    if(i)await click(page,'leave')
    else{
      await click(page,'save')
      await page.waitForSelector('#notice:has-text("Zapisano w chmurze")')
      await page.reload()
      await page.waitForSelector('[data-action=slot1],#useCloud,#rankLogin')
      assert.equal(await page.isVisible('#useCloud'),false,'Reloading a saved run should not cause a profile conflict')
      await click(page,'slot1')
      assert.ok(await page.isDisabled('[data-action=classes]'))
      assert.ok(await page.isDisabled('[data-action=skills]'))
    }
    await page.waitForSelector('#front')
    await page.waitForFunction(name=>!localStorage.getItem('vb1.pending.'+name),names[i])
    if(i)await host.waitForFunction(count=>readGame().coop.room.members.length===count,i)
  }
  for(const [i,page] of players.entries()){
    for(const query of modes){
      const response=await page.request.get(url+'/api/ranking?mode='+query)
      assert.equal(response.status(),200)
      const {me,rows,total}=await response.json()
      if(query!==mode){
        assert.equal(me,null,names[i]+' in '+query)
        assert.ok(rows.every(row=>!names.includes(row.name)))
        continue
      }
      assert.equal(total,size)
      assert.deepEqual(rows.map(row=>row.name).sort(),names)
      assert.equal(me?.name,names[i])
      assert.deepEqual(me,rows[me.rank-1])
      assert.deepEqual([me.best,me.kills,me.score],[1,1,105])
    }
  }
  const response=await host.request.post(url+'/api/ranking',{data:{action:'session'}})
  assert.equal(response.status(),200)
  const {cloud}=await response.json()
  assert.equal(cloud.slot1.mode,mode)
  assert.equal(cloud.slot1.run.kills,1)
  return cloud.slot1.seed
}

async function match(mode,size){
  const peers=new Map(),players=[]
  const names=Array.from({length:size},(_,i)=>mode+'_P'+(i+1))
  for(const name of names)players.push(await open(name,peers))
  await launch(players,false)
  // Cause a real elimination on the host. Guests must receive it through
  // the normal team progress frame and independently sync their own accounts.
  await players[0].evaluate(()=>{
    const g=readGame(),enemy=g.enemies.list[0]
    g.enemies.injure(enemy,g.pos,enemy.position,99999,false,g.run)
  })
  await Promise.all(players.map(page=>page.waitForFunction(()=>readGame().run.kills===1)))
  const seed=await leaveAndCheck(players,names,mode)

  // The host's Play button must re-open co-op. Only the original squad size
  // can resume, and reloading the saved kill must not score it a second time.
  await launch(players,true)
  for(const page of players){
    assert.deepEqual(await page.evaluate(()=>[readGame().seed,readGame().run.kills]),[seed,1])
  }
  assert.equal(await leaveAndCheck(players,names,mode),seed)
  await Promise.all(players.map(page=>page.context().close()))
  assert.deepEqual(errors,[])
  console.log('OK',mode,size,'players, matching lobby required, 105 points each before and after resume')
}

try{
  await app.listen()
  url='http://127.0.0.1:'+app.httpServer.address().port
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  for(const [i,mode] of modes.entries())if(i)await match(mode,i+1)
}finally{
  await browser?.close()
  await app.close()
}
