// Run after npm run build. No real accounts or external services.
import {preview} from 'vite'
import {chromium} from 'playwright'
import {randomBytes} from 'node:crypto'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
process.env.VB_RANK_DB=':memory:'
const app=await preview({preview:{host:'127.0.0.1',port:0}})
const url='http://127.0.0.1:'+app.httpServer.address().port
const password=randomBytes(5).toString('hex')
const name='K_u_r_w_4'
let browser
try{
  await mkdir('test-results',{recursive:true})
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  const make=async()=>{
    const context=await browser.newContext({reducedMotion:'reduce'})
    const page=await context.newPage()
    page.setDefaultTimeout(16000)
    await page.goto(url,{waitUntil:'networkidle'})
    return page
  }
  const a=await make(),b=await make()
  for(const [width,height] of [[320,568],[390,844],[768,1024],[568,320],[844,390],[1366,768],[1920,1080]]){
    await a.setViewportSize({width,height})
    await a.click('[data-auth=login]')
    for(const mode of ['login','register']){
      await a.click('[data-auth='+mode+']')
      assert.ok(await a.locator('#screen').evaluate(s=>s.clientWidth>=s.scrollWidth))
      await a.screenshot({path:'test-results/auth-'+mode+width+'.png',animations:'disabled'})
    }
  }
  const enter=async p=>{
    await p.fill('#rankName',name)
    await p.fill('#rankPassword',password)
    await p.click('#rankSubmit')
  }
  await a.fill('#rankConfirm',password.slice(1))
  await a.fill('#rankName',name)
  await a.fill('#rankPassword',password.slice(1))
  await a.click('#rankSubmit')
  await a.waitForSelector('#rankError:has-text("10 znaków")')
  await a.fill('#rankConfirm',password+'1')
  await enter(a)
  await a.waitForSelector('#rankError:not(:empty)')
  await a.fill('#rankConfirm',password)
  await a.click('#rankSubmit')
  await a.click('#codeContinue')
  await a.click('[data-action=slot1]')
  await a.click('[data-action=play]')
  await a.waitForSelector('#hud:visible')
  await a.keyboard.press('KeyP')
  await a.click('[data-action=surrender]')
  await a.click('[data-action=abandon]')
  await a.click('[data-action=home]')
  await a.waitForSelector('.rankSelf .rankMask')
  assert.equal(await a.textContent('.rankMini .rankMask'),'*****')
  assert.ok(!(await a.innerHTML('#menu')).includes(name))
  await a.click('#rankWidget')
  await a.waitForSelector('.rankRow.isMine .rankMask')
  assert.ok(!(await a.innerHTML('.rankPage')).includes(name))
  await a.locator('.rankPage').screenshot({path:'test-results/ranking-mask.png'})
  await a.keyboard.press('Escape')
  const second=await a.context().newPage()
  await second.goto(url)
  await second.waitForSelector('#rankError:has-text("karcie")')
  await second.close()
  await b.uncheck('#rankRemember')
  await enter(b)
  await b.waitForSelector('[data-action=slot1]')
  await b.keyboard.press('1')
  assert.equal((await b.context().cookies()).find(c=>c.name==='vbSession').expires,-1)
  const buy=async(p,id)=>{
    await p.click('[data-action=skills]')
    await p.click('[data-node='+id+']')
    await p.click('[data-buy]')
    await p.keyboard.press('Escape')
  }
  await buy(a,'luck')
  await a.waitForSelector('.rankSelf:has-text("125 pkt")')
  await buy(b,'power')
  await b.waitForSelector('#accountButton[data-status=error]')
  await b.click('#accountButton')
  await b.click('#useCloud')
  await b.waitForSelector('[data-action=slot1]')
  await b.keyboard.press('1')
  await b.click('[data-action=skills]')
  assert.ok(await b.isVisible('[data-node=luck].owned'))
  assert.ok(!await b.isVisible('[data-node=power].owned'))
  await b.keyboard.press('Escape')
  await b.route('**/api/ranking*',route=>route.request().method()==='POST'?route.abort():route.continue())
  await buy(b,'power')
  await b.waitForSelector('#accountButton[data-status=error]')
  await b.unroute('**/api/ranking*')
  await b.reload()
  await b.waitForSelector('[data-action=slot1]')
  await b.keyboard.press('1')
  await b.waitForSelector('.rankSelf:has-text("150 pkt")')
  await b.click('#accountButton')
  await b.click('#rotateCode')
  await b.fill('#rankPassword',password)
  await b.click('#rankSubmit')
  await b.waitForSelector('#recoveryCode')
  await b.click('#codeContinue')
  await b.click('#logoutButton')
  await b.waitForSelector('#rankLogin')
  console.log('OK: 7 layouts, password confirmation, session lifetime, concurrent devices, tab lock, offline retry, code rotation')
}finally{
  await browser?.close()
  await app.close()
}
