import * as T from 'three'
import {sfx} from './audio.js'

export const pivotHeight=1.04
const offset=.278,length=.882,axis=new T.Vector3(0,1,0)
const reach=range=>Math.min(length,Math.hypot(range,offset)*.82)

// Both barrels converge at the aim point. Telescoping the last section
// keeps the flash in front of the bore even against point-blank enemies.
export function firingLine({point,yaw,pitch,range,volley}){
  const pivot=new T.Vector3().fromArray(point)
  pivot.y+=pivotHeight
  const side=volley%2?1:-1
  const mount=new T.Vector3(side*offset,0,0).applyAxisAngle(axis,yaw).add(pivot)
  const end=new T.Vector3(0,0,-range).applyEuler(new T.Euler(pitch,yaw,0,'YXZ')).add(pivot)
  const muzzle=mount.clone().lerp(end,reach(range)/Math.hypot(range,offset))
  return {mount,muzzle,end}
}

export function sentryModel(root,keep){
  root.name='Strażnik'
  const ink=0x14182b,steel=0x43536b,edge=0x8299af,ivory=0xd6e0e9
  const amber=0xffaa23,rust=0xa44913,gold=0xffdc55,blue=0x4bf4ff,hot=0xfffbbb
  // Detached joints animate independently but submit only two draw calls.
  const pose=new T.Group(),plates=[],lights=[]
  function joint(parent,x,y,z){
    const part=new T.Group()
    parent.add(part)
    part.position.set(x,y,z)
    return part
  }
  function box(parent,tint,x,y,z,w,h,d,unlit=false,pitch=0){
    const local=new T.Matrix4().makeRotationX(pitch).scale(new T.Vector3(w,h,d)).setPosition(x,y,z)
    const list=unlit?lights:plates
    list.push({parent,local,tint})
  }
  const yaw=joint(pose,0,pivotHeight,0),head=joint(yaw,0,0,0)
  for(let i=0;i<4;i++){
    const leg=joint(pose,0,0,0)
    leg.rotation.y=(.25+i*.5)*Math.PI
    box(leg,ink,0,.066,.542,.224,.128,.26)
    box(leg,steel,0,.119,.544,.239,.064,.272)
    box(leg,amber,0,.12,.681,.174,.035,.01)
    box(leg,ink,0,.289,.363,.149,.534,.142,false,-.919)
    box(leg,edge,0,.257,.388,.082,.513,.121,false,-.919)
    box(leg,rust,0,.348,.337,.208,.346,.154,false,-.919)
    box(leg,amber,0,.386,.362,.21,.313,.126,false,-.919)
    box(leg,steel,0,.162,.52,.245,.097,.102)
    for(const s of [-1,1])box(leg,ivory,s*.13,.162,.52,.024,.052,.054)
  }
  box(pose,ink,0,.41,0,.544,.212,.544)
  box(pose,steel,0,.498,0,.621,.097,.621)
  box(pose,amber,0,.552,0,.526,.067,.526)
  box(pose,ink,0,.644,0,.314,.181,.314)
  box(pose,blue,0,.638,0,.328,.034,.328,true)
  box(pose,steel,0,.706,0,.394,.071,.394)
  box(yaw,ink,0,-.256,0,.712,.117,.369)
  box(head,ink,0,0,0,.424,.406,.567)
  box(head,steel,0,.058,-.014,.455,.259,.592)
  box(head,amber,0,.193,0,.467,.105,.597)
  box(head,gold,0,.239,-.095,.272,.042,.349)
  box(head,ink,0,.098,-.311,.331,.174,.083)
  box(head,blue,0,.095,-.359,.254,.079,.024,true)
  box(head,0xffffff,-.034,.112,-.375,.141,.02,.012,true)
  box(head,steel,0,-.098,-.274,.278,.154,.082)
  box(head,ink,0,.016,.289,.339,.244,.034)
  for(let j=0;j<3;j++){
    box(head,ink,0,-.147+j*.044,-.319,.182,.021,.022)
    box(head,j===2?blue:gold,0,-.031+j*.052,.312,.221,.025,.019,true)
  }
  box(head,ink,-.166,.344,.209,.029,.31,.027)
  box(head,blue,-.166,.498,.209,.043,.058,.043,true)
  const guns=[-1,1].map(side=>{
    box(yaw,steel,side*.341,-.129,0,.114,.358,.216)
    box(yaw,ink,side*.408,0,0,.114,.233,.26)
    box(yaw,amber,side*.454,0,0,.058,.184,.21)
    box(yaw,steel,side*.489,0,0,.027,.093,.092)
    box(yaw,blue,side*.505,0,0,.009,.038,.038,true)
    const barrel=joint(head,side*offset,0,0)
    const sleeve=joint(barrel,0,0,0)
    box(barrel,ink,0,0,.13,.224,.261,.443)
    box(barrel,amber,0,.123,.119,.209,.116,.465)
    box(barrel,steel,0,.01,.346,.177,.167,.055)
    box(barrel,gold,0,.029,.376,.115,.041,.011,true)
    box(barrel,steel,0,0,-.421,.11,.11,.756)
    box(sleeve,ink,0,0,-.212,.206,.214,.361)
    box(sleeve,amber,0,0,-.214,.222,.223,.271)
    box(sleeve,edge,0,0,-.365,.197,.193,.061)
    for(let i=0;i<3;i++){
      box(sleeve,ink,side*.112,.009,-.14-i*.071,.011,.118,.035,false,-.37)
      box(sleeve,ink,0,.114,-.14-i*.071,.144,.012,.033)
      box(barrel,ink,0,0,-.434-i*.064,.14,.145,.036)
    }
    box(barrel,gold,0,0,-.61,.12,.12,.064,true)
    box(barrel,ink,0,0,-.738,.149,.145,.207)
    box(barrel,amber,0,0,-.759,.165,.161,.049)
    box(barrel,edge,0,0,-.842,.176,.175,.064)
    box(barrel,ink,0,0,-.873,.14,.14,.014)
    box(barrel,hot,0,0,-length+.005,.079,.079,.01,true)
    return {barrel,sleeve,side}
  })
  const cube=keep(new T.BoxGeometry()),tmp=new T.Matrix4()
  const batches=[plates,lights].map((parts,i)=>{
    const material=keep(i?new T.MeshBasicMaterial():new T.MeshLambertMaterial())
    const mesh=keep(new T.InstancedMesh(cube,material,parts.length))
    mesh.name=i?'Optyka':'Dwulufowa wieżyczka'
    mesh.castShadow=mesh.receiveShadow=!i
    mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.8,0),1.55)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    parts.forEach(({tint},i)=>mesh.setColorAt(i,new T.Color(tint)))
    root.add(mesh)
    return {parts,mesh}
  })
  let seen=0,remaining=0
  return (g,a)=>{
    // Shot state is already replicated in the ability snapshot. A repeated
    // snapshot can't play the same burst twice or apply damage on a guest.
    if(a.left>remaining+.35||!a.volley)seen=0
    remaining=a.left
    const age=a.firedAt-a.left,range=a.range??22
    const fired=!!a.volley&&age>=0&&age<.18
    if(a.volley>seen){
      seen=a.volley
      if(fired&&Number.isFinite(a.range)&&Number.isFinite(a.pitch)){
        const {muzzle,end}=firingLine(a)
        g.traces.shot(muzzle,end,'sentry',true)
        sfx('sentry',undefined,g.pos.distanceTo(muzzle))
        sfx('sentryImpact',undefined,g.pos.distanceTo(end))
      }
    }
    yaw.rotation.y=a.yaw
    head.rotation.x=a.pitch??0
    for(const {barrel,sleeve,side} of guns){
      barrel.rotation.y=Math.atan2(offset*side,range)
      barrel.scale.z=reach(range)/length
      sleeve.position.z=fired&&(a.volley%2?1:-1)===side?.098*(1-age/.18)**3:0
    }
    pose.updateMatrixWorld()
    for(const {parts,mesh} of batches){
      parts.forEach(({parent,local},i)=>mesh.setMatrixAt(i,tmp.multiplyMatrices(parent.matrixWorld,local)))
      mesh.instanceMatrix.needsUpdate=true
    }
  }
}
