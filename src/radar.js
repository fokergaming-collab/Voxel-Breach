import {OrthographicCamera,SRGBColorSpace,WebGLRenderTarget} from 'three'

// The terrain is painted once per arena. All markers use world coordinates
// under the same transform, including the player's horizontal view cone.
let base,transform,marker,siteColor
const width=352, height=384
function frame(c,inset,fill){
  const w=width-2*inset,h=height-2*inset,k=Math.max(5,13-inset*.44)
  c.save()
  c.translate(inset,inset)
  c.beginPath()
  for(const [x,y] of [[k*2,0],[w-2*k,0],[w-2*k,k],[w-k,k],[w-k,k*2],[w,k*2],
    [w,h-2*k],[w-k,h-2*k],[w-k,h-k],[w-2*k,h-k],[w-2*k,h],[k*2,h],
    [k*2,h-k],[k,h-k],[k,h-k*2],[0,h-k*2],[0,k*2],[k,k*2],[k,k],[k*2,k]])c.lineTo(x,y)
  c.closePath()
  c.fillStyle=fill
  c.fill()
  c.restore()
}
function disc(ctx,x,z,r,fill,edge,width=.35){
  ctx.beginPath()
  ctx.arc(x,z,r,0,Math.PI*2)
  ctx.fillStyle=fill
  ctx.fill()
  if(edge){ctx.strokeStyle=edge;ctx.lineWidth=width;ctx.stroke()}
}
function rect(c,x,z,w,d,r,fill){
  c.fillStyle=fill
  c.beginPath()
  c.roundRect(x-w/2,z-d/2,w,d,r)
  c.fill()
}
function pickup(c){
  rect(c,0,0,34,34,7,'#04231e')
  rect(c,0,0,30,30,5,'#77ffb5')
  rect(c,0,0,26,26,3,'#062b24')
  rect(c,0,0,8,22,1,'#35ff86')
  rect(c,0,0,22,8,1,'#35ff86')
}
function chest(c){
  rect(c,0,0,34,28,5,'#401b15')
  rect(c,0,0,29,23,3,'#ffb321')
  rect(c,0,-6,25,4,1,'#ffeaa2')
  rect(c,0,1,29,4,0,'#7c3d13')
  rect(c,0,1,10,11,1,'#7c3d13')
  rect(c,0,1,6,7,1,'#fff6a2')
}
function portal(c){
  disc(c,0,0,13,'#35fff1','#0d263f',4)
  disc(c,0,0,7,'#114856')
}
function barrel(c){
  disc(c,0,0,14,'#f53119','#3d1312',4)
  rect(c,0,0,19,6,0,'#ffec92')
}
function siteMarker(c){
  c.rotate(Math.PI/4)
  rect(c,0,0,25,25,3,'#09162d')
  rect(c,0,0,20,20,2,siteColor)
  rect(c,0,0,9,9,1,'#09162d')
}
function symbol(c,draw,x,z,scale){
  c.save()
  c.translate(x,z)
  c.scale(scale,scale)
  draw(c)
  c.restore()
}
// Reuse the actual map artwork in the HUD and pause keys.
function keyIcon(canvas,draw,scale=1){
  const c=canvas.getContext('2d')
  c.clearRect(0,0,36,36)
  symbol(c,draw,18,18,scale)
}
function terrainIcon(c,arena){
  // Sample the central landmark from this arena's actual overhead image.
  const {x,z}=arena.mapDetails.landmark
  const [scale,,,,dx,dz]=transform
  const side=Math.round(scale*10)
  c.drawImage(base,x*scale+dx-side/2,z*scale+dz-side/2,side,side,-16,-16,32,32)
}
const symbols={chest,portal,pickup,barrel,site:siteMarker}
export function paintKey(key,arena){
  for(const icon of key.querySelectorAll('canvas[data-symbol]')){
    if(icon.dataset.symbol==='terrain')keyIcon(icon,c=>terrainIcon(c,arena))
    else keyIcon(icon,symbols[icon.dataset.symbol])
  }
}
// Render only the arena group. This excludes scene fog, enemies, pickups
// and teammates without mutating their visibility or the player's camera.
function overhead({world,render,prefs},cx,cz,scale){
  const arena=world.getObjectByName('Arena')
  // The static sun's shadow map is baked only on demand. Leave its first
  // full-scene pass pending so the portal frame still casts a shadow.
  const pending=arena.children.filter(light=>light.shadow?.needsUpdate)
  // The permanent image must stay correct when cover is destroyed.
  const props=arena.getObjectByName('Breakables')
  const halfX=width/(2*scale),halfZ=height/(2*scale)
  const camera=new OrthographicCamera(-halfX,halfX,halfZ,-halfZ,.1,80)
  camera.position.set(cx,52,cz)
  camera.rotation.x=-Math.PI/2
  const snapshot=document.createElement('canvas')
  snapshot.width=width*2
  snapshot.height=height*2
  const w=snapshot.width,h=snapshot.height
  const target=new WebGLRenderTarget(w,h,{colorSpace:SRGBColorSpace})
  const previous=render.getRenderTarget()
  const shadows=render.shadowMap.enabled
  try{
    if(props)props.visible=false
    render.shadowMap.enabled=prefs.shadows
    render.setRenderTarget(target)
    render.clear()
    render.render(arena,camera)
    const image=new ImageData(w,h)
    render.readRenderTargetPixels(target,0,0,w,h,new Uint8Array(image.data.buffer))
    snapshot.getContext('2d').putImageData(image,0,0)
    return snapshot
  }finally{
    if(props)props.visible=true
    for(const light of pending)light.shadow.needsUpdate=true
    render.setRenderTarget(previous)
    render.shadowMap.enabled=shadows
    target.dispose()
  }
}

