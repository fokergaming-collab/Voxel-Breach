// The four gate piers and the pieces of street furniture use the very same
// footprints as movement, cover and radar. Their details all join the arena's
// static geometry batches. Crossings stay clear above the height of a jump.
const signs = [-1, 1]
const gold = 0xffc054, cedar = 0x684039, steel = 0x364355
const brass = 0xcc8541, stone = 0xe9c389, ink = 0x20243c

function circle({ local, rod }, x, y, z, r, thickness, color, sides = 12) {
  const at = i => local(x + r * Math.cos(i * 2 * Math.PI / sides),
    y + r * Math.sin(i * 2 * Math.PI / sides), z)
  for (let i = 0; i < sides; i++) rod(at(i), at(i+1), thickness, color)
}

function spiceCart({ solid, box, local, profile, rod, quad, glow, variant }) {
  solid(0,0,3.8,2.4,2.54)
  solid(0,0,3.8,1.14,2.87)
  const cloth = variant ? 0xb93440 : 0x138490, ivory = 0xffe6b1
  box(0,.84,0,3.54,1.04,2.13,cedar)
  for (let i=0;i<4;i++) box(0,.54+i*.21,0,3.62,.175,2.22,0xae6a3d)
  box(0,1.31,0,3.8,.17,2.37,stone)
  for (const s of signs) {
    for (const t of signs) {
      box(t*1.72,1.37,s*1.02,.16,2.25,.16,cedar)
      const z = s*1.16, x = t*1.12
      circle({ local, rod },x,.56,z,.49,.088,cedar)
      for (let k=0;k<4;k++) {
        const u=.47*Math.sin(k*Math.PI/4), v=.47*Math.cos(k*Math.PI/4)
        rod(local(x-u,.56-v,z),local(x+u,.56+v,z),.04,0xc3894e)
      }
      box(x,.56,z,.21,.21,.22,gold)
    }
    box(0,1.91,s*.04,3.48,1.16,1.26,cloth)
    box(0,2.14,s*.685,3.4,.08,.04,gold)
    for (let j=-2;j<=2;j++) {
      profile(local(j*.61,1.38,s*.91),[[0,.24],[.24,.29,cedar],[.3,.29,brass],
        [.48,.02,[0xff6042,0xf5b31f,0x9eca3a,0xe89a5c,0x9e3e3a][j+2]]],7)
    }
    for (let j=-4;j<=4;j++) {
      const x=j*.45, c=j%2 ? ivory : cloth
      quad(local(x-.225,2.87,0),local(x+.225,2.87,0),
        local(x+.225,2.38,s*1.36),local(x-.225,2.38,s*1.36),c)
      box(x,2.28,s*1.36,.45,.2,.04,c)
      box(x,2.14,s*1.36,.29,.097,.04,c)
    }
    box(s*1.75,2.12,0,.26,.41,.25,gold,true)
    glow(local(s*1.94,2.12,0),0xffbd4d,1.67)
  }
}

