import {isBossLevel,isEliteLevel,startsChapter} from './campaign.js'
import {randomSource} from './random.js'
import {validRevenge} from './revenge.js'

export const INVASION_TIME=60
export const events={
  blood:{name:'Krwawy księżyc',color:'#ff5149',tip:'Wrogowie są o 35% szybsi. Zdobywasz podwójne EXP.'},
  meteors:{name:'Deszcz meteorów',color:'#ff943f',tip:'Uciekaj z kręgów. Meteory ranią obie strony.'},
  gravity:{name:'Niska grawitacja',color:'#7eefff',tip:'Skacz cztery razy wyżej. Atakuj z powietrza.'},
  gold:{name:'Złota gorączka',color:'#ffd044',tip:'Za każdego wroga wszyscy dostają po 5 diamentów.'},
  invasion:{name:'Inwazja',color:'#baff45',tip:'Przetrwaj 60 sekund. Wrogowie będą wracać.'},
  hunter:{name:'Łowca',color:'#ff558d',tip:'Pokonaj Łowcę. Unikaj szarży i fali uderzeniowej.'},
  rift:{name:'Awaria rzeczywistości',color:'#cf88ff',tip:'Przez szczeliny nadciągają oddziały z różnych światów.'},
  ammo:{name:'Nieskończona amunicja',color:'#55ffbd',tip:'Magazynki nigdy nie pustoszeją. Otwórz ogień!'}
}
const ids=Object.keys(events)
export function arenaEvent(seed,{stage,sandbox,revenge},savedEvent=null){
  if(sandbox||stage===1||isBossLevel(stage)||isEliteLevel(stage)||
     validRevenge(revenge)&&stage===Math.max(2,Math.min(4,revenge.stage)))return null
  // A 3.2.0 checkpoint can already be in a chapter-opening invasion.
  // Preserve its roster and timer, but never start a new one here.
  if(startsChapter(stage)&&!savedEvent)return null
  const roll=randomSource(['event',seed,stage])
  const id=roll()<.15?ids[Math.floor(roll()*ids.length)]:null
  return startsChapter(stage)&&id!==savedEvent?null:id
}

// Keep the warning circles, their positions and the next target stable across saves.
export function meteorState(data){
  const strikes=data?.strikes
  if(!Number.isSafeInteger(data?.wave)||data.wave<0||!Number.isFinite(data.next)||
    !Array.isArray(strikes)||strikes.length>3||!strikes.every(m=>m&&
      [m.x,m.z,m.left].every(Number.isFinite)&&m.duration===1.85&&m.radius===3.6))
    return {wave:0,next:1,strikes:[]}
  return structuredClone(data)
}
export function meteorShower(g,dt){
  const state=g.shower
  if(g.clear||!g.enemies.remaining){state.strikes.length=0;return}
  if(g.coop?.guest){
    for(const m of state.strikes)m.left=Math.max(0,m.left-dt)
    return
  }
  for(let i=state.strikes.length-1;i>=0;i--){
    const m=state.strikes[i]
    m.left-=dt
    if(m.left>0)continue
    g.enemies.meteor(m,g.pos,g.motion.feet,g.coop?.others)
    state.strikes.splice(i,1)
  }
  if(g.time<state.next||!g.enemies.remaining)return
  const n=state.wave++,random=randomSource([g.seed,g.run.stage,'meteor',n])
  const players=[g,...(g.coop?.others??[])].filter(p=>p.run.hp>0)
  const foes=g.enemies.list
  const targets=[players[n%players.length]?.pos,foes[Math.floor(random()*foes.length)]?.position]
  for(const p of targets){
    if(!p||state.strikes.some(m=>Math.hypot(m.x-p.x,m.z-p.z)<5))continue
    state.strikes.push({x:p.x,z:p.z,radius:3.6,left:1.85,duration:1.85})
  }
  state.next=g.time+2.55+random()*.65
}
