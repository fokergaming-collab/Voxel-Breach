import {arsenalById} from './arsenal.js'

/* Each cue is a single mono buffer, even for rapid fire. */
let ctx, main, bus, volume=.6, muted=false
const bank=new Map(), last=new Map()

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
    main.gain.value=muted?0:volume
    loadSprite('arsenal',arsenal)
    loadSprite('mechanics',mechanics)
    loadChest()
  }
  if(ctx.state==='suspended')ctx.resume()
}

export function mix(v,m){
  volume=Math.max(0,Math.min(1,v))
  muted=m
  if(ctx)main.gain.setTargetAtTime(muted?0:volume,ctx.currentTime,.009)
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
  railgun:  [.79,  1.8, .70, 1]
}
const levels={
  hover:.09, click:.26, reload:.3, ready:.34, hit:.49, crit:.55,
  kill:.47, bossKill:.69, hurt:.46, death:.67, level:.46, step:.13,
  melee:.29, enemyShot:.24, bossCharge:.29, bossShot:.49, open:.54, warp:.37,
  jump:.25, land:.29, slide:.28, chestDrop:.51, reward:.37,
  insert:.42, knife:.39, knifeHit:.55, stage:.53, flyby:.17, aim:.18, summon:.37, reveal:.62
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
  switch(name){
    case 'hover':
      tone(0,58,.28,490,320,3)
      noise(0,24,.15,860,2460)
      break
    case 'click':
      latch(0,.82)
      tone(13,79,.32,590,345)
      break
    case 'fire':{
      const [p,d,peak,energy]=weapons[gun]||weapons.pistol
      level=peak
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
      tone(0,173,.38,304,68)
      noise(0,168,.91,140,1650)
      noise(31,83,.26,1200,5230)
      tone(20,163,.22,594,835,4)
      glint(56,1.04)
      break
    case 'hurt':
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
    case 'enemyShot':
      tone(0,183,.27,548,102,2)
      noise(0,138,.79,400,2710)
      break
    case 'bossCharge':
      tone(0,613,.22,144,666,396)
      tone(0,625,.15,147,671,409)
      noise(0,650,.55,188,1560,440)
      break
    case 'bossShot':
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
      noise(0,136,1.08,80,546,4)
      noise(7,96,.31,550,2160,9)
      tone(0,91,.16,130,61,3)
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
    case 'reward':{
      const rarity=Math.max(0,Math.min(4,gun||0))
      const p=.79+rarity*.076
      glint(0,p)
      tone(0,95,.29,322,151,3)
      tone(14,290+rarity*76,.22,604*p,626*p,5)
      if(rarity>=2)tone(17,386,.1,1534*p,1555*p,8)
      if(rarity>=3)noise(32,453,.28,1348,4240,33)
      if(rarity===4)tone(65,506,.13,1205,1275,29)
      break
    }
    case 'warp':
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

const cooldown={hover:.055,enemyShot:.048,melee:.045,kill:.038,step:.12}
const delay={hit:.026,crit:.026,kill:.079,bossKill:.083}
export function sfx(name,gun){
  if(!ctx||muted||!volume)return
  const now=ctx.currentTime
  if(now-(last.get(name)??-1)<(cooldown[name]||0))return
  if(name==='step'&&now-(last.get('land')??-1)<.1)return
  const model=arsenalById.get(gun)
  const frame=model?.frame||gun
  const sample=model?.sample||frame
  const specific=name+':'+gun
  const custom=specific in mechanics&&bank.has(specific)
  let key=custom?specific:name==='fire'?'fire:'+sample:
    ['reward','summon','reveal','aim'].includes(name)?specific:name
  const handling=name==='reload'||name==='insert'||name==='ready'
  if(handling&&gun&&!custom){
    const energy=weapons[sample]?.[3]
    if(name==='reload'){
      if(energy&&bank.has('cell'))key='cell'
      else if((frame==='shotgun'||frame==='revolver')&&bank.has('shells'))key='shells'
    }else if(name==='insert'&&energy&&bank.has('charge'))key='charge'
  }
  if(!bank.has(key))bank.set(key,bake(name,sample))
  const buffer=bank.get(key)
  if(!buffer)return
  last.set(name,now)
  const source=ctx.createBufferSource()
  source.buffer=buffer
  const variance=name==='open'||name==='stage'||name==='flyby'?0:name==='step'?.15:name==='fire'?.055:.027
  const pitch=custom?1:handling||name==='aim'?(weapons[sample]?.[0]??1)*(model?.pitch??1):name==='fire'?(model?.pitch??1):1
  source.playbackRate.value=pitch*(1+(Math.random()*2-1)*variance)
  if(!custom&&name==='fire'&&gun==='echo'){
    const muffler=ctx.createBiquadFilter()
    muffler.type='lowpass'
    muffler.frequency.value=910
    source.connect(muffler).connect(bus)
  }else source.connect(bus)
  source.start(now+(delay[name]||0))
  return source
}

// Keep the incoming melee warning distinct from the player's blade.
export function melee(hit){sfx(hit?'knifeHit':'knife')}
export function stage(){sfx('stage')}
