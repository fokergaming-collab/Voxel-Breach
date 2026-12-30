// Rebuild the weapon sprite offline with the selected ElevenLabs takes.
// Set FFMPEG to the decoder executable if it isn't on PATH.
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {forgeSounds} from '../src/forgeSounds.js'
const manifest=JSON.parse(readFileSync('tools/forge/manifest.json','utf8'))
const rate=32000
const samples=ms=>Math.round(ms*rate/1000)
function pcm(bytes){return Float32Array.from(new Int16Array(bytes.buffer,bytes.byteOffset,bytes.length/2),x=>x/32768)}
function wav(name){
  const file=readFileSync('public/audio/'+name+'.wav')
  if(file.readUInt32LE(24)!==rate||file.readUInt16LE(22)!==1||file.readUInt16LE(34)!==16)throw Error('Expected mono PCM16 at 32 kHz')
  const start=file.indexOf('data')+8
  const data=pcm(file.subarray(start,start+file.readUInt32LE(start-4)))
  return (at,ms)=>data.subarray(samples(at),samples(at+ms))
}
const takes={}
const ffmpeg=process.env.FFMPEG||'ffmpeg'
for(const {weapon:id,source} of manifest.takes){
  const path='tools/forge/'+source
  const audio=pcm(execFileSync(ffmpeg,['-v','error','-i',path,'-ac','1','-ar',String(rate),'-f','s16le','pipe:1']))
  const peak=audio.reduce((m,x)=>Math.max(m,Math.abs(x)),0)
  if(peak<.001)throw Error('Silent take: '+id)
  const start=audio.findIndex(x=>Math.abs(x)>.08*peak)
  takes['fire:'+id]=audio.subarray(Math.max(0,start-samples(2))).map(x=>x/peak)
  console.log('Using ElevenLabs take',id)
}

