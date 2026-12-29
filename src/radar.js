// The terrain is painted once per arena. All markers use world coordinates
// under the same transform, including the player's horizontal view cone.
let base,transform,marker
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
// Small, unlit silhouettes are part of the background. Keep the outlines
// and trunks visible even when the map is reduced to phone size.
const plants={
  palm:[
    '..###..###..',
    '.#lll##llm#.',
    '..#lmmlmm#..',
    '.##mmmmmm##.',
    '#lllmddmlll#',
    '#mm#mttm#mm#',
    '.##m#tt#m##.',
    '..##.tt.##..',
    '....#tt#....',
    '....#tt#....',
    '....#tt#....',
    '...######...',
  ],
  tree:[
    '....###....',
    '...#llm#...',
    '..#lllmm#..',
    '.#llmmmmm#.',
    '#llmmmmmdm#',
    '#mmmdmmddd#',
    '.#ddd#ddd#.',
    '..###t###..',
    '....#t#....',
    '....#t#....',
    '...#####...',
  ],
  pine:[
    '.....#.....',
    '....#l#....',
    '...#llm#...',
    '..#llmmm#..',
    '...#lmd#...',
    '..#llmmm#..',
    '.#mmmmmdd#.',
    '..#mmddd#..',
    '.#mdddddd#.',
    '....#t#....',
    '...#####...',
  ],
  fungus:[
    '....###....',
    '..##mmm##..',
    '.#mlmmmlm#.',
    '#mllmmmmlm#',
    '#mmmmllmmm#',
    '#ddddddddd#',
    '.###ltm###.',
    '...#ltm#...',
    '...#ltm#...',
    '...#ttm#...',
    '..#######..',
  ],
}
function plant(c,theme,tree){
  const shape=theme==='alpine'?'pine':theme==='fungus'?'fungus':
    theme==='sakura'||(theme==='jungle'&&tree.r>2)?'tree':'palm'
  const ink={'#':'#152237',t:'#b59b81',d:'#394760',m:'#70849a',l:'#a7bccb'}
  if(theme==='sakura')Object.assign(ink,{m:'#956d86',l:'#c6a0ad'})
  if(theme==='alpine')Object.assign(ink,{m:'#778da8',l:'#bdcde0'})
  for(const [y,row] of plants[shape].entries()){
    for(let x=0;x<row.length;x++){
      if(row[x]==='.')continue
      c.fillStyle=ink[row[x]]
      c.fillRect(x*2-row.length,y*2-plants[shape].length,2,2)
    }
  }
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
  const tree=arena.mapDetails.trees[0]
  if(tree)plant(c,arena.theme,tree)
  else{
    rect(c,0,2,20,17,1,arena.mapColors.wall)
    rect(c,0,-1,20,16,1,arena.mapColors.high)
    rect(c,0,-1,14,10,1,arena.mapColors.floor+'59')
  }
}
const symbols={chest,portal,pickup}
export function paintKey(key,arena){
  for(const icon of key.querySelectorAll('canvas[data-symbol]')){
    if(icon.dataset.symbol==='terrain')keyIcon(icon,c=>terrainIcon(c,arena),1.5)
    else keyIcon(icon,symbols[icon.dataset.symbol])
  }
}
export function terrain(arena){
  const {mapColors:pal,bounds:b,mapDetails:details}=arena
  const w=b.maxX-b.minX,h=b.maxZ-b.minZ
  const scale=Math.min((width-42)/w,(height-42)/h)
  // Keep the player, enemies and pickups legible at the same screen size
  // while all world geometry is scaled to fit the complete arena.
  marker=6/scale
  transform=[scale,0,0,scale,width/2-scale*(b.minX+w/2),height/2-scale*(b.minZ+h/2)]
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
  frame(c,7,trim)
  frame(c,16,'#101624')
  frame(c,21,pal.floor)
  c.clip()
  c.setTransform(...transform)
  c.lineCap=c.lineJoin='round'
  c.fillStyle='#06192f59'
  c.fillRect(-w,-h,2*w,2*h)
  c.fillStyle=pal.edge+'19'
  for(let i=b.minX+3;i<b.maxX;i+=6)for(let j=b.minZ+3;j<b.maxZ;j+=6)c.fillRect(i,j,.54,.54)
  for(const lane of details.roads){
    c.beginPath()
    for(const [x,z] of lane.points)c.lineTo(x,z)
    c.lineWidth=lane.width
    c.strokeStyle=pal.edge+'32'
    c.stroke()
  }
  for(const {x,z,w,d,h,kind} of arena.obstacles){
    const high=h>=3
    rect(c,x+.2,z+.5,w+.52,d+.69,.28,'#060c1ad4')
    rect(c,x,z,w+.27,d+.29,.2,'#141726')
    rect(c,x,z+.28,w,d,.18,pal.wall)
    rect(c,x,z+.28,w,d,.18,'#12193266')
    rect(c,x,z-(high?.55:.24),w,d,.17,high||kind==='prop'?pal.high:pal.wall)
    rect(c,x,z-d/2-(high?.36:.05),w-.12,.38,.04,pal.edge+'a0')
    if(high)rect(c,x,z-.44,w-.86,d-.8,.12,pal.floor+'4a')
    if(kind==='pillar')rect(c,x,z-.44,w*.57,d*.56,.12,pal.accent)
  }
  c.resetTransform()
  for(const tree of details.trees){
    const x=Math.round(tree.x*scale+transform[4]),y=Math.round(tree.z*scale+transform[5])
    symbol(c,ctx=>plant(ctx,arena.theme,tree),x,y,1)
  }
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
export function radar(g,position=g.pos,yaw=g.yaw){
  const c=document.getElementById('map').getContext('2d')
  c.clearRect(0,0,width,height)
  c.drawImage(base,0,0)
  c.save()
  c.setTransform(...transform)
  c.lineCap=c.lineJoin='round'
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
    if(g.drop){
      const {x,z}=g.arena.chest
      symbol(c,chest,x,z,marker/6)
    }
  }
  for(const unit of g.coop?.others??[]){
    const {x,z}=unit.pos
    disc(c,x,z,1.98*marker,unit.run.hp?unit.color:'#626c80','#101729',.52*marker)
    disc(c,x,z,.79*marker,'white')
  }
  for(const e of g.enemies.list){
    const {x,z}=e.position
    if(e.cfg.standard){
      disc(c,x,z,(2.75+.3*Math.sin(g.time*5))*marker,'#ffb835','#391527',.5*marker)
      disc(c,x,z,1.35*marker,'#33162c')
    }else if(e.elite||e.boss)special(c,x,z,e.elite,g.time)
    else{
      disc(c,x,z,1.32*marker,'#ff3e42','#360f25',.6*marker)
      disc(c,x-.17*marker,z-.28*marker,.65*marker,'#ff9585')
    }
  }
  c.translate(position.x,position.z)
  c.rotate(-yaw)
  c.scale(marker,marker)
  c.beginPath()
  c.moveTo(0,-3.15);c.lineTo(2.42,2.1);c.lineTo(0,1.32);c.lineTo(-2.42,2.1);c.closePath()
  c.lineWidth=1.28;c.strokeStyle='#082a33';c.stroke()
  c.fillStyle='#73fff6';c.fill()
  c.lineWidth=.48;c.strokeStyle='#fff';c.stroke()
  c.restore()
  return available
}
