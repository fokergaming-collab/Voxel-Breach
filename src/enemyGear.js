// Fixed silhouettes use the rig's vertex-colour batch and are hittable.
const gold=0xffac20, white=0xfff8ea, iron=0x293449, black=0x101524

// Each successive arena outfits its squad differently. Bake the pieces into
// the torso behind the weak point, using the local faction's metal and enamel.
// The vanguard trunk has a raised pivot, other torsos start at ground level.
export function arenaGear({body,aim,trim,shell,color,outfit},pivot){
  const edge=trim??white, y=aim-pivot
  const wide=body==='drone'||body==='bird'||body==='glider'
  const reach=wide?1.03:body==='beast'?.62:.77
  const parts=[[iron,0,y,-.43,reach*2,.124,.23]]
  for(const s of [-1,1]){
    const add=(paint,x,h,z,w,height,d,angle=0)=>parts.push(
      [paint,s*(reach+x),y+h,z,w,height,d,s*angle])
    switch(outfit){
      case 2: // twin beacons
        add(black,0,.24,-.43,.094,.59,.13)
        add(edge,0,.53,-.43,.24,.24,.22,.785)
        add(color,0,.53,-.30,.154,.154,.07,.785)
        break
      case 3: // swept blades
        for(let i=0;i<3;i++){
          add(i===0?edge:shell,i*.174,.08+i*.14,-.43,.216,.44-i*.075,.18,-.34)
        }
        break
      case 4: // hanging segmented guards
        for(let i=0;i<3;i++)add(i===1?color:edge,.033*i,-.165*i,-.36+.065*i,.4-i*.063,.142,.263,.14)
        break
      case 5: // support squad's shoulder shields
        add(black,.03,0,-.331,.558,.558,.254,.785)
        add(shell,.03,0,-.179,.483,.483,.1,.785)
        add(edge,.03,0,-.109,.319,.319,.087,.785)
        add(color,.03,0,-.048,.216,.216,.06,.785)
        break
      case 6: // forked antennae
        for(const t of [-1,1]){
          add(edge,.14*t,.31,-.43,.105,.76,.14,-t*.36)
          add(color,.26*t,.682,-.43,.154,.203,.166,-t*.36)
        }
        break
      case 7: // blocky side thrusters
        add(iron,.099,0,-.42,.346,.81,.441,-.28)
        add(shell,.147,.13,-.24,.39,.45,.2,-.28)
        add(edge,.046,-.24,-.24,.368,.099,.218,-.28)
        add(color,-.04,-.439,-.42,.21,.23,.26,-.28)
        break
      case 8: // paired crescent horns
        for(let i=0;i<5;i++){
          const a=i*.53
          add(i===4?color:edge,.34*Math.sin(a),.33*(1-Math.cos(a)),-.43,.213,.19,.21,a)
        }
        break
      case 9: // layered pauldrons
        for(let i=0;i<3;i++){
          add(i===1?edge:shell,.06+i*.095,.227-i*.19,-.32,.625-i*.1,.168,.34,-.24)
          add(color,.06+i*.095,.227-i*.19,-.138,.29-i*.054,.063,.03,-.24)
        }
        break
      case 10: // pointed crests of the boss's guard
        for(let i=0;i<3;i++){
          add(i===1?color:edge,.12+i*.103,.48-i*.26,-.431,.187,.89,.217,-.39-i*.38)
        }
        break
    }
  }
  return parts
}

