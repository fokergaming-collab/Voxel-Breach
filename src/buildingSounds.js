// Short surface responses layered under the existing alternating boot samples.
export const buildingSounds={
  citadel(tone,noise){
    noise(0,420,.74,90,1000,70)
    tone(86,365,.65,140,38,10)
    noise(89,122,.8,650,4100)
    return .19
  },
  maze(tone,noise){
    for(const at of [0,81,172]){
      noise(at,149,.8-at/300,300,3300,8)
      tone(at,136,.5-at/440,480,118,6)
    }
    return .14
  },
  colosseum(tone,noise){
    noise(0,630,.87,140,2150,162)
    noise(104,380,.31,850,4300,133)
    tone(126,364,.4,95,52,31)
    return .17
  },
  barricades(tone,noise){
    for(const at of [0,92]){
      noise(at,111,.8,340,3670)
      tone(at,196,.53,206,62,3)
      tone(at+5,84,.27,1324,610)
    }
    return .17
  },
  stairBoot(tone,noise){
    noise(0,51,.7,590,3400,2)
    tone(0,94,.6,262,182,2)
    tone(9,138,.19,724,637)
    noise(32,109,.38,120,1250,6)
    return .13
  },
  deckBoot(tone,noise){
    noise(0,111,.92,57,730,4)
    tone(1,176,.43,148,69,4)
    noise(19,63,.24,820,2490,2)
    return .15
  },
  hallBoot(tone,noise){
    for(const [at,gain] of [[12,.7],[47,.34],[86,.14]]){
      noise(at,143,gain,95,1360,5)
      tone(at,160,gain*.49,206,144,6)
    }
    return .16
  },
}
