// Tangents of half angles in camera space. The gun already includes the
// scope bonus in its spread, so only the handling term needs that bonus here.
export function spreadCone({motion:m,gun,run,aim}){
  const support=m.grounded&&!m.slide?m.crouch:0
  const brace=1-.42*support
  const ads=1-.63*aim
  const walking=.0075*Math.min(2,m.speed/5.9)
  const airborne=m.grounded ? .014*m.land/.07 : .024+.006*Math.min(1,Math.abs(m.vy)/9)
  const drift=((walking+.008*m.bloom)*brace+airborne)*run.precision*ads
  const radius=gun.spread*ads*(gun.pellets===1?brace:1-.2*support)
  return {radius,drift}
}

// One error sample per trigger pull keeps multi-barrel formations intact.
// Single projectiles use the existing uniform disk sampler at the full radius.
export function fireCone(g){
  const {radius,drift}=spreadCone(g)
  g.motion.bloom=Math.min(1,g.motion.bloom+.34)
  if(g.gun.pellets===1)return {radius:radius+drift,x:0,y:0}
  const r=Math.sqrt(Math.random())*drift, angle=Math.random()*2*Math.PI
  return {radius,x:r*Math.cos(angle),y:r*Math.sin(angle)}
}
