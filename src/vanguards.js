// Each beat releases a group of projectiles at fixed yaw offsets. Ground
// markers are [right, forward, radius, type] in metres relative to the locked
// target. Sharing the simulation with ordinary units keeps saves deterministic.
function beat(speed,damage,...angles){return {speed,damage,angles}}
function volley(interval,...beats){return {interval,beats}}
function field(...zones){return {zones}}
function unit(kind,name,body,hp,xp,speed,range,shell,color,move,windup,attack) {
  return {kind,name,body,hp,xp,speed,range,shell,color,moves:[move],
    signature:{move,windup,...attack}}
}

export const vanguards=[
  [
    unit('carpet','Dywan pustyni','glider',47,23,3.83,10,0x972d62,0xffd555,'weave',.62,
      volley(.18,beat(11,6,-.19),beat(12,6,.19),beat(14,7,0))),
    unit('amphora','Amfora jadu','spirit',59,27,2.18,13,0x156c84,0xc3ff47,'spill',1.22,
      field([0,0,1.9,'venom'],[-2.65,1.4,1.15,'venom'],[2.65,1.4,1.15,'venom'])),
    unit('elephant','Słoń z brązu','walker',88,34,2.05,8,0xb64c24,0xffb22e,'tusks',.78,
      volley(.32,beat(9,6,-.25,.25),beat(15,10,0))),
    unit('hourglass','Klepsydra pustyni','spirit',62,28,2.71,12,0x166375,0xffcc48,'sandfall',.78,
      volley(.29,beat(7,6,-.33,0,.33),beat(11,7,-.16,.16),beat(17,8,0))),
  ],[
    unit('chameleon','Kameleon lian','crawler',51,24,3.64,9,0x58ab15,0xff509e,'tongue',.71,
      volley(.11,beat(12,6,0),beat(16,6,0),beat(22,8,0))),
    unit('toad','Ropucha trzęsawisk','crawler',77,30,2.44,11,0x195d51,0xffea34,'bog',1.18,
      field([0,0,1.8],[-1.8,-2,1.2],[1.8,-2,1.2],[0,2.9,1.35,'venom'])),
    unit('toucan','Tukan burzy','bird',52,26,3.92,12,0x19375e,0xff9119,'gust',.69,
      volley(.22,beat(12,7,-.44,-.22,0),beat(11,7,.11,.33,.55))),
    unit('monkey','Makak bambusowy','walker',67,30,3.53,10,0xa54a29,0xffde33,'stones',.73,
      volley(.16,beat(12,6,-.26),beat(12,6,.26),beat(14,7,-.13,.13),beat(15,7,0))),
  ],[
    unit('salamander','Salamandra','crawler',57,27,4.24,6,0xb01839,0xffc225,'cinders',.63,
      volley(.15,beat(9,5,0),beat(8,6,-.14,.14),beat(7,6,-.31,0,.31))),
    unit('bellows','Miech hutniczy','glider',69,28,2.71,12,0x983722,0xff650c,'backdraft',.73,
      volley(.31,beat(6,7,-.35,-.18,.18,.35),beat(18,9,-.08,0,.08))),
    unit('drill','Wiertło obsydianu','spirit',82,32,2.39,14,0x44385e,0xff6246,'bore',1.17,
      field([0,0,2],[1.8,-2,1.5],[-1.8,2,1.5],[3.6,-4,1.13])),
    unit('anvil','Kowadło magmy','glider',83,31,2.33,13,0x67425d,0xff831d,'forge',1.2,
      field([0,0,1.8],[-2.8,0,1.35],[2.8,0,1.35],[0,-2.8,1.25])),
  ],[
    unit('angler','Żabnica','bird',60,28,3.22,12,0x244388,0x65fff1,'lure',.72,
      volley(.49,beat(5,9,0),beat(16,7,-.24,0,.24))),
    unit('kraken','Kraken','spirit',76,32,2.54,10,0x843497,0xff72c5,'tentacles',1.28,
      field([0,0,1.65],[-3,0,1.6],[3,0,1.6],[-4.5,-2.5,1.4],[4.5,-2.5,1.4])),
    unit('anchor','Kotwica widmo','spirit',81,31,2.12,8,0x147986,0x89ffff,'undertow',1.16,
      field([0,0,1.7],[0,-3,1.6],[-2.6,1.65,1.45],[2.6,1.65,1.45])),
    unit('turtle','Żółw koralowy','crawler',87,32,2.17,9,0x087674,0x3cfff6,'reef',.81,
      volley(.26,beat(10,6,-.43,-.21,0,.21,.43),beat(13,8,-.1,.1))),
  ],[
    unit('yeti','Yeti','walker',89,34,3.05,8,0x678bcc,0x28ebff,'hailstones',.77,
      volley(.24,beat(14,7,-.15),beat(14,7,.15),beat(11,9,-.33,0,.33))),
    unit('narwhal','Narwal','glider',61,26,3.77,15,0x445fa6,0x62feff,'lance',.94,
      volley(.19,beat(19,10,0),beat(15,6,-.11,.11),beat(12,6,-.22,.22))),
    unit('harp','Harfa lodu','spirit',62,28,2.91,13,0x5c38b7,0x93faff,'arpeggio',.68,
      volley(.105,...[-.32,.32,-.16,.16,0,.16].map((a,i)=>beat(8+i,7,a)))),
    unit('penguin','Pingwin polarny','walker',61,27,3.34,11,0x193868,0x59dfff,'sleet',.71,
      volley(.23,beat(8,7,0),beat(12,6,-.32,.32),beat(16,6,-.16,0,.16))),
  ],[
    unit('umbrella','Parasol upiór','spirit',53,25,3.52,10,0xc12936,0xffbb33,'spokes',.66,
      volley(.31,beat(9,6,0,1.257,2.513,-2.513,-1.257),beat(12,7,-.33,-.11,.11,.33))),
    unit('daruma','Daruma','glider',84,33,2.14,9,0xc31c2f,0xffaa34,'fortune',1.2,
      field([0,0,2.4],[-3.4,0,1],[3.4,0,1],[0,3.4,1],[0,-3.4,1])),
    unit('koi','Karp koi','bird',55,27,4.01,12,0xe44815,0xffbd38,'current',.67,
      volley(.14,...[-.27,0,.27,.12,-.12].map(a=>beat(13,6,a,a+.48)))),
    unit('taiko','Bęben taiko','glider',72,29,2.82,13,0xbb192d,0xff98ae,'drumroll',.76,
      volley(.17,beat(13,6,-.19,0),beat(13,6,0,.19),beat(9,7,-.38,0,.38))),
  ],[
    unit('arcade','Automat retro','walker',74,29,2.62,13,0x7030cd,0x21fffd,'pixels',.74,
      volley(.25,beat(10,6,-.42,-.14,.14,.42),beat(14,7,-.28,0,.28),beat(10,6,-.14,.14))),
    unit('wheel','Monocykl','crawler',54,26,4.55,7,0x243579,0xff39c7,'slalom',.61,
      volley(.15,beat(13,6,0,.29),beat(13,6,-.29,0),beat(13,6,.29,.58))),
    unit('prism','Pryzmat','spirit',65,31,2.83,16,0x8531ec,0x33fafe,'refraction',.87,
      volley(.38,beat(18,9,0),beat(14,7,-.45,-.27,-.09,.09,.27,.45))),
    unit('cassette','Kaseta impulsowa','glider',53,26,3.79,14,0xcb1a89,0x28feff,'rewind',.72,
      volley(.13,...[-.28,-.14,0,.14,.28,.14,0].map(a=>beat(13,6,a)))),
  ],[
    unit('mummy','Mumia','walker',71,29,2.88,10,0xb78439,0x44ffcd,'bindings',1.21,
      field([0,0,1.65],[2.45,1.3,1.4],[-2.45,-1.3,1.4],[-2.45,1.3,1.4],[2.45,-1.3,1.4])),
    unit('sphinx','Sfinks','crawler',86,34,2.96,9,0xd78f19,0x11f7ff,'riddle',.77,
      volley(.3,beat(7,7,-.3,0,.3),beat(16,7,-.15,.15),beat(12,8,0))),
    unit('scales','Waga dusz','spirit',68,30,2.66,14,0x137a88,0xffdc4f,'judgement',1.25,
      field([0,0,1.8],[-3.7,0,2,'venom'],[3.7,0,2,'venom'])),
    unit('obelisk','Obelisk Nilu','spirit',79,33,2.21,15,0x135569,0xffdc55,'pyramid',1.21,
      field([0,0,1.7],[-2,-2.4,1.35],[2,-2.4,1.35],[0,2.8,1.4])),
  ],[
    unit('acorn','Żołędziak','crawler',49,24,4.12,8,0x8e4820,0xcaff35,'catapult',.65,
      volley(.17,beat(10,7,0),beat(8,6,-.31,-.15,.15,.31),beat(14,8,0))),
    unit('snail','Ślimak bagienny','crawler',90,35,1.91,12,0x7e36a4,0x95ff32,'slime',1.27,
      field([0,0,1.45,'venom'],[-1.4,-2.2,1.4,'venom'],[1.4,2.2,1.4,'venom'],[0,4.5,1.35,'venom'])),
    unit('moth','Ćma księżycowa','bird',50,27,4.28,11,0x493290,0x85ff91,'dust',.76,
      volley(.2,beat(7,6,-.56,-.28,0,.28,.56),beat(10,7,-.42,-.14,.14,.42),beat(13,7,0))),
    unit('flytrap','Muchołówka olbrzymia','walker',73,31,2.89,10,0x248746,0xc0ff38,'nectar',1.19,
      field([0,0,1.65,'venom'],[-2.5,-1,1.3],[2.5,-1,1.3],[0,-3.25,1.3])),
  ],[
    unit('book','Grymuar','glider',63,29,3.16,15,0x941677,0xff71dd,'runes',1.12,
      field([0,0,1.5],[0,-2.8,1.45],[2.6,1.4,1.6],[-2.6,1.4,1.6],[0,3.9,1.65])),
    unit('eye','Oko w kajdanach','spirit',66,32,3.08,16,0x6316ba,0xfe476b,'gaze',.93,
      volley(.17,beat(24,10,0),beat(10,7,-.36,.36),beat(10,7,-.18,.18),beat(10,7,0))),
    unit('gate','Brama rozpaczy','spirit',92,36,2.26,12,0x492569,0xcf74ff,'breach',1.31,
      {...field([0,0,1.9],[-3,1.7,1.8],[3,1.7,1.8]),...volley(.29,beat(10,7,-.17,.17),beat(15,8,0))}),
    unit('bat','Nietoperz otchłani','bird',58,29,4.12,12,0x692ab6,0xff386f,'echo',.75,
      volley(.24,beat(9,7,-.35,0,.35),beat(13,7,-.21,.21),beat(18,8,-.07,.07))),
  ]
]
