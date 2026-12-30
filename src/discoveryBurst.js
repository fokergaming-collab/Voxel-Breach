import {colors} from './rarity.js'

// Draw a spinning isometric chip. The two sides share the forward edge,
// and the lid gets the brightest light as the chip tumbles.
function voxel(ctx,x,y,r,turn,tint){
  const lean=Math.sin(turn)*.48
  const h=r*(.36+.14*Math.cos(turn*1.7)),side=r*.84
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate(turn*.68)
  ctx.fillStyle=tint
  ctx.beginPath()
  ctx.moveTo(-r,-side/2)
  ctx.lineTo(-r*lean,-side/2-h)
  ctx.lineTo(r,-side/2)
  ctx.lineTo(r,side/2)
  ctx.lineTo(r*lean,side/2+h)
  ctx.lineTo(-r,side/2)
  ctx.closePath()
  ctx.strokeStyle='#10183399'
  ctx.lineWidth=1.6
  ctx.stroke()
  ctx.fill()
  ctx.fillStyle='#19215b88'
  ctx.beginPath()
  ctx.moveTo(r*lean,h-side/2)
  ctx.lineTo(r,-side/2)
  ctx.lineTo(r,side/2)
  ctx.lineTo(r*lean,h+side/2)
  ctx.fill()
  ctx.fillStyle='#ffffffbc'
  ctx.beginPath()
  ctx.moveTo(-r,-side/2)
  ctx.lineTo(-r*lean,-side/2-h)
  ctx.lineTo(r,-side/2)
  ctx.lineTo(r*lean,h-side/2)
  ctx.fill()
  ctx.restore()
}

export function burst(card,tier){
  const tint=colors[tier]
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const pulse=card.animate([
    {boxShadow:'inset 0 0 0 2px white, 0 0 16px 3px '+tint},
    {boxShadow:'inset 0 0 0 2px '+tint+', 0 0 7px '+tint,offset:.55},
    {}
  ],{duration:reduced?360:650,easing:'ease-out'})
  if(reduced)return ()=>pulse.cancel()

  // Overlay the viewport to let chips escape the scrolling catalogue.
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  if(!ctx)return ()=>pulse.cancel()
  const pop=card.querySelector('svg')?.animate([
    {transform:'scale(.42) rotate(-12deg)',filter:'brightness(3)'},
    {transform:'scale(1.32) rotate(4deg)',filter:'brightness(1.35)',offset:.34},
    {transform:'scale(.95) rotate(-2deg)',filter:'none',offset:.72},
    {transform:'none',filter:'none'}
  ],{duration:420,easing:'ease-out'})
  const scale=Math.max(.68,Math.min(1.16,card.clientWidth/66))
  const size=Math.round(360*scale)
  canvas.width=canvas.height=Math.round(size*Math.min(2,devicePixelRatio))
  canvas.className='discovery-burst'
  canvas.setAttribute('aria-hidden','true')
  canvas.style.cssText=`position:fixed;left:0;top:0;width:${size}px;height:${size}px;pointer-events:none;z-index:20`
  document.body.append(canvas)
  ctx.scale(canvas.width/360,canvas.width/360)
  ctx.translate(180,180)
  const glow=ctx.createRadialGradient(0,0,0,0,0,92)
  glow.addColorStop(0,'white')
  glow.addColorStop(.28,tint+'cc')
  glow.addColorStop(1,tint+'00')
  const particles=Array.from({length:36+tier*5},(_,i)=>{
    const angle=i*2.4+Math.random()*.32
    const distance=(64+72*Math.random())*(.88+.04*tier)
    return {
      dx:Math.cos(angle)*distance,dy:Math.sin(angle)*distance*.64-35,
      r:4+Math.random()*4+tier*.35,spin:(Math.random()-.5)*12,
      life:430+Math.random()*230,chip:i%3===0,star:i%4===1,
      color:i%5===1?'#ffffff':tier===6&&i%2?'#ffab30':tint
    }
  })
  let frame
  function stop(){
    cancelAnimationFrame(frame)
    pulse.cancel()
    pop?.cancel()
    canvas.remove()
  }
  const start=performance.now()
  function draw(now){
    const ms=Math.max(0,now-start)
    if(ms>=660||!card.isConnected)return stop()
    const rect=card.getBoundingClientRect()
    canvas.style.transform=`translate(${Math.round(rect.left+(rect.width-size)/2)}px,${Math.round(rect.top+(rect.height-size)/2)}px)`
    ctx.clearRect(-180,-180,360,360)
    if(ms<300){
      const t=1-ms/300
      ctx.globalAlpha=t*t
      ctx.fillStyle=glow
      ctx.fillRect(-92,-92,184,184)
      // Short stepped shock wave, then clear the icon in the centre.
      ctx.fillStyle=tint
      ctx.globalAlpha=t*.88
      for(let i=0;i<60;i++){
        const a=i*Math.PI/30,r=92-72*t*t
        ctx.fillRect(Math.round(Math.cos(a)*r/4)*4-2,Math.round(Math.sin(a)*r/6)*4-2,4,4)
      }
    }
    for(const p of particles){
      if(ms>=p.life)continue
      const t=ms/p.life,travel=1-(1-t)**3
      const x=p.dx*travel,y=p.dy*travel+88*t*t
      ctx.globalAlpha=Math.min(1,3*(1-t))
      const r=p.r*(1-t*t)
      if(p.chip)voxel(ctx,x,y,r,p.spin*(t+.25),p.color)
      else{
        ctx.fillStyle=p.color
        ctx.fillRect(x-r*.28,y-r*.28,r*.56,r*.56)
        if(p.star){
          const glint=r*Math.sin(t*Math.PI)**6
          ctx.fillRect(x-glint,y-1,2*glint,2)
          ctx.fillRect(x-1,y-glint,2,2*glint)
        }else if(t<.5){
          const tail=Math.min(travel,.24*(1-t*2))
          ctx.fillStyle=p.color+'80'
          for(let j=1;j<=4;j++)ctx.fillRect(x-p.dx*tail*j/4,y-p.dy*tail*j/4,3-j*.4,3-j*.4)
        }
      }
    }
    frame=requestAnimationFrame(draw)
  }
  draw(start)
  return stop
}
