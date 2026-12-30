// Body, helmet and equipment use the same material ramp as the first-person sleeves.
function suit(id,ink,navy,steel,edge,white,ice,hide,copper,light){
  return {id,ink,navy,steel,edge,white,ice,hide,copper,light}
}
const suits={
  titan:suit('titan',0x101931,0x1e325a,0x345892,0x5c83ad,0x488fea,0xb5d0ea,0x253246,0xe9a551,0x4caaff),
  ghost:suit('ghost',0x0b1628,0x122d43,0x175361,0x438496,0x238b96,0x87e3da,0x1b293c,0x70afc5,0x44f7ed),
  berserker:suit('berserker',0x241322,0x402333,0x903231,0xc45b40,0xda4033,0xff9254,0x542a24,0xffb837,0xff5838),
  medic:suit('medic',0x15233c,0x254652,0x5d968a,0xabe3d2,0xf6faff,0xd1e4eb,0x236b60,0x89e55f,0x4bffa1),
  engineer:suit('engineer',0x1f1d27,0x38354a,0x585761,0xa4aaba,0xed8b23,0xffc447,0x64371f,0xd9823e,0xffb732),
  assassin:suit('assassin',0x100e1e,0x221b36,0x47385d,0x835077,0x4d385f,0xb14872,0x441d3d,0xc04957,0xff4696),
  rift:suit('rift',0x16102e,0x312053,0x573294,0x9759d8,0x9b6bfc,0xd5aaff,0x381e5a,0xffc877,0xb480ff),
}
export const classArmor=id=>Object.hasOwn(suits,id)?suits[id]:undefined

