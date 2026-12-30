import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({reducedMotion:'reduce'})
  const errors=[]
  page.setDefaultTimeout(7500)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',e=>{if(e.type()==='error'){errors.push(e.text());console.error(e.text())}})
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto(process.argv[2]??'http://127.0.0.1:5187/')
  await mkdir('test-results',{recursive:true})
  const open=async()=>{
    await page.click('[data-action=slot1]')
    await page.click('[data-action=arsenal]')
  }
  await open()
  const use=page.locator('.finish-select button')
  const preview=page.locator('#preview')
  const variants=new Set()
  for(let i=0;i<7;i++){
    await page.click('[data-finish="'+i+'"]')
    if(i===6)await page.click('[data-action=fit-scope]')
    assert.equal(await use.isDisabled(),true)
    variants.add((await preview.screenshot()).toString('base64'))
  }
  assert.equal(variants.size,7)
  await page.evaluate(()=>localStorage.setItem('vb1.stats',JSON.stringify({collections:{1:{unlocked:['pistol','rook']}}})))
  await page.evaluate(()=>localStorage.setItem('vb1.mastery',JSON.stringify({pistol:{xp:4930,skin:0}})))
  await page.reload()
  await open()
  await page.click('[data-finish="6"]')
  await use.click()
  for(const [width,height] of [[1280,720],[390,844],[844,390],[320,640]]){
    await page.setViewportSize({width,height})
    await page.screenshot({path:'test-results/mastery-'+width+'.png'})
    assert.ok(await page.evaluate(()=>document.querySelector('#screen').scrollWidth<=window.innerWidth))
  }
  await page.reload()
  await open()
  assert.equal(await page.locator('.finishes .equipped').getAttribute('data-finish'),'6')
  await page.click('[data-action=next]')
  assert.equal(await page.locator('.finishes .equipped').getAttribute('data-finish'),'0')
  assert.deepEqual(errors,[])
}finally{await browser.close()}
