import {attackSounds} from './vanguards.js'
import {arsenalById} from './arsenal.js'
import {scorePlan} from './score.js'
import {forgeSounds} from './forgeSounds.js'
import {vaultSounds} from './vaultSounds.js'
import {combatSounds,evolutionSounds} from './combatSounds.js'
import {breakSounds} from './breakSounds.js'
import {buildingSounds} from './buildingSounds.js'
import {worldSounds} from './worldSounds.js'

const arenaSounds={...breakSounds,...buildingSounds,...worldSounds}

/* Each cue is a single mono buffer, even for rapid fire. */
let ctx, main, bus, scoreGain, volume=.6, muted=false, scoreVolume=1
const bank=new Map(), last=new Map()
let rightFoot=false

// 0–9 are map cues and 10–19 are individual boss cues.
// Load only the current chapter, retain decoded audio across retries.
const scores=new Map()
function scoreBuffer(id){
  if(!scores.has(id)){
    const file=typeof id==='number'?'score-'+id:id
    const request=fetch('/audio/'+file+'.mp3').then(response=>{
      if(!response.ok)throw Error('Score unavailable')
      return response.arrayBuffer()
    }).then(bytes=>ctx.decodeAudioData(bytes)).catch(()=>{scores.delete(id);return null})
    scores.set(id,request)
  }
  return scores.get(id)
}
let playing
export function stopScore(){
  const cue=playing
  playing=null
  if(!cue)return
  const now=ctx.currentTime
  // A separate fader avoids discontinuities if skipped during the attack.
  for(const {master,source} of cue.layers){
    master.gain.setTargetAtTime(0,now,.014)
    source.stop(now+.08)
  }
}
export async function playScore(shot){
  if(!ctx||!shot||shot.leaving||playing?.shot===shot)return
  stopScore()
  const cue=playing={shot,layers:[]}
  const plan=scorePlan(shot)
  if(shot.event){
    playLayer(cue,{id:'event-'+shot.event,from:0,rate:1,level:.36,attack:.01,fade:.23},bus)
  }
  return playLayer(cue,plan,scoreGain)
}
async function playLayer(cue,{id,from,rate,level,attack,fade},output){
  const {shot}=cue
  const buffer=await scoreBuffer(id)
  if(playing!==cue||shot.skipped)return
  if(!buffer){
    if(output===bus)sfx('warp')
    else if(typeof id==='string')return playLayer(cue,scorePlan({...shot,event:null}),output)
    return
  }
  // Resume at the corresponding sample, including after a late decode.
  const offset=from+shot.elapsed*rate
  const left=Math.min(shot.duration-shot.elapsed,(buffer.duration-offset)/rate)
  if(left<.08)return
  const t=ctx.currentTime
  const source=ctx.createBufferSource(),gain=ctx.createGain(),master=ctx.createGain()
  cue.layers.push({master,source})
  source.buffer=buffer
  source.playbackRate.value=rate
  source.connect(gain).connect(master).connect(output)
  const peak=level*Math.min(1,left/fade)
  const rise=Math.min(left*.4,Math.max(.02,attack-shot.elapsed))
  gain.gain.setValueAtTime(0,t)
  gain.gain.linearRampToValueAtTime(peak,t+rise)
  gain.gain.setValueAtTime(peak,t+Math.max(rise,left-fade))
  gain.gain.linearRampToValueAtTime(0,t+left)
  source.start(t,offset,left*rate)
}

// Original Sound recordings, edited and mixed with the weapon mechanisms.
// Lengths in milliseconds, in file order. Split once after decoding so
// varying the playback speed never brings in the start of the next cue.
const arsenal={
  'fire:pistol':400, 'fire:smg':200, 'fire:rifle':340, 'fire:shotgun':810,
  'fire:revolver':590, 'fire:marksman':890, 'fire:minigun':190,
  'fire:plasma':370, 'fire:railgun':1070,
  reload:380, insert:220, ready:180, shells:440, cell:460, charge:260,
  knife:290, knifeHit:320
}
// Second sprite: shot, release, insertion, lock per receiver, then all optics.
// Keep the order explicit so sorting the in-game catalog cannot move a sound.
const actions={
  echo:[218,333,305,233],hydra:[724,468,305,233],wasp:[223,327,305,233],
  razor:[792,428,305,233],thunder:[418,451,305,233],lynx:[447,378,305,233],
  bison:[269,525,305,233],harpoon:[791,365,305,244],orion:[789,389,305,233],
  viper:[128,310,305,233],cyclone:[393,498,305,233],nova:[658,487,305,244],
  prism:[918,343,305,244],ember:[207,356,305,244],pulsar:[315,295,305,244]
}
const mechanics={}
for(const [id,lengths] of Object.entries(actions)){
  for(const [i,name] of ['fire','reload','insert','ready'].entries())mechanics[name+':'+id]=lengths[i]
}
for(const id of ['pistol','smg','shotgun','rifle','revolver','marksman','minigun','plasma','railgun',...Object.keys(actions)]){
  mechanics['aim:'+id]=250
}
async function loadSprite(file,cues){
  try{
    const response=await fetch('/audio/'+file+'.wav')
    if(!response.ok)return
    const sprite=await ctx.decodeAudioData(await response.arrayBuffer())
    const samples=sprite.getChannelData(0)
    let ms=0, start=0
    for(const [key,duration] of Object.entries(cues)){
      ms+=duration
      const end=Math.round(ms*sprite.sampleRate/1000)
      if(end>samples.length+1)return
      const cue=ctx.createBuffer(1,end-start,sprite.sampleRate)
      cue.copyToChannel(samples.subarray(start,end),0)
      bank.set(key,cue)
      start=end
    }
  }catch{
    // The local synthesizer covers missing samples and the first load.
  }
}

