import {relics} from './relics.js'

// Receivers share mechanical parts. Each variant specifies the parts, the
// base sound recording to repitch and the way its projectiles leave the gun.
// Spread is the half-angle in radians. Damage is per pellet.
export const WEAPONS = [
  { id: 'pistol', name: 'Sęp-12', type: 'Pistolet', damage: 24, interval: 0.225, mag: 12, reload: 1.15, spread: 0.0153, pellets: 1, auto: false, color: 0xef3035 },
  { id: 'smg', name: 'Wektor', type: 'Pistolet maszynowy', damage: 14, interval: 0.085, mag: 32, reload: 1.4, spread: 0.0357, pellets: 1, auto: true, color: 0xff7034 },
  { id: 'shotgun', name: 'Młot', type: 'Strzelba', damage: 15, interval: 0.78, mag: 8, reload: 1.9, spread: 0.1114, pellets: 9, auto: false, color: 0xde4822 },
  { id: 'rifle', name: 'Bastion', type: 'Karabin szturmowy', damage: 27, interval: 0.148, mag: 28, reload: 1.62, spread: 0.0204, pellets: 1, auto: true, color: 0xf72d30 },
  { id: 'revolver', name: 'Kobra', type: 'Rewolwer', damage: 66, interval: 0.38, mag: 6, reload: 1.45, spread: 0.0102, pellets: 1, auto: false, color: 0xf7a030 },
  { id: 'marksman', name: 'Feniks', type: 'Karabin wyborowy', damage: 100, interval: 0.638, mag: 8, reload: 1.8, spread: 0.0059, pellets: 1, auto: false, color: 0x7fae6d },
  { id: 'minigun', name: 'Tajfun', type: 'Karabin obrotowy', damage: 15, interval: 0.065, mag: 70, reload: 2.45, spread: 0.0442, pellets: 1, auto: true, color: 0xffbc28 },
  { id: 'plasma', effect: 'Plazma razi także cele w promieniu 2,8 m', name: 'Iskra', type: 'Karabin plazmowy', damage: 41, interval: 0.20, mag: 20, reload: 1.56, spread: 0.017, pellets: 1, auto: true, color: 0x37e9e9 },
  { id: 'railgun', effect: 'Wiązka przebija do 4 przeciwników', name: 'Widmo', type: 'Działo szynowe', damage: 176, interval: 0.865, mag: 5, reload: 1.98, spread: 0.0034, pellets: 1, auto: false, color: 0x9681f5, pierce: 4 },

  { id: 'echo', name: 'Echo', type: 'Pistolet z tłumikiem', damage: 21, interval: .12, mag: 18, reload: 1.05, spread: 0.0238, pellets: 1, auto: true, color: 0x49ccb2,
    frame: 'pistol', pitch: 1.19, kick: .071 },
  { id: 'hydra', effect: 'Trzy pociski układają się w trójkąt', name: 'Hydra', type: 'Rewolwer trójlufowy', damage: 32, interval: .47, mag: 6, reload: 1.55, spread: 0.0333, pellets: 3, auto: false, color: 0xff653e,
    frame: 'revolver', pitch: .79, pattern: 'triangle', kick: .255 },
  { id: 'wasp', name: 'Osa', type: 'Dwulufowy PM', damage: 13, interval: .136, mag: 27, reload: 1.34, spread: 0.0218, pellets: 2, auto: true, color: 0xfad231,
    frame: 'smg', pitch: .82, pattern: 'pair', kick: .079 },
  { id: 'razor', effect: 'Poziomy wachlarz 7 pocisków', name: 'Brzytwa', type: 'Strzelba wachlarzowa', damage: 19, interval: .64, mag: 8, reload: 1.88, spread: 0.1344, pellets: 7, auto: false, color: 0xff416b,
    frame: 'shotgun', pitch: .88, pattern: 'fan' },
  { id: 'thunder', effect: 'Automatyczne salwy w kształcie krzyża', name: 'Grom', type: 'Strzelba automatyczna', damage: 12, interval: .285, mag: 14, reload: 2.09, spread: 0.0678, pellets: 5, auto: true, color: 0x67a2ff,
    frame: 'shotgun', pitch: 1.28, pattern: 'ring', kick: .11, drum: true },
  { id: 'lynx', name: 'Ryś', type: 'Karabinek precyzyjny', damage: 44, interval: .224, mag: 24, reload: 1.45, spread: 0.0093, pellets: 1, auto: false, color: 0xdfb57b,
    frame: 'rifle', pitch: .85, kick: .13, optic: true },
  { id: 'bison', name: 'Żubr', type: 'Karabin bębnowy', damage: 25, interval: .112, mag: 58, reload: 2.56, spread: 0.0374, pellets: 1, auto: true, color: 0xc3ca54,
    frame: 'rifle', pitch: 1.14, drum: true },
  { id: 'harpoon', effect: 'Bełt przebija pierwszy cel i trafia kolejny', name: 'Harpun', type: 'Kusza magnetyczna', damage: 157, interval: .775, mag: 5, reload: 1.65, spread: 0.0031, pellets: 1, auto: false, color: 0x34e6a3,
    frame: 'marksman', sample: 'railgun', pitch: 1.35, kick: .114, energy: true, pierce: 2 },
  { id: 'orion', name: 'Orion', type: 'Sztucer dwulufowy', damage: 50, interval: .494, mag: 10, reload: 1.77, spread: 0.0077, pellets: 2, auto: false, color: 0xe58941,
    frame: 'marksman', pitch: 1.15, pattern: 'pair' },
  { id: 'viper', name: 'Żmija', type: 'Miotacz igieł', damage: 11, interval: .058, mag: 46, reload: 1.66, spread: 0.0476, pellets: 1, auto: true, color: 0x9fe839,
    frame: 'smg', sample: 'minigun', pitch: 1.38, kick: .036 },
  { id: 'cyclone', name: 'Wir', type: 'Działo wirnikowe', damage: 18, interval: .244, mag: 24, reload: 2.38, spread: 0.0435, pellets: 3, auto: true, color: 0xff8a50,
    frame: 'minigun', pitch: .66, pattern: 'triangle', kick: .096 },
  { id: 'nova', effect: 'Pierścień 8 iskier z dodatkowym strzałem w środku', name: 'Nova', type: 'Projektor pierścieni', damage: 11, interval: .45, mag: 13, reload: 1.96, spread: 0.0742, pellets: 9, auto: false, color: 0xff5abf,
    frame: 'plasma', pitch: .79, pattern: 'ring', kick: .152 },
  { id: 'prism', effect: 'Trzy poziome wiązki o małym rozrzucie', name: 'Pryzmat', type: 'Szyna trójwiązkowa', damage: 48, interval: .68, mag: 7, reload: 1.84, spread: 0.0179, pellets: 3, auto: false, color: 0x58abff,
    frame: 'railgun', pitch: 1.2, pattern: 'fan', kick: .156 },
  { id: 'ember', effect: 'Iskry podpalają cel na sekundę', name: 'Żagiew', type: 'Miotacz iskier', damage: 7, interval: .097, mag: 44, reload: 1.89, spread: 0.0832, pellets: 3, auto: true, color: 0xff531e,
    frame: 'plasma', pitch: 1.48, kick: .045 },
  { id: 'pulsar', name: 'Pulsar', type: 'Akcelerator impulsowy', damage: 32, interval: .164, mag: 30, reload: 1.6, spread: 0.0187, pellets: 1, auto: true, color: 0xc767fc,
    frame: 'railgun', sample: 'plasma', pitch: 1.23, kick: .07 },
  { id: 'samum', effect: 'Pionowa salwa na korpus i głowę', name: 'Samum', type: 'Rewolwer pionowy', damage: 44, interval: .41, mag: 6, reload: 1.38, spread: 0.0218, pellets: 2, auto: false, color: 0xffc15b,
    frame: 'revolver', pattern: 'stack', kick: .21 },
  { id: 'mantis', effect: 'Cztery lufy kryją środek i oba skrzydła', name: 'Modliszka', type: 'PM czterolufowy', damage: 8, interval: .152, mag: 36, reload: 1.61, spread: 0.041, pellets: 4, auto: true, color: 0x54f7aa,
    frame: 'smg', pattern: 'claws', kick: .066 },
  { id: 'anvil', effect: 'Uderzenie razi także cele w promieniu 4 m', name: 'Kowadło', type: 'Działo hutnicze', damage: 217, interval: .965, mag: 4, reload: 2.28, spread: 0.002, pellets: 1, auto: false, color: 0xff6a20,
    frame: 'marksman', energy: true, kick: .256 },
  { id: 'frost', effect: 'Odłamki spowalniają ruch na 1,6 s', name: 'Szron', type: 'Strzelba odłamkowa', damage: 17, interval: .71, mag: 7, reload: 1.82, spread: 0.105, pellets: 9, auto: false, color: 0x77ddff,
    frame: 'shotgun', pattern: 'shards', kick: .186 },
  { id: 'shuriken', effect: 'Układ ostrzy obraca się po każdym strzale', name: 'Shuriken', type: 'Obrotowy miotacz', damage: 9, interval: .207, mag: 23, reload: 1.74, spread: 0.0525, pellets: 5, auto: true, color: 0xff8dc4,
    frame: 'plasma', pattern: 'pinwheel', kick: .079 },
  { id: 'eclipse', effect: 'Salwy tną po przekątnych na przemian', name: 'Zaćmienie', type: 'Karabin półksiężycowy', damage: 28, interval: .627, mag: 9, reload: 1.94, spread: 0.0294, pellets: 5, auto: false, color: 0xff335b,
    frame: 'railgun', pattern: 'slash', kick: .178 },
  { id: 'tesla', name: 'Cewka', type: 'Generator wyładowań', damage: 65, interval: .36, mag: 16, reload: 1.85, spread: 0.0136, pellets: 1, auto: true, color: 0x56deff,
    frame: 'plasma', kick: .071, effect: 'Piorun przeskakuje na 4 pobliskie cele' },
  { id: 'mortar', name: 'Kometa', type: 'Granatnik', damage: 180, interval: .93, mag: 5, reload: 2.26, spread: 0.0153, pellets: 1, auto: false, color: 0xff9142,
    frame: 'shotgun', kick: .24, effect: 'Granat leci łukiem i wybucha w promieniu 5 m' },
  { id: 'saw', name: 'Tartak', type: 'Wyrzutnia pił', damage: 93, interval: .72, mag: 8, reload: 1.94, spread: 0.0102, pellets: 1, auto: false, color: 0xd4ff46,
    frame: 'rifle', kick: .123, effect: 'Tarcza tnie w obie strony i wraca do ciebie' },
  { id: 'vortex', name: 'Osobliwość', type: 'Projektor grawitacyjny', damage: 195, interval: 1.16, mag: 4, reload: 2.43, spread: 0.0068, pellets: 1, auto: false, color: 0xb879ff,
    frame: 'railgun', kick: .182, effect: 'Wir ściąga wrogów i zadaje 3 impulsy obrażeń' },

  { id: 'rook', name: 'Gawron', type: 'Pistolet kompaktowy', damage: 18, interval: .142, mag: 20, reload: .91, spread: .021, pellets: 1, auto: false, color: 0x9caeca,
    frame: 'pistol', kick: .085 },
  { id: 'jackal', name: 'Szakal', type: 'Pistolet dwulufowy', damage: 23, interval: .264, mag: 11, reload: 1.17, spread: .026, pellets: 2, auto: false, color: 0xf6a863,
    frame: 'pistol', pattern: 'pair', kick: .144, effect: 'Para pocisków z obu luf za jeden nabój' },
  { id: 'talon', name: 'Szpon', type: 'Pistolet igłowy', damage: 14, interval: .282, mag: 12, reload: 1.28, spread: .047, pellets: 4, auto: false, color: 0xb6f558,
    frame: 'pistol', pattern: 'ring', kick: .105, effect: 'Trzy igły otaczają centralny pocisk' },
  { id: 'spark', name: 'Błysk', type: 'Karabinek precyzyjny', damage: 53, interval: .314, mag: 16, reload: 1.43, spread: .0056, pellets: 1, auto: false, color: 0x7ae1ee,
    frame: 'rifle', optic: true, kick: .109, effect: 'Dodatkowe 50% obrażeń w słabe punkty' },
  { id: 'phantom', name: 'Upiór', type: 'Pistolet fazowy', damage: 33, interval: .18, mag: 15, reload: 1.21, spread: .016, pellets: 1, auto: true, color: 0xb693ff,
    frame: 'pistol', energy: true, kick: .078, pierce: 2, effect: 'Pocisk przenika dwa cele bez utraty mocy' },
  { id: 'trident', name: 'Trójząb', type: 'Karabin szynowy', damage: 42, interval: .621, mag: 9, reload: 1.82, spread: .022, pellets: 3, auto: false, color: 0x3cffe2,
    frame: 'railgun', pattern: 'column', pierce: 2, kick: .161, effect: 'Trzy wiązki w pionie przebijają po dwa cele' },
  { id: 'dragon', name: 'Smok', type: 'Strzelba zapalająca', damage: 15, interval: .735, mag: 7, reload: 1.98, spread: .086, pellets: 9, auto: false, color: 0xff6a30,
    frame: 'shotgun', kick: .218, effect: 'Każdy trafiony cel płonie przez sekundę' },
  { id: 'aurora', name: 'Zorza', type: 'Karabin kriogeniczny', damage: 28, interval: .134, mag: 31, reload: 1.7, spread: .018, pellets: 1, auto: true, color: 0x65ffe3,
    frame: 'plasma', kick: .069, effect: 'Trafienie spowalnia wrogów w promieniu 3 m' },
  { id: 'reaper', name: 'Żniwiarz', type: 'Działo obrotowe', damage: 16, interval: .059, mag: 86, reload: 2.45, spread: .031, pellets: 1, auto: true, color: 0xff315f,
    frame: 'minigun', kick: .045, pierce: 2, effect: 'Przeciwpancerne pociski przebijają dwa cele' },
  { id: 'quasar', name: 'Kwazar', type: 'Rewolwer gwiezdny', damage: 115, interval: .444, mag: 6, reload: 1.46, spread: .0063, pellets: 1, auto: false, color: 0xff67e4,
    frame: 'revolver', energy: true, kick: .211, pierce: 3, effect: 'Przebija trzy cele i wybucha w promieniu 3,5 m' },
  { id: 'seraph', name: 'Serafin', type: 'Pistolet słoneczny', damage: 86, interval: .294, mag: 13, reload: 1.22, spread: .0075, pellets: 1, auto: true, color: 0xffc942,
    frame: 'pistol', energy: true, kick: .139, effect: 'Promień rozszczepia się na trzy pobliskie cele' },
  { id: 'judgement', name: 'Sąd Ostateczny', type: 'Działo orbitalne', damage: 340, interval: 1.04, mag: 5, reload: 2.16, spread: .0024, pellets: 1, auto: false, color: 0x74f4ff,
    frame: 'railgun', kick: .249, effect: 'Filary światła rażą do pięciu celów wokół trafienia' },
  ...relics,
]
export const arsenalById = new Map(WEAPONS.map(w => [w.id, w]))

