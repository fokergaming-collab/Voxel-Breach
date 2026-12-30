import {sfx} from './audio.js'
import {colors} from './rarity.js'

const tau=Math.PI*2
const accent=['#b5cbe6','#25fbd9','#4deaff','#f861ff','#ff6925','#fa1664','#49ebff']
const count=[24,32,40,52,68,88,108]
const ease=x=>1-(1-x)**3

// Keep the effect centred on the model even in landscape split view. One
// transparent layer for all debris, rays and arcs, behind the actual weapon.
export function startDropEffects(preview){
  const panel=preview.closest('.drop-panel')
  const tier=Number(panel.dataset.stars)-1
  sfx('reward',tier)
  const quiet=panel.hasAttribute('data-calm')
  const canvas=document.createElement('canvas')
  canvas.className='prize-fx'
  canvas.ariaHidden='true'
  panel.prepend(canvas)
  const ctx=canvas.getContext('2d')
  if(!ctx)return
  const tint=colors[tier],edge=accent[tier]
  const palette=['#ffffff',tint,edge,tint]
  const view=preview.parentElement
  const total=count[tier]
  const particles=Array.from({length:total},(_,i)=>({
    angle:i*2.39996,reach:.48+Math.random()*.92,
    size:1.6+Math.random()*3.8,delay:Math.random()*.21,
    speed:.68+Math.random()*.69,phase:Math.random()*tau
  }))
  let w,h,r,frame,prev=-100
  const start=performance.now()
  function size(){
    const area=panel.getBoundingClientRect(),box=view.getBoundingClientRect()
    w=area.width;h=area.height
    const scale=Math.min(devicePixelRatio,1.5,1600/Math.max(w,h))
    canvas.width=Math.round(w*scale)
    canvas.height=Math.round(h*scale)
    r=Math.min(w*.43,Math.max(box.width*.37,box.height*.52),h*.52)
    ctx.setTransform(scale,0,0,scale,scale*(box.left-area.left+box.width/2),scale*(box.top-area.top+box.height/2))
    if(quiet)draw(1.45)
  }
  // The two large impacts are timed to the secondary transients in vault.wav.
  function wave(age,range,color){
    if(age<0||age>=1)return
    const radius=(.09+ease(age)*range)*r
    ctx.globalAlpha=.78*(1-age)**2
    ctx.strokeStyle=color
    ctx.lineWidth=1+9*(1-age)
    ctx.beginPath()
    ctx.arc(0,0,radius,0,tau)
    ctx.stroke()
    ctx.globalAlpha*=.6
    ctx.lineWidth=2
    ctx.beginPath()
    ctx.arc(0,0,radius*1.08,0,tau)
    ctx.stroke()
  }
  function glint(x,y,s){
    ctx.beginPath()
    ctx.moveTo(x,y-s*1.65)
    ctx.lineTo(x+s*.23,y-s*.23)
    ctx.lineTo(x+s,y)
    ctx.lineTo(x+s*.23,y+s*.23)
    ctx.lineTo(x,y+s*1.65)
    ctx.lineTo(x-s*.23,y+s*.23)
    ctx.lineTo(x-s,y)
    ctx.lineTo(x-s*.23,y-s*.23)
    ctx.closePath()
    ctx.fill()
  }
  // Jagged, forked discharges travelling outwards. Quantize the noise,
  // not the motion of the bolt, so it remains coherent across frames.
  function lightning(t,side,strength){
    const seed=Math.floor(t*13)*12.71+side*22.2
    ctx.save()
    ctx.scale(side,1)
    ctx.beginPath()
    let x=0,y=0
    ctx.moveTo(0,0)
    for(let i=1;i<=27;i++){
      x=i*r*.068
      y=r*(.16*Math.sin(i*.27+t*2)+.079*Math.sin(i*15.1+seed)+.035*Math.cos(seed*1.3+i*8))
      ctx.lineTo(x,y)
      if(i%7===0){
        const d=i%2?1:-1
        ctx.lineTo(x+.1*r,y+.13*r*d)
        ctx.lineTo(x+.19*r,y+.09*r*d)
        ctx.lineTo(x+.36*r,y+.25*r*d)
        ctx.moveTo(x,y)
      }
    }
    for(const [color,width,opacity] of [[edge,14,.18],[tint,5,.65],['white',1.8,1]]){
      ctx.globalAlpha=strength*opacity
      ctx.strokeStyle=color
      ctx.lineWidth=width
      ctx.stroke()
    }
    ctx.restore()
  }
  function shaft(x,half,opacity,color){
    ctx.globalAlpha=opacity
    const light=ctx.createLinearGradient(x-half,0,x+half,0)
    light.addColorStop(0,'transparent')
    light.addColorStop(.4,color)
    light.addColorStop(.5,'white')
    light.addColorStop(.6,color)
    light.addColorStop(1,'transparent')
    ctx.fillStyle=light
    ctx.fillRect(x-half,-h,2*half,2*h)
  }
  function draw(t){
    ctx.clearRect(-w,-h,2*w,2*h)
    ctx.globalCompositeOperation='lighter'
    const power=tier/6
    if(tier>=4){
      ctx.save()
      ctx.rotate(tier===5?.42:-.25)
      for(let i=-3;i<=3;i++){
        const f=.5+.5*Math.cos(t*1.7+i*2)
        const x=i*.51*r+r*.09*Math.sin(t+i)
        shaft(x,r*(.06+.05*f),.04+.095*f,tier===6&&i%2?edge:tint)
      }
      ctx.restore()
    }
    if(tier===6){
      const pulse=Math.max(0,1-Math.abs(t-1.15)*1.8)
      shaft(0,r*(.055+.38*pulse),.24+.52*pulse,tint)
      shaft(0,r*.016,.68,'white')
    }
    if(tier>=3){
      const frequency=tier===5?1.95:3.3
      const bolt=(t+.06)%frequency
      const duration=tier===5?.88:.5
      if(bolt<duration){
        const strength=(1-bolt/duration)*(tier===5?.96:.61)
        lightning(t,-1,strength)
        lightning(t,1,strength)
      }
    }
    wave(t/.86,.83+power*1.1,tint)
    wave((t-.18)/.98,1.12+.32*power,edge)
    if(tier>=4)wave((t-.45)/1.22,2.1,'white')
    if(tier>=5)wave((t-1.15)/1.25,2.3,tint)
    for(let i=0;i<total;i++){
      const p=particles[i],a=p.angle
      const origin=tier>=5&&i%4===0?1.15:tier>=4&&i%3===0?.45:0
      const u=(t-p.delay-origin)/(p.speed*(.85+power*.68))
      ctx.fillStyle=palette[i%4]
      if(u>0&&u<1){
        const d=r*(.12+ease(u)*p.reach*(.92+power))
        ctx.globalAlpha=1-u*u
        ctx.save()
        ctx.translate(d*Math.cos(a),d*Math.sin(a)*.78+r*u*u*.36)
        ctx.rotate(a)
        if(i%3===0){
          ctx.fillRect(-r*.34*(1-u),0,r*.34*(1-u),p.size*.52)
        }else{
          ctx.rotate(p.phase+6*u)
          ctx.fillRect(-p.size,-p.size*.48,2*p.size,p.size)
        }
        ctx.restore()
      }
      if(i%2&&t>.3){
        const f=(t*p.speed*.22+p.phase)%1
        const x=Math.cos(a)*r*(.36+p.reach)+Math.sin(t+p.phase)*r*.07
        const y=r*(.68-1.43*f)
        ctx.globalAlpha=Math.sin(f*Math.PI)*(.38+.47*power)
        if(i%4===1)glint(x,y,p.size*(.45+.7*Math.sin(t*2+a)**2))
        else ctx.fillRect(x,y,p.size*.69,p.size*.69)
      }
    }
    // Short, tapering trails let the motion read even between bursts.
    // Keep the near side below the model and clear of the controls.
    if(t>.18){
      const n=2*(tier+2)
      ctx.save()
      ctx.rotate(-.12)
      ctx.scale(.83*r,.32*r)
      for(let i=0;i<2+tier;i++){
        const a=t*(1.15+.09*tier)+i*tau/(tier+2)
        ctx.strokeStyle=i%2?tint:edge
        for(let j=0;j<6;j++){
          ctx.globalAlpha=(1-j/6)*.66
          ctx.lineWidth=.015-.0018*j
          ctx.beginPath()
          ctx.arc(0,0,1,a-(j+1)*.056,a-j*.056)
          ctx.stroke()
        }
      }
      ctx.restore()
      for(let i=0;i<n;i++){
        const a=t*(1.15+.09*tier)+i*tau/n,depth=(1+Math.sin(a))*.5
        const x=Math.cos(a)*r*.83,y=Math.sin(a)*r*.32-.12*x
        ctx.globalAlpha=Math.min(1,t*2)*(.16+.65*depth)
        ctx.fillStyle=i%2?edge:'white'
        glint(x,y,(2+tier*.46)*(1+depth*.7))
      }
    }
  }
  function tick(now){
    const age=(now-start)*.001
    if(now-prev>=(age<2.8?14:32)){
      draw(age)
      prev=now
    }
    frame=requestAnimationFrame(tick)
  }
  const resize=new ResizeObserver(size)
  resize.observe(view)
  resize.observe(panel)
  size()
  if(!quiet)tick(start)
  return ()=>{resize.disconnect();cancelAnimationFrame(frame);canvas.remove()}
}