// ElevenLabs SFX v2, generation leaAiyA2L7ziQdLGEcKf. Use the local pressure
// release under the mechanical lock and flash. Opening also works offline.
async function loadChest(){
  try{
    const response=await fetch('/audio/chest.mp3')
    if(!response.ok)return
    const hiss=await ctx.decodeAudioData(await response.arrayBuffer())
    const sample=hiss.getChannelData(0)
    const effect=bake('open')
    const mixdown=effect.getChannelData(0)
    const start=Math.floor(.48*ctx.sampleRate)
    const count=Math.min(sample.length,mixdown.length-start)
    let peak=.001
    for(let i=0;i<count;i++)peak=Math.max(peak,Math.abs(sample[i]))
    const gain=.25/peak
    for(let i=0;i<count;i++){
      const fade=Math.min(1,i/(.018*ctx.sampleRate),(count-1-i)/(.22*ctx.sampleRate))
      mixdown[start+i]+=sample[i]*gain*fade
    }
    bank.set('open',effect)
  }catch{
    // Missing audio or an unavailable MP3 decoder leaves the synthesized cue intact.
  }
}

export function unlockSound(){
  if(!window.AudioContext)return
  if(!ctx){
    ctx=new AudioContext({latencyHint:'interactive'})
    main=ctx.createGain()
    // Linear at normal levels. The soft knee catches overlapping bursts,
    // impacts and rewards without changing volume between quiet and loud cues.
    bus=ctx.createWaveShaper()
    bus.curve=Float32Array.from({length:2049},(_,i)=>{
      const x=i/1024-1
      return Math.abs(x)<.62?x:Math.sign(x)*(.62+.3*Math.tanh((Math.abs(x)-.62)/.3))
    })
    bus.connect(main).connect(ctx.destination)
    scoreGain=ctx.createGain()
    scoreGain.gain.value=scoreVolume
    scoreGain.connect(bus)
    main.gain.value=muted?0:volume
    loadSprite('arsenal',arsenal)
    loadSprite('mechanics',mechanics)
    // ElevenLabs SFX v2, Kometa. Launcher: u71sHKQ8KuNPWuOYYHPU + 47e4VXfvfmtnwKAxvq53.
    // Detonation: vEmniIlJOE8Q1jN5FTBP + 9yAtgWu9c6igT251aXVy. Fallback in bake().
    loadSprite('kometa',{'fire:mortar':500,'impact:mortar':1400})
    // ElevenLabs SFX v2, trimmed heel strikes from q7lAD0a5d9TZf8C6KT2K
    // (walk) and DGRaulHZV2Zt6vyIv6FR (run), alternating feet in each gait.
    loadSprite('boots',{walkL:240,walkR:240,runL:240,runR:240})
    // Keep prize keys separate so a late forge download can't replace them.
    loadSprite('vault',vaultSounds)
    loadSprite('forge',forgeSounds)
    loadSprite('combat',combatSounds)
    loadChest()
    scoreBuffer(0)
  }
  if(ctx.state==='suspended')ctx.resume()
}

export function mix(v,m,score=1,scoreMuted=false){
  volume=Math.max(0,Math.min(1,v))
  muted=m
  // The menu player pauses separately. Keep the score timeline running
  // silently so unmuting mid-intro stays in sync with the camera.
  scoreVolume=scoreMuted?0:Math.max(0,Math.min(1,score))
  if(ctx){
    main.gain.setTargetAtTime(muted?0:volume,ctx.currentTime,.009)
    scoreGain.gain.setTargetAtTime(scoreVolume,ctx.currentTime,.02)
  }
}

// Stream the long track instead of keeping a decoded stereo buffer in memory.
// One player keeps its position across submenus, tab switches and runs.
let theme,themeGain,pauseTimer
export function menuMusic(level){
  if(!ctx||(!level&&!theme))return
  if(!theme){
    theme=new Audio('/audio/sygnal-z-bazaru.mp3')
    theme.loop=true
    themeGain=ctx.createGain()
    themeGain.gain.value=0
    ctx.createMediaElementSource(theme).connect(themeGain).connect(bus)
  }
  clearTimeout(pauseTimer)
  themeGain.gain.setTargetAtTime(level,ctx.currentTime,level ? .09 : .035)
  if(!level){
    pauseTimer=setTimeout(()=>theme.pause(),200)
  }else if(theme.paused){
    // A browser can require a new gesture when the tab regains focus.
    theme.play().catch(()=>{})
  }
}

