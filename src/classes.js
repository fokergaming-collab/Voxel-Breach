export const classes=[
  {id:'titan',name:'Tytan',color:'#55b3ff',skill:'Bastion',cd:24,duration:4,
    effect:'Tarcza pochłania wszystkie obrażenia przez 4 s.',passive:'Stalowy pancerz',bonus:'Otrzymujesz o 10% mniej obrażeń.'},
  {id:'ghost',name:'Widmo',color:'#44f7ed',skill:'Przeskok',cd:9,duration:.45,
    effect:'Teleportujesz się do 10 m w kierunku celownika. Przeszkody zatrzymują skok.',passive:'Lekki pancerz',bonus:'Poruszasz się o 12% szybciej.'},
  {id:'berserker',name:'Berserker',color:'#ff6744',skill:'Furia',cd:22,duration:6,
    effect:'Strzelasz dwa razy szybciej przez 6 s. Przytrzymaj spust nawet przy pistolecie.',passive:'Adrenalina',bonus:'Poniżej połowy zdrowia broń palna zadaje o 20% więcej obrażeń.',
    stat:'kills',target:100,goal:'Zdobądź 100 eliminacji'},
  {id:'medic',name:'Medyk',color:'#4bffa1',skill:'Strefa życia',cd:35,duration:7,
    effect:'Przez 7 s leczysz siebie i sojuszników w promieniu 5 m od nadajnika. Każdy odzyskuje 4 PZ na sekundę.',passive:'Opatrunek',bonus:'Apteczki przywracają ci 8 PZ zamiast 5.',
    stat:'best',target:6,goal:'Dotrzyj do areny 6'},
  {id:'engineer',name:'Inżynier',color:'#ffb732',skill:'Strażnik',cd:30,duration:12,
    effect:'Rozstawiasz automatyczną wieżyczkę na 12 s. Ostrzeliwuje najbliższy widoczny cel w promieniu 22 m.',passive:'Mechanik',bonus:'Przeładowanie trwa o 15% krócej.',
    stat:'bosses',target:1,goal:'Pokonaj pierwszego bossa'},
  {id:'assassin',name:'Zabójca',color:'#ff589f',skill:'Zasłona',cd:24,duration:5,
    effect:'Przez 5 s wrogowie tracą cię z oczu, a nóż zadaje podwójne obrażenia. Strzał przerywa ukrycie.',passive:'Ostre cięcie',bonus:'Poza ukryciem nóż zadaje o 25% więcej obrażeń.',
    stat:'streak',target:8,goal:'Zdobądź serię 8 eliminacji solo'},
  {id:'rift',name:'Władca Szczelin',color:'#be8bff',skill:'Kolaps',cd:26,duration:5,
    effect:'Tworzysz wir na linii celownika na 5 s. Zadaje obrażenia i wciąga wrogów w promieniu 8 m. Bossowie opierają się przyciąganiu.',passive:'Zastój',bonus:'Trafienie krytyczne spowalnia wrogów poza bossami na 0,8 s.',
    stat:'best',target:31,goal:'Dotrzyj do areny 31'}
]
export const classFor=id=>classes.find(c=>c.id===id)??classes[0]
export const available=(c,stats)=>!c.stat||stats[c.stat]>=c.target||stats.classes?.includes(c.id)
export const selectedClass=stats=>{
  const c=classFor(stats.selectedClass)
  return available(c,stats)?c:classes[0]
}
export const active=(run,id)=>run.classId===id&&run.ability?.left>0
export const firingDelay=(r,w)=>active(r,'berserker')?w.interval/2:w.interval
export const adjustedDamage=(r,w)=>r.classId==='berserker'&&r.hp<r.maxHp*.5?{...w,damage:Math.round(w.damage*1.2)}:w

// Only plain simulation data goes in saves and network frames.
export function setClass(run,id,reset=false){
  const c=classFor(id),a=run.ability
  if(reset||run.classId!==c.id||!validAbility(a)){
    run.ability={left:0,cd:!reset&&validAbility(a)?a.cd:0,point:[0,0,0],tick:0,yaw:0}
  }
  run.classId=c.id
}
export function validAbility(a){
  return a&&[a.left,a.cd,a.tick,a.yaw].every(Number.isFinite)&&a.left>=0&&a.left<=12&&a.cd>=0&&a.cd<=35&&
    Array.isArray(a.point)&&a.point.length===3&&a.point.every(n=>Number.isFinite(n)&&Math.abs(n)<500)
}
