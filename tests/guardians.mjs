// Inspect the guardians or the 60 additional units in their home arenas.
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  await mkdir('test-results',{recursive:true})
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('**/src/main.js*',route=>route.fulfill({contentType:'text/javascript',body:''}))
  await page.route('**/src/enemies.js*',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:await response.text()+'\nexport { THREE }\n'})
  })
  await page.goto(process.env.VB_URL||'http://127.0.0.1:5187/',{waitUntil:'networkidle'})
  const mode=process.argv.includes('--stars')?'stars':process.argv.includes('--new')?'reinforcements':process.argv.includes('--vanguards')?'vanguards':'guardians'
  const sheets=await page.evaluate(async mode=>{
    const vanguards=mode==='vanguards',newcomers=mode==='reinforcements',stars=mode==='stars'
    const {createEnemies,THREE:T}=await import('/src/enemies.js')
    const {createArena}=await import('/src/arena.js')
    const renderer=new T.WebGLRenderer({antialias:true})
    const width=vanguards?248:380,height=vanguards?232:330
    renderer.setSize(width*2,height*2)
    const camera=new T.PerspectiveCamera(42,width/height,.055,320)
    const grids=['idle','charge'].map(()=>{
      const sheet=document.createElement('canvas')
      sheet.width=width*(vanguards?8:5)
      sheet.height=height*(vanguards?5:stars?4:2)
      return sheet.getContext('2d')
    })
    for(let i=0;i<(vanguards?40:stars?20:10);i++){
      const stage=stars?(i%2?7:3)+Math.floor(i/2)*10:vanguards?9+Math.floor(i/4)*10:(newcomers?8:2)+i*10
      const world=new T.Scene(),arena=createArena(world,stage,9381)
      const enemies=createEnemies(world,arena,stage)
      const g=enemies.list[stars?i%2?0:2:vanguards?[1,4,6,5][i%4]:newcomers?5:2]
      for(const e of enemies.list)if(e!==g)e.model.visible=e.shadow.visible=false
      enemies.list.splice(0,enemies.list.length,g)
      const {x,z}=arena.spawn
      camera.position.set(x,1.65,z)
      g.position.set(x,g.cfg.fly||0,z-4.86)
      g.model.rotation.y=.27
      camera.lookAt(x,g.position.y+g.height*.399,z-4.86)
      for(const [index,ctx] of grids.entries()){
        if(index)g.timer=0
        enemies.update(.016,camera.position)
        if(index)for(let f=0;f<18;f++)enemies.update(g.duration/22,camera.position)
        renderer.render(world,camera)
        const cols=vanguards?8:5
        const u=(i%cols)*width,v=Math.floor(i/cols)*height
        ctx.drawImage(renderer.domElement,u,v,width-1,height-1)
        ctx.fillStyle='#141926ec'
        ctx.fillRect(u,v+height-33,width-1,32)
        ctx.fillStyle='#ffe598'
        ctx.font='bold 16px sans-serif'
        ctx.fillText(g.name,u+12,v+height-11)
      }
      enemies.dispose()
      arena.dispose()
      if(world.children.length)throw Error('Leftover meshes on '+stage)
    }
    renderer.dispose()
    return grids.map(ctx=>ctx.canvas.toDataURL('image/jpeg',.94))
  },mode)
  for(const [i,sheet] of sheets.entries()){
    const filename=mode+(i?'-charge':'')+'.jpg'
    await writeFile('test-results/'+filename,Buffer.from(sheet.split(',')[1],'base64'))
  }
  assert.deepEqual(errors,[])
  console.log('Rendered '+(mode==='vanguards'?40:mode==='stars'?20:10)+' rigs and attack poses')
}finally{await browser.close()}