// pitch, length, peak level, degree of electronic coloration
const weapons={
  pistol:   [1,    1,   .59, 0],
  smg:      [1.23, .72, .46, 0],
  rifle:    [.91,  .9,  .57, 0],
  shotgun:  [.76,  1.6, .76, 0],
  revolver: [.79,  1.3, .72, 0],
  marksman: [.96,  1.5, .71, 0],
  minigun:  [.85,  .68, .47, 0],
  plasma:   [1.09, .94, .55, 1],
  railgun:  [.79,  1.8, .70, 1],
  samum:    [.84, 1.18, .64, 0],
  mantis:   [1.32, .62, .46, 0],
  anvil:    [.63, 1.94, .74, 1],
  frost:    [.92, 1.38, .68, 0],
  shuriken: [1.28, .81, .49, 1],
  eclipse:  [.73, 1.43, .67, 1],
  tesla:    [1.32, .88, .53, 1],
  mortar:   [.67, 1.42, .73, 0],
  saw:      [1.04, 1.28, .53, 0],
  vortex:   [.64, 1.72, .62, 1],
  rook:     [1.32, .55, .52, 0],
  jackal:   [1.07, .85, .62, 0],
  talon:    [1.43, .76, .56, 0],
  spark:    [1.13, 1.1, .61, 0],
  phantom:  [1.51, .92, .49, 1],
  trident:  [.88, 1.36, .69, 1],
  dragon:   [.66, 1.8, .74, 0],
  aurora:   [1.25, .65, .49, 1],
  reaper:   [.85, .37, .44, 0],
  quasar:   [.61, 1.42, .69, 1],
  seraph:   [1.11, 1.15, .65, 1],
  judgement:[.52, 2.45, .78, 1],
  rivet:    [1.32, .77, .57, 0],
  coach:    [.71, 1.53, .74, 0],
  compass:  [1.08, .93, .61, 0],
  spear:    [.85, 1.38, .68, 0],
  scorpion: [1.44, .54, .48, 1],
  bell:     [.83, 1.57, .68, 1],
  lotus:    [1.27, .99, .56, 1],
  icicle:   [.94, 1.83, .72, 1],
  kraken:   [.8, .59, .47, 1],
  phoenix:  [.74, 1.8, .75, 0],
  nebula:   [.69, 1.96, .72, 1],
  tempest:  [1.14, 1.09, .6, 1],
  chronos:  [.87, 1.42, .69, 0],
  abyss:    [.53, 2.5, .76, 1],
}
const levels={
  hover:.09, click:.26, reload:.3, ready:.34, hit:.49, crit:.55,
  kill:.25, bossKill:.46, hurt:.46, death:.67, level:.46, step:.13,
  melee:.29, enemyShot:.21, bossCharge:.46, bossShot:.52, bossImpact:.72, open:.54, warp:.32, heal:.42,
  masonry:.22,ricochet:.19,
  jump:.25, land:.29, slide:.28, chestDrop:.51, reel:.36, tick:.23, reelDrive:.14, reelCharge:.31, lockIn:.58, reward:.51,
  insert:.42, knife:.39, knifeHit:.55, stage:.32, flyby:.15, aim:.18, summon:.28, reveal:.49
}

