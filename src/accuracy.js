import {bonus} from './skills.js'
// Tangents of half angles in camera space. The gun already includes the
// scope bonus in its spread, so only the handling term needs that bonus here.
export function spreadCone({motion:m,gun,run,aim}){
  const support=m.grounded&&!m.slide?m.crouch:0
  const brace=1-.52*support
  const ads=(1-.63*aim)*(1-aim*(run.skills?.zoom||0)/100)
  const walking=.016*Math.min(2,m.speed/5.9)
  const airborne=m.grounded ? .026*m.land/.07 : .044+.012*Math.min(1,Math.abs(m.vy)/9)
  const motionPenalty=(walking*brace+airborne)*(1-bonus(run,'gyro')/100)
  const drift=(motionPenalty+.028*m.bloom*brace*(1-(run.skills?.steady||0)/100))*run.precision*ads
  const radius=gun.spread*ads*(gun.pellets===1?brace:1-.2*support)
  return {radius,drift}
}

// One error sample per trigger pull keeps multi-barrel formations intact.
// Single projectiles use the existing uniform disk sampler at the full radius.
export function fireCone(g){
  const {radius,drift}=spreadCone(g)
  g.motion.bloom=Math.min(1,g.motion.bloom+.46)
  if(g.gun.pellets===1)return {radius:radius+drift,x:0,y:0}
  const r=Math.sqrt(Math.random())*drift, angle=Math.random()*2*Math.PI
  return {radius,x:r*Math.cos(angle),y:r*Math.sin(angle)}
}
