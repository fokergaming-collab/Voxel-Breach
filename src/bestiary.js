// Each chapter has three frontline units, two specialists and a guardian.
// Captains have a separate key, helmet and attack rotation.
const foot = {hp:72, xp:28, speed:2.25, range:8}
const scout = {hp:46, xp:22, speed:3.45, range:10}
const hunter = {hp:56, xp:24, speed:4.15, range:1.45}
const artillery = {hp:75, xp:32, speed:2, range:14}
const charger = {hp:68, xp:30, speed:3.7, range:1.45}
const marksman = {hp:58, xp:32, speed:2.9, range:17}
const spirit = {hp:65, xp:28, speed:2.65, range:11}
const bird = {hp:54, xp:26, speed:3.85, range:12}

function unit(kind,name,body,stats,shell,color,...moves) {
  return {kind,name,body,...stats,shell,color,moves}
}

function chapter(trim,name,hint,moves,...units) {
  for (const u of units) u.trim=trim
  const captain={
    ...units[3],kind:'captain-'+units[3].kind,baseKind:units[3].kind,
    name,hint,moves,elite:true,hp:700,xp:65,scale:1.5,color:0xffbd36,
    // At low health, weave the local guardian's opening move into the
    // rotation. Keep the elite's signature attack as the anchor.
    counter:units[5].moves[0]===moves[0]?units[5].moves[1]:units[5].moves[0],
  }
  return {front:units.slice(0,3),special:units.slice(3,5),guardian:units[5],captain}
}

