// Run after npm run build. A dedicated, in-memory preview keeps test players
// off both the developer's board and the live leaderboard.
import {preview} from 'vite'
import {chromium} from 'playwright'
import {randomBytes} from 'node:crypto'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

process.env.VB_RANK_DB=':memory:'
const app=await preview({preview:{host:'127.0.0.1',port:0}})
const url='http://127.0.0.1:'+app.httpServer.address().port
const api=url+'/api/ranking'
const errors=[]
const shot=(page,id)=>page.screenshot({path:'test-results/ranking-'+id+'.png',animations:'disabled'})
const click=(p,id)=>p.locator('[data-action="'+id+'"]:visible').first().click()
const enter=async (p,name)=>{
  await p.fill('#rankName',name)
  await p.press('#rankName','Enter')
}
let browser
try{
  await mkdir('test-results',{recursive:true})
  for(let i=0;i<105;i++){
    const progress={best:100-Math.floor(i/2),weapons:10,skills:2,classes:1,skins:4,kills:1000-i,bosses:10}
    const response=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({name:'Pilot_'+(i+1),progress,token:randomBytes(32).toString('hex')})})
    assert.equal(response.status,200)
    await response.json()
  }
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  const create=async()=>{
    const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'})
    page.setDefaultTimeout(12000)
    page.on('pageerror',err=>errors.push(err.message))
    await page.goto(url,{waitUntil:'networkidle'})
    return page
  }
  const a=await create(),b=await create()
  await shot(a,'login')
  await enter(a,'!@')
  assert.ok(await a.textContent('#rankError'))
  await enter(a,' KamilKOX ')
  await click(a,'slot1')
  await a.waitForSelector('.rankSelf:has-text("#106")')
  assert.equal(await a.locator('.rankMini').count(),10)
  await shot(a,'menu')
  await enter(b,'kamilkox')
  await b.waitForSelector('#rankError:has-text("zajęta")')
  await enter(b,'Żółwik')
  await click(b,'slot2')
  await b.waitForSelector('.rankSelf:has-text("#107")')
  await a.reload()
  await click(a,'slot3')
  await a.click('#rankWidget')
  await a.waitForSelector('.rankRow')
  assert.match(await a.textContent('.rankPage header p'),/arena × 100 pkt.*Eliminacja \+5 pkt.*Odkrycie \+25 pkt.*bossa \+25 pkt/)
  assert.equal((await a.textContent('[data-rank="1"] summary b')).replace(/\s/g,''),'15675')
  assert.equal(await a.locator('.rankRow').count(),50)
  await a.click('.rankRow[data-rank="2"] summary')
  await a.waitForSelector('.rankRow[open] .rankBreakdown')
  await shot(a,'details')
  await a.click('[data-page=next]')
  await a.waitForSelector('[data-rank="51"]')
  await a.click('[data-page=prev]')
  await a.waitForSelector('[data-rank="1"]')
  await a.fill('#rankNumber','94')
  await a.press('#rankNumber','Enter')
  await a.waitForSelector('[data-rank="94"] summary:focus')
  await a.click('.rankPersonal button')
  await a.waitForSelector('[data-rank="106"].isMine summary:focus')
  assert.equal(await a.locator('.rankRow.isMine .rankName').textContent(),'KamilKOX')
  for(const [width,height] of [[390,844],[568,320],[320,568],[1280,720]]){
    await a.setViewportSize({width,height})
    await a.click('.isMine summary')
    assert.ok(await a.locator('.rankPage').evaluate(el=>el.scrollWidth<=el.clientWidth))
    await shot(a,'details-'+width)
  }
  await a.keyboard.press('Escape')
  await click(a,'stats')
  assert.ok((await a.locator('#screen').textContent()).includes('KamilKOX'))
  await click(a,'back')
  await click(a,'skills')
  await a.click('[data-node="luck"]')
  await a.click('[data-buy]')
  await a.keyboard.press('Escape')
  await a.waitForSelector('.rankSelf:has-text("25 pkt")')
  await click(a,'play')
  await a.waitForSelector('#hud:visible')
  await a.keyboard.press('KeyP')
  await click(a,'leave')
  await a.waitForSelector('.rankSelf:has-text("125 pkt")')
  await b.click('#rankWidget')
  await b.click('.rankPersonal button')
  await b.waitForSelector('[data-rank="106"]')
  assert.equal(await b.locator('[data-rank="106"] summary b').textContent(),'125')
  const c=await create()
  await c.route('**/api/ranking*',route=>route.abort())
  await enter(c,'Żyrafa')
  await c.waitForSelector('#rankError:not(:empty)')
  await c.click('#rankOffline')
  await click(c,'slot1')
  await c.click('#rankWidget')
  await c.waitForSelector('.rankStatus button')
  await c.unroute('**/api/ranking*')
  await c.click('.rankStatus button')
  await c.waitForSelector('.rankRow')
  await c.click('.rankPersonal button')
  await enter(c,'Żyrafa')
  await c.waitForSelector('.rankSelf .rankName')
  assert.equal(await c.textContent('.rankSelf .rankName'),'Żyrafa')
  assert.equal((await (await fetch(api)).json()).total,108)
  assert.deepEqual(errors,[])
  console.log('OK: 108 players, 3 contexts, login, name collision, persistence, pages, jump, own place, skills, gameplay, offline recovery')
}finally{
  await browser?.close()
  await app.close()
}