export function terrain(g){
  document.querySelector('#hud .vendetta-banner')?.remove()
  document.getElementById('boss')?.classList.toggle('vendetta',!!g.boss?.revenge)
  const b=g.arena.bounds
  siteColor='#'+g.arena.mechanics.color.toString(16).padStart(6,'0')
  const cx=(b.minX+b.maxX)/2,cz=(b.minZ+b.maxZ)/2
  const scale=Math.min((width-32)/(b.maxX-b.minX),(height-32)/(b.maxZ-b.minZ))
  marker=6/scale
  transform=[scale,0,0,scale,width/2-scale*cx,height/2-scale*cz]
  base=document.createElement('canvas')
  base.width=width
  base.height=height
  const c=base.getContext('2d')
  const trim=c.createLinearGradient(0,0,0,height)
  trim.addColorStop(0,'#a8b8cb')
  trim.addColorStop(.12,'#526079')
  trim.addColorStop(.72,'#3f4a61')
  trim.addColorStop(1,'#293048')
  frame(c,0,'#101324')
  frame(c,5,trim)
  frame(c,10,'#101624')
  frame(c,14,'#101624')
  c.clip()
  // WebGL reads rows starting at the bottom. Flip once during downsampling.
  c.translate(0,height)
  c.scale(1,-1)
  c.drawImage(overhead(g,cx,cz,scale),0,0,width,height)
  const shade=c.createRadialGradient(width/2,height/2,80,width/2,height/2,240)
  shade.addColorStop(0,'#08112a0d')
  shade.addColorStop(1,'#08112a46')
  c.fillStyle=shade
  c.fillRect(0,0,width,height)
}
function special(c,x,z,elite,time){
  c.save()
  c.translate(x,z)
  c.scale(marker,marker)
  c.rotate(Math.PI/4)
  const tint=elite?'#f68eff':'#ffce32',size=elite?3.22:3.85
  disc(c,0,0,size*.89+.35*Math.sin(time*6),tint+'5a')
  rect(c,0,0,size+.84,size+.84,.32,'#311431')
  rect(c,0,0,size,size,.21,tint)
  rect(c,0,0,size-1.6,size-1.6,.1,elite?'#8a218d':'#d73322')
  c.restore()
}
function nemesis(c){
  disc(c,0,0,3.54,'#300d25','#ff173d',.72)
  rect(c,0,-.55,4.2,3.5,.75,'#fff5dc')
  rect(c,0,1.52,2.38,1.4,.15,'#fff5dc')
  for(const s of [-1,1])rect(c,s,-.22,1.04,1.23,.1,'#da153f')
}
export function radar(g,position=g.pos,yaw=g.yaw){
  const c=document.getElementById('map').getContext('2d')
  c.clearRect(0,0,width,height)
  c.drawImage(base,0,0)
  c.save()
  c.setTransform(...transform)
  c.lineCap=c.lineJoin='round'
  for(const {kind,x,z,w,d} of g.arena.obstacles){
    if(kind==='crate'){
      rect(c,x,z,w,d,.15,'#563826')
      rect(c,x,z,w-.35,d-.35,.12,'#d49154')
    }else if(kind==='barrel'){
      symbol(c,barrel,x,z,.075)
    }
  }
  for(const site of g.arena.mechanics.sites)symbol(c,siteMarker,site.x,site.z,.105)
  c.save()
  c.translate(position.x,position.z)
  c.rotate(-yaw)
  const half=Math.min(1.23,Math.atan(Math.tan(g.camera.fov*Math.PI/360)*g.camera.aspect))
  const sector=c.createRadialGradient(0,0,0,0,0,16)
  sector.addColorStop(0,'#28ffebdb')
  sector.addColorStop(1,'#4cfaff00')
  c.beginPath()
  c.moveTo(0,0)
  c.arc(0,0,16,-Math.PI/2-half,-Math.PI/2+half)
  c.closePath()
  c.fillStyle=sector
  c.fill()
  c.restore()
  let available=0
  for(const {to:{x,z},taken} of g.health?.items??[]){
    if(taken)continue
    available++
    symbol(c,pickup,x,z,marker/6)
  }
  if(g.clear){
    const exit=g.arena.exit
    disc(c,exit.x,exit.z,marker*(2.4+.46*Math.sin(g.time*6)),'#35fff15e')
    symbol(c,portal,exit.x,exit.z,marker/6)
  }
  if(g.drop||g.lockedChest){
    const {x,z}=g.arena.chest
    symbol(c,chest,x,z,marker/6)
  }
  for(const unit of g.coop?.others??[]){
    const {x,z}=unit.pos
    disc(c,x,z,1.98*marker,unit.run.hp?unit.color:'#626c80','#101729',.52*marker)
    disc(c,x,z,.79*marker,'white')
  }
  for(const e of g.enemies.list){
    const {x,z}=e.position
    if(e.revenge){
      disc(c,x,z,(4.6+.78*Math.sin(g.time*6))*marker,'#ff0a3859')
      symbol(c,nemesis,x,z,marker)
    }else if(e.cfg.standard){
      disc(c,x,z,(2.75+.3*Math.sin(g.time*5))*marker,'#ffb835','#391527',.5*marker)
      disc(c,x,z,1.35*marker,'#33162c')
    }else if(e.elite||e.boss)special(c,x,z,e.elite,g.time)
    else{
      disc(c,x,z,1.5*marker,'#ff2537','#2d0b1c',.66*marker)
      disc(c,x-.23*marker,z-.34*marker,.58*marker,'#ff9883')
    }
  }
  c.translate(position.x,position.z)
  c.rotate(-yaw)
  c.scale(marker,marker)
  c.beginPath()
  c.moveTo(0,-3.15);c.lineTo(2.42,2.1);c.lineTo(0,1.32);c.lineTo(-2.42,2.1);c.closePath()
  c.lineWidth=1.55;c.strokeStyle='#051629';c.stroke()
  c.fillStyle='#10ffed';c.fill()
  c.lineWidth=.48;c.strokeStyle='#fff';c.stroke()
  c.restore()
  return available
}
