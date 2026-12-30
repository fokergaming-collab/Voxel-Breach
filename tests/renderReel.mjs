// Rebuild the reel atlas from the in-game models after changing the arsenal.
// Run with the Vite dev server up. The full reveal uses the player's live 3D model.
import {chromium} from 'playwright'
import sharp from 'sharp'
import {WEAPONS} from '../src/arsenal.js'
import {weaponRarity} from '../src/rarity.js'

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  await page.route('**/src/main.js*',r=>r.fulfill({contentType:'text/javascript',body:''}))
  await page.goto(process.env.VB_URL||'http://127.0.0.1:5187/')
  const data=await page.evaluate(async items=>{
    const {previewer}=await import('/src/objects.js')
    const preview=previewer()
    const tile=document.createElement('canvas'),sheet=document.createElement('canvas')
    tile.width=384
    tile.height=192
    sheet.width=tile.width*6
    sheet.height=tile.height*Math.ceil(items.length/6)
    const ctx=sheet.getContext('2d')
    items.forEach((item,i)=>{
      tile.getContext('2d').clearRect(0,0,tile.width,tile.height)
      preview.thumbnail(tile,item,{})
      ctx.drawImage(tile,i%6*tile.width,Math.floor(i/6)*tile.height)
    })
    return sheet.toDataURL()
  },WEAPONS.map(({id})=>({id,rarity:weaponRarity(id),skin:0})))
  console.log(await sharp(Buffer.from(data.split(',')[1],'base64')).webp({quality:92}).toFile('src/reel.webp'))
}finally{await browser.close()}