function serpent({ solid, box, local, profile, boulder, glow, variant }) {
  solid(0,-.37,3.06,.74,3.86)
  solid(0,-.27,2.46,.95,4.32)
  solid(0,.57,1.94,1.26,4.15)
  const jade = variant ? 0x0d8872 : 0x2f7667
  box(0,1.17,0,3.68,2.19,2.26,0x415945)
  box(0,.21,0,3.8,.42,2.4,0x586752)
  box(0,2.18,0,3.8,.23,2.4,jade)
  for (const s of signs) {
    box(s*1.44,1.21,0,.65,1.83,2.37,0x6a8555)
    box(s*1.44,1.32,0,.12,1.23,2.39,gold)
    box(0,1.23,s*1.14,1.98,1.28,.13,ink)
    for(let i=-1;i<=1;i++) {
      box(i*.49,1.09,s*1.22,.31,.25,.12,0x62ffd5,true)
      box(i*.49,1.33,s*1.22,.12,.43,.12,0x62ffd5,true)
    }
    for (let i=0;i<6;i++) boulder(local(s*(1+i*.142),2.3,.88*Math.cos(3*i)),.32,.27,.39,0x71a846)
  }
  // Stepped flared hood, emerald eyes and two pale fangs.
  for (let i=0;i<4;i++) {
    box(0,2.51+.38*i,-.37,1.68+.46*i,.42,.71,jade)
    box(0,2.41+.38*i,-.37,1.69+.46*i,.07,.74,brass)
  }
  box(0,4.14,-.27,2.46,.36,.95,jade)
  box(0,3.64,.45,1.74,1.02,1.18,0x427b5f)
  box(0,3.28,.82,1.94,.39,.98,jade)
  for (const s of signs) {
    box(s*.46,3.78,1.04,.45,.24,.13,0x68ffdb,true)
    glow(local(s*.46,3.77,1.18),0x38ffdf,1.54)
    profile(local(s*.58,2.54,1.02),[[0,0],[.59,.135,stone]],5)
  }
}

function furnace({ solid, box, local, rod, glow, profile, variant }) {
  solid(0,0,1.87,1.87,3.49)
  const steel = 0x43354b, heat = variant ? 0xff8238 : 0xffbc39
  box(0,1.11,0,3.76,2.22,2.32,steel)
  box(0,.22,0,3.8,.44,2.4,0x604854)
  box(0,2.19,0,3.8,.24,2.4,0x946156)
  for (const s of signs) {
    box(0,1.22,s*1.17,2.33,1.22,.1,ink)
    for (let j=-4;j<=4;j++) box(j*.24,1.22,s*1.23,.14,1.02-.1*Math.abs(j),.07,heat,true)
    glow(local(0,1.22,s*1.29),0xff5d24,4.62)
    for (const t of signs) {
      const pipe = s*1.53
      rod(local(pipe,.41,t*1.14),local(pipe,2.78,t*1.14),.14,brass)
      rod(local(pipe,2.78,t*1.14),local(pipe,2.78,0),.14,brass)
    }
    const height=s===1?2.16:1.55
    solid(s*1.38,0,.86,.86,2.31+height)
    profile(local(s*1.38,2.31,0),[[0,.4],[height-.45,.34,steel],[height-.26,.4,heat],
      [height,.43,steel],[height,.3,brass],[height-.24,.26,ink],[height-.24,0,heat]],8)
  }
  profile(local(0,2.31,0),[[0,.62],[.9,.9,steel],[.91,1,brass],
    [1.18,1,0x875352],[1.18,.92,brass],[1.14,0,heat]],10)
  glow(local(0,3.66,0),0xff742a,4.3)
}

function winch({ solid, box, local, rod, glow, variant }) {
  solid(0,0,2.86,1.75,2.98)
  for (const s of signs) solid(s*1.63,0,.54,2.21,2.79)
  const paint = variant ? 0xf3a133 : 0xe05b39
  box(0,.72,0,3.8,1.44,2.4,steel)
  box(0,.91,0,3.73,.46,2.42,paint)
  box(0,1.66,0,3.58,1.18,2.18,0x243546)
  rod(local(-1.88,2.1,0),local(1.88,2.1,0),.78,steel)
  for (let i=-6;i<=6;i++) rod(local(i*.17-.08,2.1,0),local(i*.17+.08,2.1,0),.88,stone)
  for (const s of signs) {
    rod(local(s*1.12,2.1,0),local(s*1.4,2.1,0),1.1,paint)
    box(s*1.64,1.62,0,.37,2.13,2.1,paint)
    box(s*1.64,2.72,0,.56,.14,2.21,steel)
    box(s*1.72,2.89,0,.19,.27,.19,0xffd661,true)
    glow(local(s*1.72,2.94,0),0xffb444,1.68)
    for (let i=-4;i<=4;i++) for (let j=-1;j<=1;j++) box(i*.39+j*.06,.91+j*.13,s*1.22,.19,.13,.06,steel)
  }
}

