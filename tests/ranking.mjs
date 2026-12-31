// Run after npm run build. A dedicated, temporary preview keeps test players
// off both the developer's board and the live leaderboard.
import {preview} from 'vite'
import {chromium} from 'playwright'
import {createHash,randomBytes,randomUUID} from 'node:crypto'
import {mkdir,rm} from 'node:fs/promises'
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import {localRanking} from '../server/localRanking.js'

const dbFile='test-results/ranking-'+randomUUID()+'.sqlite'
const legacy={name:'Pilot_105',token:randomBytes(32).toString('hex')}
process.env.VB_RANK_DB=dbFile
function seedBoard(){
  // Use the real schema and seed legacy rows without registering 105 passwords.
  localRanking(dbFile).close()
  const db=new DatabaseSync(dbFile)
  try{
    const players=Array.from({length:105},(_,i)=>({
      name:'Pilot_'+(i+1),owner:createHash('sha256').update(i===104?legacy.token:randomBytes(32).toString('hex')).digest('hex'),
      best:100-Math.floor(i/2),weapons:10,skills:2,classes:1,skins:4,kills:1000-i,bosses:10
    }))
    db.prepare('UPDATE board SET players=? WHERE id=1').run(JSON.stringify(players))
  }finally{db.close()}
}
const password='Pilot!'+randomBytes(12).toString('hex')
const errors=[]
const shot=(page,id)=>page.screenshot({path:'test-results/ranking-'+id+'.png',animations:'disabled'})
const click=(p,id)=>p.locator('[data-action="'+id+'"]:visible').first().click()
const enter=async (p,name,secret=password)=>{
  await p.fill('#rankName',name)
  await p.fill('#rankPassword',secret)
  if(await p.isVisible('#rankConfirm'))await p.fill('#rankConfirm',secret)
  await p.click('#rankSubmit')
}
const playSolo=async p=>{
  await click(p,'play')
  await p.waitForSelector('#hud:visible')
  await p.keyboard.press('KeyP')
  await click(p,'surrender')
  await click(p,'abandon')
  await click(p,'home')
  await p.waitForSelector('.rankSelf:has-text("100 pkt")')
}
const readCode=async p=>{
  const code=(await p.textContent('#recoveryCode')).trim()
  assert.ok(code.length>=12)
  await p.click('#codeContinue')
  return code
}
const logout=async p=>{
  await p.click('#accountButton')
  await p.click('#logoutButton')
  await p.waitForSelector('#rankName')
}
async function checkMigration(page,api,snapshot){
  await page.waitForSelector('#rankName')
  assert.equal(await page.inputValue('#rankName'),legacy.name)
  assert.equal(await page.isEditable('#rankName'),false)
  await page.fill('#rankPassword',password)
  await page.fill('#rankConfirm',password)
  await page.click('#rankSubmit')
  await readCode(page)
  await page.waitForSelector('[data-action=slot2]:has-text("Arena 01")')
  const session=()=>page.request.post(api,{data:{action:'session'}})
  const response=await session()
  assert.equal(response.status(),200)
  const {name,cloud}=await response.json()
  assert.equal(name,legacy.name)
  assert.deepEqual(cloud,snapshot)
  const keys=['ranking',...Object.keys(snapshot)]
  assert.ok(await page.evaluate(fields=>fields.every(k=>localStorage.getItem('vb1.'+k)===null),keys))

  await click(page,'slot2')
  await page.waitForSelector('.rankSelf .rankName:has-text("Pilot_105")')
  assert.equal(await page.textContent('#wallet b'),'750')
  assert.equal(await page.textContent('#front [data-action=classes] em'),'Tytan')
  assert.equal(await page.textContent('#front [data-action=play] span'),'Kontynuuj')
  await click(page,'stats')
  assert.equal(await page.textContent('.records div:has-text("Eliminacje") b'),'923')
  await click(page,'back')
  assert.ok(await page.isDisabled('[data-action=skills]'))
  await click(page,'slots')
  await click(page,'slot1')
  assert.equal(await page.textContent('#front [data-action=classes] em'),'Widmo')
  await click(page,'skills')
  assert.equal(await page.locator('[data-node=luck] .lit').count(),2)
  assert.equal(await page.locator('[data-node=power] .lit').count(),1)
  await page.keyboard.press('Escape')
  await logout(page)
  assert.equal((await session()).status(),401)
  await page.click('#rankOffline')
  await page.waitForSelector('[data-action=slot2]:has-text("Nowa gra")')
  await click(page,'slot2')
  assert.equal(await page.textContent('#wallet b'),'0')
  assert.equal(await page.textContent('#front [data-action=classes] em'),'Tytan')
}
let browser,app
try{
  await mkdir('test-results',{recursive:true})
  seedBoard()
  app=await preview({preview:{host:'127.0.0.1',port:0}})
  const url='http://127.0.0.1:'+app.httpServer.address().port
  const api=url+'/api/ranking'
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  const create=async storageState=>{
    const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce',storageState})
    page.setDefaultTimeout(12000)
    page.on('pageerror',err=>errors.push(err.message))
    await page.goto(url,{waitUntil:'networkidle'})
    return page
  }
  const a=await create(),b=await create()
  assert.ok(await a.isChecked('#rankRemember'))
  await shot(a,'login')
  await a.click('[data-auth=register]')
  await enter(a,'!@')
  assert.ok(await a.textContent('#rankError'))
  await enter(a,' KamilKOX ')
  const code=await readCode(a)
  await click(a,'slot1')
  await a.waitForSelector('.rankMini')
  assert.equal(await a.locator('.rankSelf .rankName').count(),0)
  assert.equal((await (await a.request.get(api)).json()).notPlayed,true)
  await playSolo(a)
  await a.waitForSelector('.rankSelf:has-text("#106")')
  const saved=await a.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))
  assert.ok(!saved.includes(password)&&!saved.includes(code))
  assert.equal(await a.locator('.rankMini').count(),10)
  await shot(a,'menu')
  await b.click('[data-auth=register]')
  await enter(b,'kamilkox')
  await b.waitForSelector('#rankError:has-text("zajęta")')
  await enter(b,'Żółwik')
  await readCode(b)
  await click(b,'slot2')
  await playSolo(b)
  await b.waitForSelector('.rankSelf:has-text("#107")')
  await a.reload()
  await click(a,'slot3')
  await a.focus('#rankWidget [data-mode=solo]')
  await a.keyboard.press('ArrowRight')
  assert.ok(await a.isVisible('#rankWidget [data-mode=duo]:focus'))
  await a.waitForSelector('.rankSelf:has-text("Brak wyników")')
  assert.equal(await a.locator('.rankMini').count(),0)
  await a.click('#rankWidget .rankOpen')
  await a.waitForSelector('.rankPage [data-mode=duo][aria-pressed=true]')
  for(const mode of ['trio','quad']){
    await a.click('.rankPage [data-mode='+mode+']')
    await a.waitForSelector('.rankStatus:has-text("Brak wyników")')
    assert.equal(await a.locator('.rankRow').count(),0)
  }
  await a.click('.rankPage [data-mode=solo]')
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
  await a.waitForSelector('.rankSelf:has-text("125 pkt")')
  await click(a,'play')
  await a.waitForSelector('#hud:visible')
  await a.keyboard.press('KeyP')
  await click(a,'save')
  await a.waitForSelector('#notice:has-text("Zapisano w chmurze")')
  await a.reload()
  await click(a,'slot3')
  await a.waitForSelector('.rankSelf:has-text("125 pkt")')
  // Keep the real checkpoint payload as a fixture for the legacy browser.
  const checkpoint=(await (await a.request.post(api,{data:{action:'session'}})).json()).cloud.slot3
  assert.equal(checkpoint.run.stage,1)
  await b.click('#rankWidget')
  await b.click('.rankPersonal button')
  await b.waitForSelector('[data-rank="106"]')
  assert.equal(await b.locator('[data-rank="106"] summary b').textContent(),'125')
  await b.keyboard.press('Escape')
  await logout(b)
  await enter(b,'KamilKOX',password+'-wrong')
  await b.waitForSelector('#rankError:not(:empty)')
  await enter(b,'kamilkox')
  await b.waitForSelector('[data-action=slot3]:has-text("Arena 01")')
  await click(b,'slot3')
  await b.waitForSelector('.rankSelf:has-text("125 pkt")')
  assert.equal(await b.textContent('.rankSelf .rankName'),'KamilKOX')
  assert.equal(await b.textContent('#front [data-action=play] span'),'Kontynuuj')
  assert.ok(await b.isDisabled('[data-action=skills]'))
  await click(b,'slots')
  await click(b,'slot2')
  await click(b,'skills')
  await b.waitForSelector('[data-node=luck].owned')
  assert.equal(await b.textContent('.skill-bank b'),'2')
  await b.keyboard.press('Escape')

  // Recover the same account on a different device and verify that the
  // game and ranking still belong to it after rotating both credentials.
  await logout(b)
  await b.click('[data-auth=recover]')
  await b.fill('#rankCode',code)
  const replacement='Reset!'+randomBytes(12).toString('hex')
  await enter(b,'KamilKOX',replacement)
  const newCode=await readCode(b)
  assert.ok(newCode!==code)
  await enter(b,'KamilKOX')
  await b.waitForSelector('#rankError:not(:empty)')
  await enter(b,'KamilKOX',replacement)
  await b.waitForSelector('[data-action=slot3]:has-text("Arena 01")')
  await click(b,'slot3')
  await b.waitForSelector('.rankSelf:has-text("125 pkt")')
  await logout(b)
  await b.click('#rankOffline')
  await b.waitForSelector('[data-action=slot3]:has-text("Nowa gra")')
  await click(b,'slot3')
  await click(b,'skills')
  assert.equal(await b.locator('.talent.owned').count(),0)
  assert.equal(await b.textContent('.skill-bank b'),'3')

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
  await c.waitForSelector('#rankName')
  await c.click('#rankOffline')
  await click(c,'slot1')
  await c.click('#accountButton')
  await c.click('[data-auth=register]')
  await enter(c,'Żyrafa')
  await readCode(c)
  await click(c,'slot1')
  await playSolo(c)
  await c.waitForSelector('.rankSelf .rankName')
  assert.equal(await c.textContent('.rankSelf .rankName'),'Żyrafa')

  // Start with 2.9.1 storage before the game loads, in its own cookie jar.
  const snapshot={
    stats:{best:48,lvl:12,runs:16,kills:923,bosses:10,streak:8,unlocked:['pistol','smg','rifle'],
      skills:{luck:2,power:1},selectedClass:'ghost'},
    revenge:{balance:750,claimed:['a','b','c','d','e'],purchased:['ghost'],pending:null},
    mastery:{pistol:{xp:5000,skin:6},smg:{xp:320,skin:1},challenges:{slide:17}},
    slot2:checkpoint
  }
  const localStorage=Object.entries({ranking:legacy,...snapshot}).map(([key,data])=>({name:'vb1.'+key,value:JSON.stringify(data)}))
  const returning=await create({cookies:[],origins:[{origin:url,localStorage}]})
  await checkMigration(returning,api,snapshot)
  assert.equal((await (await fetch(api)).json()).total,108)
  assert.deepEqual(errors,[])
  console.log('OK: 108 players, 4 contexts, 2.9.1 migration, registration, login, logout, recovery, name collision, cloud saves, pages, jump, own place, skills, gameplay, offline retry')
}finally{
  await browser?.close()
  await app?.close()
  await rm(dbFile,{force:true})
}
