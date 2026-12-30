import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/src/main.js*',r=>r.fulfill({contentType:'text/javascript',body:''}))
  await page.goto(process.argv[2]??'http://127.0.0.1:5187/')
  const classes=await page.evaluate(async()=>{
    const {classPreview}=await import('/src/classPreview.js')
    const {classes}=await import('/src/classes.js')
    const w=224,h=340
    const sheet=document.createElement('canvas'),canvas=document.createElement('canvas')
    sheet.width=w*classes.length
    sheet.height=h*2
    canvas.style.cssText='position:fixed;left:0;top:0;width:'+w+'px;height:'+h+'px'
    document.body.replaceChildren(canvas)
    const c=sheet.getContext('2d')
    c.fillStyle='#19273e'
    c.fillRect(0,0,sheet.width,sheet.height)
    window.front=i=>{
      window.release=classPreview(canvas,classes[i].id,i%4)
      c.drawImage(canvas,i*w,0)
    }
    window.back=i=>{
      c.drawImage(canvas,i*w,h)
      window.release()
    }
    window.save=()=>sheet.toDataURL()
    return classes.length
  })
  for(let i=0;i<classes;i++){
    await page.evaluate(i=>window.front(i),i)
    await page.mouse.move(60,130)
    await page.mouse.down()
    await page.mouse.move(302,130)
    await page.mouse.up()
    await page.waitForTimeout(100)
    await page.evaluate(i=>window.back(i),i)
  }
  const data=await page.evaluate(()=>window.save())
  await mkdir('test-results',{recursive:true})
  await writeFile('test-results/classes.png',Buffer.from(data.split(',')[1],'base64'))
  assert.deepEqual(errors,[])
}finally{await browser.close()}