function bake(name,gun){
  const hz=ctx.sampleRate
  // Layer times are in milliseconds. Tones slide exponentially, and noise
  // passes through a pair of one-pole filters for differently textured hits.
  const layers=[]
  const tone=(at,ms,amp,from,to=from,attack=1)=>layers.push({at,ms,amp,from,to,attack})
  const noise=(at,ms,amp,lo,hi,attack=1)=>layers.push({at,ms,amp,lo,hi,attack})
  function latch(at,p=1){
    noise(at,37,.9,650*p,5200*p)
    tone(at,58,.28,920*p,610*p)
    tone(at+3,72,.25,310*p,144*p)
  }
  function glint(at,p=1){
    tone(at,160,.28,923*p,956*p,2)
    tone(at,117,.13,1460*p,1490*p,2)
    tone(at+4,82,.08,2230*p,2260*p)
  }
  let level=levels[name]
  if(Object.hasOwn(arenaSounds,name))level=arenaSounds[name](tone,noise)
  else switch(name){
    case 'incoming':
      level=.33
      noise(0,830,.42,430,4800,445)
      tone(0,670,.26,1980,370,310)
      tone(0,120,.58,810,620,6)
      tone(144,155,.49,810,620,6)
      break
    case 'countdown':
      level=.27
      latch(0,.71)
      tone(3,204,.42,737,702,7)
      break
    case 'slotSelect':
      level=.29
      latch(0,1.34)
      tone(16,123,.35,384,768,6)
      glint(39,1.05)
      break
    case 'slotLock':
      level=.47
      latch(0,.82)
      noise(0,230,.58,205,3400,95)
      tone(8,162,.42,141,572,32)
      latch(149,1.2)
      tone(154,270,.62,192,48)
      glint(162,.86)
      glint(213,1.29)
      break
    case 'sentry':
      level=.48
      noise(0,42,.94,1050,7600)
      noise(2,157,1.05,145,2120)
      tone(0,146,.55,362,59)
      tone(2,97,.32,1680,256)
      latch(54,1.23)
      break
    case 'sentryImpact':
      level=.14
      noise(0,62,.93,1140,6300)
      noise(4,102,.63,160,1190)
      tone(9,115,.24,1340,681,3)
      break
    case 'impact':
      if(gun==='judgement'){
        level=.57
        tone(0,193,.47,1730,69)
        tone(31,540,.83,172,40)
        noise(32,545,1.3,36,1490)
        noise(47,682,.35,730,4240,153)
      }else if(gun==='mortar'){
        level=.81
        noise(0,104,.83,450,6400)
        noise(3,680,1.44,42,970)
        tone(0,540,.81,172,33,3)
        for(let i=0;i<8;i++)noise(76+i*31,83,.31,320+i*70,4300)
      }else if(gun==='saw'){
        level=.42
        tone(0,412,.3,390,1320,68)
        noise(0,364,.64,310,4720,63)
        for(let i=0;i<9;i++)noise(i*23,32,.5,1600,6220)
      }else{
        level=.52
        tone(0,290,.57,164,43)
        tone(4,280,.27,319,69)
        noise(15,240,.38,96,990,107)
      }
      break
    case 'ricochet':
    case 'masonry':
      noise(0,68,.98,820,5700)
      noise(4,168,.62,180,1580)
      for(let i=0;i<5;i++){
        noise(43+i*26,53,.28-i*.04,1300,6200)
        tone(43+i*26,61,.083,1400+i*217,660+i*149)
      }
      if(name==='ricochet')tone(12,284,.21,2670,840,9)
      break
    case 'heal':
      noise(0,265,.23,470,4100,50)
      tone(0,132,.3,235,510,9)
      for(const [at,p] of [[15,660],[96,987],[152,1320]]){
        tone(at,410,.23,p,p*1.003,9)
        tone(at+27,460,.079,p*.998,p,22)
      }
      break
    case 'hover':
      tone(0,58,.28,490,320,3)
      noise(0,24,.15,860,2460)
      break
    case 'click':
      latch(0,.82)
      tone(13,79,.32,590,345)
      break
    case 'skill':
      level=.42
      latch(0,1.37)
      tone(0,268,.46,318,90)
      tone(18,96,.19,429,1210,34)
      glint(80,1.1)
      tone(84,487,.2,1563,1568,8)
      break
    case 'fire':{
      const [p,d,peak,energy]=weapons[gun]||weapons.pistol
      level=peak
      // Non-ballistic mechanisms replace the usual muzzle crack.
      if(gun==='tesla'){
        tone(0,184,.48,1680,90)
        tone(0,223,.39,196,49)
        for(let i=0;i<11;i++){
          noise(i*12,32,.96-i*.052,i%2?1750:390,8100)
          tone(i*12,48,.24,2120-i*96,142+i*43)
        }
        break
      }
      if(gun==='mortar'){
        tone(0,314,.95,197,47)
        tone(12,245,.49,415,91)
        noise(0,327,1.18,62,915)
        noise(9,343,.57,460,3100,64)
        latch(216,.56)
        break
      }
      if(gun==='saw'){
        latch(0,.82)
        tone(0,531,.38,173,610,72)
        tone(5,513,.18,352,1220,74)
        noise(8,428,.64,312,3910,69)
        for(let i=0;i<21;i++)noise(i*(20-i*.34),28,.52,860,5100)
        break
      }
      if(gun==='vortex'){
        noise(0,512,.69,126,1804,112)
        tone(0,730,.64,139,32)
        tone(3,580,.25,393,77,22)
        tone(16,525,.32,84,986,142)
        tone(35,671,.15,91,985,128)
        break
      }
      // Pressure wave, bright muzzle crack, then the short body and bolt.
      tone(0,146*d,.55,184*p,46*p)
      tone(3,207*d,.26,114*p,56*p,3)
      noise(0,42*d,energy?.48:.93,820*p,6900*p)
      noise(1,111*d,1.23,160*p,2830*p)
      noise(7,266*d,1.14,55*p,950*p,3)
      noise(27*d,370*d,.52,90,1440,9)
      noise(63*d,328*d,.26,103,1090,16)
      if(energy){
        tone(0,213*d,.45,1100*p,117*p,2)
        tone(11,335*d,.21,552*p,64*p,6)
      }else{
        noise(57*d,41,.37,1260,4890)
        tone(57*d,51,.1,711*p,297*p)
        if(gun==='shotgun')latch(300,.69)
      }
      break
    }
    case 'aim':{
      const p=weapons[gun]?.[0]??1
      noise(0,157,.71,180,1580,52)
      latch(76,p*1.14)
      if(weapons[gun]?.[3])tone(18,122,.24,562*p,963*p,44)
      break
    }
    case 'reload':
      latch(0,.92)
      noise(29,215,.96,530,2830,29)
      latch(161,.54)
      break
    case 'insert':
      noise(0,115,.58,850,4500,22)
      latch(24,.81)
      tone(25,139,.37,184,78)
      latch(58,1.26)
      break
    case 'ready':
      noise(0,92,.85,1200,4620,9)
      latch(28,.98)
      latch(65,.65)
      break
    case 'hit':
    case 'crit':{
      const critical=name==='crit'
      // The muted tick sits just behind the initial crack, and the crystal
      // ring lies above the weapon's body, away from brittle high frequencies.
      noise(0,40,.76,990,6230)
      tone(0,68,.3,710,246)
      tone(3,134,.41,1140,1090)
      tone(3,95,.29,1830,1750)
      noise(14,48,.61,1120,4850)
      tone(16,87,.23,2370,2090)
      if(critical){
        glint(20,1.52)
        tone(21,179,.32,910,1210,6)
        noise(23,110,.48,1460,6850)
      }
      break
    }
    case 'kill':
      // Bright shards separate from the low armour break.
      for(let i=0;i<6;i++){
        const at=104+i*34
        tone(at,126,.19-i*.018,960+i*231,760+i*153)
        noise(at,70,.41-i*.042,1230,5310)
      }
      noise(86,277,.64,190,1350,13)
      tone(83,189,.21,286,88,7)
      tone(0,173,.38,304,68)
      noise(0,168,.91,140,1650)
      noise(31,83,.26,1200,5230)
      tone(20,163,.22,594,835,4)
      glint(56,1.04)
      break
    case 'hurt':
      tone(62,202,.29,126,56,19)
      noise(27,154,.54,1064,3810,5)
      noise(0,95,.77,360,2140)
      noise(6,345,1.13,90,910)
      tone(0,275,.54,196,45,3)
      break
    case 'death':
      tone(0,810,.5,188,41,20)
      tone(8,990,.35,193,35,28)
      noise(0,949,1.25,74,1140,11)
      break
    case 'bossKill':
      tone(0,610,.51,143,32,7)
      noise(0,510,1.36,95,2410,4)
      noise(93,945,1.44,36,940,36)
      tone(173,660,.19,340,844,45)
      glint(291,.84)
      glint(397,1.26)
      break
    case 'melee':
      noise(0,253,1.18,148,1850,45)
      tone(0,192,.27,317,79,34)
      break
    case 'knife':
    case 'knifeHit':
      noise(0,153,.81,1150,6600,39)
      noise(15,236,.93,326,3800,48)
      tone(30,184,.16,2200,1520,14)
      if(name==='knifeHit'){
        tone(44,238,.54,242,48)
        noise(44,160,.94,510,4750)
        latch(53,1.52)
      }
      break
    case 'enemyChime':
      level=.29
      glint(0,.69)
      glint(64,.95)
      tone(0,320,.29,820,249)
      noise(0,170,.62,810,4600)
      break
    case 'enemySurge':
      level=.27
      tone(0,253,.41,1260,99)
      for(let i=0;i<6;i++)noise(14*i,65,.93-i*.09,550,5500)
      break
    case 'enemyRumble':
      level=.35
      tone(0,413,.48,169,42)
      noise(0,390,1.3,64,1300)
      noise(83,436,.98,109,900)
      break
    case 'enemyShot':
      noise(14,266,.74,90,900,8)
      tone(25,221,.19,220,53,6)
      noise(84,186,.14,560,3480,14)
      tone(0,183,.27,548,102,2)
      noise(0,138,.79,400,2710)
      break
    case 'bossImpact':
      // Compressed initial crack, a second ground thump and scattered rubble.
      noise(0,83,1.3,590,5700)
      tone(0,336,.96,214,44)
      noise(4,795,1.75,40,890,7)
      tone(72,745,.63,89,31,9)
      noise(93,420,.82,120,1920,12)
      for(let i=0;i<9;i++){
        noise(127+i*38,93,.38-i*.028,600+i*117,3900)
        tone(127+i*38,84,.13,530+i*154,210+i*27)
      }
      break
    case 'bossCharge':
      noise(0,170,.69,170,2620)
      tone(14,490,.28,75,182,89)
      for(let i=0;i<4;i++)tone(i*147,211,.26,123+i*28,62,7)
      tone(0,613,.22,144,666,396)
      tone(0,625,.15,147,671,409)
      noise(0,650,.55,188,1560,440)
      break
    case 'bossShot':
      noise(65,506,.96,53,1040,38)
      tone(24,487,.33,153,39,9)
      tone(0,415,.49,340,51)
      noise(0,284,1,125,2400)
      tone(12,219,.26,470,72)
      break
    case 'level':
      tone(0,251,.23,340,891,22)
      tone(74,358,.22,634,660,5)
      glint(146,1.04)
      tone(150,490,.19,981,993,4)
      break
    case 'step':
      noise(0,164,.94,54,295,8)
      noise(19,122,.24,340,1430,21)
      noise(64,110,.14,180,1180,14)
      break
    case 'jump':
      noise(0,103,.87,180,1180,5)
      tone(0,134,.23,127,245,6)
      noise(17,301,.72,340,2480,49)
      break
    case 'land':
      noise(0,160,1.12,57,970,3)
      tone(0,187,.36,149,52,4)
      noise(24,184,.38,440,1870,12)
      noise(47,113,.39,630,2620)
      break
    case 'slide':
      tone(0,215,.27,165,64,5)
      noise(0,227,1,69,990,5)
      noise(12,614,.78,148,1850,78)
      noise(23,477,.41,780,3650,51)
      noise(128,509,.53,87,1480,136)
      break
    case 'chestDrop':
      tone(0,336,.61,159,44,4)
      noise(0,304,1.33,62,1360,3)
      noise(0,98,.77,610,3240)
      tone(22,147,.18,312,158,4)
      noise(245,179,.69,160,1260)
      tone(245,122,.24,161,75,3)
      break
    case 'open':
      // Sync to the lock twist at .46s, lid pop at .79s and reveal at 1s.
      latch(0,.68)
      noise(20,423,.64,185,1580,126)
      tone(55,525,.18,145,220,224)
      latch(458,.79)
      latch(532,.98)
      tone(457,220,.61,184,59)
      noise(461,78,.82,1200,6500)
      tone(548,236,.32,130,67)
      tone(480,493,.23,157,642,307)
      noise(510,646,.47,614,3280,316)
      noise(790,225,.85,190,1260,7)
      tone(790,258,.37,184,64,8)
      tone(967,554,.48,140,43,21)
      noise(970,719,.83,110,1920,21)
      glint(988,.82)
      tone(993,1280,.21,744,754,9)
      tone(1001,1449,.13,1117,1133,18)
      tone(1040,911,.08,1866,1891,11)
      noise(1068,1319,.24,1810,4760,25)
      break
    case 'reel':
      noise(0,745,.91,115,2020,115)
      noise(49,592,.35,1300,6200,136)
      tone(0,533,.33,82,492,94)
      tone(132,618,.37,218,49,7)
      break
    case 'reelDrive':
      noise(0,5190,.27,130,1900,3010)
      tone(30,5200,.04,69,117,3020)
      noise(2400,2900,.16,1150,4800,1680)
      break
    case 'tickAlt':
    case 'tick':
      level=levels.tick
      noise(0,24,.87,990,6800)
      tone(1,43,.32,920,505)
      tone(3,60,.23,2010,1750)
      tone(4,55,.26,366,144)
      break
    case 'reelCharge':
      noise(0,725,.69,340,4100,640)
      tone(0,710,.25,145,798,635)
      tone(215,475,.12,496,1720,407)
      break
    case 'lockIn':
      latch(0,.68)
      latch(74,1.29)
      noise(0,253,1.13,100,790)
      tone(0,370,.84,172,38)
      tone(28,424,.49,78,43,12)
      glint(74,1.15)
      tone(78,203,.22,1670,1430)
      break
    case 'arsenalReveal':{
      // Short and front-loaded so a whole row can unlock in sequence.
      level=.42+.025*gun
      tone(0,218+gun*24,.69,213,50)
      noise(0,190,1.22,170,3800)
      for(let i=0;i<5+gun;i++){
        const at=17+i*17
        noise(at,44,.48-i*.028,1270,6720)
        tone(at,76,.18-i*.011,720+i*121,308+i*73)
      }
      glint(39,.8+gun*.09)
      if(gun>=3)tone(57,420,.17,1397,1440,9)
      break
    }
    case 'reward':{
      const rarity=Math.max(0,Math.min(6,gun||0))
      const p=.79+rarity*.076
      noise(0,488,.52,108,1430,8)
      tone(0,558,.36,165,48)
      glint(0,p)
      tone(0,95,.29,322,151,3)
      tone(14,290+rarity*76,.22,604*p,626*p,5)
      if(rarity>=2)tone(17,386,.1,1534*p,1555*p,8)
      if(rarity>=3)noise(32,453,.28,1348,4240,33)
      if(rarity>=4)tone(65,506,.13,1205,1275,29)
      if(rarity>=5){
        const divine=rarity===6
        for(const at of [450,1150]){
          tone(at,870,.65,160,40)
          noise(at,620,.87,100,1480)
        }
        noise(65,660,.78,410,4600,238)
        tone(302,1030,.52,119,38)
        for(let i=0;i<rarity;i++)glint(305+i*59,(divine?.92:.67)+i*.12)
        tone(307,divine?1950:1240,.19,divine?783:524,divine?796:519,36)
      }
      break
    }
    case 'warp':
      noise(244,641,.92,52,450,69)
      tone(278,712,.39,233,41,20)
      for(let i=0;i<5;i++)glint(237+55*i,.61+i*.12)
      tone(0,715,.34,90,303,206)
      tone(143,672,.16,194,698,145)
      noise(0,818,.91,133,1975,201)
      break
    case 'flyby':
      // The bright edge passes first, followed by a softer low air rush.
      noise(0,202,.29,640,2800,99)
      noise(17,250,.74,230,1240,112)
      noise(48,232,.88,92,530,99)
      break
    case 'summon':{
      const p=1.22-gun*.046
      noise(0,1320,1.04,65,620,370)
      tone(0,1400,.37,116*p,37,110)
      tone(600,1200,.32,58,309*p,995)
      noise(930,895,.76,320,4800,786)
      break
    }
    case 'reveal':{
      const p=1.24-gun*.047
      noise(0,220,.94,1100,6400)
      noise(12,1040,1.63,34,1360,5)
      tone(0,906,.61,186*p,32,3)
      tone(18,1200,.36,85*p,39,22)
      tone(39,1180,.16,525*p,312*p,7)
      if(gun%2)glint(95,p)
      else latch(85,.67*p)
      break
    }
    case 'stage':
      // Rising air rush, low impact on reveal, then fading glass overtones.
      noise(0,1020,.96,96,1640,360)
      noise(90,757,.39,1500,6500,272)
      tone(0,682,.32,58,428,348)
      tone(364,820,.51,139,36,5)
      noise(367,763,1.24,41,1080,6)
      glint(385,.88)
      tone(391,1330,.13,814,827,9)
      tone(394,1140,.09,1227,1246,17)
      noise(431,1227,.21,860,5200,51)
      break
    default: return
  }
  // The custom mechanisms have their own cached cues, including the
  // cylinder snap, four-way bearing and the furnace's pressure release.
  if(arsenalById.get(gun)?.frame && weapons[gun]){
    const [p,,,energy]=weapons[gun]
    if(name==='fire'){
      switch(gun){
        case 'jackal':
          noise(44,94,1.3,170,4480)
          tone(44,148,.59,227,71)
          break
        case 'talon':
          for(let i=0;i<4;i++)tone(7*i,129,.21,3180-i*234,760)
          break
        case 'trident':
          for(let i=1;i<=2;i++)tone(27*i,260,.43,913+331*i,102)
          break
        case 'dragon':
          noise(44,766,1.22,170,3010,123)
          latch(463,.62)
          break
        case 'seraph':
          glint(57,1.34)
          tone(80,496,.28,891,1320,34)
          break
        case 'judgement':
          tone(17,886,.89,101,29)
          noise(53,1150,1.35,47,994,160)
          break
        case 'samum':
          noise(19,170,1.3,96,4240)
          tone(19,163,.58,205,49)
          latch(169,.68)
          break
        case 'mantis':
          for(let i=0;i<4;i++)noise(9*i,51,.7,300+i*290,6300)
          latch(78,1.43)
          break
        case 'anvil':
          tone(12,510,.7,144,31)
          tone(38,455,.28,542,478)
          noise(115,571,.5,380,2650,95)
          latch(337,.42)
          break
        case 'frost':
          for(let i=0;i<5;i++)tone(27+i*8,213,.085,2150+i*279,1610+i*217)
          latch(210,.8)
          latch(431,.61)
          break
        case 'shuriken':
          for(let i=0;i<4;i++)tone(19+i*21,86,.19,1280,380,7)
          noise(24,192,.65,1600,5260,21)
          break
        case 'eclipse':
          tone(13,413,.33,226,871,13)
          tone(19,496,.52,578,37,4)
          noise(57,408,.7,73,338,53)
          break
      }
    }else if(name==='reload'||name==='insert'||name==='ready'){
      const release=name==='reload', at=release?65:name==='insert'?42:19
      latch(at+28*p,p)
      if(energy)tone(at,release?250:139,.28,472*p,(release?174:842)*p,11)
      else noise(at,137,.62,730*p,4150*p,12)
    }
  }
  const end=Math.max(...layers.map(l=>l.at+l.ms))
  const buffer=ctx.createBuffer(1,Math.ceil(end*hz/1000),hz)
  const data=buffer.getChannelData(0)
  const tau=Math.PI*2/hz
  for(const l of layers){
    const offset=Math.floor(l.at*hz/1000)
    const n=Math.floor(l.ms*hz/1000), a=Math.floor(l.attack*hz/1000)
    const decay=Math.exp(-6/(n-a))
    let gain=1
    if(l.from){
      const step=Math.pow(l.to/l.from,1/n)
      let phase=0, increment=tau*l.from
      for(let i=0;i<n;i++){
        phase+=increment
        increment*=step
        if(i>=a)gain*=decay
        data[offset+i]+=Math.sin(phase)*l.amp*(i<a?i/a:gain)
      }
    }else{
      const top=1-Math.exp(-tau*l.hi),bottom=1-Math.exp(-tau*l.lo)
      let low=0,high=0
      for(let i=0;i<n;i++){
        const x=2*Math.random()-1
        high+=(x-high)*top
        low+=(x-low)*bottom
        if(i>=a)gain*=decay
        data[offset+i]+=(high-low)*l.amp*(i<a?i/a:gain)
      }
    }
  }
  let peak=0
  for(let i=0;i<data.length;i++){
    data[i]=Math.tanh(data[i]*1.4)
    peak=Math.max(peak,Math.abs(data[i]))
  }
  for(let i=0;i<data.length;i++)data[i]*=level/peak
  return buffer
}

