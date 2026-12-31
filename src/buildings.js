import { BoxGeometry, Color, InstancedMesh, MeshBasicMaterial, MeshStandardMaterial, Object3D } from 'three'

// Keep the generator's footprint (and therefore the guaranteed clear approaches).
// Local +X points up the stairway. The hall runs alongside it, open at both ends.
function world(b,u,v) {
  const { x,z,sign,turn }=b
  return turn ? { x:x+sign*v, z:z-sign*u } : { x:x+sign*u, z:z+sign*v }
}

export function placeBuildings(data,random,stage) {
  const { obstacles,mapDetails }=data
  const twins=mapDetails.district==='arcade'
  const keep=mapDetails.district==='citadel'
  const priority=twins?obstacles.slice(0,2):keep?obstacles.slice(0,1):[]
  const sites=obstacles.filter((o,i)=>(i>0||priority.includes(o)) && !o.kind && Math.max(o.w,o.d)>=4.05 && Math.min(o.w,o.d)>=3.25)
  const buildings=mapDetails.buildings=[]
  const count=stage%5===0 ? 2 : 3
  for(let id=0;id<count && sites.length;id++){
    // Prefer larger rooms near the action, then fan out across different lanes.
    const score=o=>{
      if(priority.includes(o))return 100
      const nearest=Math.min(24,...buildings.map(b=>Math.hypot(o.x-b.x,o.z-b.z)))
      return Math.min(37,o.w*o.d)+nearest*.8-Math.hypot(o.x,o.z)*.32
    }
    sites.sort((a,b)=>score(b)-score(a))
    const site=sites.shift()
    const {x,z,w,d}=site, turn=d>w
    const length=Math.max(w,d), depth=Math.min(w,d)
    // Both rooftop paths meet the footbridge on their uninterrupted edge.
    const sign=((turn?x:z)>0?-1:1)*(twins&&id<2?-1:1)
    const half=length/2, back=-depth/2, stair=Math.min(1.62,depth*.375)
    const lane=depth-stair, landing=1.18
    const h=3.24, steps=12, tread=(length-landing)/steps
    const b={x,z,w,d,turn,sign,length,depth,stair,lane,landing,h,steps,tread,shade:random()}
    buildings.push(b)
    const parts=[]
    function piece(part,u,v,width,span,top,bottom=0) {
      parts.push({kind:'building',buildingId:id,part,...world(b,u,v),
        w:turn?span:width,d:turn?width:span,bottom,h:top})
    }
    // Firing slit above a low sill, framed by masonry that provides real cover.
    const bay=Math.min(3.2,length*.46), jamb=(length-bay)/2
    for (const s of [-1,1]) {
      piece('wall',s*(half-jamb/2),back+.13,jamb,.26,h-.32)
      piece('wall',s*(half-.13),back+lane-.14,.26,.28,h-.32)
      piece('rail',s*(half-.55),back+.19,1.1,.38,h+.82,h)
    }
    piece('wall',0,back+.13,bay,.26,1)
    piece('lintel',0,back+.13,bay,.26,h-.32,2.38)
    piece('roof',0,back+lane/2,length,lane,h,h-.32)
    for(let i=0;i<steps;i++){
      piece('stair',-half+(i+.5)*tread,(depth-stair)/2,tread,stair,(i+1)*h/steps)
    }
    piece('landing',half-landing/2,(depth-stair)/2,landing,stair,h)
    obstacles.splice(obstacles.indexOf(site),1,...parts)
  }
  if(twins){
    const [left,right]=buildings
    const start=left.x+left.w/2,end=right.x-right.w/2
    const bridge=mapDetails.bridge={x:(start+end)/2,z:0,w:end-start,d:3.1,h:left.h}
    obstacles.push({...bridge,kind:'building',part:'roof',bottom:left.h-.32})
    for(const s of [-1,1])for(const k of [-1,1]){
      obstacles.push({kind:'building',part:'rail',x:bridge.x+s*bridge.w*.31,z:k*1.46,
        w:bridge.w*.32,d:.18,bottom:left.h,h:left.h+.84})
    }
  }
}

