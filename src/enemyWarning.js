import './enemyWarning.css'

// Keep one pointer around the reticle, including when the danger comes
// from behind. Direction follows the source, not a suggested escape route.
let badge,timer
export function displayThreat(g){
  const alert=!g.clear&&!g.transition&&g.enemies.threat(g.pos)
  if(!alert){
    if(badge&&!badge.hidden)badge.hidden=true
    return
  }
  if(!badge){
    badge=document.createElement('div')
    badge.id='enemyWarning'
    badge.setAttribute('role','img')
    badge.innerHTML=`<svg viewBox="0 0 48 48" aria-hidden="true">
      <path class="bearing" d="M24 1 32 8 24 6 16 8Z" fill="#ffdb4d" stroke="#181323" stroke-width="2"/>
      <circle cx="24" cy="24" r="16.5" fill="#151427" stroke="#151427" stroke-width="3"/>
      <circle cx="24" cy="24" r="15.5" fill="none" stroke="#763236" stroke-width="2.5"/>
      <circle class="timer" cx="24" cy="24" r="15.5" fill="none" stroke="#ffdb4d" stroke-width="2.5"
        pathLength="100" stroke-dasharray="100" transform="rotate(-90 24 24)"/>
      <g class="beacon">
        <path d="M21 11H27L37 21V27L27 37H21L11 27V21Z" fill="#ef3927"/>
        <path d="M21 11H27L37 21V24L27 14H21L11 24V21Z" fill="#ff9a42"/>
        <path d="M19.5 15H28.5L27 27H21ZM21 28H27V34H21Z" fill="#201323"/>
        <path d="M21 16H27L26 26H22ZM22 29H26V33H22Z" fill="#fff9df"/>
      </g>
    </svg>`
    timer=badge.querySelector('.timer')
    document.getElementById('hud').append(badge)
  }
  badge.hidden=false
  const {source,kind,left}=alert
  const angle=Math.atan2(source.x-g.pos.x,g.pos.z-source.z)+g.yaw
  badge.style.setProperty('--bearing',angle+'rad')
  badge.classList.toggle('rear',Math.cos(angle)<-.25)
  timer.style.strokeDashoffset=100*(1-left)
  if(badge.dataset.kind!==kind){
    badge.dataset.kind=kind
    badge.setAttribute('aria-label',kind==='wave'?'Przeskocz falę':kind==='dash'?'Uskocz przed szarżą':'Opuść oznaczony obszar')
  }
}
