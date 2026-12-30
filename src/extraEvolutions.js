import {EVOLUTIONS} from './evolutions.js'

export function displace(enemies,enemy,pos,push){
  if(enemy.boss||enemy.dash)return
  const dx=enemy.position.x-pos.x,dz=enemy.position.z-pos.z,d=Math.hypot(dx,dz)
  // Small steps keep cover solid even during long pulls.
  const length=(enemy.elite?.4:1)*(push<0?Math.max(push,Math.min(0,1.4-d)):push)
  const steps=Math.ceil(Math.abs(length)/.4)
  for(let i=0;d>.01&&i<steps;i++)enemies.nudge(enemy,dx/d*length/steps,dz/d*length/steps)
}

export function extraEvolutionHit({w,hit,hits,start,damage,run,owner,pos,end,seen,nearby,trace,enemies,center,burns}){
  const {push,chill,venom,strike,head,kill}=EVOLUTIONS[w.id]
  const {enemy,killed}=hit
  if(!killed){
    if(chill||venom)enemy.chill=Math.max(enemy.chill||0,chill||venom*.33)
    if(venom){
      burns.set(enemy,{owner,run,id:w.id,damage:damage*.22,timer:burns.get(enemy)?.timer??.33,left:venom})
    }
    if(push)displace(enemies,enemy,pos,push)
  }
  if(!strike||head&&!hit.headshot)return
  // A piercing round can kill its first target and only wound the last.
  if(kill){
    const victim=hits.slice(start).find(h=>h.killed)
    if(!victim)return
    end=center(victim.enemy)
  }
  const [count,radius,factor,type]=strike
  for(const {e,point} of nearby(end,radius,seen).slice(0,count)){
    const origin=type==='sun'?point.clone().setY(point.y+9):end
    const beam=type==='sun'?'judgement':type==='arc'?'tesla':type==='fire'?'dragon':type==='ice'?'frost':w.id
    trace(-2,origin,point,beam,true)
    if(type==='ice')e.chill=Math.max(e.chill||0,2)
    hits.push(enemies.injure(e,origin,point,damage*factor,false,run))
  }
}
