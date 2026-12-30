// Rebuild the chest stingers from the original twelve ElevenLabs SFX v2
// takes, the game's own weapon textures and synthesized pressure transients.
// Run node tools/vault-audio.mjs with ffmpeg in PATH (or set FFMPEG).
import {execFileSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
import {vaultSounds} from '../src/vaultSounds.js'
const hz=32000
const n=ms=>Math.round(ms*hz/1000)
function load(file){
  const bytes=execFileSync(process.env.FFMPEG||'ffmpeg',['-v','error','-i',file,'-ac','1','-ar',String(hz),'-f','s16le','pipe:1'])
  const pcm=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2)
  const peak=pcm.reduce((a,x)=>Math.max(a,Math.abs(x)),0)
  if(!peak)throw Error('Missing audio in '+file)
  return Float32Array.from(pcm,x=>x/peak)
}
const [clack,slide,bolt,ratchet,click,spin,intake,thud,crack,glass,prism,shine]=
  Array.from({length:12},(_,i)=>load('tools/vault/'+i+'.mp3'))
const frost=load('tools/forge/aurora.mp3'),fire=load('tools/forge/dragon.mp3')
const plume=load('tools/forge/seraph.mp3'),storm=load('tools/forge/judgement.mp3')

function render(name,duration){
  const out=new Float32Array(n(duration))
  // Linear interpolation, head/tail envelopes and pitch per stem.
  function layer(src,amp,at=0,pitch=1,skip=0,length=duration,attack=2,release=42){
    const from=n(skip),offset=n(at)
    const size=Math.min(n(length),Math.floor((src.length-from-1)/pitch),out.length-offset)
    for(let i=0;i<size;i++){
      const p=from+i*pitch,k=Math.floor(p),x=src[k]+(src[k+1]-src[k])*(p-k)
      out[offset+i]+=amp*x*Math.min(1,i/n(attack),(size-i-1)/n(release))
    }
  }
  function sweep(at,ms,amp,f1,f2,attack=2){
    let phase=0,step=f1*2*Math.PI/hz
    const size=Math.min(n(ms),out.length-n(at)),ratio=(f2/f1)**(1/size)
    const rise=Math.min(n(attack),size-1)
    for(let i=0;i<size;i++){
      phase+=step
      step*=ratio
      const env=i<rise?i/rise:Math.exp(-5*(i-rise)/(size-rise))
      out[n(at)+i]+=Math.sin(phase)*amp*env
    }
  }
  function hit(at,power,depth){
    layer(thud,.52*power,at,depth)
    layer(crack,.42*power,at+12,1.3*depth)
    sweep(at,105,.51*power,245,65)
    sweep(at+5,810,.54*power,107*depth,37)
  }
  function gleam(at,power,pitch){
    layer(glass,power*.53,at,pitch)
    sweep(at,470,power*.15,1157*pitch,1171*pitch,4)
    sweep(at+17,690,power*.08,1967*pitch,1943*pitch,9)
  }
  let peak
  switch(name){
    case 'reel':
      peak=.48
      layer(clack,.96);layer(slide,.53,97,.92);layer(spin,.36,20,1.02,0,2100,156,520)
      sweep(90,517,.25,290,43);sweep(0,983,.18,58,625,259)
      break
    case 'reelDrive':
      peak=.21
      // An airy flywheel beneath the discrete ratchet, rising into the brake.
      layer(spin,.24,0,.61,700,2210,480,750)
      layer(intake,.27,490,.51,0,4550,1480,750)
      layer(spin,.17,2690,.64,241,2600,1150,600)
      sweep(0,4900,.037,69,117,3020)
      sweep(2720,2510,.027,214,348,1590)
      break
    case 'reelCharge':
      peak=.34
      layer(intake,.52,0,.745,0,3170,734,115)
      layer(spin,.17,1340,1.04,0,1780,950,333)
      sweep(1210,1940,.077,97,381,1720)
      sweep(2420,720,.055,443,1280,610)
      break
    case 'tick':
    case 'tickAlt':{
      const alt=name==='tickAlt'
      peak=.34
      layer(alt?click:ratchet,1.18,0,1,alt?214:98,29,.7,7)
      layer(alt?ratchet:click,.31,5,.85,alt?150:96,22,1,7)
      layer(clack,.29,0,1.42,11,26,.8,11)
      sweep(1,35,.14,alt?1837:1967,1490,.7)
      sweep(2,59,.12,alt?967:954,873)
      sweep(0,36,.26,alt?340:360,108,.8)
      break
    }
    case 'lockIn':
      peak=.68
      hit(0,1,.97)
      layer(bolt,.71,0,1.17,121);layer(clack,.55,66,1.31)
      layer(shine,.21,84,1.4)
      // A reverse reflection pulls towards the second, larger release.
      layer(glass.slice(0,n(630)).reverse(),.16,260,.99,0,630,210,25)
      break
    default:{
      const tier=Number(name.split(':')[1])
      peak=.46+tier*.047
      hit(0,.42+tier*.086,1.37-tier*.085)
      layer(slide,.42,0,1.22,74)
      gleam(22,.6,1+tier*.038)
      if(tier===0)break
      layer(prism,.36,85,1.16)
      if(tier===1)break
      layer(frost,.47,0,1.11,63)
      gleam(147,.57,1.44)
      if(tier===2)break
      layer(shine,.56,54,.85)
      layer(spin,.24,179,1.41,417,1060,125,236)
      gleam(252,.55,1.65)
      if(tier===3)break
      layer(fire,.41,21,.78)
      layer(plume,.54,153,.82)
      sweep(222,1410,.13,562,575,78)
      if(tier>=5){
        hit(450,.88,.79)
        layer(storm,.69,446,.82)
        layer(shine,.47,474,.71)
        layer(intake,.21,495,1.38,717,1190,138,182)
        hit(1150,.75,.66)
        layer(fire,.47,1163,.78)
      }
      if(tier===6){
        layer(plume,.64,473,.65)
        layer(prism,.39,1147,.72)
        layer(storm,.63,1168,.63)
        layer(shine,.46,1270,.52)
        sweep(1164,2220,.12,785,801,97)
        for(let i=0;i<7;i++)gleam(1190+i*93,.5-i*.049,1.1+i*.11)
      }
      // Diffuse echoes of the opening shower.
      const end=n(tier===4?375:1630)
      for(const [ms,level] of [[169,.13],[311,.084],[477,.058],[653,.033]]){
        for(let i=0;i<end;i++)out[i+n(ms)]+=out[i]*level
      }
    }
  }
  const clipped=out.map((x,i)=>Math.tanh(1.47*x)*Math.min(1,(out.length-i-1)/n(95)))
  const scale=32767*peak/clipped.reduce((m,x)=>Math.max(m,Math.abs(x)),0)
  return Buffer.from(Int16Array.from(clipped,x=>Math.round(x*scale)).buffer)
}
const body=Buffer.concat(Object.entries(vaultSounds).map(([name,duration])=>render(name,duration)))
const header=Buffer.alloc(44)
header.write('RIFF');header.writeUInt32LE(body.length+36,4);header.write('WAVEfmt ',8)
header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22)
header.writeUInt32LE(hz,24);header.writeUInt32LE(hz*2,28);header.writeUInt16LE(2,32)
header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(body.length,40)
writeFileSync('public/audio/vault.wav',Buffer.concat([header,body]))