const cooldown={woodChip:.04,steelChip:.04,crateSplit:.05,drumBlast:.06,
  tick:.035,bossImpact:.09,hover:.055,enemyShot:.048,enemyChime:.09,enemySurge:.075,enemyRumble:.13,melee:.045,kill:.038,step:.12,masonry:.085,ricochet:.15}
// Anchor the suction peak to the stop, independent of where the pointer
// crosses the final card. Reconstruct the same transients after a tab switch.
export function reelAudio(duration,ticks,elapsed=0){
  if(!ctx||muted||!volume||elapsed>=duration||!ticks.length)return
  for(const name of ['reel','reelDrive','reelCharge','tick','tickAlt']){
    if(!bank.has(name))bank.set(name,bake(name))
  }
  const gain=ctx.createGain(),now=ctx.currentTime
  gain.connect(bus)
  const sources=[]
  function schedule(name,at,rate=1,level=1){
    const buffer=bank.get(name)
    const delay=(at-elapsed)/1000
    if(delay*rate<=-buffer.duration)return
    const source=ctx.createBufferSource()
    source.buffer=buffer
    source.playbackRate.value=rate
    if(level===1)source.connect(gain)
    else{
      const trim=ctx.createGain()
      trim.gain.value=level
      source.connect(trim).connect(gain)
    }
    source.start(now+Math.max(0,delay),Math.max(0,-delay*rate))
    sources.push(source)
  }
  schedule('reel',0)
  // Cue both layers backwards from the stop, even on the short calm reel.
  schedule('reelDrive',duration-bank.get('reelDrive').duration*1000,1,duration<6000?.52:1)
  schedule('reelCharge',duration-bank.get('reelCharge').duration*1000)
  // Alternate a light tooth with a heavier one. Ease them together as the
  // wheel slows, so there's no sudden tempo change when accents disappear.
  ticks.forEach((time,i)=>{
    const alternate=i%2===1
    const gap=i?time-ticks[i-1]:2*time
    const weight=Math.min(1,Math.max(0,(gap-17)/35))
    const ratio=time/duration
    const rate=(alternate?1.03:.98)*(.91+.42*ratio)
    const accent=alternate?.19+.81*weight:.77+.23*weight
    const level=accent*(.36+.44*ratio+.28*(i>=ticks.length-5))
    schedule(alternate?'tickAlt':'tick',time,rate,level)
  })
  return ()=>{
    const t=ctx.currentTime
    gain.gain.setTargetAtTime(0,t,.006)
    for(const source of sources)source.stop(t+.04)
  }
}
// Bake once per form, never per round. A late sprite load invalidates just
// the mixes using that recording. Each cue still plays on a single voice.
const mixes=new Map()
function blend(key,base,accent,rate,delay,level,maxSeconds=Infinity){
  const cached=mixes.get(key)
  if(cached?.base===base&&cached.accent===accent)return cached.buffer
  const offset=Math.round(delay*ctx.sampleRate/1000)
  const len=Math.min(Math.floor((accent.length-1)/rate),Math.round(maxSeconds*ctx.sampleRate))
  const buffer=ctx.createBuffer(1,Math.max(base.length,len+offset),ctx.sampleRate)
  const out=buffer.getChannelData(0),src=accent.getChannelData(0)
  out.set(base.getChannelData(0))
  const release=Math.min(len*.35,ctx.sampleRate*.065)
  for(let i=0;i<len;i++){
    const x=i*rate,j=Math.floor(x)
    out[offset+i]+=level*(src[j]+(x-j)*(src[j+1]-src[j]))*Math.min(1,(len-i-1)/release)
  }
  for(let i=0;i<out.length;i++)out[i]=.87*Math.tanh(out[i]*1.18)
  mixes.set(key,{base,accent,buffer})
  return buffer
}
function evolvedShot(model,base){
  const [texture,rate,delay]=evolutionSounds[model.id]
  const key='fire:'+texture
  if(!bank.has(key))bank.set(key,bake('fire',texture))
  // Keep the receiver's tail. Limit the second layer on automatic weapons.
  return blend('fire:'+model.id,base,bank.get(key),rate,delay,.68,model.interval*1.6)
}
function mechanism(name,model,base){
  const [pitch,,,energy]=weapons[model.id]
  const shells=model.frame==='shotgun'||model.frame==='revolver'
  const key=name==='aim'?'aim:'+model.frame:
    name==='reload'?(energy?'cell':shells?'shells':'reload'):
    name==='insert'&&energy?'charge':name
  const recording=bank.get(key)
  if(!recording)return base
  return blend(name+':'+model.id,base,recording,.57+.43*pitch,name==='ready'?8:0,name==='aim'?.62:.77)
}
const delay={hit:.026,crit:.026,kill:.079,bossKill:.083}
export function sfx(name,gun,distance=0,evolved=false){
  if(!ctx||muted||!volume)return
  const attack=attackSounds.get(name)
  const variant=name
  if(attack)name=attack[0]
  const now=ctx.currentTime
  const localCue=Object.hasOwn(arenaSounds,name)
  if(now-(last.get(name)??-1)<(cooldown[name]??(localCue?.12:0)))return
  if(name==='step'&&now-(last.get('land')??-1)<.1)return
  const model=arsenalById.get(gun)
  const frame=model?.frame||gun
  const procedural=model?.frame&&gun in weapons
  const sample=procedural?gun:model?.sample||frame
  const specific=name+':'+gun
  const custom=procedural||specific in mechanics&&bank.has(specific)
  let key=custom?specific:name==='fire'?'fire:'+sample:
    ['reward','summon','reveal','arsenalReveal','aim'].includes(name)?specific:name
  if(name==='reward'&&bank.has('prize:'+gun))key='prize:'+gun
  const handling=name==='reload'||name==='insert'||name==='ready'
  if(handling&&gun&&!custom){
    const energy=weapons[sample]?.[3]
    if(name==='reload'){
      if(energy&&bank.has('cell'))key='cell'
      else if((frame==='shotgun'||frame==='revolver')&&bank.has('shells'))key='shells'
    }else if(name==='insert'&&energy&&bank.has('charge'))key='charge'
  }
  if(name==='step'){
    const foot=(gun==='sprint'?'run':'walk')+(rightFoot?'R':'L')
    if(bank.has(foot))key=foot
    rightFoot=!rightFoot
  }
  if(!bank.has(key))bank.set(key,bake(name,sample))
  const buffer=bank.get(key)
  if(!buffer)return
  last.set(name,now)
  const source=ctx.createBufferSource()
  if(attack){
    const [,accent,rate,offset]=attack
    if(!bank.has(accent))bank.set(accent,bake(accent))
    source.buffer=blend(variant,buffer,bank.get(accent),rate,offset,.58,.35)
  }else if(name==='fire'&&evolved&&model&&evolutionSounds[gun])source.buffer=evolvedShot(model,buffer)
  else if(procedural&&(handling||name==='aim'))source.buffer=mechanism(name,model,buffer)
  else source.buffer=buffer
  const variance=['open','stage','flyby','lockIn','reward'].includes(name)?0:name==='tick'?.08:name==='step'?.045:name==='fire'?.055:.027
  const pitch=name==='skill'?.92+.045*Math.min(10,Math.max(1,Number(gun)||1)):
    custom?1:handling||name==='aim'?(weapons[sample]?.[0]??1)*(model?.pitch??1):name==='fire'?(model?.pitch??1):1
  source.playbackRate.value=pitch*(1+(Math.random()*2-1)*variance)
  const impact=name==='masonry'||name==='ricochet'||name==='impact'||name==='sentryImpact'||(localCue&&distance>0)
  if((name==='fire'||name==='sentry')&&distance>0){
    const level=ctx.createGain()
    level.gain.value=.42/(1+distance*.09)
    source.connect(level).connect(bus)
  }else if(impact){
    const distanceGain=ctx.createGain()
    distanceGain.gain.value=1/(1+distance*.045)
    source.connect(distanceGain).connect(bus)
  }else if(!custom&&name==='fire'&&gun==='echo'){
    const muffler=ctx.createBiquadFilter()
    muffler.type='lowpass'
    muffler.frequency.value=910
    source.connect(muffler).connect(bus)
  }else source.connect(bus)
  source.start(now+(impact?.033+distance/343:delay[name]||0))
  return source
}

// Keep the incoming melee warning distinct from the player's blade.
export function melee(hit){sfx(hit?'knifeHit':'knife')}
export function stage(){sfx('stage')}
export function arsenalReveal(tier){
  return sfx('arsenalReveal',Math.min(6,Math.max(0,Math.trunc(tier)||0)))
}
