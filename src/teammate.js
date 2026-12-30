import * as T from 'three'
import {arsenalById,WEAPONS} from './arsenal.js'
import {spinDisc} from './specialWeapons.js'
import {createWeaponModel} from './weapons.js'
import {evolutionAura} from './evolutionAura.js'
import {turnRelic} from './relicModels.js'
import {classArmor,dressClass} from './classArmor.js'

export const TEAM_COLORS=['#38dcff','#ffad31','#74fb9b','#d198ff']
const {damp,clamp,smoothstep}=T.MathUtils
const vec=(...a)=>new T.Vector3(...a)
const standard={ink:0x101524,navy:0x26334c,steel:0x536889,edge:0x849ab5,
  white:0xe6edf7,ice:0xb3cadb,hide:0x7d4830,copper:0xd89146}
const rubber=0x191d29
const sides=[-1,1]

// Detached joints describe the pose in metres relative to the player's feet.
// One instanced draw for armour, another for the visor and signal lights.
function armour(root){
  const plates=[],lights=[]
  function part(parent){
    const joint=new T.Group()
    parent.add(joint)
    return joint
  }
  function box(joint,color,x,y,z,w,h,d,unlit=false,roll=0,pitch=0){
    const local=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,0,roll))
      .scale(vec(w,h,d)).setPosition(x,y,z)
    const batch=unlit?lights:plates
    batch.push({joint,color,local})
  }
  function bind(){
    const matrix=new T.Matrix4(),cube=new T.BoxGeometry()
    const batches=[plates,lights].map((list,i)=>{
      const mesh=new T.InstancedMesh(cube,i?new T.MeshBasicMaterial():new T.MeshLambertMaterial(),list.length)
      mesh.name=i?'Wizjer':'Pancerz'
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.boundingSphere=new T.Sphere(vec(0,1,0),1.85)
      mesh.castShadow=mesh.receiveShadow=!i
      list.forEach(({color},index)=>mesh.setColorAt(index,new T.Color(color)))
      root.add(mesh)
      return {list,mesh}
    })
    return ()=>{
      for(const {list,mesh} of batches){
        for(let i=0;i<list.length;i++){
          const block=list[i]
          mesh.setMatrixAt(i,matrix.multiplyMatrices(block.joint.matrixWorld,block.local))
        }
        mesh.instanceMatrix.needsUpdate=true
      }
    }
  }
  return {box,part,bind}
}

function release(root){
  root.removeFromParent()
  const resources=new Set()
  root.traverse(o=>{
    if(!o.isMesh)return
    if(o.isInstancedMesh)o.dispose()
    resources.add(o.material)
    resources.add(o.geometry)
  })
  for(const item of resources)item.dispose()
}

function groundShadow(root){
  const shape=new T.RingGeometry(0,.71,24,5)
  const colors=[],v=vec()
  for(let i=0;i<shape.attributes.position.count;i++){
    const radius=v.fromBufferAttribute(shape.attributes.position,i).length()
    colors.push(1,1,1,1-smoothstep(radius,.086,.71))
  }
  shape.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  const shade=new T.Mesh(shape,new T.MeshBasicMaterial({
    color:0x111931,vertexColors:true,transparent:true,opacity:.49,depthWrite:false,
  }))
  shade.rotation.x=-Math.PI/2
  shade.scale.y=.74
  root.add(shade)
  return shade
}

// Aim both joints at a fixed contact point. The pole puts the knee in front
// of the hip, or the elbow down and outside the chest, even in a deep crouch.
const down=vec(0,-1,0)
function limb(parent,part,length,px,py,pz){
  const upper=part(parent),lower=part(parent),end=part(parent)
  const axis=vec(),joint=vec(),bend=vec()
  function segment(bone,a,b){
    bone.position.copy(a)
    axis.subVectors(b,a)
    bone.scale.y=Math.max(.01,axis.length()/length)
    bone.quaternion.setFromUnitVectors(down,axis.normalize())
  }
  function place(start){
    const reach=axis.subVectors(end.position,start).length()
    axis.normalize()
    bend.set(px,py,pz)
    bend.addScaledVector(axis,-bend.dot(axis)).normalize()
    const height=Math.sqrt(Math.max(0,length*length-.25*reach*reach))
    joint.lerpVectors(start,end.position,.5).addScaledVector(bend,height)
    segment(upper,start,joint)
    segment(lower,joint,end.position)
  }
  return {upper,lower,end,place}
}