export function fieldGear({kind,baseKind,body,shell,color:c,trim,elite,kit}) {
  const parts=[]
  const block=(...coords)=>parts.push(coords)
  const pair=(paint,x,y,z,w,h,d,tilt=0,rx=0,ry=0)=>{
    for (const s of [-1,1])block(paint,s*x,y,z,w,h,d,s*tilt,rx,s*ry)
  }
  const plumes=(x,y,n,angle)=>{
    for(let i=0;i<n;i++){
      const a=angle+i*.19, r=.4-i*.038
      pair(i%2?trim:shell,x+.18*i,y-.055*i,-.41,.2,r*2,.23,-a)
      pair(c,x+.18*i+r*Math.sin(a),y-.055*i+r*Math.cos(a),-.41,.12,.17,.17,-a)
    }
  }
  const tusks=(x,y,z)=>{
    pair(trim,x,y,z,.135,.2,.53,0,.33)
    pair(white,x,y+.04,z+.29,.11,.41,.13,-.13,.37)
  }
  const twinPods=(x,y)=>{
    pair(black,x,y,-.29,.43,.8,.55,-.16,-.25)
    pair(shell,x+.08,y+.37,-.17,.48,.24,.63,-.16,-.25)
    pair(c,x+.12,y+.51,-.13,.33,.09,.43,-.16,-.25)
  }
  const cap=(y,r)=>{
    block(trim,0,y-.18,-.21,.55,.49,.52)
    for(let i=0;i<3;i++){
      block(shell,0,y+i*.155,-.12,(2-i*.57)*r,.18,(1.5-i*.36)*r)
      pair(white,r*(.83-i*.27),y+.08+i*.155,r*(.53-i*.17)-.1,.14,.12,.16)
    }
    pair(c,r*.66,y-.13,-.11,.22,.11,.5)
  }
  if(elite){
    const top=body==='machine'?2.31:body==='beast'?1.91:1.75
    pair(gold,.73,top-.24,-.36,.19,.89,.23,-.27)
    pair(white,.87,top+.2,-.36,.15,.13,.22,-.27)
    pair(gold,.13,top,.22,.33,.13,.13,.42)
    // Serrated gold crest and a broad mantle, distinct from the specialist.
    for(let i=0;i<3;i++)pair(i===1?white:gold,.48+i*.21,top-.12-i*.18,-.43,.25,.72,.21,-.51-i*.27)
    block(gold,0,top+.13,-.32,.37,.37,.25,.785)
    block(c,0,top+.13,-.174,.202,.202,.089,.785)
  }
  if(kit){
    const y={machine:1.49,beast:1.21,crab:1.04,idol:.79,drone:.46}[body]
    const x=body==='drone'?.98:body==='idol'?.83:.68
    // Keep the centre line clear for headshots and the moving rig parts.
    pair(iron,x*.65,y,-.47,x,.18,.27)
    if(kit===1){
      for(let i=0;i<3;i++){
        const a=.27+i*.42
        pair(shell,x+.18*i,y+.43-i*.19,-.46,.219,.92-i*.096,.323,-a)
        pair(trim,x+.18*i+.43*Math.sin(a),y+.43-i*.19+.43*Math.cos(a),-.46,.149,.246,.221,-a)
        pair(c,x+.18*i,y+.43-i*.19,-.29,.073,.521-i*.069,.053,-a)
      }
    }else if(kit===2){
      pair(black,x+.119,y,-.151,.606,.893,.61,-.18)
      pair(shell,x+.134,y,.138,.509,.822,.179,-.18)
      pair(trim,x+.212,y+.389,.138,.592,.142,.239,-.18)
      for(let i=0;i<3;i++)pair(i===0?c:iron,x+.182-i*.033,y+.148-i*.188,.242,.321,.094,.084,-.18)
    }else if(kit===3){
      for(let i=0;i<5;i++){
        pair(i%2?shell:trim,x+i*.181,y+.103*i,-.575,.221,1.08-i*.114,.168,.298)
        pair(c,x+.143+i*.159,y-.454+i*.159,-.568,.194,.154,.172,.298)
      }
    }else{
      pair(iron,x+.17,y+.324,-.49,.082,1.521,.096,-.091)
      pair(trim,x+.26,y+1.092,-.493,.19,.19,.165,.785)
      pair(shell,x+.459,y+.582,-.483,.431,.877,.082,-.091)
      pair(c,x+.458,y+.65,-.422,.235,.234,.073,.785)
      pair(trim,x+.434,y+.269,-.411,.433,.08,.113,-.091)
    }
  }
  switch(baseKind??kind) {
    // Bazaar. Brasswork, desert veils and a curled stinger.
    case 'sentry':
      block(trim,0,2.22,0,.89,.16,.71)
      block(shell,0,2.34,0,.68,.11,.57)
      block(gold,0,2.245,.39,.2,.2,.09,.78)
      pair(shell,.39,1.98,-.19,.13,.55,.26,-.12)
      pair(gold,.39,1.73,-.19,.14,.14,.28,-.12)
      break
    case 'drone':
      pair(trim,.28,.97,-.24,.15,.46,.27,-.53)
      pair(gold,.4,1.19,-.24,.14,.11,.22,-.53)
      pair(shell,.68,.3,-.03,.59,.15,.2,.57)
      break
    case 'beast':
      pair(trim,.43,1.79,.27,.25,.42,.26,-.37)
      pair(black,.51,2,.27,.17,.19,.15,-.37)
      pair(gold,.41,1.12,.54,.11,.31,.16)
      break
    case 'mortar':
      twinPods(.7,1.78)
      pair(gold,.7,1.8,.025,.14,.14,.075,.78)
      break
    case 'scorpion':
      for(let i=0;i<7;i++){
        const a=i*.49-.91
        block(i%2?shell:iron,0,1.61+.62*Math.sin(a),-.34-.63*Math.cos(a),.24,.34,.25,0,a)
      }
      block(c,0,2.08,.14,.17,.24,.39,0,.53)
      block(white,0,1.91,.36,.11,.17,.19,0,.68)
      tusks(.44,1,.61)
      break

    // Jungle. A hooded cobra, winged hornet and jade-tipped growths.
    case 'viper':
      pair(shell,.51,1.97,-.3,.47,.86,.27,-.32)
      pair(trim,.55,2.16,-.13,.21,.33,.08,-.32)
      pair(c,.55,2.16,-.08,.11,.17,.05,-.32)
      pair(white,.19,1.73,.34,.08,.23,.09,.21)
      break
    case 'hornet':
      pair(trim,.53,.98,-.33,.24,.82,.16,-.73,-.45)
      pair(black,.19,1.02,.16,.067,.41,.09,-.29)
      pair(c,.26,1.25,.16,.09,.14,.09,-.29)
      block(c,0,-.07,0,.15,.38,.16,0,-.21)
      break
    case 'panther':
      plumes(.3,1.52,3,.54)
      for(let i=0;i<3;i++)pair(c,.51,1.14+i*.14,.32,.24,.067,.14,-.27)
      break
    case 'rhino':
      pair(trim,.56,1.35,.24,.44,.54,.6,-.27)
      pair(c,.53,1.35,.81,.19,.19,.94,0,.32)
      pair(white,.53,1.18,1.32,.13,.13,.24,0,.32)
      block(white,0,1.66,.83,.14,.55,.16,0,.32)
      break
    case 'orchid':
      for(const dir of [-1,1]){
        pair(shell,.47,.8+dir*.48,.18,.32,.95,.18,-dir*.78)
        pair(trim,.73,.8+dir*.73,.24,.19,.32,.14,-dir*.78)
      }
      break

    // Foundry. Smokestacks and bands of exposed molten ore.
    case 'kiln':
      pair(iron,.46,1.95,-.38,.29,1.04,.32,-.11)
      pair(c,.51,2.43,-.38,.35,.21,.36,-.11)
      for(let i=0;i<3;i++)pair(c,.2,1.25+i*.12,.43,.17,.06,.12)
      break
    case 'ember':
      for(let i=0;i<3;i++)pair(i===1?c:shell,.12+i*.24,1.56-i*.24,-.26,.22,.91,.26,-.2-i*.38)
      break
    case 'hound':
      pair(iron,.59,1.33,.1,.39,.42,.56,-.27)
      for(let i=0;i<3;i++)pair(c,.62,1.21+i*.13,.39,.28,.067,.08,-.23)
      plumes(.23,1.64,2,.33)
      break
    case 'sniper':
      pair(shell,.39,1.89,-.39,.14,.92,.19,-.18)
      pair(c,.49,2.39,-.39,.08,.28,.1,-.18)
      block(iron,0,2.14,.36,.94,.13,.29)
      break
    case 'basalt':
      pair(iron,.36,1.59,-.06,.36,.43,.41,-.22)
      pair(c,.41,1.77,-.06,.38,.08,.44,-.22)
      pair(black,.44,1.89,-.06,.33,.19,.4,-.22)
      break

    // Harbour. Portholes, fins and coils of rope.
    case 'diver':
      block(black,0,2.2,0,.81,.22,.79)
      block(trim,0,2.27,0,.85,.09,.82)
      pair(shell,.46,1.65,-.31,.24,.83,.39)
      pair(trim,.46,1.87,-.31,.26,.12,.41)
      pair(gold,.39,1.9,.13,.18,.25,.28)
      break
    case 'manta':
      for(let i=0;i<4;i++)pair(i%2?shell:trim,.46+i*.24,.34-i*.07,-.24-i*.14,.31,.16,.86-i*.16,-.25)
      pair(c,.43,.39,.36,.13,.14,.53)
      break
    case 'pincer':
      pair(shell,.28,1.64,.18,.09,.38,.13,-.19)
      pair(black,.32,1.83,.18,.22,.19,.2)
      pair(c,.32,1.83,.29,.12,.1,.06)
      tusks(.54,.94,.96)
      break
    case 'tide':
      plumes(.43,1.29,4,.46)
      for(let i=0;i<3;i++)pair(trim,.62,1+i*.11,.14,.16,.07,.61,.27)
      break
    case 'harpoon':
      pair(iron,.68,1.98,-.28,.11,1.2,.11,-.34)
      pair(trim,.91,2.58,-.28,.16,.28,.16,-.34)
      pair(c,.94,2.77,-.28,.09,.16,.09,-.34)
      break

    // Glacier. Branching snowflakes, fur and broken crystal edges.
    case 'rime':
      block(trim,0,1.68,.17,1.1,.2,.59)
      pair(shell,.45,1.5,.4,.21,.64,.14,-.23)
      plumes(.32,1.91,2,.3)
      break
    case 'flake':
      for(let i=0;i<6;i++) {
        const a=i*Math.PI/3
        block(trim,Math.sin(a)*.67,.8+Math.cos(a)*.67,.2,.11,.97,.15,-a)
        block(c,Math.sin(a),.8+Math.cos(a),.2,.25,.24,.19,.78-a)
      }
      break
    case 'lynx':
      pair(trim,.52,1.29,.17,.33,.39,.68,-.39)
      pair(c,.41,1.82,.29,.16,.48,.17,-.35)
      pair(white,.49,2.08,.29,.11,.16,.13,-.35)
      break
    case 'tusk':
      tusks(.46,1.26,.91)
      plumes(.28,1.68,4,.17)
      break
    case 'hail':
      pair(shell,.61,.21,.31,.39,.34,.42)
      pair(trim,.61,-.12,.31,.18,.45,.21,0,-.2)
      pair(c,.61,-.36,.37,.11,.18,.13,0,-.2)
      break

    // Sakura. Wide hats, paper lantern ribs and folded blades.
    case 'ashigaru':
      for(let i=0;i<3;i++)block(i===0?black:shell,0,2.17+i*.12,.05,1.42-.41*i,.14,1.1-.29*i)
      pair(gold,.37,1.91,-.17,.09,.56,.11)
      break
    case 'lantern':
      for(const dir of [-1,1]){
        block(black,0,.8+dir*.63,0,.89,.17,.72)
        block(gold,0,.8+dir*.73,0,.71,.09,.53)
        pair(trim,.51,.8+dir*.25,.26,.12,.55,.13,-dir*.19)
      }
      block(shell,0,-.16,0,.23,.36,.15)
      break
    case 'fox':
      pair(trim,.41,1.76,.29,.2,.63,.24,-.42)
      pair(shell,.42,1.79,.43,.11,.35,.07,-.42)
      plumes(.31,1.19,4,.72)
      break
    case 'oni':
      pair(gold,.39,2.28,.04,.16,.67,.19,-.5)
      pair(white,.57,2.64,.04,.11,.21,.13,-.27)
      for(let i=0;i<3;i++)pair(i%2?shell:iron,.72,1.7-i*.16,.17,.54,.12,.58,-.21)
      break
    case 'shuriken':
      pair(trim,.63,.58,-.41,.15,1.84,.15,-.92)
      pair(c,.63,.58,-.41,.15,1.84,.15,.92)
      break

    // Neon. Open circuit traces, radio masts and floating pixels.
    case 'proxy':
      pair(black,.58,1.38,-.14,.28,.65,.41,-.25)
      pair(c,.58,1.38,.079,.11,.53,.05,-.25)
      pair(c,.66,1.62,-.13,.16,.12,.49,-.25)
      break
    case 'pixel':
      for(let i=0;i<3;i++)pair(i%2?trim:c,.39+i*.28,1.18-.19*(i%2),-.19,.18,.18,.18,.78)
      break
    case 'razor':
      pair(black,.65,1.38,-.13,.29,1.21,.24,-.58,-.41)
      pair(c,.65,1.38,.014,.15,1.22,.07,-.58,-.41)
      break
    case 'relay':
      for(let i=0;i<3;i++){
        pair(black,.46+i*.17,1.98,-.28,.14,1.39-i*.31,.22)
        pair(c,.46+i*.17,2.67-i*.155,-.28,.14,.13,.22)
      }
      break
    case 'glitch':
      for(let i=0;i<5;i++)pair(i%2?c:shell,1-.16*(i%2),.12+i*.34,.17,.27,.23,.2,i*.45)
      break

    // Necropolis. Falcon wings, jackal ears and gold headcloths.
    case 'guard':
      pair(shell,.44,1.99,-.13,.26,.87,.41,.18)
      for(let i=0;i<4;i++)pair(gold,.5-i*.042,1.66+i*.21,.09,.26,.07,.09,.18)
      block(gold,0,2.31,.19,.15,.36,.12,0,.26)
      break
    case 'ibis':
      plumes(.39,.92,5,.9)
      block(trim,0,.22,.57,.17,.16,.55,0,.31)
      break
    case 'jackal':
      pair(black,.36,1.85,.29,.22,.82,.25,-.13)
      pair(gold,.36,1.85,.43,.09,.64,.07,-.13)
      pair(gold,.57,1.29,.12,.34,.13,.73,-.24)
      break
    case 'sun':
      plumes(.67,.87,5,1.29)
      block(gold,0,1.46,.11,.46,.46,.25,.78)
      break
    case 'scarab':
      pair(shell,.38,1.52,-.24,.61,.22,1.01,-.56)
      pair(gold,.43,1.59,-.24,.37,.1,1.06,-.56)
      tusks(.42,1.12,.61)
      break

    // Giants' forest. Fungi, firefly wings and hooked thorns.
    case 'cap':
      cap(1.63,.93)
      break
    case 'pollen':
      pair(trim,.58,.96,-.49,.33,1.04,.16,-.89,-.26)
      pair(c,.53,.09,-.12,.32,.46,.31,-.27)
      break
    case 'briar':
      tusks(.41,1.18,.81)
      for(let i=0;i<4;i++)pair(i%2?c:trim,.27+i*.15,1.85-i*.13,-.17,.11,.46,.14,-.42-i*.23)
      break
    case 'mycelium':
      cap(2.32,1.07)
      pair(c,.76,1.93,-.33,.27,.29,.22,.78)
      break
    case 'puffball':
      cap(1.52,.88)
      for(let i=0;i<3;i++)pair(i%2?c:trim,.42+i*.18,.31-i*.13,.12,.22,.21,.19,i*.5)
      break

    // Abyss. Hollow horns, a shadow cloak and backward-curving scythes.
    case 'archon':
      pair(shell,.49,2.12,-.17,.19,.74,.29,-.48)
      pair(c,.6,2.52,-.17,.13,.37,.19,.26)
      pair(trim,.76,1.53,.1,.22,.67,.56,-.61)
      break
    case 'wraith':
      for(let i=0;i<4;i++)pair(i%2?shell:black,.44+i*.1,.42-.09*i,-.13,.2,1.41-.19*i,.23,.27)
      pair(c,.75,.22,.08,.08,1.32,.06,.27)
      break
    case 'reaper':
      pair(shell,.82,1.69,-.39,.14,1.38,.21,-.51)
      pair(c,.83,2.37,-.39,.86,.14,.18,.29)
      pair(white,.44,2.56,-.39,.28,.09,.11,.61)
      break
    case 'herald':
      plumes(.48,1.48,4,.15)
      pair(black,.61,1.33,.12,.32,.72,.44,-.28)
      pair(c,.61,1.33,.35,.14,.58,.07,-.28)
      break
    case 'gargoyle':
      for(let i=0;i<5;i++)pair(i%2?black:shell,.53+i*.18,.53+i*.12,-.46,.22,1.17-.15*i,.22,-.33)
      pair(c,.41,.97,.19,.11,.55,.16,-.51)
      break
  }
  return parts
}