function snowcat({ solid, box, local, rod, glow, variant }) {
  solid(0,0,3.78,2.38,2.515)
  const paint = variant ? 0xcf3a32 : 0xe5802f
  box(0,.47,0,3.78,.87,2.38,ink)
  box(0,1.21,0,3.8,.66,2.4,paint)
  box(0,1.86,0,3.55,.86,2.21,0x304364)
  box(0,2.33,0,3.78,.2,2.38,paint)
  box(0,2.45,0,3.69,.13,2.28,0xe4f7ff)
  for (const s of signs) {
    for (let i=-2;i<=2;i++) {
      const p=i*.68
      rod(local(p,.47,s*1.19),local(p,.47,s*1.24),.32,steel)
      rod(local(p,.47,s*1.24),local(p,.47,s*1.29),.14,0x889ba8)
    }
    for (let i=-7;i<=7;i++) box(i*.24,.85,s*1.18,.16,.13,.24,steel)
    for (const t of signs) {
      box(s*1.7,1.88,t*1.03,.15,.98,.18,paint)
      box(s*1.89,1.21,t*.84,.11,.24,.41,0xfff1bc,true)
      glow(local(s*1.97,1.21,t*.84),0xffd277,1.58)
    }
    box(s*.71,1.88,0,.09,.75,2.24,paint)
    box(s*1.9,1.19,0,.1,.49,1.12,steel)
    for(let j=-2;j<=2;j++) box(s*1.96,1.19,.175*j,.06,.36,.087,ink)
    box(s*.79,2.6,.01,.28,.18,.24,0xffbb33,true)
  }
}

function shrineDrum({ solid, box, local, rod, glow, variant }) {
  solid(0,0,2.6,2.21,3.8)
  solid(0,0,1.8,2.21,4.3)
  for (const s of signs) solid(s*1.57,0,.31,2.35,3.2)
  const color = variant ? 0xcd4538 : 0x2a545d
  box(0,.91,0,3.75,1.78,2.37,cedar)
  box(0,1.67,0,3.8,.22,2.4,color)
  box(0,1.89,0,3.77,.16,2.41,gold)
  box(0,2.1,0,3.56,.42,2.12,cedar)
  rod(local(0,3,-.93),local(0,3,.93),1.27,color)
  for (const s of signs) {
    const z=s*.93
    rod(local(0,3,z),local(0,3,z+s*.14),1.3,ink)
    rod(local(0,3,z+s*.14),local(0,3,z+s*.18),1.13,0xffdda1)
    for(let i=0;i<16;i++) {
      const a=i*Math.PI/8
      box(Math.cos(a)*1.19,3+Math.sin(a)*1.19,s*1.08,.1,.1,.08,gold)
    }
    for(let i=0;i<3;i++) {
      const a=i*2*Math.PI/3, x=.42*Math.cos(a), y=3+.42*Math.sin(a)
      rod(local(x,y,s*1.11),local(x,y,s*1.14),.29,color)
    }
    for(let j=-4;j<=4;j++) box(j*.35,.87,s*1.19,.22,1.04,.08,color)
    box(s*1.57,1.6,0,.31,3.19,2.35,ink)
    box(s*1.57,3.26,0,.46,.39,.4,gold,true)
    glow(local(s*1.57,3.26,.24),0xff9626,1.98)
  }
}

