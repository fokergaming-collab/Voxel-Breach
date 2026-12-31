import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

await mkdir('test-results',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    const source=(await response.text()).replaceAll('requestAnimationFrame(loop)','')
    await route.fulfill({response,body:source+'\nwindow.driver={get game(){return game},input};\n'})
  })
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto(process.argv[2]||'http://127.0.0.1:5187/',{waitUntil:'networkidle'})
  for(const a of ['slot1','play'])await page.locator('[data-action='+a+']').first().tap()
  await page.evaluate(()=>{
    const g=driver.game
    g.transition.skipped=true
    g.update(.01,driver.input)
    g.run.inventory.push({id:'minigun',rarity:1,ammo:70})
    g.equip(1)
  })
  for(const [width,height] of [[844,390],[390,844],[320,568],[568,320],[640,360],[740,550],[915,393],[768,1024],[1024,768],[1280,720]]){
    await page.setViewportSize({width,height})
    const issues=await page.evaluate(()=>{
      const {game:g,input}=driver
      g.resize()
      g.update(.02,input)
      for(const animation of document.getAnimations())if(animation.effect.getTiming().iterations!==Infinity)animation.finish()
      const use=document.getElementById('use')
      use.hidden=false
      const buttons=[...document.querySelectorAll('#stick,#touch button')]
      const elements=[...document.querySelectorAll('#status,#weapon,#radar,#experience,#stageBox,#reticle')]
      const issues=[]
      for(const button of buttons){
        const b=button.getBoundingClientRect()
        const name=button.id||button.dataset.action
        if(b.width<39||b.height<39||b.left<0||b.right>innerWidth||b.top<0||b.bottom>innerHeight)issues.push(name+' size')
        if(!button.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))issues.push(name+' blocked')
        for(const other of elements){
          const a=other.getBoundingClientRect()
          if(a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)issues.push(name+' + '+(other.id||other.dataset.action))
        }
        elements.push(button)
      }
      use.hidden=true
      return issues
    })
    if(issues.length)errors.push([width,issues])
    await page.screenshot({path:'test-results/touch-layout-'+width+'.jpg',quality:90})
  }
  await page.setViewportSize({width:844,height:390})
  for(const reducedMotion of ['no-preference','reduce']){
    await page.emulateMedia({reducedMotion})
    await page.evaluate(async()=>{
      const {skillToast}=await import('/src/hud.js')
      const {receiveMastery}=await import('/src/mastery.js')
      const g=driver.game
      g.resize()
      Object.assign(g.run,{streak:5,streakUntil:g.run.elapsed+3})
      g.update(.01,driver.input)
      skillToast(1,3)
      receiveMastery({weapon:'pistol',kills:20})
    })
    const skill=page.locator('#rewards .skill-toast'),mastery=page.locator('#rewards .mastery-toast')
    await skill.waitFor({state:'visible'})
    assert.equal(await mastery.count(),1)
    assert.equal(await mastery.isVisible(),false)
    assert.equal(await page.textContent('#streakXP'),'+2% EXP')
    await page.waitForTimeout(360)
    await page.screenshot({path:'test-results/skill-'+reducedMotion+'.jpg',quality:90})
    await skill.evaluate(el=>el.getAnimations().forEach(a=>a.finish()))
    await mastery.waitFor({state:'visible'})
    const toast=await mastery.boundingBox(),fire=await page.locator('#shoot').boundingBox()
    assert.ok(toast.x+toast.width<fire.x)
    await mastery.evaluate(el=>el.getAnimations().forEach(a=>a.finish()))
    await mastery.waitFor({state:'detached'})
  }
  for(const [streak,percent,tier] of [[2,1,'warm'],[10,5,'warm'],[19,9,'hot'],[20,10,'max'],[25,10,'max']]){
    await page.evaluate(streak=>{
      const {game:g,input}=driver
      Object.assign(g.run,{streak,streakUntil:g.run.elapsed+3})
      g.update(.01,input)
    },streak)
    assert.equal(await page.textContent('#streakXP'),'+'+percent+'% EXP')
    assert.equal(await page.getAttribute('#streak','data-tier'),tier)
  }
  assert.deepEqual(errors,[])
  console.log('Touch controls clear at ten viewport sizes')
}finally{await browser.close()}