// Keep each trigger pull on one voice in the game. Existing ElevenLabs
// Kometa and reel recordings supply pressure, metal and crystalline tails.
const a=wav('arsenal'),k=wav('kometa'),r=wav('reel')
const pistol=a(0,400),rifle=a(600,340),shotgun=a(940,810),magnum=a(1750,590)
const sniper=a(2340,890),rotor=a(3230,190),plasma=a(3420,370),rail=a(3790,1070)
const launch=k(0,500),blast=k(500,1400),bolt=r(4460,760),tick=r(2000,60)
const crystal=r(5220,1200),shards=r(6420,1400),flare=r(7820,1600),rush=r(3480,890)
function mix(key,ms){
  const out=new Float32Array(samples(ms))
  // Resample and envelope individual stems, then soft-limit their sum.
  function layer(src,level,pitch=1,at=0,skip=0,attack=1,length=ms){
    const offset=samples(at),start=samples(skip)
    const n=Math.min(out.length-offset,Math.floor((src.length-start-1)/pitch),samples(length))
    for(let i=0;i<n;i++){
      const x=start+i*pitch,j=Math.floor(x)
      const fade=Math.min(1,i/samples(attack),(n-1-i)/Math.min(n*.33,samples(45)))
      out[offset+i]+=level*fade*(src[j]+(x-j)*(src[j+1]-src[j]))
    }
  }
  function sweep(at,length,volume,from,to,attack=1){
    let phase=0
    const n=samples(length),offset=samples(at)
    for(let i=0;i<n&&i+offset<out.length;i++){
      phase+=2*Math.PI*from*(to/from)**(i/n)/rate
      out[offset+i]+=volume*Math.sin(phase)*Math.min(1,i/samples(attack))*Math.exp(-5*i/n)
    }
  }
  let peak=.76
  switch(key){
    case 'fire:rook':
      peak=.61
      layer(pistol,1.1,1.38);layer(launch,.45,1.72);layer(tick,1.3,1.32,53)
      break
    case 'fire:jackal':
      layer(pistol,1.14,1.05);layer(magnum,.96,1.19,44);layer(launch,.66,.97,45)
      break
    case 'fire:talon':
      peak=.63
      layer(launch,.84,1.39);layer(rifle,.63,1.48)
      for(let j=0;j<4;j++){layer(tick,.9,1.53-j*.11,j*11);sweep(j*11,169,.13,2520+j*300,810)}
      break
    case 'fire:spark':
      layer(sniper,1.06,1.29);layer(launch,.51,1.14);layer(bolt,.34,1.7,113)
      sweep(121,264,.061,1990,1904)
      break
    case 'fire:phantom':
      peak=.6
      layer(plasma,.83,.94);layer(rush,.8,1.79,4,162,28);layer(crystal,.64,.76,36,101)
      sweep(0,203,.3,693,88);sweep(14,434,.13,371,1253,48)
      break
    case 'fire:trident':
      layer(launch,1,.93)
      for(let i=0;i<3;i++){layer(rail,.52,.9+i*.2,i*24);sweep(i*24,256,.25,1340+i*370,91)}
      break
    case 'fire:dragon':
      peak=.84
      layer(shotgun,1.12,.93);layer(blast,.73,1.19,35,52,61);layer(rush,.98,.85,51,29,77)
      layer(bolt,.46,1.06,447);sweep(4,510,.55,148,38)
      break
    case 'fire:aurora':
      peak=.56
      layer(plasma,.9,1.38);layer(shards,.85,2.14,11);layer(tick,1.15,1.68,27)
      for(let j=0;j<5;j++)sweep(j*13,132,.083,1900+j*317,1770+j*293)
      break
    case 'fire:reaper':
      peak=.53
      layer(rotor,1.08,1.16);layer(launch,.59,1.14);layer(bolt,.39,1.85,23)
      sweep(0,109,.42,249,76)
      break
    case 'fire:quasar':
      layer(magnum,1.16,.85);layer(blast,.54,1.14,9,33);layer(bolt,.51,1.24,222)
      sweep(4,379,.44,621,35);sweep(15,461,.24,177,1068,68)
      break
    case 'fire:seraph':
      layer(launch,.98,1.05);layer(rail,.71,1.27);layer(flare,.85,1.68,58)
      sweep(0,183,.42,2110,123)
      for(let i=0;i<3;i++){
        layer(crystal,.42,1.29+i*.1,78+i*54)
        sweep(61+i*54,380,.095,916+i*241,937+i*241,4)
      }
      break
    case 'fire:judgement':
      peak=.86
      layer(sniper,1.05,.82);layer(rail,.85,.77);layer(blast,.89,.73,30,27,42)
      layer(rush,1.24,.78,85,0,124);layer(flare,.55,.81,161)
      sweep(0,325,.64,1820,37);sweep(13,953,.69,114,31)
      break
    case 'impact:judgement':
      peak=.62
      sweep(0,205,.36,2010,87);layer(blast,.85,1.26,43);layer(shards,.59,1.3,65)
      break
    case 'reward:5':
      layer(shards,1.24,.87);layer(rush,.69,1.17,0,305);layer(launch,.8,.67,259)
      layer(flare,.84,1.2,281);sweep(255,1178,.24,775,782,16)
      break
    case 'reward:6':
      layer(flare,1.03,.82);layer(rush,.81,1.4,0,264);layer(blast,.58,1.06,306)
      layer(shards,1.03,.83,327);layer(crystal,.88,1.19,476)
      sweep(298,1287,.49,142,36);sweep(352,1915,.19,779,791,65)
      for(let j=0;j<7;j++)sweep(423+58*j,890,.09,1153+164*j,1173+164*j,12)
      break
    case 'skill':
      peak=.51
      layer(tick,1.62,1.2);layer(bolt,.56,1.88);layer(crystal,1.13,1.82,71)
      sweep(17,97,.17,483,1117,23);sweep(92,450,.124,1541,1568,9)
      break
    default:throw Error('Unmixed sound '+key)
  }
  if(takes[key]){
    // Retain a strong muzzle transient behind the mechanical and magical layers.
    const texture=['fire:quasar','fire:reaper','fire:aurora','fire:dragon','fire:seraph','fire:judgement'].includes(key)
    const gain=texture?.88:.7
    for(let i=0;i<out.length;i++)out[i]*=gain
    layer(takes[key],key==='fire:spark'?.62:texture?.72:1.04,key==='fire:reaper'?1.5:1)
  }
  const data=out.map(x=>Math.tanh(x*1.5))
  const scale=32767*peak/data.reduce((m,x)=>Math.max(m,Math.abs(x)),0)
  return Buffer.from(Int16Array.from(data,x=>Math.round(x*scale)).buffer)
}
const body=Buffer.concat(Object.entries(forgeSounds).map(([key,ms])=>mix(key,ms)))
const header=Buffer.alloc(44)
header.write('RIFF');header.writeUInt32LE(body.length+36,4);header.write('WAVEfmt ',8)
header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22)
header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*2,28);header.writeUInt16LE(2,32)
header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(body.length,40)
writeFileSync(manifest.output,Buffer.concat([header,body]))