function vending({ box, local, glow, variant }) {
  const neon = variant ? 0xff68da : 0x50f1ff
  box(0,1.15,0,3.78,2.3,2.35,0x27355a)
  box(0,2.11,0,3.8,.21,2.4,neon,true)
  box(0,.16,0,3.8,.32,2.4,ink)
  for (const s of signs) {
    const z=s*1.2
    for (const t of signs) {
      const x=t*.94
      box(x,1.4,z,1.53,.92,.07,ink)
      box(x,.67,z,1.53,.31,.09,ink)
      box(x+.56,.69,z+s*.05,.21,.14,.05,neon,true)
      for (let j=-2;j<=2;j++) for (let k=0;k<2;k++) {
        const color=[0xc4f3ff,neon,0xffbe53][(j+2+k)%3]
        box(x+j*.26,1.19+.41*k,z+s*.06,.165,.247,.043,color,true)
        box(x+j*.26,1.33+.41*k,z+s*.06,.09,.052,.043,0xc4f3ff)
      }
    }
    box(s*1.88,1.21,0,.09,1.52,1.67,ink)
    for(let j=-2;j<=2;j++) box(s*1.93,1.21+j*.2,0,.04,.12,1.25-.36*Math.abs(j),neon,true)
    glow(local(0,2.17,z+s*.08),neon,3.67)
  }
}

function jackal({ solid, box, local, quad, glow, variant }) {
  solid(0,0,2.22,1.87,2.93)
  solid(0,-.13,1.41,1.52,4.35)
  solid(0,.79,.69,.82,3.92)
  for (const s of signs) solid(s*.58,-.26,.42,.52,5.62)
  const color = variant ? 0x205261 : 0x29354a
  box(0,1.13,0,3.76,2.26,2.35,0xcc9553)
  box(0,.23,0,3.8,.46,2.4,color)
  box(0,2.08,0,3.8,.42,2.4,color)
  box(0,2.18,0,3.81,.1,2.42,gold)
  for (let i=-4;i<=4;i++) {
    box(.38*i,1.18,0,.27,1.14,2.38,i%2 ? color : gold)
    box(.38*i,1.18,0,.11,i%2 ? .34 : .62,2.39,i%2 ? gold : color)
  }
  box(0,2.59,0,2.22,.68,1.87,color)
  box(0,3.14,-.36,1.37,1.09,1.07,color)
  box(0,3.2,-.33,1.52,.25,1.24,gold)
  box(0,3.93,-.13,1.41,.84,1.49,color)
  box(0,3.69,.79,.69,.46,1.02,color)
  box(0,3.76,1.27,.63,.24,.24,ink)
  for(const s of signs) {
    const x=s*.48
    box(s*.83,2.42,.63,.46,.28,1.05,gold)
    box(x,4.03,.61,.29,.13,.07,0x4effe3,true)
    glow(local(x,4.02,.69),0x4effe3,1.15)
    const tip=local(x*1.67,5.62,-.54)
    for (const i of signs) for (const j of signs) {
      quad(local(x+i*.232,4.34,-.16+j*.36),local(x+j*.232,4.34,-.16-i*.36),
        tip,tip,i<0?gold:color)
    }
  }
}

function bloom({ solid, box, local, rod, boulder, quad, glow, variant }) {
  solid(0,0,1.77,1.77,4.37)
  for (const s of signs) solid(s*1.12,0,1.56,1.71,3.45)
  const petal = variant ? 0xd063b4 : 0x787ae1, heart = variant ? 0xffd494 : 0x7dffb1
  box(0,1.13,0,3.72,2.26,2.36,0x23475a)
  box(0,2.2,0,3.78,.21,2.4,0x247369)
  for (const s of signs) for (let j=-4;j<=4;j++) {
    const x=j*.39
    boulder(local(x,.37,s*1.02),.52,.61,.37,0x395079)
    rod(local(x,2.15,s*1.06),local(x*.74,.61,s*1.24),.098,0x286261)
    box(x*.74,.61,s*1.24,.12,.19,.12,heart,true)
  }
  for (let k=-1;k<=1;k++) {
    const x=k*1.12, y=k===0?3.6:2.68
    rod(local(0,2.04,0),local(x,y,0),.16,0x247369)
    boulder(local(x,y+.28,0),.41,.62,.44,heart)
    glow(local(x,y+.65,0),heart,2.71)
    for (let i=0;i<8;i++) {
      const a=i*Math.PI/4
      const pt=(r,v,t=0)=>local(x+r*Math.sin(a+t),y+v,r*Math.cos(a+t))
      const tip=pt(1.09,.77)
      quad(pt(0,-.17),pt(.64,.05,.41),tip,pt(.64,.05,-.41),i%2?petal:0x984891)
      box(x+1.09*Math.sin(a),tip.y,1.09*Math.cos(a),.088,.09,.088,heart,true)
    }
  }
}

