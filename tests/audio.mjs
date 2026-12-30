import {chromium} from 'playwright'
import assert from 'node:assert/strict'

// Run against the Vite dev server. Use the browser's real decoder and mixer,
// without sending the overlapping test shots to the speakers.
const url=process.argv[2]||'http://127.0.0.1:5187/'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  for(const [sampleRate,offline] of [[44100,false],[48000,false],[48000,true]]){
    const page=await browser.newPage()
    if(offline)await page.route('**/audio/*',r=>r.abort())
    await page.goto(new URL('/mark.svg',url).href)
    const result=await page.evaluate(async({sampleRate,offline})=>{
      let context,loaded,sprites=0
      const decoded=new Promise(resolve=>loaded=resolve)
      const sources=[]
      window.AudioContext=class extends OfflineAudioContext {
        constructor(){
          super(1,sampleRate*2,sampleRate)
          context=this
        }
        resume(){}
        async decodeAudioData(bytes){
          const sprite=new DataView(bytes).getUint32(0)===0x52494646 // RIFF
          const buffer=await super.decodeAudioData(bytes)
          if(sprite&&++sprites===5)setTimeout(loaded,0)
          return buffer
        }
        createBufferSource(){
          const source=super.createBufferSource()
          sources.push(source)
          return source
        }
      }
      const audio=await import('/src/audio.js')
      audio.unlockSound()
      if(!offline)await Promise.race([decoded,new Promise((_,reject)=>setTimeout(()=>reject(Error('Arsenal load timed out')),5000))])
      const guns=['pistol','smg','rifle','shotgun','revolver','marksman','minigun','plasma','railgun']
      for(const gun of guns)audio.sfx('fire',gun)
      for(const gun of ['pistol','shotgun','plasma']){
        for(const name of ['reload','insert','ready'])audio.sfx(name,gun)
      }
      audio.melee(false)
      audio.melee(true)
      audio.stage()
      audio.sfx('flyby')
      audio.sfx('flyby')
      audio.mix(.8,true)
      audio.sfx('fire','pistol')
      audio.sfx('flyby')
      audio.mix(0,false)
      audio.melee(false)
      audio.mix(.5,false)
      const baseCount=sources.length
      const {WEAPONS}=await import('/src/arsenal.js')
      let launch
      for(const w of WEAPONS){
        audio.sfx('aim',w.id)
        if(w.frame)for(const action of ['fire','reload','insert','ready']){
          const source=audio.sfx(action,w.id)
          if(action==='fire'&&w.id==='mortar')launch=source
        }
      }
      const custom=sources.slice(baseCount)
      for(let chapter=1;chapter<=10;chapter++){
        audio.sfx('summon',chapter)
        audio.sfx('reveal',chapter)
      }
      const impact=audio.sfx('impact','mortar',8)
      for(const gun of ['saw','vortex'])audio.sfx('impact',gun,8)
      for(const name of ['bossImpact','bossCharge','kill','reel','tick','reelCharge','lockIn'])audio.sfx(name)
      for(let i=0;i<5;i++)audio.sfx('reward',i)
      const buffers=sources.map(s=>s.buffer)
      const reel=buffers.slice(-9).map(b=>Math.round(b.duration*1000))
      const boots=['walk','walk','sprint','sprint'].map((gait,i)=>{
        Object.defineProperty(context,'currentTime',{configurable:true,value:.34*(i+1)})
        return audio.sfx('step',gait).buffer
      })
      const output=await context.startRendering()
      return {
        reel,
        boots:boots.map(b=>Math.round(b.duration*1000)),
        feet:new Set(boots).size,
        sizes:buffers.slice(0,baseCount).map(b=>Math.round(b.duration*1000)),
        flyby:sources.slice(baseCount-2,baseCount).map(s=>Math.round(s.buffer.duration*1000/s.playbackRate.value)),
        count:custom.length, total:buffers.length,
        unique:new Set(custom.map(s=>s.buffer)).size,
        samples:custom.slice(0,84).reduce((sum,s)=>sum+Math.round(s.buffer.duration*1000),0),
        mechanisms:new Set(custom.slice(84).map(s=>s.buffer)).size,
        mortar:[launch,impact].map(s=>Math.round(s.buffer.duration*1000)),
        valid:[...buffers,...boots,output].every(b=>{
          const data=b.getChannelData(0)
          return data.every(v=>Number.isFinite(v)&&Math.abs(v)<1)&&data.some(v=>Math.abs(v)>.1)
        })
      }
    },{sampleRate,offline})
    assert.ok(result.valid)
    assert.deepEqual(result.boots,Array(4).fill(offline?174:240))
    assert.equal(result.feet,offline?1:4)
    assert.equal(result.total,192)
    if(!offline){
      assert.deepEqual(result.reel.slice(0,4),[2000,60,2400,760])
      assert.deepEqual(result.reel.slice(-3),[1200,1400,1600])
    }
    assert.equal(result.count,134)
    assert.equal(result.mechanisms,50)
    assert.deepEqual(result.mortar,offline?[352,683]:[500,1400])
    if(!offline){
      assert.equal(result.unique,134)
      assert.equal(result.samples,27368)
    }
    assert.equal(result.sizes.length,23)
    assert.deepEqual(result.flyby,[280,280])
    if(!offline)assert.deepEqual(result.sizes.slice(0,-3),[
      400,200,340,810,590,890,190,370,1070,380,220,180,440,220,180,460,260,180,290,320
    ])
    await page.close()
    console.log(sampleRate,offline?'fallback':'samples','OK')
  }
}finally{
  await browser.close()
}