// Generate one camera-space ray in place. Patterned guns trade some of
// their single-target accuracy for predictable coverage of a group.
export function shotPattern(out, weapon, index, aim = 0, volley = 0, cone) {
  const { pattern, spread, pellets } = weapon
  const radius = cone?.radius ?? spread * (1 - .63 * aim)
  let x, y
  if (pattern === 'compass' || pattern === 'helix' || pattern === 'petals') {
    const helix=pattern==='helix'
    const k=helix?index:index-1,n=helix?pellets:pellets-1
    const theta=k*2*Math.PI/n+volley*Math.PI/(helix?6:pattern==='compass'?4:12)
    const length=k<0?0:helix?.57:pattern==='petals'&&k%2?.46:1
    x=Math.cos(theta)*length
    y=Math.sin(theta)*length
  } else if (pattern === 'wings') {
    const k=index-(pellets-1)/2
    x=k*.17
    y=Math.sign(k)*((Math.abs(k)-1)*.12)
  } else if (pattern === 'fan') {
    x = 2 * index / (pellets - 1) - 1
    y = 0
  } else if (pattern === 'pair') {
    x = index ? .66 : -.66
    y = 0
  } else if (pattern === 'triangle') {
    x = Math.sin(index * 2 * Math.PI / 3) * .75
    y = Math.cos(index * 2 * Math.PI / 3) * .75
  } else if (pattern === 'stack') {
    x = 0
    y = index ? 1 : -1
  } else if (pattern === 'column') {
    x = 0
    y = index - 1
  } else if (pattern === 'claws') {
    x = [-1, -.24, .24, 1][index]
    y = 0
  } else if (pattern === 'shards') {
    // Five across the centre and two pairs straddling the gaps.
    x = index < 5 ? (index - 2) * .47 : index % 2 ? -.705 : .705
    y = index < 5 ? 0 : index < 7 ? .34 : -.34
  } else if (pattern === 'cross') {
    x = index ? ((index-1)%4<2?-1:1)*(index%2?.5:1)*.7 : 0
    y = index>4 ? -x : x
  } else if (pattern === 'slash') {
    x = (index - 2) * .4
    y = (volley % 2 ? -.75 : .75) * x
  } else if (pattern === 'ring' || pattern === 'pinwheel') {
    // Keep a central shot so aiming at a far-away weak point still pays off.
    const theta = (index - 1) * 2 * Math.PI / (pellets - 1) + (pattern === 'pinwheel' ? volley * Math.PI / 8 : 0)
    x = index ? Math.cos(theta) : 0
    y = index ? Math.sin(theta) : 0
  } else {
    const r = Math.sqrt(Math.random()), theta = Math.random() * Math.PI * 2
    x = r * Math.cos(theta)
    y = r * Math.sin(theta)
  }
  return out.set(x * radius + (cone?.x ?? 0), y * radius + (cone?.y ?? 0), -1).normalize()
}