function soulBlade({ solid, box, local, glow, variant }) {
  solid(0,0,2.98,.49,4.555)
  solid(0,0,.48,.32,5.795)
  const energy=variant ? 0xff60d1 : 0x996efa
  box(0,1.14,0,3.72,2.28,2.34,0x42364d)
  box(0,.24,0,3.8,.48,2.4,ink)
  for (let i=-3;i<=3;i++) {
    box(i*.52,1.21,0,.36,1.42,2.39,ink)
    box(i*.52,1.23,0,.086,.51+.24*(3-Math.abs(i)),2.41,energy,true)
  }
  box(0,2.13,0,3.8,.32,2.4,brass)
  box(0,2.17,0,3.82,.08,2.42,gold)
  box(0,3.32,0,.92,2.14,.36,0xada4c7)
  box(0,3.32,0,.68,2.14,.4,ink)
  box(0,3.32,0,.13,2.14,.43,energy,true)
  box(0,4.44,0,2.62,.23,.49,brass)
  for (const s of signs) {
    for(let k=0;k<3;k++) box(s*(.96+k*.21),4.3-.18*k,0,.34,.34,.52,gold)
    glow(local(0,4.43,s*.51),energy,3.36)
  }
  box(0,5.04,0,.24,1.15,.24,ink)
  box(0,5.65,0,.48,.29,.32,gold)
  box(0,4.44,0,.68,.67,.67,ink)
  box(0,4.44,0,.45,.45,.71,energy,true)
}

const props = {
  market: spiceCart, jungle: serpent, crater: furnace, harbor: winch, alpine: snowcat,
  sakura: shrineDrum, neon: vending, desert: jackal, fungus: bloom, void: soulBlade,
}

