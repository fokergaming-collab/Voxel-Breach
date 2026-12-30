// The collection index is a cosmetic rating. It never feeds the draw,
// which uses the current pool and player's luck (chestOdds).
export const rarities=['Zwykła','Niepospolita','Rzadka','Epicka','Legendarna','Mityczna','Divine']
export const colors=['#d4ddeb','#73ec98','#57baff','#c292ff','#ffb737','#ff547e','#fff2ac']
const ranks=[
  {rivet:11,coach:13,pistol:1,rook:3,smg:5,shotgun:8,rifle:10},
  {compass:55,spear:80,echo:15,revolver:20,jackal:25,lynx:30,marksman:40,wasp:50,minigun:65},
  {scorpion:650,bell:800,talon:100,spark:120,hydra:150,razor:160,bison:200,orion:220,viper:250,plasma:300,samum:400,mantis:500},
  {lotus:8500,icicle:9500,thunder:1000,phantom:1250,harpoon:1500,cyclone:1800,railgun:2000,nova:2400,ember:3000,
    pulsar:3500,frost:4000,shuriken:4500,trident:5000,mortar:6500,saw:8000},
  {kraken:400000,phoenix:750000,prism:15000,anvil:30000,eclipse:50000,tesla:75000,dragon:100000,aurora:150000,vortex:250000},
  {nebula:5000000,tempest:10000000,reaper:1000000,quasar:2500000},
  {chronos:75000000,abyss:100000000,seraph:25000000,judgement:50000000}
]
const tiers=new Map(ranks.flatMap((rank,i)=>Object.keys(rank).map(id=>[id,i])))
export const weaponRarity=id=>tiers.get(id)
export const rarityRank=id=>ranks[weaponRarity(id)][id]
export const rarityIndex=id=>'1 na '+String(rarityRank(id)).replace(/\B(?=(\d{3})+(?!\d))/g,' ')
