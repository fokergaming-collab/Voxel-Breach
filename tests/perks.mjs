import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try {
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    const source=(await response.text()).replaceAll('requestAnimationFrame(loop)','')
    await route.fulfill({response,body:source+'\nwindow.showCards=(run,cards)=>show("cards",cardsPage(run,cards))\n'})
  })
  await page.route('**/src/progression.js*',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:await response.text()+'\nexport {upgrades}\n'})
  })
  await mkdir('test-results',{recursive:true})
  await page.goto(process.argv[2]||process.env.VB_URL||'http://127.0.0.1:5187/',{waitUntil:'networkidle'})
  await page.locator('[data-action="slot1"]').click()
  const sets=await page.evaluate(async()=>{
    const {upgrades,freshRun}=await import('/src/progression.js')
    const run={...freshRun(),stage:3,level:2,pending:1}
    const order=['scope','speed','hp','barrel','regen','armor','grip','sprint','weak','mag','jump','power','crit','slide','reload']
    if(upgrades.some(([key])=>!order.includes(key)))throw Error('Missing perk preview')
    window.offer=(index=0)=>{
      showCards(run,order.slice(index*3,index*3+3).map((id,i)=>{
        const [key,name,,base,,label,,suffix='%']=upgrades.find(([k])=>k===id)
        const rarity=(index+[2,1,3][i])%5
        const bonus=(key==='slide'?'−':'+')+Math.round(base*[1,1.12,1.25,1.4,1.6][rarity])+suffix
        return {key,name,label,mod:key in run.mods,rarity,bonus}
      }))
    }
    return order.length/3
  })
  await page.emulateMedia({reducedMotion:'reduce'})
  for(const [width,height] of [[1280,720],[960,540],[844,390],[568,320],[390,844],[320,568]]) {
    await page.setViewportSize({width,height})
    for(let i=0;i<sets;i++) {
      const result=await page.evaluate(async i=>{
        offer(i)
        await document.fonts.ready
        const screen=document.getElementById('screen')
        const cards=[...screen.querySelectorAll('.cards button')]
        if(cards.length!==3||cards.some(c=>!c.querySelector('.perk-art path')))throw Error('Missing artwork')
        const overflow=Math.max(screen.scrollHeight-screen.clientHeight,screen.scrollWidth-screen.clientWidth)
        const clipped=cards.flatMap(c=>[...c.querySelectorAll('.perk-name,.perk-label,.perk-type,b,.perk-art')].filter(o=>{
          const a=o.getBoundingClientRect(),b=c.getBoundingClientRect()
          return a.width<=0||a.height<=0||a.left<b.left||a.top<b.top||a.right>b.right||a.bottom>b.bottom
        }).map(o=>o.outerHTML.slice(0,100)))
        return {overflow,clipped}
      },i)
      assert.deepEqual(result,{overflow:0,clipped:[]},JSON.stringify({width,height,i,...result}))
      if(i===0||width===1280||width===390||i===sets-1)await page.screenshot({path:'test-results/perks-'+width+'-'+i+'.jpg',quality:94})
    }
  }
  assert.deepEqual(errors,[])
  console.log('All perk illustrations and card layouts passed at six viewport sizes.')
}finally{
  await browser.close()
}
