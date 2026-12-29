import {chromium} from 'playwright'
import {mkdir, writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

// One camera, seed and clock for every gate, under its own district's lighting.
const url=process.argv.slice(2).find(arg=>arg!=='--reduced')||process.env.VB_URL||'http://127.0.0.1:5187/'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try {
  const page=await browser.newPage()
  await page.emulateMedia({reducedMotion:process.argv.includes('--reduced')?'reduce':'no-preference'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('**/src/main.js*',route=>route.fulfill({contentType:'text/javascript',body:''}))
  await page.route('**/src/arena.js*',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:await response.text()+'\nexport { THREE }\n'})
  })
  await page.goto(url,{waitUntil:'networkidle'})
  const result=await page.evaluate(async()=>{
    const {createArena,THREE:T}=await import('/src/arena.js')
    const {createObjects}=await import('/src/objects.js')
    const renderer=new T.WebGLRenderer({antialias:true})
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFSoftShadowMap
    const width=400,height=350
    renderer.setSize(width*2,height*2)
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,width/height,.055,320)
    const sample=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
    sample.canvas.width=sample.canvas.height=96
    // Sample only the interior, away from the border and the ambient motes.
    function pixels(){
      sample.drawImage(renderer.domElement,302,310,196,196,0,0,96,96)
      return sample.getImageData(0,0,96,96).data
    }
    const sheets=[0,1].map(()=>{
      const canvas=document.createElement('canvas')
      canvas.width=width*5
      canvas.height=height*2
      return canvas.getContext('2d')
    })
    for(let i=0;i<10;i++) {
      const arena=createArena(scene,10*i+1,9831)
      const objects=createObjects(scene,arena)
      const {x,z}=arena.exit
      camera.position.set(x+1.24,1.77,z+7.61)
      camera.lookAt(x,2.52,z)
      arena.update(.016,2)
      for(const [index,ctx] of sheets.entries()) {
        if(index)objects.clear()
        objects.update(1.37,1.37)
        renderer.render(scene,camera)
        const left=(i%5)*width,top=Math.floor(i/5)*height
        ctx.drawImage(renderer.domElement,left,top,width-1,height-1)
        ctx.font='bold 14px sans-serif'
        ctx.fillStyle='#182339'
        ctx.fillRect(left,top,160,24)
        ctx.fillStyle='white'
        ctx.fillText(arena.name,left+7,top+17)
      }
      const before=pixels()
      objects.update(.63,2)
      renderer.render(scene,camera)
      const after=pixels()
      let difference=0
      for(let j=0;j<before.length;j++)difference+=Math.abs(before[j]-after[j])
      if(difference/before.length<1)throw Error('Stationary portal on '+arena.theme)
      objects.dispose()
      arena.dispose()
      if(scene.children.length)throw Error('Leaked scene object')
    }
    renderer.dispose()
    return sheets.map(ctx=>ctx.canvas.toDataURL('image/jpeg',.95))
  })
  assert.deepEqual(errors,[])
  await mkdir('test-results',{recursive:true})
  for(const [index,uri] of result.entries()) {
    const suffix=process.argv.includes('--reduced')?'-reduced':''
    await writeFile('test-results/portals-'+(index?'open':'closed')+suffix+'.jpg',Buffer.from(uri.split(',')[1],'base64'))
  }
  console.log('Rendered all 10 gates in their open and closed states.')
} finally {
  await browser.close()
}
