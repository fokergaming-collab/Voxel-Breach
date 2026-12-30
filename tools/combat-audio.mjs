// Rebuild with node tools/combat-audio.mjs. The source is four edited
// one-shots from Sound (metal, glass, air, discharge) in mono PCM16.
import {readFileSync,writeFileSync} from 'node:fs'
import {combatSounds} from '../src/combatSounds.js'

const hz=32000,n=ms=>Math.round(ms*hz/1000)
function read(path){
  const file=readFileSync(path)
  if(file.readUInt32LE(24)!==hz||file.readUInt16LE(22)!==1||file.readUInt16LE(34)!==16)throw Error(path)
  const start=file.indexOf('data')+8
  const samples=new Int16Array(file.buffer,file.byteOffset+start,file.readUInt32LE(start-4)/2)
  return (at,ms)=>{
    const part=samples.subarray(n(at),n(at+ms))
    const peak=part.reduce((p,x)=>Math.max(p,Math.abs(x)),0)
    if(!peak||part.length!==n(ms))throw Error('Missing stem: '+path+' '+at)
    return Float32Array.from(part,x=>x/peak)
  }
}
const s=read('tools/combat-source.wav'),a=read('public/audio/arsenal.wav')
const k=read('public/audio/kometa.wav'),r=read('public/audio/reel.wav')
const metal=s(0,350),snap=s(151,180),glass=s(350,600),air=s(950,300),arc=s(1250,1300)
const rifle=a(600,340),shotgun=a(940,810),magnum=a(1750,590),sniper=a(2340,890)
const rotor=a(3230,190),plasma=a(3420,370),rail=a(3790,1070),bolt=a(5460,180)
const thump=k(0,500),blast=k(500,1400),tick=r(2000,60),shine=r(5220,1200)

