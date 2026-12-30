// Each branch forks after the root, then converges on a final ability.
// Values are expressed in the units shown on the purchase screen.
export const branches=[
  ['Siła ognia','#ff973e',[
    ['power','Siła ognia','Obrażenia każdej broni palnej.',3,5],
    ['grip','Szybkostrzelność','Więcej strzałów na sekundę.',3,4],
    ['mag','Ładownica','Pojemność magazynków.',5,4],
    ['reload','Szybkie dłonie','Szybkość przeładowania.',4,4],
    ['momentum','Rozpęd','Obrażenia broni od drugiej eliminacji w serii.',5,3],
    ['blade','Ostre cięcie','Obrażenia zadawane nożem.',5,4],
    ['edge','Lekka klinga','Krótsza przerwa między cięciami.',-5,4],
    ['lunge','Wypad','Zasięg ciosu nożem.',5,3],
    ['elite','Łowca elit','Obrażenia przeciw elitom.',6,3],
    ['boss','Pogromca','Obrażenia przeciw bossom.',20,1],
  ]],
  ['Precyzja','#ce90ff',[
    ['crit','Krytyk','Szansa na trafienie krytyczne.',2,5,' p.p.'],
    ['weak','Słaby punkt','Obrażenia trafień w słabe punkty.',5,4],
    ['critPower','Dewastacja','Dodatkowe obrażenia losowego krytyka broni palnej, liczone od podstawy strzału.',10,4],
    ['far','Daleki strzał','Obrażenia od trafień z odległości ponad 22 m.',5,3],
    ['opener','Z zaskoczenia','Obrażenia przeciw wrogom z pełnym zdrowiem.',6,3],
    ['scope','Kalibracja','Celność broni.',5,4],
    ['gyro','Stabilizator','Mniejszy dodatkowy rozrzut w ruchu i skoku.',-6,4],
    ['steady','Pewny chwyt','Mniejszy rozrzut wywołany serią strzałów.',-10,3],
    ['zoom','Skupienie','Mniejszy rozrzut podczas celowania.',-6,3],
    ['execute','Egzekucja','Obrażenia przeciw celom z najwyżej 20% zdrowia.',35,1],
  ]],
  ['Mobilność','#43eafa',[
    ['speed','Lekki krok','Szybkość poruszania się.',2,5],
    ['sprint','Dopalacz','Prędkość sprintu.',3,4],
    ['jump','Sprężyny','Wysokość skoku.',4,4],
    ['glide','Ślizg','Prędkość we wślizgu.',5,3],
    ['slide','Akrobata','Krótsze odnowienie wślizgu.',-6,3],
    ['crouch','Skradanie','Prędkość w przysiadzie.',8,4],
    ['strafe','Manewry','Prędkość podczas celowania.',5,4],
    ['focus','Szybki cel','Szybsze wejście i wyjście z celowania.',12,3],
    ['swap','Dobycie','Krótszy czas do strzału po zmianie broni.',-15,3],
    ['charge','Przeciążenie','Krótszy czas odnowy mocy klasy.',-20,1],
  ]],
  ['Fortuna','#55f4a1',[
    ['luck','Szczęście','Większa szansa na rzadką broń. Premia do wagi losowania kumuluje się za każdą gwiazdkę powyżej pierwszej.',8,5],
    ['xp','Nauka','Więcej doświadczenia za eliminacje.',3,4],
    ['eliteXP','Tropiciel','Dodatkowe doświadczenie za elity.',8,4],
    ['bossXP','Trofeum','Dodatkowe doświadczenie za bossów.',10,3],
    ['card','As w rękawie','Większa waga kart epickich i legendarnych przy awansie.',20,3],
    ['regen','Zapasy','Szansa na wypadnięcie apteczki.',2,4,' p.p.'],
    ['magnet','Magnes','Większy zasięg zbierania apteczek.',15,4],
    ['boost','Stymulant','Więcej zdrowia z każdej apteczki.',1,3,' PZ'],
    ['rare','Skarbiec','Większa waga broni od 5 gwiazdek w losowaniu.',10,3],
    ['divine','Boski los','Większa waga broni mitycznych i Divine w losowaniu.',75,1],
  ]],
  ['Przetrwanie','#ff627f',[
    ['hp','Witalność','Maksymalne zdrowie.',5,5,' PZ'],
    ['armor','Pancerz','Redukcja otrzymywanych obrażeń.',2,4,' p.p.'],
    ['guard','Bastion','Mniej obrażeń przy najwyżej 25% zdrowia.',-5,4],
    ['shell','Pierwszy kontakt','Mniej obrażeń przy pełnym zdrowiu.',-10,3],
    ['aura','Osłona','Mniej obrażeń podczas działania mocy klasy.',-8,3],
    ['rest','Oddech','Leczenie przy przejściu na kolejną arenę.',1,4,' PZ'],
    ['vamp','Wampiryzm','Leczenie po eliminacji elity.',2,4,' PZ'],
    ['feast','Uczta','Leczenie po pokonaniu bossa.',5,3,' PZ'],
    ['stim','Adrenalina','Dodatkowe leczenie z apteczek przy poniżej 50% zdrowia.',2,3,' PZ'],
    ['revive','Drugie życie','Raz na rozgrywkę przeżywasz śmiertelny cios i odzyskujesz część maksymalnego zdrowia.',35,1],
  ]],
  ['Uzbrojenie','#6caaff',[
    ['sidearm','Pistolety','Obrażenia pistoletów i rewolwerów.',4,5],
    ['smg','Seria','Obrażenia pistoletów maszynowych.',4,4],
    ['rifle','Szturm','Obrażenia karabinów szturmowych.',4,4],
    ['marksman','Wyborowy','Obrażenia broni wyborowej.',5,3],
    ['railgun','Szyny','Obrażenia dział szynowych.',5,3],
    ['shotgun','Śrut','Obrażenia strzelb i granatników.',4,4],
    ['minigun','Wirnik','Obrażenia dział obrotowych.',4,4],
    ['plasma','Plazma','Obrażenia broni plazmowej.',5,3],
    ['close','Bliski kontakt','Obrażenia od trafień z odległości poniżej 6 m.',5,3],
    ['relic','Relikt','Obrażenia broni z co najmniej 5 gwiazdkami.',15,1],
  ]],
].map(([name,color,items],branch)=>({name,color,nodes:items.map(([id,title,description,step,max,unit='%'],i)=>({
  id,title,description,step,max,unit,branch,i,
  parents:(i===0?[]:i===9?[4,8]:[i===5?0:i-1]).map(index=>items[index][0])
}))}))
export const nodes=branches.flatMap(b=>b.nodes)
export const bySkill=new Map(nodes.map(node=>[node.id,node]))
const valid=n=>Number.isSafeInteger(n)&&n>=0?n:0
export const earnedPoints=stats=>3+Math.floor(valid(stats.kills)/12)+2*valid(stats.bosses)
export const cost=(node,rank)=>node.max===1?4:rank>=3?2:1
export const unlocked=(node,ranks)=>node.parents.every(id=>ranks[id]>0)
export function skillProfile(stats){
  const ranks={}
  let points=earnedPoints(stats)
  for(const node of nodes){
    const rank=Math.min(node.max,valid(stats.skills?.[node.id]))
    if(!rank||!unlocked(node,ranks))continue
    for(let i=0;i<rank&&points>=cost(node,i);i++){
      points-=cost(node,i)
      ranks[node.id]=i+1
    }
  }
  return {ranks,points}
}
export function buySkill(stats,id){
  const node=bySkill.get(id),{ranks,points}=skillProfile(stats)
  const rank=ranks[id]||0
  if(!node||!unlocked(node,ranks)||rank>=node.max||points<cost(node,rank))return false
  ranks[id]=rank+1
  stats.skills=ranks
  return true
}
export function skillValues(stats){
  const {ranks}=skillProfile(stats)
  return Object.fromEntries(Object.entries(ranks).map(([id,n])=>[id,Math.abs(bySkill.get(id).step)*n]))
}
export const bonus=(r,key)=>(r.bonuses?.[key]||0)+(r.skills?.[key]||0)
export function weaponFamily(w){
  const frame=w.frame??w.id
  return frame==='pistol'||frame==='revolver'?'sidearm':frame
}
export const families={sidearm:'Pistolety i rewolwery',smg:'Pistolety maszynowe',shotgun:'Strzelby i granatniki',rifle:'Karabiny szturmowe',marksman:'Broń wyborowa',minigun:'Działa obrotowe',plasma:'Broń plazmowa',railgun:'Działa szynowe'}
export function mitigateFatal(r,damage){
  if(damage<r.hp||!r.skills?.revive||r.revived)return Math.max(0,r.hp-damage)
  r.revived=true
  return Math.ceil(r.maxHp*r.skills.revive/100)
}
export function heal(r,amount){
  if(r.hp>0&&amount)r.hp=Math.min(r.maxHp,r.hp+amount)
}
