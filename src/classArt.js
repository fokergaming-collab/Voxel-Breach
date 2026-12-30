import {classFor} from './classes.js'

// Silhouettes, shadow facets and highlights share the same 48-unit pixel grid.
const shapes={
  titan:[
    'M24 2 44 10V24L39 34 24 46 9 34 4 24V10Z',
    'M24 7 39 13V24L35 31 24 40Z M9 15 20 18V34L13 28 9 22Z',
    'M9 13 24 7 39 13 24 15Z M20 17H28V25H33L24 35 15 25H20Z'],
  ghost:[
    'M28 3H44L29 24 44 45H28L13 24Z M12 9H22L11 24 22 39H12L1 24Z',
    'M29 24 44 45H28L13 24Z M11 24 22 39H12L1 24Z',
    'M31 9H36L25 24 36 39H31L20 24Z M40 18 46 24 40 30 35 24Z'],
  berserker:[
    'M26 2 35 13 34 23 41 16 45 29 39 40 26 46 12 43 4 32 6 18 13 25 13 14Z',
    'M4 32 16 35 9 25 19 29 17 20 26 9 25 25 36 29 41 23 39 35 26 46 12 43Z',
    'M17 33 23 19H31L26 28H34L20 43 22 33Z'],
  medic:[
    'M16 3H32V16H45V32H32V45H16V32H3V16H16Z',
    'M16 32H3V25H45V32H32V45H16Z M26 4H32V16H26Z',
    'M20 7H26V20H39V24H24V39H20V24H7V20H20Z'],
  engineer:[
    'M8 6H29L35 12V16H46V25H35L31 29H26V33L39 40V45H30L21 38 12 45H3V40L16 33V29H8L3 24V12Z',
    'M4 18H35V24L30 29H8L4 24Z M16 29H26V33H16Z M35 21H46V25H35Z',
    'M9 10H26V13H9Z M12 17H20V24H12Z M40 16H43V23H40Z M18 34H24V38H18Z'],
  assassin:[
    'M43 3 39 19 22 34 26 38 22 42 16 37 8 45 3 40 11 32 6 26 10 22 14 26 28 9Z M6 4 21 9 23 13 17 20 9 17Z M31 27 44 39 39 44 26 32Z',
    'M43 3 39 19 22 34 18 30Z M6 4 17 20 9 17Z M26 32 31 27 34 30 29 35Z',
    'M17 26 30 11 39 7 19 29Z M7 39 13 33 15 35 9 41Z'],
  rift:[
    'M23 2H33L43 10 32 8 21 13 16 24 16 31 8 24 12 11Z M46 21V31L37 42 26 46 13 42 6 33 17 38 28 37 37 29 40 17 37 12Z M3 12 8 7 5 21 10 31 19 35 9 34 2 26Z',
    'M12 11 23 2H33L21 7 13 18 16 31 8 24Z M46 21V31L37 42 26 46 13 42 28 41 41 31Z',
    'M26 13 34 24 25 34 19 23Z M40 4H45V9H40Z M4 37H8V41H4Z']
}
export function classArt(id){
  const c=classFor(id),[shape,shade,light]=shapes[c.id]
  return `<svg class="classArt" viewBox="-2 -2 52 54" aria-hidden="true" fill="${c.color}">
    <path d="${shape}" stroke="#09152b" stroke-width="4" stroke-linejoin="round" transform="translate(0 1)"/>
    <path d="${shape}"/><path d="${shade}" fill="#101342" opacity=".35"/>
    <path d="${light}" fill="#f3ffff"/>
  </svg>`
}

export function paintAbility(run,touch,clear){
  const el=document.getElementById(touch?'powerTouch':'power'),a=run.ability
  const c=classFor(run.classId),fx=document.getElementById('powerLight')
  if(el.dataset.id!==c.id){
    el.dataset.state=""
    el.dataset.id=c.id
    el.style.setProperty('--tone',c.color)
    el.innerHTML=`<div class="powerRing">${classArt(c.id)}<b></b></div>`+
      (touch?'':`<div><span>${c.skill}</span><strong></strong></div><kbd>F</kbd>`)
  }
  const state=run.hp<=0||clear?'off':a.left>0?'active':a.cd>0?'wait':'ready'
  const value=state==='active'?a.left:state==='wait'?a.cd:0
  const time=value>0?value>10?String(Math.ceil(value)):(Math.ceil(value*10)/10).toFixed(1):''
  const ratio=state==='active'?a.left/c.duration:state==='wait'?Math.max(0,1-a.cd/c.cd):1
  const label=state==='ready'?'Gotowe':state==='off'?'Poza walką':(state==='active'?'Aktywne ':'Odnowa ')+time+' s'
  if(el.dataset.state!==state||el.dataset.time!==time){
    el.dataset.state=state
    el.dataset.time=time
    el.querySelector('b').textContent=touch?time:''
    if(!touch)el.querySelector('strong').textContent=label
    el.setAttribute('aria-label',c.name+' · '+c.skill+' · '+label)
    fx.style.setProperty('--tone',c.color)
    fx.hidden=state!=='active'
  }
  el.style.setProperty('--charge',Math.round(ratio*360)+'deg')
}