function crossing(p, tools) {
  const { local, box, rod, quad, glow, boulder, profile } = tools
  const accent = { desert: p.shutter, harbor: 0xf2a544, market: p.accent, alpine: 0xba3c34 }[p.theme] ?? p.accent
  const material = { sakura: p.accent, market: cedar, harbor: accent, jungle: cedar }[p.theme] ?? p.base
  const light = ['market','sakura','harbor','alpine','desert'].includes(p.theme) ? 0xffc054 : accent
  for (const s of signs) {
    const x = s*5.6
    // Terminate inside the cap, never flush with its upper face.
    box(x,1.46,0,3.2,2.92,3.2,p.walls[0])
    box(x,.33,0,3.3,.66,3.3,p.base)
    box(x,2.82,0,3.3,.6,3.3,accent)
    box(x,3.03,0,3.36,.1,3.36,p.trim)
    box(x,4.96,0,.87,3.72,.87,material)
    box(x,3.33,0,1.4,.42,1.4,p.base)
    for (const t of signs) {
      box(x+1.33*t,1.56,0,.27,2.98,3.28,p.base)
      box(x,1.56,t*1.6,1.15,1.6,.094,material)
      box(x,1.62,t*1.67,.59,.63,.094,light,true)
      for (const k of signs) box(x,1.62+k*.45,t*1.67,.9,.085,.11,p.trim)
      glow(local(x,1.62,t*1.79),light,2.47)
    }
    if (p.theme === 'jungle' || p.theme === 'fungus') {
      for (let k=0;k<9;k++) {
        const a = k*2.4
        boulder(local(x+Math.cos(a),3.12,Math.sin(a)),.85,.56,.67,
          p.theme==='jungle' ? 0x6a9c33 : 0x326468)
      }
    }
  }
  if (p.theme === 'market') {
    for (const s of signs) {
      box(5.6*s,6.78,0,.97,.4,4.1,p.trim)
      profile(local(5.6*s,6.98,0),[[0,.82],[.62,.76,accent],[1.16,0,gold]],8)
    }
    // Stripes follow the catenary between the two towers.
    const cloth=(i,v)=>local(i,5.84+i*i*.028,v)
    for (let i=-6;i<6;i++) {
      const color=i%2 ? 0xffedcd : 0xc24637
      quad(cloth(i,-1.96),cloth(i,1.96),cloth(i+1,1.96),cloth(i+1,-1.96),color)
      for (const k of signs) {
        const z=1.96*k, a=cloth(i,z), b=cloth(i+1,z)
        const tip=cloth(i+.5,z)
        tip.y-=.53
        quad(a,b,tip,tip,color)
        rod(a,b,.055,gold)
      }
    }
  } else if (p.theme === 'jungle' || p.theme === 'fungus') {
    const jungle=p.theme==='jungle'
    for(let i=-6;i<6;i++) {
      const y=5.61+(i+.5)**2*.029
      if (jungle) box(i+.5,y,0,.93,.21,2.79,cedar)
      for (const s of signs) {
        const z=s*1.27, end=j=>local(j,5.61+j*j*.029,z)
        rod(end(i),end(i+1),jungle?.09:.21,jungle?brass:0x1d515b)
        const length=.56+.72*Math.abs(Math.sin(i*1.2))
        if (jungle) {
          rod(end(i),local(i,end(i).y-length,z),.055,0x446623)
          boulder(local(i,end(i).y-length,z),.19,.47,.23,0x78ae39)
        } else {
          rod(end(i),local(i,end(i).y-length,z),.05,0x42ae99)
          const bulb=local(i,end(i).y-length,z)
          profile(bulb,[[-.38,0],[.09,.31,p.trim],[.22,.16,0x8c4eba],[.3,0,0x513b94]],6)
          glow(bulb,p.accent,1.9)
        }
      }
    }
  } else if (p.theme === 'crater') {
    for (const sign of signs) {
      const z=sign*.71
      rod(local(-6,6.02,z),local(6,6.02,z),.63,steel)
      for(let j=-5;j<=5;j++) {
        rod(local(j-.32,6.02,z),local(j+.32,6.02,z),.69,p.base)
        rod(local(j+.35,6.02,z),local(j+.42,6.02,z),.66,0xff842a)
      }
      box(0,6.02,sign*1.36,10.5,.12,.08,0xff7623,true)
      glow(local(0,6.03,sign*1.51),0xff8c39,4.2)
    }
  } else if (p.theme === 'harbor') {
    box(0,6.72,0,13.55,.65,1.46,accent)
    box(0,6.34,0,13.55,.16,1.5,steel)
    for (let i=-5;i<5;i++) {
      for(const s of signs) rod(local(i,7.05,s*.5),local(i+.5,7.94,s*.5),.09,accent)
      rod(local(i+.5,7.94,.5),local(i+1,7.05,.5),.09,accent)
    }
    box(0,7.94,0,10.54,.18,1.25,steel)
    box(1.65,6,0,2.16,.41,1.96,steel)
    for(const s of signs) rod(local(1.65+s*.73,5.83,0),local(1.65,4.85,0),.052,steel)
    box(1.65,4.87,0,.88,.45,.54,accent)
    circle(tools,1.65,4.49,0,.28,.086,steel,8)
  } else if (p.theme === 'alpine') {
    for (const s of signs) {
      rod(local(-5.6,6.54,s*.42),local(5.6,6.54,s*.42),.083,steel)
      box(-1.64,6.45,.42*s,.49,.39,.39,steel)
    }
    box(-1.64,5.99,0,.14,.82,.16,steel)
    box(-1.64,5.09,0,2.63,1.61,1.73,accent)
    box(-1.64,5.34,0,2.68,.78,1.76,0x32506c)
    box(-1.64,5.9,0,2.81,.16,1.88,p.trim)
    for (let k=-1;k<=1;k++) box(-1.64+k*1.25,5.34,0,.13,.86,1.8,p.trim)
  } else if (p.theme === 'sakura') {
    box(0,5.28,0,12.95,.42,.55,accent)
    box(0,6.62,0,14.61,.62,.92,accent)
    box(0,7,0,14.83,.24,1.06,p.shutter)
    box(0,5.82,0,1.08,1.52,.64,p.trim)
    for (const s of signs) {
      rod(local(0,7.12,0),local(7.85*s,7.56,0),.24,p.shutter)
      for (let j=0;j<3;j++) {
        const x=s*(2.03+j*1.26)
        profile(local(x,4.39,0),[[0,.12],[.1,.29,cedar],[.62,.29,light],[.7,.18,cedar]],8)
        glow(local(x,4.58,.33),0xff7022,2.29)
      }
    }
  } else if (p.theme === 'neon') {
    box(0,5.89,0,12.53,2.16,1.02,ink)
    for (const s of signs) {
      box(0,5.89+s*.93,0,12.57,.087,1.08,accent,true)
      for(let i=0;i<4;i++) for(let j=-2;j<=2;j++) {
        box(s*(1.55+i*1.25-Math.abs(j)*.25),5.89+j*.26,0,.48,.21,1.09,i%2?0xff67dc:accent,true)
      }
      glow(local(s*3.4,5.89,.71),0xff55df,4.23)
    }
  } else if (p.theme === 'desert') {
    box(0,5.83,0,12.72,1.82,1.62,accent)
    box(0,6.84,0,13.32,.37,1.96,gold)
    for (const s of signs) {
      rod(local(0,5.88,0),local(0,5.88,s*.93),.76,gold)
      for (let i=0;i<9;i++) box(s*(1.12+i*.54),6-.048*i,0,.47,1.15-i*.096,1.71,i%2?p.accent:gold)
      glow(local(0,5.88,s*1.11),gold,2.36)
    }
  } else if (p.theme === 'void') {
    circle(tools,0,7.61,0,2.3,.26,gold,16)
    circle(tools,0,7.61,0,1.94,.086,accent,16)
    for(const s of signs) {
      for(let i=0;i<5;i++) {
        box(s*(5.6-i*.74),6.36+i*.39,0,1.01,1.71-i*.2,.87,p.base)
        box(s*(5.6-i*.74),6.36+i*.39,0,.13,1.28-i*.2,.91,accent,true)
      }
    }
    profile(local(0,7.61,0),[[-1.64,0],[.26,.72,accent],[1.69,0,p.trim]],6)
    glow(local(0,7.61,.74),accent,5.4)
  }
}

export function dressDistrict(p, tools) {
  const { wall, mapDetails, obstacles } = tools
  for (const o of obstacles) {
    if (o.kind !== 'prop') continue
    const frame = wall(o.x,o.z,o.z < 0 ? Math.PI : 0)
    // Only the upper silhouettes need separate boxes. They sit on the
    // existing footprint, so the surrounding streets stay unobstructed.
    function solid(u,v,w,d,h) {
      const {x,z} = frame.local(u,0,v)
      tools.upperCover.push({x,z,w,d,h})
    }
    props[p.theme]({ ...tools, ...frame, solid, variant: o.x > 0 })
  }
  for (const {x,z} of mapDetails.gates) {
    // Keep the walkable ledge around each pier and the lane below the lintel.
    for (const sign of signs) {
      const center = z + sign*5.6
      tools.upperCover.push({x,z:center,w:1.4,d:1.4,h:3.54},
        {x,z:center,w:.87,d:.87,h:6.82})
    }
    crossing(p,{ ...tools, ...wall(x,z,-Math.sign(x)*Math.PI/2) })
  }
}