// Each piece is baked into the existing two instanced batches. Joints stay
// local to the pose so costume pieces also follow crouches, slides and revives.
export function dressClass(style,{box,part,body,helmet,limbs,accent}){
  const {id,ink,navy,steel,edge,white,ice,light,copper,hide}=style
  const black=0x080d1b,bone=0xf5f2dc,glint=0xf5fcff
  const head=(...args)=>box(helmet,...args)
  const torso=(...args)=>box(body,...args)
  const cross=(joint,x,y,z,s)=>{
    box(joint,0x079362,x,y,z,3*s,s,.02)
    box(joint,0x079362,x,y,z,s,3*s,.02)
    box(joint,light,x,y,z+Math.sign(z)*.006,2.4*s,.57*s,.018,true)
    box(joint,light,x,y,z+Math.sign(z)*.006,.57*s,2.4*s,.018,true)
  }
  const stripe=(joint,x,y,z,w,h,angle=0)=>{
    box(joint,black,x,y,z,w+.03,h+.032,.031,false,angle)
    box(joint,light,x,y,z-.018,w,h,.014,true,angle)
    box(joint,glint,x-.016,y+.007,z-.026,w*.44,h*.27,.005,true,angle)
  }
  const diamond=(joint,x,y,z,size,both=false)=>{
    for(const [i,tint] of [copper,black,light,glint].entries()){
      const d=size*[1,.82,.53,.23][i]
      box(joint,tint,x,y,z+Math.sign(z)*i*.011,d,d,.022,i>1,Math.PI/4)
      if(i&&both)box(joint,tint,x,y,z-Math.sign(z)*i*.011,d,d,.022,i>1,Math.PI/4)
    }
  }
  // The slot-coloured stripe runs from the ear pieces down to the forearm.
  head(navy,0,0,.009,.434,.409,.426)
  head(black,0,-.013,-.179,.413,.303,.119)
  head(steel,0,.15,-.004,.468,.145,.457)
  head(ink,0,-.088,.21,.367,.2,.043)
  head(accent,0,-.047,.236,.253,.036,.014,true)
  for(const {side:s,arm:{lower},leg:{lower:shin}} of limbs){
    head(ink,s*.224,-.014,.042,.08,.223,.201)
    head(steel,s*.263,.007,.054,.03,.175,.149)
    head(accent,s*.28,.009,.054,.017,.106,.043,true)
    box(lower,ink,s*.086,-.136,0,.037,.145,.152)
    box(lower,white,s*.101,-.129,0,.029,.112,.118)
    box(lower,light,s*.121,-.118,0,.018,.048,.077,true)
    box(shin,white,s*.087,-.098,0,.036,.151,.183)
  }

  if(id==='titan'){
    // Blast shield, overlapping cheek plates, segmented pauldrons and exhausts.
    head(white,0,.175,-.006,.513,.156,.518)
    head(ice,0,.239,-.019,.202,.085,.511)
    head(steel,0,.228,-.266,.151,.078,.041)
    head(light,0,.228,-.292,.089,.034,.014,true)
    head(steel,0,.239,.251,.201,.048,.045)
    head(navy,0,.09,-.25,.515,.062,.105)
    head(ink,0,-.123,-.223,.329,.152,.129)
    head(steel,0,-.122,-.269,.251,.125,.095)
    stripe(helmet,0,.009,-.254,.39,.066)
    for(let i=-2;i<=2;i++)head(ink,i*.043,-.119,-.323,.024,.083,.014)
    torso(ink,0,.616,-.222,.589,.129,.152)
    torso(white,0,.616,-.255,.595,.105,.101)
    for(const {side:s,arm:{upper,lower},leg:{lower:shin}} of limbs){
      head(white,s*.208,-.117,-.177,.105,.166,.211)
      head(ice,s*.19,-.089,-.279,.075,.069,.043)
      head(navy,s*.199,.16,-.266,.067,.117,.045)
      for(let j=0;j<3;j++)head(edge,s*.199,.122+.035*j,-.291,.048,.012,.013)
      for(let j=0;j<3;j++){
        const x=s*(.038+j*.035),y=.028-j*.089
        box(upper,navy,x,y,0,.338,.15,.389)
        box(upper,j?steel:white,x,y+.015,0,.356,.108,.41)
        box(upper,j===1?accent:ice,x,y+.018,-.21,.222,.027,.014,j===1)
      }
      box(lower,white,s*.049,-.128,0,.239,.216,.233)
      box(lower,steel,s*.056,-.164,0,.243,.054,.247)
      box(shin,navy,0,-.073,-.139,.248,.225,.083)
      box(shin,white,0,-.058,-.172,.22,.172,.055)
      box(shin,ice,0,-.035,-.2,.162,.042,.021)
      torso(ink,s*.198,.402,.313,.153,.611,.156)
      torso(steel,s*.198,.404,.313,.171,.484,.173)
      torso(white,s*.198,.642,.313,.187,.089,.184)
      for(let j=0;j<4;j++)torso(light,s*.198,.316+.062*j,.409,.121,.023,.02,true)
    }
  }
  if(id==='ghost'){
    // High-collared recon suit with a swept sensor array and a single luminous optic.
    head(white,0,.192,.041,.44,.129,.401)
    head(ice,0,.233,-.021,.096,.082,.459)
    head(ink,0,.104,-.209,.481,.081,.142)
    head(navy,0,-.143,-.203,.292,.149,.12)
    for(const {side:s,arm:{upper}} of limbs){
      for(let j=0;j<3;j++){
        const x=s*(.228+j*.041)
        head(steel,x,.112-j*.054,.14,.064,.125,.409,false,0,-.41)
        head(light,x,.152-j*.054,.211,.066,.029,.245,true,0,-.41)
        head(edge,s*(.184-j*.051),-.099-j*.023,-.259,.034,.061,.022,false,s*-.52)
      }
      box(upper,ink,s*.03,.042,.018,.208,.106,.317,false,s*.27)
      box(upper,light,s*.041,.076,.018,.21,.028,.314,true,s*.27)
      torso(navy,s*.238,.566,.115,.118,.282,.32,false,s*-.3)
      torso(light,s*.269,.685,.115,.106,.035,.337,true,s*-.3)
      torso(ice,s*.221,.27,.273,.069,.465,.17)
    }
    stripe(helmet,0,.01,-.245,.375,.034)
    head(steel,-.086,.008,-.273,.166,.165,.079,false,.785)
    stripe(helmet,-.086,.008,-.317,.086,.084,.785)
    head(glint,-.086,.008,-.343,.05,.05,.01,true)
    const tail=part(body)
    tail.position.set(.13,.536,.29)
    for(let j=0;j<7;j++){
      box(tail,j===6?light:edge,.061*j,-.086*j,.067*j,.165,.097,.081,j===6)
      box(tail,white,.061*j,-.086*j,.067*j+.034,.104,.09,.028)
    }
    return t=>tail.rotation.set(-.19+.13*Math.cos(t*2),.12*Math.sin(t*2.7),.12*Math.sin(t*2))
  }
  if(id==='berserker'){
    // Fired-clay oni mask, stepped horns and a pair of fluted heat sinks.
    head(white,0,.172,.009,.479,.144,.49)
    head(ink,0,.185,.002,.147,.175,.525)
    for(let j=0;j<4;j++)head(j===3?light:copper,0,.273-j*.022,-.165+j*.116,.089,.112,.124)
    head(white,0,-.114,-.244,.312,.138,.101)
    head(black,0,-.14,-.293,.283,.066,.042)
    for(let i=-2;i<=2;i++)head(bone,i*.047,-.125,-.319,.032,.046,.017)
    for(const {side:s,arm:{upper}} of limbs){
      head(white,s*.12,.079,-.236,.238,.078,.139,false,s*.276)
      stripe(helmet,s*.119,.014,-.251,.158,.044,s*.27)
      head(white,s*.192,-.087,-.214,.125,.139,.142,false,s*.21)
      head(bone,s*.121,-.127,-.308,.049,.12,.046,false,s*.2)
      head(copper,s*.26,.142,-.039,.125,.156,.167,false,-s*.55)
      head(bone,s*.333,.209,-.039,.087,.17,.104,false,-s*.37)
      head(bone,s*.354,.319,-.039,.054,.117,.063,false,s*.12)
      box(upper,ink,s*.018,.007,0,.314,.151,.351)
      box(upper,white,s*.021,.037,0,.327,.122,.367)
      for(let j=-1;j<=1;j++){
        box(upper,copper,s*.1,.125,.108*j,.067,.141,.064,false,-s*.42)
        box(upper,bone,s*.133,.185,.108*j,.045,.068,.041,false,-s*.42)
        torso(ink,s*.188,.368,.321+j*.079,.174,.47,.074)
        torso(light,s*.267,.373,.321+j*.079,.037,.34,.044,true)
      }
    }
    for(let i=-2;i<=2;i++){
      torso(hide,i*.082,.328+i*.059,-.261,.09,.195,.057,false,.5)
      torso(copper,i*.082,.328+i*.059,-.301,.056,.127,.035,false,.5)
    }
  }
  if(id==='medic'){
    head(white,0,.156,0,.502,.175,.499)
    head(white,0,.238,-.005,.354,.074,.369)
    head(ice,0,.095,-.252,.517,.049,.078)
    cross(helmet,0,.175,-.258,.048)
    head(white,0,-.119,-.237,.258,.141,.104)
    for(let i=-1;i<=1;i++)head(navy,i*.057,-.119,-.292,.028,.065,.016)
    torso(white,0,.349,-.228,.255,.229,.083)
    cross(body,0,.349,-.276,.065)
    torso(white,0,.332,.359,.384,.449,.1)
    cross(body,0,.332,.415,.088)
    for(const {side:s,arm:{upper}} of limbs){
      stripe(helmet,s*.108,.004,-.248,.146,.069)
      head(white,s*.199,-.081,-.143,.107,.166,.211)
      head(white,s*.264,-.007,.036,.067,.216,.212)
      head(steel,s*.297,-.004,.036,.03,.147,.134)
      head(light,s*.316,-.004,.036,.017,.07,.07,true)
      box(upper,white,s*.036,.018,0,.266,.175,.324)
      cross(upper,s*.036,.019,-.167,.047)
      torso(ink,s*.281,.372,.248,.14,.573,.149)
      torso(light,s*.281,.372,.248,.15,.365,.162,true)
      torso(white,s*.281,.618,.248,.167,.137,.181)
      torso(white,s*.281,.139,.248,.167,.164,.181)
      for(let j=0;j<3;j++)torso(steel,s*.281,.297+j*.072,.33,.083,.028,.029)
    }
    head(ink,-.248,.186,.057,.032,.321,.043)
    head(light,-.248,.344,.057,.059,.059,.064,true)
  }
  if(id==='engineer'){
    head(white,0,.166,.003,.521,.19,.477)
    head(ice,0,.229,-.007,.399,.139,.403)
    head(white,0,.092,-.069,.569,.055,.552)
    head(ink,0,.184,-.251,.167,.151,.087)
    head(light,0,.184,-.304,.113,.098,.037,true)
    head(glint,0,.184,-.324,.065,.054,.019,true)
    head(steel,0,-.138,-.239,.224,.102,.093)
    for(let i=-1;i<=1;i++)head(black,0,-.137+i*.028,-.286,.153,.016,.018)
    for(const {side:s,arm:{upper,lower}} of limbs){
      head(hide,s*.2,-.019,-.011,.092,.093,.49)
      head(copper,s*.115,-.019,-.244,.204,.166,.087)
      stripe(helmet,s*.115,-.019,-.296,.115,.082)
      head(white,s*.264,-.039,.022,.09,.211,.199)
      head(ink,s*.313,-.039,.022,.038,.131,.096)
      box(upper,white,s*.011,.016,0,.282,.165,.319)
      for(let j=-1;j<=1;j++)box(upper,ink,s*.011+j*.081,.016,-.163,.041,.148,.014,false,-.47)
      box(lower,hide,0,-.164,0,.209,.191,.204)
      box(lower,copper,0,-.155,0,.222,.056,.219)
      torso(hide,s*.15,.305,-.229,.091,.491,.072)
      torso(ice,s*.15,.293,-.269,.109,.081,.03)
      torso(white,s*.193,.334,.322,.16,.48,.187)
    }
    // Folded wrench on the pack. Its fork peeks out beyond the left shoulder.
    const wrench=part(body)
    wrench.position.set(.006,.252,.433)
    wrench.rotation.z=.544
    box(wrench,steel,0,.129,0,.091,.654,.07)
    box(wrench,edge,0,.213,.022,.043,.402,.043)
    box(wrench,edge,0,.505,0,.239,.093,.101)
    for(const s of [-1,1])box(wrench,edge,s*.092,.581,0,.061,.132,.105)
  }
  if(id==='assassin'){
    head(steel,0,.157,.021,.5,.195,.557)
    head(navy,0,.237,.023,.367,.107,.455)
    head(ink,0,.134,-.257,.458,.105,.077)
    head(ink,0,-.133,-.216,.36,.158,.130)
    for(const {side:s,arm:{upper}} of limbs){
      head(navy,s*.228,-.036,.016,.114,.356,.541)
      head(steel,s*.239,-.119,-.071,.102,.247,.421,false,-s*.238)
      head(steel,s*.116,.109,-.278,.26,.105,.054,false,s*.335)
      stripe(helmet,s*.105,.004,-.247,.111,.032,s*.239)
      box(upper,navy,s*.018,.029,.023,.255,.109,.315,false,-s*.166)
      // Scabbards cross at the spine, with wrapped handles and brass guards.
      const sword=part(body)
      sword.position.set(0,.348,.425+s*.049)
      sword.rotation.z=s*.824
      box(sword,ink,0,-.112,0,.097,1.125,.077)
      box(sword,ice,0,-.207,.035,.028,.927,.019)
      box(sword,copper,0,.451,0,.263,.045,.131)
      box(sword,ink,0,.625,0,.073,.342,.074)
      for(let j=0;j<4;j++)box(sword,ice,0,.5+j*.069,0,.081,.028,.081)
      box(sword,light,0,.807,0,.082,.043,.082,true)
    }
    for(let j=0;j<3;j++)torso(j===1?copper:ice,0,.501+j*.06,-.061,.533+j*.018,.078,.43,false,.134-j*.127)
    const scarf=part(body)
    scarf.position.set(.233,.568,.272)
    for(let j=0;j<6;j++)box(scarf,j===5?light:ice,.081*j,-.023*j*j,.053*j,.153,.199,.08,j===5)
    return t=>scarf.rotation.set(.16*Math.sin(t*2.4),.15*Math.cos(t*3),.15*Math.cos(t*2.4))
  }
  if(id==='rift'){
    // Orbital crystal crown and a luminous eye set in a faceless black mask.
    head(black,0,-.016,-.217,.46,.399,.079)
    head(white,0,.18,.015,.458,.095,.483)
    diamond(helmet,0,0,-.262,.225)
    diamond(body,0,.349,-.269,.208)
    diamond(body,0,.34,.381,.264)
    const crown=part(helmet)
    for(const {side:s,arm:{upper}} of limbs){
      head(copper,s*.213,-.009,-.241,.035,.397,.077)
      head(white,s*.239,-.041,-.045,.074,.421,.399)
      head(ice,s*.234,.159,-.104,.057,.33,.219,false,-s*.204)
      box(upper,steel,s*.052,.064,0,.321,.134,.353,false,s*.21)
      box(upper,copper,s*.048,.013,0,.331,.033,.365,false,s*.21)
      diamond(upper,s*.083,.079,-.191,.125)
      torso(steel,s*.204,.061,.173,.153,.64,.105,false,s*.22,.19)
      torso(ice,s*.236,-.215,.233,.158,.049,.116,false,s*.22)
      diamond(crown,s*.192,.325,-.026,.117,true)
    }
    diamond(crown,0,.398,-.107,.145,true)
    const fragments=part(body)
    for(const s of [-1,1]){
      diamond(fragments,s*.476,.711,.163,.136,true)
      diamond(fragments,s*.533,.506,.207,.079,true)
    }
    return t=>{
      crown.position.y=.028*Math.cos(t*3.1)
      fragments.position.y=.043*Math.sin(t*3.1)
      fragments.rotation.y=.337*Math.sin(t*1.95)
    }
  }
}