export const factions = [
  chapter(0xffda8b,'Wezyr artylerii','Wybiegnij z czerwonego kręgu',['mortar','barrage'],
    unit('sentry','Strażnik bazaru','machine',foot,0xcc3120,0xff9f23,'shot','shot','fan'),
    unit('drone','Mosiężny sokół','drone',scout,0xf66018,0xffcf38,'shot'),
    unit('beast','Pustynny ryś','beast',hunter,0xa21f45,0xff4a48,'slash'),
    unit('mortar','Bombardier','machine',artillery,0xe5870c,0xffec4e,'mortar'),
    unit('scorpion','Skorpion wydm','crab',charger,0x781750,0xff6470,'dash'),
    unit('djinn','Dżinn lampy','spirit',{...spirit,hp:54},0x1848a1,0x1afddd,'sweep','shot')),

  chapter(0xd6f78b,'Biały nosorożec','Uskocz w bok przed szarżą',['dash','fan'],
    unit('viper','Kobra nefrytu','machine',foot,0x009d72,0xffdf31,'twins','shot'),
    unit('hornet','Jadowity szerszeń','drone',scout,0xe99805,0xd3ff1e,'needle','shot'),
    unit('panther','Pantera lian','beast',hunter,0x008152,0x97ff41,'slash'),
    unit('rhino','Taran z gąszczu','beast',charger,0x0b6d59,0x99ff71,'dash'),
    unit('orchid','Trująca orchidea','idol',artillery,0xde3268,0xacff29,'acid','twins'),
    unit('mantis','Bambusowa modliszka','walker',charger,0x299648,0xebfc37,'dash','hedge')),

  chapter(0xb7928d,'Oko kaldery','Zejdź z linii strzału',['laser','burst'],
    unit('kiln','Odlewnik','machine',foot,0xa53614,0xff9517,'fan','shot'),
    unit('ember','Iskra krateru','idol',scout,0xe6530b,0xffcd28,'bolt','shot'),
    unit('hound','Ogar żużla','beast',hunter,0x733035,0xff6821,'slash'),
    unit('sniper','Strzelec lawowy','machine',marksman,0x762619,0xff9a22,'laser'),
    unit('basalt','Bazaltowy krab','crab',artillery,0xa4351d,0xffac20,'fissure','fan'),
    unit('phoenix','Feniks kaldery','bird',bird,0xe7390c,0xffdc27,'hedge','burst')),

  chapter(0xd4e7ef,'Kapitan przypływu','Przeskocz falę i omijaj harpuny',['ripple','laser','fan'],
    unit('diver','Nurek głębin','machine',foot,0xc55a15,0x3cfff8,'needle','shot'),
    unit('manta','Płaszczka mgieł','drone',scout,0x3959b9,0x67fffa,'fan','twins'),
    unit('pincer','Szczypce rafy','crab',hunter,0xd03820,0xffaa29,'slash'),
    unit('tide','Strażnik przypływu','crab',{...artillery,range:8},0x136192,0x52eeff,'ripple','twins'),
    unit('harpoon','Harpunnik','machine',marksman,0x20738e,0xffdc59,'laser','needle'),
    unit('jelly','Meduza latarniowa','spirit',spirit,0x6439bb,0x43faff,'pulse','needle')),

  chapter(0xeeffff,'Książę szronu','Uskocz przed szarżą i odłamkami',['dash','shards','ripple'],
    unit('rime','Piechur szronu','machine',foot,0x315595,0x25d1fe,'twins','shards'),
    unit('flake','Śnieżny wir','idol',scout,0x7653dc,0x4fefff,'shards','shot'),
    unit('lynx','Ryś polarny','beast',hunter,0x428bc6,0x86fdff,'slash'),
    unit('tusk','Lodowy kieł','beast',charger,0x285583,0x67e6ff,'dash'),
    unit('hail','Burza gradowa','drone',artillery,0x525ac5,0x55f5ff,'fissure','shards'),
    unit('owl','Sowa zamieci','bird',bird,0x356ac3,0x55f5ff,'sweep','shards')),

  chapter(0xffd0db,'Mistrz płatków','Uskocz przed szarżą i serią ostrzy',['dash','burst','laser'],
    unit('ashigaru','Gwardzista sakury','machine',foot,0xae2341,0xffb746,'needle','fan'),
    unit('lantern','Błędny lampion','idol',scout,0xc53169,0xff728e,'twins','shards'),
    unit('fox','Lis herbaciarni','beast',hunter,0xeb6048,0xffac3a,'slash'),
    unit('oni','Demon bramy','machine',charger,0x9d1c30,0xff4c80,'dash'),
    unit('shuriken','Latające ostrze','drone',marksman,0x79309e,0xff78d3,'vortex','laser'),
    unit('dancer','Tancerka wachlarzy','spirit',spirit,0xc81656,0xff9dc4,'sweep','twins')),

  chapter(0x99c3ef,'Proxy-9','Wybiegnij z linii lasera i rozpadliny',['laser','fissure','burst'],
    unit('proxy','Korpus taktyczny','crab',foot,0x6424bd,0x2afff3,'needle','twins'),
    unit('pixel','Piksel','drone',scout,0xe81b91,0x42ebff,'twins','needle'),
    unit('razor','Brzytwa','beast',hunter,0x2939a6,0xe93bff,'slash'),
    unit('relay','Przekaźnik','machine',marksman,0x454985,0x36ffe6,'laser','needle'),
    unit('glitch','Zakłócenie','idol',artillery,0x9014ad,0xff4de7,'fissure','vortex'),
    unit('splitter','Rozszczepiacz','spirit',marksman,0xc613ac,0x1afcff,'pinch','laser')),

  chapter(0xf6c759,'Arcykapłan słońca','Przeskakuj fale słoneczne',['ripple','vortex','rain'],
    unit('guard','Strażnik grobowca','machine',foot,0x147889,0xffd544,'shards','bolt'),
    unit('ibis','Ibis świtu','drone',scout,0xb27519,0xffef5b,'needle','fan'),
    unit('jackal','Szakal nekropolii','beast',hunter,0x16465b,0xffc326,'slash'),
    unit('sun','Kapłan słońca','idol',{...artillery,range:8},0xc77a11,0xffcc34,'ripple','vortex'),
    unit('scarab','Złoty skarabeusz','crab',charger,0x0f807d,0xffc823,'dash','shards'),
    unit('cobra','Kobra zaćmienia','spirit',spirit,0x104174,0xffb016,'pinch','acid')),

  chapter(0xffddaa,'Matka grzybni','Unikaj jadu i serii zarodników',['venom','burst','fissure'],
    unit('cap','Muchomor','crab',foot,0xbd2144,0xff912e,'fan','needle'),
    unit('pollen','Świetlik','drone',scout,0x0a8565,0xcdff46,'needle','shards'),
    unit('briar','Ciernisty dzik','beast',hunter,0x973873,0x8dff45,'slash'),
    unit('mycelium','Grzybnia','machine',artillery,0x6a2a82,0x90ff3a,'acid','shards'),
    unit('puffball','Purchawka','idol',artillery,0x197962,0x9aff5c,'vortex','acid'),
    unit('root','Strażnik korzeni','walker',{...artillery,range:8},0x744330,0xb0fe38,'hedge','ripple')),

  chapter(0xb689ff,'Herold otchłani','Omiń rozpadlinę i uskocz przed wiązką',['fissure','laser','storm'],
    unit('archon','Archont','machine',foot,0x672cbe,0xff5d8a,'shards','needle','bolt'),
    unit('wraith','Widmo','idol',scout,0x4541c8,0x26ffff,'twins','vortex'),
    unit('reaper','Żniwiarz','beast',hunter,0x6e2680,0xff475f,'slash'),
    unit('herald','Zwiastun','crab',artillery,0x452a89,0xe276ff,'fissure','laser'),
    unit('gargoyle','Gargulec','drone',marksman,0x901396,0xf558ff,'laser','burst'),
    unit('bell','Dzwonnik pustki','spirit',spirit,0x4c217f,0xff478f,'pulse','pinch','vortex')),
]

// Each arena can send up to five of a frontline species across its waves,
// four of the first specialist and two of the second. Give each a distinct
// physical loadout without changing the encounter's combat or XP budget.
const kits=['Groty','Pancerz','Skrzydła','Proporce']
export const loadouts=new Map()
for(const {front,special} of factions){
  for(const [i,base] of [...front,...special].entries()){
    const variants=kits.slice(0,[4,4,4,3,1][i]).map((label,index)=>({
      ...base,kind:base.kind+'-'+(index+1),baseKind:base.kind,kit:index+1,
      name:base.name+' · '+label,
    }))
    loadouts.set(base,[base,...variants])
  }
}
