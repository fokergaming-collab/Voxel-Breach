// Durations in ms. Both the offline mixer and the Web Audio loader use this order.
export const combatSounds={
  'fire:samum':490,'fire:mantis':210,'fire:anvil':910,'fire:frost':690,
  'fire:shuriken':295,'fire:eclipse':640,'fire:tesla':380,'fire:saw':590,'fire:vortex':950,
  'fire:rivet':290,'fire:coach':720,'fire:compass':370,'fire:spear':580,
  'fire:scorpion':180,'fire:bell':710,'fire:lotus':410,'fire:icicle':820,
  'fire:kraken':210,'fire:phoenix':790,'fire:nebula':880,'fire:tempest':410,
  'fire:chronos':730,'fire:abyss':1100,
  hit:120,crit:225,kill:390,bossKill:1030,hurt:295,death:950,
  masonry:260,ricochet:320,enemyShot:270,bossShot:580,
  enemyChime:460,enemySurge:360,enemyRumble:620,
  'arsenalReveal:0':360,'arsenalReveal:1':410,'arsenalReveal:2':460,'arsenalReveal:3':510,
  'arsenalReveal:4':590,'arsenalReveal:5':685,'arsenalReveal:6':790,
}

// Each evolved receiver blends its own shot with a second recorded texture.
// [texture, pitch, delay in ms] — keep the fastest salvos especially short.
export const evolutionSounds={
  pistol:['bell',1.33,20],tesla:['tempest',1.17,31],mortar:['coach',.8,46],
  saw:['shuriken',.81,30],vortex:['abyss',.76,59],frost:['icicle',1.46,33],
  ember:['phoenix',1.67,6],smg:['rivet',1.5,23],shotgun:['anvil',.86,28],
  rifle:['coach',1.54,10],revolver:['scorpion',.63,49],marksman:['phoenix',.92,36],
  minigun:['kraken',1.43,11],plasma:['tesla',1.47,11],railgun:['nebula',1.12,47],
  echo:['lotus',1.8,43],hydra:['samum',.86,37],wasp:['scorpion',1.15,21],
  razor:['shuriken',.71,13],thunder:['tempest',.96,16],lynx:['spear',1.52,25],
  bison:['rivet',1.04,21],harpoon:['kraken',.58,40],orion:['nebula',1.48,30],
  viper:['scorpion',1.76,9],cyclone:['kraken',.78,36],nova:['abyss',1.31,23],
  prism:['icicle',1.22,29],pulsar:['vortex',1.5,17],samum:['coach',1.19,42],
  mantis:['shuriken',1.65,7],anvil:['phoenix',.72,68],shuriken:['saw',1.62,13],
  eclipse:['icicle',.87,42],rook:['rivet',1.36,26],jackal:['samum',1.17,58],
  talon:['mantis',1.28,37],spark:['tesla',.92,20],phantom:['lotus',.88,14],
  trident:['kraken',.49,18],dragon:['phoenix',.81,19],aurora:['icicle',1.83,6],
  reaper:['shuriken',1.91,8],quasar:['abyss',1.03,31],seraph:['bell',1.63,19],
  judgement:['tempest',.6,88],
  rivet:['anvil',1.58,12],coach:['samum',.67,39],compass:['shuriken',1.14,25],
  spear:['rivet',.68,44],scorpion:['mantis',1.53,17],bell:['chronos',1.36,56],
  lotus:['bell',1.45,25],icicle:['frost',.85,52],kraken:['vortex',1.73,9],
  phoenix:['anvil',1.04,67],nebula:['lotus',.62,58],tempest:['tesla',1.21,17],
  chronos:['bell',.77,75],abyss:['vortex',.67,77],
}
