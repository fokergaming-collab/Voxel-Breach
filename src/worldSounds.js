// Short, cached effects for the arena mechanisms. The same distant warning
// precedes every trap that can hurt a player.
export const worldSounds={
  worldPrime(tone,noise){
    for(const t of [0,190]){
      tone(t,128,.48,615,396,4)
      noise(t,70,.36,970,2800)
    }
    return .31
  },
  worldSilk(tone,noise){
    noise(0,510,1,230,2400,54)
    noise(25,650,.55,2100,6300,91)
    tone(6,270,.33,176,43)
    for(let i=0;i<6;i++)tone(32+21*i,154,.09,1513+i*293,1470+i*293)
    return .42
  },
  worldBloom(tone,noise){
    noise(0,890,.77,1360,4310,62)
    for(let i=0;i<9;i++){
      const pitch=174+(i*79)%245
      tone(i*65,98,.37,pitch,pitch*2.7,14)
    }
    return .35
  },
  worldLava(tone,noise){
    tone(0,380,.72,155,34)
    noise(0,970,1,38,690,36)
    noise(20,760,.68,510,4890,94)
    for(let i=0;i<8;i++)noise(i*67,58,.38,1200,6300)
    return .54
  },
  worldTide(tone,noise){
    noise(0,1440,.83,107,1480,280)
    noise(126,1070,.62,890,3800,345)
    for(let i=0;i<15;i++)tone(i*68,130,.12,320+i*27,880+i*55,47)
    return .37
  },
  worldSkate(tone,noise){
    noise(0,610,1,1830,7100,35)
    tone(8,295,.14,1963,1355,6)
    for(let i=0;i<6;i++)noise(i*58,42,.49,700,3900)
    return .3
  },
  worldGong(tone,noise){
    noise(0,115,.45,210,2700)
    for(const [f,a] of [[152,.57],[229,.31],[314,.22],[318,.21],[532,.13],[748,.09],[1173,.05]])
      tone(0,1800-f,a,f*.94,f,13)
    return .49
  },
  worldNeon(tone,noise){
    tone(0,174,.54,1870,85)
    noise(0,285,.58,570,5900,101)
    tone(112,302,.48,89,1450,42)
    tone(122,262,.26,184,2850,42)
    return .4
  },
  worldSpikes(tone,noise){
    noise(0,175,1,710,6550)
    tone(0,150,.54,390,63)
    for(let i=0;i<5;i++)tone(i*19,290,.14,2250-i*225,2030-i*225)
    noise(330,120,.72,210,1900)
    return .46
  },
  worldBounce(tone,noise){
    noise(0,185,.46,174,1280)
    tone(0,251,.58,116,542,11)
    tone(58,284,.29,256,1200,16)
    tone(212,197,.16,1920,1820)
    return .37
  },
  worldVoid(tone,noise){
    noise(0,1290,.54,290,2740,390)
    for(const f of [63,78,219,225])tone(0,1280,.27,f,f*3,107)
    return .38
  }
}
