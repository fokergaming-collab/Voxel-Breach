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
          if(sprite&&++sprites===7)setTimeout(loaded,0)
          return buffer
        }
        createBufferSource(){
          const source=super.createBufferSource()
          const start=source.start.bind(source)
          source.start=(when=0,offset=0,...rest)=>{
            source.endMs=Math.round((when+(source.buffer.duration-offset)/source.playbackRate.value)*1000)
            start(when,offset,...rest)
          }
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
      audio.arsenalReveal(4)
      audio.sfx('flyby')
      audio.mix(0,false)
      audio.melee(false)
      audio.mix(.5,false)
      const baseCount=sources.length
      const {WEAPONS}=await import('/src/arsenal.js')
      let launch
      const {forgeSounds}=await import('/src/forgeSounds.js')
      const {vaultSounds}=await import('/src/vaultSounds.js')
      const forge={}
      for(const w of WEAPONS){
        audio.sfx('aim',w.id)
        if(w.frame)for(const action of ['fire','reload','insert','ready']){
          const source=audio.sfx(action,w.id)
          if(action==='fire'&&w.id==='mortar')launch=source
          if(action==='fire'&&forgeSounds['fire:'+w.id])forge['fire:'+w.id]=source.buffer
        }
      }
      const custom=sources.slice(baseCount)
      for(let chapter=1;chapter<=10;chapter++){
        audio.sfx('summon',chapter)
        audio.sfx('reveal',chapter)
      }
      const impact=audio.sfx('impact','mortar',8)
      for(const gun of ['saw','vortex'])audio.sfx('impact',gun,8)
      forge['impact:judgement']=audio.sfx('impact','judgement',8).buffer
      const first=audio.sfx('skill',1),max=audio.sfx('skill',10)
      forge.skill=first.buffer
      const killPeaks=['kill','bossKill'].map(name=>{
        const samples=audio.sfx(name).buffer.getChannelData(0)
        return Math.round(100*samples.reduce((peak,v)=>Math.max(peak,Math.abs(v)),0))
      })
      for(const name of ['bossImpact','bossCharge','reel','tick','reelCharge','lockIn'])audio.sfx(name)
      for(let i=0;i<7;i++)audio.sfx('reward',i)
      const buffers=sources.map(s=>s.buffer)
      const reel=buffers.slice(-11).map(b=>Math.round(b.duration*1000))
      const {combatSounds,evolutionSounds}=await import('/src/combatSounds.js')
      const combat=Object.entries(combatSounds).map(([key,duration])=>{
        const [name,id]=key.split(':')
        // kill and bossKill have already played at this timestamp.
        if(name==='kill'||name==='bossKill')return true
        const source=name==='arsenalReveal'?audio.arsenalReveal(+id):audio.sfx(name,id)
        const {buffer}=source
        const data=buffer.getChannelData(0)
        return (offline||Math.round(buffer.duration*1000)===duration)&&
          data.every(v=>Number.isFinite(v)&&Math.abs(v)<1)&&data.some(v=>Math.abs(v)>.12)
      })
      const forms=WEAPONS.map(({id})=>{
        const base=audio.sfx('fire',id).buffer
        const evolved=audio.sfx('fire',id,0,true).buffer
        const repeat=audio.sfx('fire',id,8,true).buffer
        const data=evolved.getChannelData(0)
        return evolutionSounds[id]&&base!==evolved&&evolved===repeat&&
          data.every(v=>Number.isFinite(v)&&Math.abs(v)<.9)&&data.some(v=>Math.abs(v)>.15)
      })
      const tickTimes=[10,28,47,63,90,1821,4261,5531]
      const spin=(duration,elapsed)=>{
        const idx=sources.length
        const stop=audio.reelAudio(duration,tickTimes.filter(t=>t<duration),elapsed)
        const layers=sources.slice(idx)
        stop()
        return {lengths:layers.map(s=>Math.round(s.buffer.duration*1000)),ends:layers.map(s=>s.endMs)}
      }
      const full=spin(6000,0),resume=spin(6000,3600),calm=spin(3375,0)
      const boots=['walk','walk','sprint','sprint'].map((gait,i)=>{
        Object.defineProperty(context,'currentTime',{configurable:true,value:.34*(i+1)})
        return audio.sfx('step',gait).buffer
      })
      const {attackSounds}=await import('/src/vanguards.js')
      const attacks=[...attackSounds.keys()].map((key,i)=>{
        Object.defineProperty(context,'currentTime',{configurable:true,value:2+i*.2})
        return audio.sfx(key).buffer
      })
      const output=await context.startRendering()
      return {
        reel,full,resume,calm,killPeaks,combat,forms,attacks:new Set(attacks).size,
        measured:['reel','tick','reelCharge','lockIn',...Array.from({length:7},(_,i)=>'prize:'+i)].map(key=>vaultSounds[key]),
        forge:Object.entries(forge).every(([key,buffer])=>offline||Math.round(buffer.duration*1000)===forgeSounds[key]),
        forgeCount:new Set(Object.values(forge)).size,
        upgrade:first.buffer===max.buffer&&first.playbackRate.value<max.playbackRate.value,
        boots:boots.map(b=>Math.round(b.duration*1000)),
        feet:new Set(boots).size,
        sizes:buffers.slice(0,baseCount).map(b=>Math.round(b.duration*1000)),
        flyby:sources.slice(baseCount-2,baseCount).map(s=>Math.round(s.buffer.duration*1000/s.playbackRate.value)),
        count:custom.length, total:buffers.length,
        unique:new Set(custom.map(s=>s.buffer)).size,
        samples:custom.slice(0,84).reduce((sum,s)=>sum+Math.round(s.buffer.duration*1000),0),
        mechanisms:new Set(custom.slice(84).map(s=>s.buffer)).size,
        mortar:[launch,impact].map(s=>Math.round(s.buffer.duration*1000)),
        valid:[...buffers,...boots,...attacks,output].every(b=>{
          const data=b.getChannelData(0)
          return data.every(v=>Number.isFinite(v)&&Math.abs(v)<1)&&data.some(v=>Math.abs(v)>.1)
        })
      }
    },{sampleRate,offline})
    assert.ok(result.valid)
    assert.ok(result.combat.every(Boolean))
    assert.equal(result.attacks,20)
    assert.equal(result.forms.length,60)
    assert.ok(result.forms.every(Boolean))
    assert.deepEqual(result.boots,Array(4).fill(offline?174:240))
    assert.equal(result.feet,offline?1:4)
    assert.deepEqual(result.killPeaks,[25,46])
    assert.equal(result.total,328)
    assert.equal(result.forgeCount,14)
    assert.ok(result.forge)
    assert.ok(result.upgrade)
    if(!offline){
      assert.deepEqual(result.reel,result.measured)
      assert.deepEqual(result.full.lengths,[2200,5300,3200,76,83,76,83,76,83,76,83])
      assert.deepEqual(result.resume.lengths,[5300,3200,76,83])
      assert.deepEqual(result.full.ends.slice(1,3),[6000,6000])
      assert.deepEqual(result.resume.ends.slice(0,2),[2400,2400])
      assert.deepEqual(result.calm.ends.slice(1,3),[3375,3375])
    }
    assert.equal(result.count,264)
    assert.equal(result.mechanisms,180)
    assert.deepEqual(result.mortar,offline?[352,683]:[500,1400])
    if(!offline){
      assert.equal(result.unique,264)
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