// Inset relief, exterior eaves and motifs are local to the building. A single
// instance batch holds the architecture, another all the animated inlays.
export function createBuildings(root,p,data) {
  const { buildings }=data.mapDetails
  if(!buildings?.length)return
  const stone=[], lights=[]
  const form=new Object3D(), tint=new Color()
  const {theme,trim,base,shutter,accent}=p
  const metal=['crater','harbor','neon'].includes(theme)
  const wood=['market','sakura','alpine'].includes(theme)
  const beam=wood ? 0x653c32 : base
  const light=({market:0xffcd6a,harbor:0xffdf8b,sakura:0xff9c6c,alpine:0xbbf4ff})[theme]??accent
  const dark=new Color(beam).multiplyScalar(.47).getHex()
  for(const [id,b] of buildings.entries()){
    const {length:L,depth:D,stair:S,lane:A,landing,h:H,steps,tread}=b
    const U=L/2,V=D/2,front=V-S,mid=-S/2
    const wall=p.walls[Math.floor(b.shade*p.walls.length)]
    const bay=Math.min(3.2,L*.46), pier=(L-bay)/2
    function box(u,y,v,w,h,d,color,angle=0,phase=null){
      const {x,z}=world(b,u,v)
      form.position.set(x,y,z)
      form.rotation.set(0,(b.turn?Math.PI/2:0)+(b.sign<0?Math.PI:0),angle,'YXZ')
      form.scale.set(w,h,d)
      form.updateMatrix()
      const group=phase===null?stone:lights
      group.push({matrix:form.matrix.clone(),color,phase})
    }

    // Hall: inset floor, runner, exposed ceiling joists and lamp housings.
    box(0,.021,mid,L,.038,A,beam)
    box(0,.045,mid,L-.08,.018,A-.35,wall)
    box(0,.058,mid,L-.16,.015,A*.44,shutter)
    box(0,H-.16,mid,L,.32,A,base)
    box(0,H-.24,mid,L+.08,.075,A+.075,trim)
    box(0,H-.1,mid,L+.04,.07,A+.04,accent)
    const boards=Math.ceil(L/.57)
    for(let i=0;i<boards;i++){
      const x=-U+(i+.5)*L/boards
      box(x,H+.014,mid,L/boards-.02,.032,A-.16,i%2?wall:p.walls[0])
    }
    // Narrow inlaid borders make the perimeter and the stair landing
    // readable from above without drawing a false activation circle.
    for(const s of [-1,1]){
      box(0,H+.036,mid+s*(A/2-.16),L-.25,.02,.13,shutter)
      box(s*(U-.16),H+.039,mid,.13,.022,A-.47,shutter)
      box(0,H+.038,mid+s*(A/2-.29),L-.53,.019,.045,accent)
    }
    if(A>4){
      for(const s of [-1,1]){
        box(0,H+.034,mid+s*1.52,L-1.6,.02,.24,base)
        for(const k of [-1,1]){
          box(s*(U-1.03),H+.052,mid+k*1.52,.46,.025,.46,shutter)
          box(s*(U-1.03),H+.069,mid+k*1.52,.22,.025,.22,trim)
          for(let j=0;j<3;j++){
            box(s*(1.9+j*.63),H+.04,mid+k*(.46+j*.25),.39,.026,.26,accent)
          }
        }
      }
    }
    const beams=Math.max(2,Math.round(L/1.5))
    for(let i=0;i<beams;i++){
      const x=(i-(beams-1)/2)*(L-.8)/(beams-1)
      // Recess the lamps into the deck to leave headroom for a jump.
      box(x,H-.343,mid,.14,.054,A,beam)
      box(x,H-.367,mid,.26,.043,.69,dark)
      box(x,H-.391,mid,.17,.021,.57,light,0,id+i)
    }
    // Rear opening is clear at eye height; the ledge provides crouch cover.
    box(0,.5,-V+.13,bay,1,.26,wall)
    box(0,.965,-V+.13,bay+.09,.07,.37,trim)
    box(0,2.65,-V+.13,bay,.54,.26,beam)
    box(0,2.445,-V+.13,bay,.07,.32,accent)
    for(const s of [-1,1]){
      box(0,.069,mid+s*A*.19,L-.18,.01,.04,trim)
      const x=s*(U-pier/2)
      box(x,1.46,-V+.13,pier,2.92,.26,wall)
      box(x,.2,-V+.13,pier,.4,.32,base)
      box(x,2.74,-V+.13,pier,.32,.32,beam)
      box(s*(bay/2+.065),1.68,-V+.13,.13,1.52,.34,beam)
      // Corner bollards are waist-high roof cover, with stone/steel caps.
      box(s*(U-.55),H+.38,-V+.19,1.1,.76,.38,wall)
      box(s*(U-.55),H+.755,-V+.19,1.13,.13,.43,trim)
      box(s*(U-.55),H+.55,-V-.01,1,.07,.03,accent)
      for (const z of [-V+.13,front-.14]){
        box(s*(U-.13),1.46,z,.28,2.92,.29,beam)
        for(const y of [.19,2.7]){
          box(s*(U-.13),y,z,.34,.34,.35,base)
          box(s*(U-.13),y+.1,z,.35,.08,.36,trim)
        }
      }
      // The walls show a different silhouette in each district.
      const panel=Math.min(1.26,pier-.33)
      box(x,1.53,-V-.023,panel,1.93,.061,beam)
      box(x,1.53,-V-.061,panel-.12,1.79,.029,shutter)
      box(x,1.53,-V+.273,panel,1.44,.05,beam)
      box(x,1.53,-V+.307,panel*.53,.63,.029,accent)
      const face=(dx,y,w,h,c,angle=0,phase=null)=>box(x+dx,y,-V-.107,w,h,.067,c,angle,phase)
      if(theme==='market'){
        for(let i=-2;i<=2;i++){
          const c=i%2?trim:accent
          box(x+i*panel/5,2.39,-V-.116,panel/5,.16,.28,c)
          box(x+i*panel/5,2.25,-V-.229,panel/5-.01,.18,.065,c)
        }
        face(0,1.35,.31,.57,light,0,id)
        for(const y of [1,1.7])face(0,y,.38,.12,0xb57732)
      }else if(theme==='alpine'){
        box(x,2.51,-V-.12,panel+.16,.17,.42,trim)
        for(let j=-2;j<=2;j++){
          const len=.21+((j+2)*7%5)*.11
          box(x+panel*.19*j,2.44-len/2,-V-.22,.094,len,.09,0xb5eaff)
        }
        face(0,1.29,.21,.65,trim)
        face(0,1.29,.62,.2,trim)
      }else if(theme==='sakura'){
        face(0,1.57,panel-.15,1.58,0xffc781,0,id+x)
        for(let i=-2;i<=2;i++)box(x,1.57+i*.27,-V-.15,panel,.047,.05,beam)
        box(x,1.57,-V-.15,.063,1.66,.05,beam)
        for(const t of [-1,1])face(t*panel*.36,2.61,panel*.48,.14,accent,t*.31)
      }else if(metal){
        for(let i=0;i<6;i++)face(0,.88+i*.245,panel*.77,.117,theme==='crater'?light:base,0,theme==='crater'?i*.4:null)
        if(theme==='neon'){
          for(let j=0;j<3;j++)for(const t of [-1,1])
            box(x+t*panel*.15,1.1+j*.41,-V-.17,panel*.38,.09,.09,light,-t*.58,j*1.1)
        }else{
          box(x,1.52,-V-.18,.105,1.82,.095,trim,s*.31)
          box(x,2.64,-V-.11,panel*.74,.1,.11,light,0,id)
        }
      }else if(theme==='fungus'||theme==='jungle'){
        for(let i=0;i<4;i++){
          const dir=i%2?1:-1
          const u=x+dir*panel*.16
          const y=.86+i*.4
          if(theme==='fungus'){
            box(u,y,-V-.09,.13,.27,.17,trim)
            box(u,y+.17,-V-.132,.46,.115,.25,i%2?0xa670eb:accent)
            box(u,y+.24,-V-.15,.21,.055,.16,light,0,i)
          }else{
            face(dir*.15,y,.46,.22,i%2?0x739741:0x9aca45,dir*.44)
            box(x,y,-V-.12,.1,.45,.12,beam)
          }
        }
      }else{
        // The golden sun gate and void keep share a recessed, pulsing seal.
        face(0,1.6,.59,.59,trim,Math.PI/4)
        box(x,1.6,-V-.17,.35,.35,.11,light,Math.PI/4,id)
        for(const t of [-1,1])face(0,1.6+t*.61,.37,.11,trim)
        if(theme==='void')box(x,2.61,-V-.137,.28,.28,.24,accent,Math.PI/4)
      }
    }
    for(let i=0;i<=steps;i++){
      const end=i===steps, width=end?landing:tread
      const x=end?U-landing/2:-U+(i+.5)*tread
      const top=end?H:(i+1)*H/steps, z=V-S/2
      box(x,(top-.06)/2,z,width,top-.06,S,metal?shutter:base)
      box(x,top-.033,z,width-.007,.066,S+.012,metal?base:wall)
      box(x,top-.086,V,width-.004,.08,.06,trim)
      // Ascending lights lead to the roof without extra HUD prompts.
      box(x-width/2-.009,top-.056,z,.027,.066,S*.59,light,0,-i*.52)
      box(x,top+.001,V-.09,width-.017,.018,.112,accent)
      if(i%2===1){
        box(x,(top-.16)/2,V,.075,top-.16,.08,beam)
        box(x,top-.23,V+.05,.11,.11,.095,light,0,-i*.52)
      }
    }
  }
  const bridge=data.mapDetails.bridge
  if(bridge){
    const {x,w,h,d}=bridge
    function bar(u,y,z,width,height,depth,color,phase=null){
      form.position.set(x+u,h+y,z)
      form.rotation.set(0,0,0)
      form.scale.set(width,height,depth)
      form.updateMatrix()
      const batch=phase===null?stone:lights
      batch.push({matrix:form.matrix.clone(),color,phase})
    }
    bar(0,-.2,0,w,.24,d,beam)
    const n=Math.ceil(w/.48)
    for(let i=0;i<n;i++){
      const u=(i+.5)*w/n-w/2
      bar(u,-.04,0,w/n-.018,.08,d-.04,i%2?trim:p.walls[0])
      for(const s of [-1,1]){
        bar(u,.005,s*1.13,w/n-.018,.02,.1,accent)
        if(i%2)bar(u,-.21,s*d/2,.27,.078,.048,light,-i*.45)
      }
    }
    for(const s of [-1,1])for(const k of [-1,1]){
      const mid=s*w*.31,z=k*1.46
      bar(mid,.42,z,w*.32,.8,.18,beam)
      bar(mid,.82,z,w*.32,.068,.23,trim)
      bar(mid,.35,z+k*.1,w*.29,.24,.048,accent)
      for(const end of [-1,1])bar(mid+end*w*.145,.44,z,.12,.87,.23,base)
    }
  }
  function batch(items,mat,name){
    const mesh=new InstancedMesh(new BoxGeometry(),mat,items.length)
    mesh.name=name
    items.forEach(({matrix,color},i)=>{
      mesh.setMatrixAt(i,matrix)
      mesh.setColorAt(i,tint.setHex(color))
    })
    mesh.castShadow=mesh.receiveShadow=mat.isMeshStandardMaterial===true
    root.add(mesh)
    return mesh
  }
  batch(stone,new MeshStandardMaterial({roughness:metal?.52:.87,metalness:metal?.32:.015}),'Galerie i tarasy')
  const glow=batch(lights,new MeshBasicMaterial(),'Światła schodów')
  return (dt,time)=>{
    for(let i=0;i<lights.length;i++){
      const {color,phase}=lights[i]
      const pulse=Math.max(0,Math.sin(time*3.7+phase))
      glow.setColorAt(i,tint.setHex(color).multiplyScalar(.56+.85*pulse**4))
    }
    glow.instanceColor.needsUpdate=true
  }
}
