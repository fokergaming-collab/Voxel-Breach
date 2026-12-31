// Offline WebGL integration test. Serve the production bundle from memory
// and deliver serialized packets between two independent browser contexts.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright'
import {build} from 'vite'

const {output}=await build({
  logLevel:'error',build:{write:false},
  plugins:[{name:'arena-test-driver',enforce:'pre',transform(src,id){
    if(!id.endsWith('/src/main.js'))return
    return src.replace('function loop(t){','function loop(t){if(window.manual)return;')+
      '\nimport {snapshotGame} from "./saves.js"; window.driver={get game(){return game},input,Coop,snapshotGame,restoreGame,pause,resume};'
  }}]
})
const assets=new Map(output.map(a=>['/'+a.fileName,a.code??a.source]))
const errors=[]
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
async function open(){
  const page=await browser.newPage({viewport:{width:1152,height:648}})
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,240))})
  await page.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.hostname!=='game.test')return route.abort()
    const path=url.pathname
    const body=assets.get(path)
    if(body)return route.fulfill({body,contentType:path.endsWith('.html')?'text/html':path.endsWith('.js')?'application/javascript':path.endsWith('.css')?'text/css':undefined})
    if(path.startsWith('/api/'))return route.fulfill({json:{}})
    return route.fulfill({path:'public'+path})
  })
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto('http://game.test/index.html')
  for(const a of ['slot1','play'])await page.locator('[data-action="'+a+'"]:visible').first().click({timeout:15000})
  await page.waitForFunction(()=>window.driver?.game?.arena)
  await page.evaluate(()=>{
    window.manual=true
    const g=window.g=driver.game
    g.seed=73219
    window.loadStage=stage=>{
      g.run.stage=stage
      g.load(true)
      g.update(.016,driver.input)
      for(const a of document.querySelector('#intro').getAnimations())a.finish()
    }
    window.view=(x,y,z,at,height)=>{
      g.pos.set(x,y,z)
      g.camera.lookAt(at.x,height,at.z)
      g.draw()
    }
    window.packets=[]
    window.link=id=>{
      g.matchMode='duo'
      const room={id,host:!id,members:[0,1],send:m=>packets.push(JSON.parse(JSON.stringify(m)))}
      g.coop=new driver.Coop(g,room,g.run.classId,[])
    }
    loadStage(6)
  })
  return page
}
async function deliver(a,b,from){
  const packets=await a.evaluate(()=>window.packets.splice(0))
  await b.evaluate(({packets,from})=>{
    for(const m of packets)g.coop.receive(from,m)
  },{packets,from})
}
try{
  await mkdir('test-results',{recursive:true})
  const page=await open()
  const shot=name=>page.screenshot({path:'test-results/arena-'+name+'.jpg',quality:92,timeout:30000})
  for(const stage of [6,17,28,39,46,57,68,79,86,97]){
    const info=await page.evaluate(stage=>{
      loadStage(stage)
      const {buildings,district}=g.arena.mapDetails
      const s=g.arena.mechanics.sites[0]
      view(s.x,4.2,s.z+5.1,s,.94)
      return {district,buildings:buildings.length,sites:g.arena.mechanics.sites.length}
    },stage)
    assert.equal(info.buildings,3)
    assert.equal(info.sites,stage===68?2:3)
    await shot('world-'+stage)
  }
  await page.evaluate(()=>{
    loadStage(3)
    view(1,6.1,8.35,g.arena.mapDetails.bridge,2.4)
  })
  await shot('bridge')
  await page.evaluate(()=>{
    loadStage(1)
    driver.pause()
  })
  assert.equal(await page.locator('#pauseKey canvas').count(),6)
  await shot('pause')
  await page.evaluate(()=>{
    driver.resume()
    const saved=driver.snapshotGame(g)
    const barrel=g.arena.obstacles.find(o=>o.kind==='barrel')
    saved.position=[barrel.x,1.65,barrel.z]
    delete saved.cover
    delete saved.sites
    delete saved.legacyPlan
    driver.restoreGame(g,saved)
    if(g.walls.some(b=>b.containsPoint(g.pos)))throw Error('Legacy position inside new cover')
    loadStage(9)
    const b=g.arena.mapDetails.buildings[0]
    view(b.x+7*b.sign,7.6,b.z+10.6,b,1.9)
  })
  await shot('stairs')
  await page.evaluate(()=>{
    const b=g.arena.mapDetails.buildings[0]
    const x=b.x-(b.turn?b.stair/2:b.length*.41)*b.sign
    const z=b.z-(b.turn?-b.length*.41:b.stair/2)*b.sign
    view(x,1.65,z,b,1.48)
  })
  await shot('hall')
  const state=await page.evaluate(()=>{
    const o=g.arena.obstacles.find(o=>o.kind==='barrel')
    view(o.x,3.7,o.z+5.4,o,.83)
    g.arena.breakables.hit(o,100,g.run)
    g.arena.update(.105)
    g.traces.update(.105)
    g.draw()
    return {snapshot:JSON.parse(JSON.stringify(driver.snapshotGame(g))),gone:!g.walls.some(b=>b.source===o)}
  })
  assert.ok(state.gone)
  await shot('blast')
  const restored=await page.evaluate(snapshot=>{
    driver.restoreGame(g,snapshot)
    return g.arena.breakables.snapshot()
  },state.snapshot)
  assert.deepEqual(restored,state.snapshot.cover)
  const guest=await open()
  await guest.evaluate(()=>link(1))
  await page.evaluate(()=>{link(0);g.coop.begin(true)})
  await deliver(page,guest,0)
  await deliver(guest,page,1)
  await deliver(page,guest,0)
  const sample=p=>p.evaluate(()=>[g.arena.breakables.snapshot(),g.arena.mechanics.snapshot(),g.walls.length])
  assert.deepEqual(await sample(guest),await sample(page))
  const before=await sample(page)
  await guest.evaluate(()=>{
    const o=g.arena.obstacles.find(o=>o.kind==='crate')
    g.pos.set(o.x,1.65,o.z+o.d/2+1)
    g.coop.attack([[0,-.6,-.8]],true)
  })
  await deliver(guest,page,1)
  await page.evaluate(()=>g.coop.broadcast())
  await deliver(page,guest,0)
  assert.notDeepEqual((await sample(page))[0],before[0])
  assert.deepEqual(await sample(guest),await sample(page))
  assert.deepEqual(errors,[])
  console.log('10 worlds, hall, stairs, blast, checkpoint and replicated guest attack OK')
}finally{
  await browser.close()
}
