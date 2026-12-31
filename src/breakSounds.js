// One cached mono sample per material and event. Distinct second impacts
// keep the rolling steel and the short, dry timber fracture easy to tell apart.
export const breakSounds={
  woodChip(tone,noise){
    noise(0,83,1.05,750,6400)
    tone(0,108,.41,371,109)
    tone(4,91,.18,604,370)
    noise(17,89,.63,190,1440)
    return .31
  },
  steelChip(tone,noise){
    noise(0,72,.72,1380,8130)
    tone(0,146,.47,294,178)
    tone(3,248,.26,1082,1027)
    tone(4,176,.19,1734,1671)
    noise(29,220,.31,1990,7610,26)
    return .36
  },
  crateSplit(tone,noise){
    noise(0,148,1.26,750,7910)
    tone(1,205,.57,242,65)
    noise(6,351,1.72,91,1290)
    for(const [i,t] of [15,39,66,125,249,312,481,590].entries()){
      const gain=.82**i
      noise(t,103,gain,870,6280)
      tone(t,117,.5*gain,438+73*(i%3),145+76*(i%2))
    }
    return .57
  },
  drumBlast(tone,noise){
    noise(0,151,1.37,830,7900)
    tone(0,182,.76,266,48)
    tone(11,668,.95,115,28,6)
    noise(6,983,2.4,48,1540,12)
    noise(46,1140,1.8,29,312,81)
    noise(73,718,.66,275,4280,36)
    for(const [i,t] of [44,124,310,526,608,824].entries()){
      tone(t,193,.2*.8**i,1164-i*115,952-i*135)
      noise(t,91,.52*.81**i,1290,6820)
    }
    return .78
  }
}