export function createTeammate(scene,slot=0,{marker=true,classId}={}){
  const accent=TEAM_COLORS[slot]??TEAM_COLORS[0]
  const root=new T.Group()
  root.name='Gracz '+(slot+1)
  scene.add(root)
  let style=classArmor(classId),animate=rig(root,accent,marker,style)
  function update(dt,state){
    const next=classArmor(state.classId??classId)
    if(style!==next){
      for(const child of [...root.children])release(child)
      style=next
      animate=rig(root,accent,marker,style)
    }
    animate(dt,state)
  }
  return {root,update,dispose:()=>release(root)}
}

function rig(root,accent,marker,style){
  const {ink,navy,steel,edge,white,ice,hide,copper}=style??standard
  const shadow=marker?groundShadow(root):null
  const {box,part,bind}=armour(root)
  const pose=new T.Group(),body=part(pose),helmet=part(body)
  // Helmet, comms and layered visor. The band continues onto the backpack
  // so partners are identifiable from behind and in the dark arenas.
  if(!style){
    box(helmet,ink,0,0,0,.456,.415,.434)
    box(helmet,white,0,.145,.007,.49,.136,.476)
    box(helmet,ice,0,.226,.018,.387,.057,.372)
    box(helmet,accent,0,.191,-.015,.094,.142,.456)
    box(helmet,steel,0,.108,-.209,.482,.041,.134)
    box(helmet,ink,0,.012,-.218,.446,.173,.077)
    box(helmet,0x0d334f,0,.016,-.259,.373,.116,.016)
    box(helmet,accent,0,.021,-.27,.346,.065,.016,true)
    box(helmet,accent,0,-.015,-.27,.202,.036,.014,true)
    box(helmet,0xeaffff,-.07,.041,-.28,.157,.014,.006,true)
    box(helmet,0xeaffff,.035,.041,-.28,.025,.014,.006,true)
    box(helmet,steel,0,-.13,-.202,.258,.139,.103)
    box(helmet,navy,0,-.133,-.248,.163,.101,.063)
    for(let i=-1;i<=1;i++)box(helmet,ink,i*.043,-.133,-.283,.022,.066,.01)
    box(helmet,navy,0,-.045,.21,.376,.232,.053)
    box(helmet,accent,0,.013,.242,.267,.036,.016,true)
    box(helmet,ink,-.263,.167,.076,.023,.264,.023)
    box(helmet,accent,-.263,.288,.076,.034,.045,.034,true)
  }

  box(body,navy,0,.227,0,.441,.586,.32)
  box(body,ink,0,.541,0,.34,.147,.31)
  box(body,accent,0,.518,-.019,.447,.072,.401)
  box(body,steel,0,.342,-.125,.463,.229,.173)
  box(body,white,0,.389,-.203,.401,.127,.056)
  box(body,ice,0,.296,-.207,.292,.061,.053)
  box(body,ink,0,.38,-.238,.114,.122,.026)
  box(body,accent,0,.39,-.255,.082,.038,.016,true)
  box(body,accent,0,.357,-.255,.043,.028,.016,true)
  box(body,ink,0,.078,0,.497,.098,.373)
  box(body,copper,0,.078,-.195,.089,.059,.03)
  for(let i=-2;i<=2;i++)box(body,i%2?edge:steel,i*.079,.186,-.177,.066,.124,.062)
  box(body,ink,0,.296,.211,.416,.458,.164)
  box(body,steel,0,.315,.29,.322,.343,.091)
  box(body,navy,0,.336,.342,.245,.21,.025)
  for(let i=0;i<3;i++)box(body,accent,0,.265+i*.069,.361,.173,.031,.023,true)

  const limbs=sides.map(side=>{
    if(!style){
      box(helmet,white,side*.174,-.116,-.162,.082,.139,.169)
      box(helmet,steel,side*.234,-.025,.032,.074,.221,.204)
      box(helmet,navy,side*.273,-.023,.031,.025,.164,.148)
      box(helmet,accent,side*.288,-.023,.031,.014,.085,.081)
    }
    box(body,hide,side*.259,.056,0,.093,.173,.172)
    box(body,copper,side*.259,.089,-.09,.078,.034,.014)
    box(body,ice,side*.174,.322,.282,.076,.395,.092)
    box(body,accent,side*.174,.242,.287,.081,.071,.104)
    const leg=limb(pose,part,.389,side*.27,0,-1)
    const {upper:thigh,lower:shin,end:boot}=leg
    box(thigh,navy,0,-.182,0,.209,.414,.207)
    box(thigh,steel,side*.03,-.204,0,.193,.18,.218)
    box(thigh,ink,0,-.243,0,.221,.069,.226)
    box(shin,rubber,0,-.177,0,.181,.423,.177)
    box(shin,edge,0,-.152,-.065,.169,.221,.08)
    box(shin,steel,0,-.04,-.093,.204,.155,.099)
    box(shin,ice,0,-.035,-.138,.147,.096,.041)
    box(shin,accent,0,-.231,-.083,.177,.04,.063)
    box(boot,ink,0,-.015,-.047,.212,.139,.306)
    box(boot,rubber,0,-.091,-.051,.235,.047,.348)
    box(boot,steel,0,-.029,-.163,.223,.081,.126)
    box(boot,hide,0,.055,-.02,.198,.059,.211)
    const arm=limb(body,part,.327,side*.52,-1,.19)
    const {upper,lower,end:glove}=arm
    box(upper,navy,0,-.161,0,.194,.366,.201)
    box(upper,steel,0,-.045,0,.243,.2,.29)
    box(upper,white,0,.004,0,.251,.153,.269)
    box(upper,accent,0,-.079,0,.257,.057,.287)
    box(upper,ink,0,-.236,0,.2,.069,.214)
    box(lower,navy,0,-.153,0,.165,.369,.179)
    box(lower,steel,0,-.142,0,.181,.189,.189)
    box(lower,hide,0,-.255,0,.184,.078,.19)
    box(lower,copper,0,-.242,0,.19,.021,.195)
    box(glove,rubber,0,0,0,.139,.131,.157)
    for(let i=-1;i<=1;i++)box(glove,hide,side*.036,0,i*.041,.091,.109,.034)
    return {side,arm,leg,shoulder:vec(side*.305,.444,0),hip:vec()}
  })
  const animateKit=style&&dressClass(style,{box,part,body,helmet,limbs,accent})
  const signal=part(pose)
  if(marker){
    box(signal,accent,0,0,0,.205,.048,.205,true)
    box(signal,accent,0,-.044,0,.125,.043,.125,true)
    box(signal,white,0,-.082,0,.058,.035,.058,true)
  }
  const grip=part(body),blade=part(body),flash=part(grip)
  box(blade,ink,0,0,0,.052,.19,.058)
  box(blade,copper,0,.09,0,.061,.038,.139)
  box(blade,ice,0,.211,0,.035,.226,.084)
  box(blade,white,0,.239,-.033,.038,.25,.03)
  box(blade,edge,0,.338,-.008,.031,.044,.036)
  box(flash,0xff922d,0,0,-.092,.082,.087,.194,true)
  box(flash,0xffe6a1,0,0,-.056,.174,.038,.089,true)
  box(flash,0xffe6a1,0,0,-.056,.042,.152,.073,true)
  const bake=bind()
  let gun,weapon,small,magazine,bolt,rotor,disc,barrel,trim,kit,skin,aura,stealth=false
  let time=0,stride=0,walk=0,run=0,air=0,downed=0,lastShot,fireAge=1,strafe=0,forward=1
  function equip(w,rarity,mods,finish){
    if(gun)release(gun)
    weapon=w
    trim=rarity
    small=['pistol','revolver'].includes(w.frame||w.id)
    skin=finish
    gun=createWeaponModel(w.id,rarity,mods,skin)
    magazine=gun.getObjectByName('Magazynek')
    bolt=gun.getObjectByName('Zamek')
    rotor=gun.getObjectByName('Bęben')
    disc=gun.getObjectByName('Tarcza')
    barrel=gun.getObjectByName('Lufa wzmacniana')
    // The catalogue centres every mesh. Restore the original common grip
    // pivot so stocks, magazines and muzzles line up with the hands.
    for(const mesh of gun.children)mesh.position.set(0,0,0)
    flash.position.z=new T.Box3().setFromObject(gun).min.z
    aura=mods.evolved?evolutionAura({group:gun,weapon:w,small,front:flash.position.z*1000}):null
    root.add(gun)
    gun.matrixAutoUpdate=false
  }
  function update(dt,state){
    const {x=0,z=0,feet=0,yaw=0,pitch=0,moving=false,sprinting=false,crouch=0,slide=0,
      aim=0,reload=0,slash=0,shot=0,hp=100,vy=0,rarity=0}=state
    const w=arsenalById.get(state.weapon)??WEAPONS[0]
    const mods=state.mods
    const code=['barrel','mag','grip','scope'].reduce((n,k)=>4*n+clamp(mods?.[k]|0,0,3),Number(mods?.evolved===true))
    const finish=clamp(state.skin|0,0,6)
    const changed=w!==weapon||trim!==rarity||kit!==code||finish!==skin
    if(changed){
      kit=code
      equip(w,rarity,{evolved:!!(code&256),barrel:code>>6&3,mag:code>>4&3,grip:code>>2&3,scope:code&3},finish)
    }
    if(stealth!==!!state.stealth||stealth&&changed){
      stealth=!!state.stealth
      root.traverse(o=>{
        if(!o.isMesh||o===shadow||o.name==='Aura')return
        o.material.opacity=stealth?(o.name==='Wizjer'?.68:.27):1
        o.material.transparent=stealth
        o.material.needsUpdate=true
      })
    }
    // Keep the planted foot behind the centre of mass while strafing or
    // backing up. Ignore spawn jumps and repeated network positions.
    const dx=x-root.position.x,dz=z-root.position.z,travel=Math.hypot(dx,dz)
    if(moving&&travel>.0001&&travel<2){
      strafe=damp(strafe,(Math.cos(yaw)*dx-Math.sin(yaw)*dz)/travel,14,dt)
      forward=damp(forward,-(Math.sin(yaw)*dx+Math.cos(yaw)*dz)/travel,14,dt)
    }
    root.position.set(x,feet,z)
    root.rotation.y=yaw
    if(shadow){
      shadow.position.y=.024-feet
      shadow.visible=!stealth&&feet<1.6
      shadow.material.opacity=.49-.23*Math.min(1,feet)
    }
    time+=dt
    fireAge=shot!==lastShot&&lastShot!=null?0:fireAge+dt
    lastShot=shot
    downed=damp(downed,hp>0?0:1,12,dt)
    walk=damp(walk,moving&&hp>0?1:0,15,dt)
    run=damp(run,sprinting&&moving?1:0,12,dt)
    air=damp(air,Math.abs(vy)>.05?1:0,12,dt)
    const sit=slide*(1-downed)
    const duck=Math.max(crouch,downed)*(1-sit)
    const gait=walk*(1-sit)*(1-air)
    stride+=dt*(8+run*4-duck*2)*walk
    const bob=Math.cos(2*stride)*gait
    const recoil=Math.exp(-18*fireAge)
    const lean=-.07-.2*run-.24*duck+.65*sit-.24*downed
    const load=Math.sin(Math.PI*reload)
    const lower=smoothstep(reload,.235,.425)-smoothstep(reload,.545,.72)
    const reachMag=smoothstep(reload,.04,.25)-smoothstep(reload,.725,.947)
    const pullsDrum=w.drum||(w.frame||w.id)==='minigun'
    const drop=lower*(pullsDrum?.239:small?.154:.198)
    if(magazine)magazine.position.set(-25*lower,-1000*drop,28*lower)
    if(bolt)bolt.position.z=(small?34:49)*recoil
    if(disc)spinDisc(disc,time*5+4*(1-recoil),recoil*46)
    if(rotor){
      turnRelic(w.id,rotor,dt,fireAge)
      if((w.frame||w.id)==='revolver')rotor.position.x=-105*reachMag
      else if((w.frame||w.id)==='minigun'||w.id==='vortex'||w.id==='tesla')rotor.rotation.z+=dt*25*Math.exp(-6*fireAge)
    }
    if(barrel&&w.id==='mortar')barrel.position.z=bolt.position.z
    if(barrel&&(w.frame||w.id)==='minigun')barrel.rotation.z=rotor.rotation.z
    const cut=smoothstep(slash,0,.23)-smoothstep(slash,.67,1)
    const sweep=smoothstep(slash,.19,.58)
    const focus=clamp(pitch,-1.05,1.05)*(1-downed)
    body.position.set(.03*Math.sin(stride)*gait,.861-.505*duck-.61*sit-.036*bob+.007*Math.sin(time*2.7),.125*duck+.092*sit)
    body.rotation.set(lean,cut*(sweep-.5)*.8,-.028*Math.sin(stride)*gait)
    helmet.position.set(.05*aim,.795,-.038-.035*aim)
    helmet.rotation.set(.77*focus-lean*.7-.49*downed-.24*load,-body.rotation.y,-.086*aim)
    signal.position.y=body.position.y+(style?1.52:1.285)-.15*sit-.21*downed+.016*Math.sin(time*4)
    grip.rotation.set(focus-lean-.17*(1-aim)-.41*run+.19*load+.18*recoil-.55*downed,.083+.41*run+.24*load,-.59*load)
    grip.position.set(.123-.058*aim,.45+.16*aim-.078*run+.046*bob+.07*load,-(small?.475:.363)+.058*recoil)
    blade.rotation.set(-1.6*sweep,1.18*(2*sweep-1),-.42*cut,'YXZ')
    blade.position.set(.47-.83*sweep,.624-.307*sweep,-.49-.196*Math.sin(Math.PI*sweep))
    flash.scale.setScalar(fireAge<.073&&!cut?1.1-fireAge*11:0)
    for(const {side,leg,arm,shoulder,hip} of limbs){
      const step=side*Math.sin(stride)
      const lift=Math.max(0,side*Math.cos(stride))
      const reach=(.253+.068*run)*gait*(1-.5*duck)
      hip.set(side*.13,0,0).add(body.position)
      leg.end.position.set(side*(.157+.06*duck+.037*sit)-strafe*step*reach*.51,
        .115+gait*lift*(.167+.087*run)+air*(.121+side*.069)+.105*sit,
        -.049+side*.054+reach*step*forward-(.576+side*.183)*sit+.19*side*air+.214*downed)
      leg.end.rotation.set(.022+sit*1.03-lift*gait*.26+side*air*.21,side*-.1,0)
      leg.place(hip)
      const hand=arm.end
      if(side>0)hand.position.set(.024,-.108,.008)
      else if(!magazine)hand.position.set(-.05-.076*reachMag,-.103+.098*reachMag-.075*lower,-.044)
      else hand.position.set(-.05-.025*lower,-.103-.05*reachMag-drop,(small?-.044:-.255)+(small?.059:.099)*reachMag+.028*lower)
      hand.position.applyQuaternion(grip.quaternion).add(grip.position)
      hand.quaternion.copy(grip.quaternion)
      if(cut>0){
        if(side>0){
          hand.position.lerp(blade.position,cut)
          hand.quaternion.slerp(blade.quaternion,cut)
        }else hand.position.lerp(shoulder,cut*.6)
      }
      arm.place(shoulder)
    }
    blade.scale.setScalar(cut)
    animateKit?.(time)
    pose.updateMatrixWorld()
    gun.visible=cut<.23
    aura?.(time,stealth?1:0,fireAge)
    gun.matrix.copy(grip.matrixWorld).scale(gun.scale)
    gun.matrixWorldNeedsUpdate=true
    bake()
  }
  return update
}