function mix(key,ms){
  const out=new Float32Array(n(ms))
  function layer(src,amp,pitch=1,at=0,length=ms,skip=0,rise=1){
    const from=n(skip),offset=n(at)
    const size=Math.min(n(length),Math.floor((src.length-from-1)/pitch),out.length-offset)
    if(size<=0)throw Error('Empty layer '+key)
    const release=Math.min(size*.32,n(60))
    for(let i=0;i<size;i++){
      const p=from+i*pitch,k=Math.floor(p)
      const env=Math.min(1,i/n(rise),(size-i-1)/release)
      out[offset+i]+=amp*env*(src[k]+(src[k+1]-src[k])*(p-k))
    }
  }
  function sweep(at,length,amp,from,to=from,rise=1){
    let phase=0,step=from*2*Math.PI/hz
    const size=Math.min(n(length),out.length-n(at)),ratio=(to/from)**(1/size)
    for(let i=0;i<size;i++){
      phase+=step
      step*=ratio
      out[n(at)+i]+=Math.sin(phase)*amp*Math.min(1,i/n(rise))*Math.exp(-5*i/size)
    }
  }
  function chime(at,pitch,amp){
    for(const [f,v] of [[612,1],[1231,.56],[1732,.32],[2923,.17]]){
      sweep(at,ms-at,amp*v,pitch*f,pitch*f*1.013,3)
    }
  }
  function sparks(count,at,gap,pitch){
    for(let i=0;i<count;i++)layer(tick,.46*.85**i,pitch*(1+i*.12),at+gap*i)
  }
  let peak
  switch(key){
    case 'fire:samum':
      peak=.7
      layer(magnum,.9,1.08);layer(rifle,.7,1.25,28);layer(air,.23,1.16,42);layer(bolt,.4,1.34,179)
      break
    case 'fire:mantis':
      peak=.49
      layer(rotor,.82,1.39);layer(snap,.71,1.57);sparks(4,5,11,1.34);sweep(3,96,.31,436,115)
      break
    case 'fire:anvil':
      peak=.78
      layer(sniper,.9,.81);layer(blast,.56,1.35,28);layer(air,.38,.54,127,550,0,74)
      sweep(4,435,.45,129,37);chime(68,.56,.18);layer(metal,.55,.72,391)
      break
    case 'fire:frost':
      peak=.7
      layer(shotgun,.94,1.29);layer(glass,.93,.87,13);layer(air,.25,.76,63);chime(52,1.93,.11)
      break
    case 'fire:shuriken':
      peak=.53
      layer(snap,.9,1.27);layer(air,.49,1.35);sparks(4,12,24,1.4)
      for(let j=0;j<4;j++)sweep(j*24,115,.17,1700+j*90,315)
      break
    case 'fire:eclipse':
      peak=.69
      layer(rail,.61,1.4);layer(arc,.53,1.23,11,369,75);layer(air,.38,.83,26)
      sweep(7,417,.32,447,76);sweep(14,587,.22,218,993,41)
      break
    case 'fire:tesla':
      peak=.59
      layer(plasma,.66,1.32);layer(arc,.59,1.52,0,308,63);layer(glass,.54,1.7)
      for(let j=0;j<7;j++)sweep(j*13,57,.22,2010+j*214,183)
      break
    case 'fire:saw':
      peak=.61
      layer(metal,.91,1.23);layer(air,.5,.75,25);layer(thump,.71,1.42)
      for(let j=0;j<18;j++)layer(tick,.31,1.13+j*.04,j*(22-j*.46))
      sweep(10,532,.32,202,1091,76);sweep(11,517,.2,421,2194,72)
      break
    case 'fire:vortex':
      peak=.69
      layer(arc,.55,.69);layer(thump,.84,.72);layer(blast,.47,1.17,83,730,87,46)
      sweep(0,714,.51,186,32);sweep(49,873,.32,135,1501,126)
      break
    case 'fire:rivet':
      peak=.59
      layer(metal,.92,1.35);layer(thump,.59,1.8);layer(bolt,.45,1.6,32)
      sweep(3,110,.29,1704,490)
      break
    case 'fire:coach':
      peak=.75
      layer(shotgun,.91,1.14);layer(magnum,.68,.94,16);layer(metal,.46,1.16,287)
      sweep(14,310,.49,158,56)
      break
    case 'fire:compass':
      peak=.6
      layer(rifle,.85,1.11);sparks(4,12,17,.91);layer(plasma,.31,1.5,23)
      break
    case 'fire:spear':
      peak=.71
      layer(sniper,.62,1.55);layer(air,.48,.8,23);layer(metal,.56,.79);sweep(18,321,.2,1881,277)
      break
    case 'fire:scorpion':
      peak=.46
      layer(rotor,.69,1.4);layer(air,.24,1.55);sweep(2,106,.29,1339,138);layer(tick,.55,1.3,25)
      break
    case 'fire:bell':
      peak=.68
      layer(magnum,.95,1.13);layer(snap,.46,.74);chime(9,.83,.31);chime(21,.85,.16)
      break
    case 'fire:lotus':
      peak=.56
      layer(plasma,.76,.93);layer(shine,.25,1.49,28);layer(glass,.43,1.43,17)
      for(let j=0;j<3;j++)sweep(13*j,238,.18,829+j*153,286+j*29)
      break
    case 'fire:icicle':
      peak=.72
      layer(rail,.85,1.22);layer(glass,.95,.72,37);layer(air,.34,.64,51)
      chime(43,1.34,.19);sweep(9,340,.38,268,62)
      break
    case 'fire:kraken':
      peak=.47
      layer(rotor,.68,.9);layer(arc,.32,1.61,12,152,189);sweep(0,144,.29,564,86)
      break
    case 'fire:phoenix':
      peak=.74
      layer(shotgun,.84,1.01);layer(blast,.59,1.47,27);layer(air,.34,.58,67,500,0,63)
      sweep(16,525,.43,149,43);sparks(6,82,28,1.36)
      break
    case 'fire:nebula':
      peak=.72
      layer(sniper,.76,1.15);layer(arc,.48,1.29,41,702,147)
      chime(66,1.42,.16);layer(shine,.31,1.22,127)
      break
    case 'fire:tempest':
      peak=.59
      layer(arc,.62,1.37);layer(rail,.51,1.54);layer(air,.39,.87,12)
      sweep(7,310,.35,197,47);sweep(38,285,.21,1330,154)
      break
    case 'fire:chronos':
      peak=.71
      layer(magnum,.9,.94);layer(snap,.67,1.16,27)
      for(let i=0;i<5;i++)layer(tick,.55-i*.062,i%2?1.12:.87,113+i*86)
      chime(71,.98,.18);sweep(92,540,.14,450,1395,80)
      break
    case 'fire:abyss':
      peak=.77
      layer(rail,.71,.75);layer(blast,.61,.92,57);layer(arc,.31,.9,137,798,371,72)
      sweep(9,749,.49,152,35);sweep(53,812,.21,348,42,38)
      break
    case 'hit':
      peak=.45
      layer(snap,.73,1.77);layer(tick,.64,1.07,5)
      sweep(4,92,.31,1260,1081);sweep(1,76,.22,719,330)
      break
    case 'crit':
      peak=.54
      layer(snap,.69,1.52);layer(glass,.67,1.42,12);layer(tick,.72,1.63)
      sweep(1,134,.33,1228,1185);sweep(18,193,.24,1752,1876)
      break
    case 'kill':
      peak=.25
      layer(metal,1,1.28);layer(glass,.61,1.05,49);sparks(4,96,24,1.25)
      sweep(1,182,.42,272,81);chime(55,1.43,.2)
      break
    case 'bossKill':
      peak=.46
      layer(blast,.82,1.19);layer(metal,.77,.71);layer(glass,.83,.68,75)
      layer(shine,.51,1.16,132);chime(105,1.1,.16);chime(251,1.65,.11)
      break
    case 'hurt':
      peak=.46
      layer(metal,.91,.77);layer(air,.24,.84,3);sweep(2,238,.46,169,44)
      break
    case 'death':
      peak=.61
      layer(metal,.84,.59);layer(glass,.41,.62,83);layer(arc,.37,.45,10,920,189)
      sweep(4,734,.41,153,39);sweep(7,853,.22,161,33)
      break
    case 'masonry':
      peak=.22
      layer(snap,.91,.91);layer(air,.23,1.53);layer(glass,.23,.74,34);sparks(5,54,24,.87)
      break
    case 'ricochet':
      peak=.2
      layer(tick,.87,1.12);layer(air,.22,1.2,12);sweep(6,270,.19,2910,716,8)
      break
    case 'enemyShot':
      peak=.22
      layer(plasma,.61,1.36);layer(thump,.6,1.43);sweep(4,188,.29,717,148)
      break
    case 'bossShot':
      peak=.5
      layer(blast,.72,1.4);layer(rail,.49,.89);sweep(9,343,.38,437,67)
      break
    case 'enemyChime':
      peak=.29
      layer(glass,.61,.92);layer(plasma,.46,1.2);chime(0,.69,.19);chime(69,.95,.15)
      break
    case 'enemySurge':
      peak=.27
      layer(arc,.49,1.31,0,350,68);layer(rotor,.44,1.27)
      sweep(4,264,.36,1294,137)
      break
    case 'enemyRumble':
      peak=.35
      layer(blast,.83,1.32);layer(snap,.63,.64);layer(metal,.57,.79,91);sweep(0,397,.47,169,52)
      break
    default:{
      if(!key.startsWith('arsenalReveal:'))throw Error(key)
      const tier=Number(key.split(':')[1]),pitch=.86+.087*tier
      peak=.42+tier*.025
      layer(thump,.78,1.63-tier*.092);layer(snap,.8,1.25);layer(glass,.46,pitch,19)
      sweep(2,231+tier*32,.36,205,61-tier*3)
      sparks(4+tier,21,21,pitch)
      chime(43,pitch,.19)
      if(tier>=2)layer(shine,.31,pitch,47)
      if(tier>=4)chime(132,pitch*1.49,.14)
      if(tier>=5)layer(blast,.33,1.5,35)
      if(tier===6)layer(arc,.19,1.35,110,530,376,53)
    }
  }
  const clipped=out.map((x,i)=>Math.tanh(x*1.42)*Math.min(1,(out.length-i-1)/n(9)))
  const scale=32767*peak/clipped.reduce((p,x)=>Math.max(p,Math.abs(x)),0)
  if(!Number.isFinite(scale))throw Error(key)
  return Buffer.from(Int16Array.from(clipped,x=>Math.round(x*scale)).buffer)
}
const body=Buffer.concat(Object.entries(combatSounds).map(([key,ms])=>mix(key,ms)))
const header=readFileSync('tools/combat-source.wav').subarray(0,44)
header.writeUInt32LE(body.length+36,4)
header.writeUInt32LE(body.length,40)
writeFileSync('public/audio/combat.wav',Buffer.concat([header,body]))
