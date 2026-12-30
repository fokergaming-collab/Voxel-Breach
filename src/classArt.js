import {classFor,cooldown} from './classes.js'
import {sprite} from './sprites.js'

// Share the HUD's stepped outline and depth with the health and ammo sprites.
// Each power has the same silhouette in the class picker and in combat.
const badge=(outline,shadow,...layers)=>sprite(24,24,outline,[[shadow,outline],...layers],'classArt')
const art={
  titan:badge('M9 2H15V4H21V13H19V16H17V18H15V20H13V21H11V20H9V18H7V16H5V13H3V4H9Z','#2250be',
    ['#389bff','M9 2H15V4H21V11H19V14H17V16H15V18H12V19H9V16H7V14H5V11H3V4H9Z'],
    ['#84eaff','M9 2H15V4H21V7H16V6H12V19H11V18H9V16H7V14H5V11H3V4H9Z'],
    ['#185eda','M9 5H15V7H18V12H16V15H14V17H10V15H8V12H6V7H9Z'],
    ['#fff','M3 4H9V6H5V10H3ZM9 2H15V4H9ZM11 6H15V8H14V10H16V12H14V14H12V16H10V12H8V10H10V8H11Z']),
  ghost:badge('M10 3H18V5H20V7H22V19H19V17H16V20H13V18H10V20H7V18H3V16H6V14H2V11H7V9H4V7H8V5H10Z','#0871ab',
    ['#12dbdb','M10 3H18V5H20V7H22V16H19V14H16V17H13V15H10V17H6V14H2V11H7V9H4V7H8V5H10Z'],
    ['#acfffa','M10 3H18V5H20V7H14V9H10V12H7V7H8V5H10ZM2 11H7V12H2Z'],
    ['#fff','M10 3H16V5H10ZM8 5H11V7H8Z'],
    ['#09203b','M12 9H15V13H12ZM18 9H21V13H18Z']),
  berserker:badge('M11 2H14V4H16V7H18V10H19V8H21V17H19V19H16V21H8V19H5V17H3V10H5V8H7V12H9V6H11Z','#c22c34',
    ['#ff572b','M11 2H14V4H16V7H18V12H20V10H21V15H19V17H16V19H8V17H5V15H3V10H5V8H7V12H9V6H11Z'],
    ['#ffac26','M11 3H13V6H15V12H17V10H18V17H16V19H8V17H6V13H9V10H11Z'],
    ['#ffed56','M12 8H14V14H16V18H14V20H10V18H8V14H10V12H12Z'],
    ['#fff','M11 15H13V17H14V20H10V17H11ZM5 8H7V11H5Z']),
  medic:badge('M8 3H16V6H21V8H22V18H20V20H4V18H2V8H3V6H8Z','#127854',
    ['#22dc83','M3 6H21V8H22V16H20V18H4V16H2V8H3Z'],
    ['#88ffb6','M3 6H21V8H5V13H2V8H3Z'],
    ['#18374b','M10 5H14V6H10ZM18 8H20V18H18ZM4 8H6V18H4Z'],
    ['#fff','M10 8H14V11H17V14H14V17H10V14H7V11H10ZM3 6H8V8H3Z']),
  engineer:badge('M6 3H13V5H16V7H22V12H16V14H12V16H16V18H19V21H14V19H11V21H8V19H6V21H2V18H4V16H7V14H4V12H2V6H4V5H6Z','#784132',
    ['#ff9623','M4 5H16V12H14V14H4V12H2V6H4ZM7 16H12V18H7ZM4 17H7V19H4ZM12 17H16V19H12Z'],
    ['#ffd34d','M6 3H13V5H16V7H14V10H2V6H4V5H6ZM19 7H22V10H19Z'],
    ['#20314b','M5 7H12V12H5ZM16 8H19V11H16ZM7 14H12V16H7Z'],
    ['#fff','M4 5H10V7H4ZM6 3H10V5H6ZM7 8H10V10H7ZM19 7H22V8H19Z']),
  assassin:badge('M8 3H16V5H19V8H21V16H19V18H16V20H8V18H5V16H3V8H5V5H8Z','#90215c',
    ['#fb428b','M8 3H16V5H19V8H21V14H19V16H16V18H8V16H5V14H3V8H5V5H8Z'],
    ['#ff9fc6','M8 3H16V5H13V7H9V9H5V14H3V8H5V5H8Z'],
    ['#2d173e','M5 9H9V10H15V9H19V14H16V16H14V18H10V16H8V14H5Z'],
    ['#fff','M8 3H14V5H8ZM5 5H8V7H5ZM6 10H9V11H11V14H8V13H6ZM18 10H15V11H13V14H16V13H18Z']),
  rift:badge('M8 2H16V4H19V6H21V10H22V15H20V18H17V20H14V21H8V19H5V17H3V14H2V9H4V6H6V4H8Z','#5924ad',
    ['#a565ff','M8 2H16V4H19V6H21V9H18V7H13V9H9V13H7V16H9V19H5V17H3V14H2V9H4V6H6V4H8ZM21 10V15H19V18H16V20H10V17H14V15H17V10Z'],
    ['#ebc4ff','M8 2H16V4H12V6H8V8H6V11H4V6H6V4H8ZM19 10H21V15H19V17H16V19H12V17H15V15H18V12H19Z'],
    ['#341561','M10 6H16V8H18V13H16V15H14V17H9V15H7V10H8V8H10Z'],
    ['#fff','M11 7H13V10H16V12H13V15H11V12H8V10H11ZM8 2H13V4H8ZM17 16H19V18H17Z'])
}

export const classArt=id=>art[classFor(id).id]

export function paintAbility(run,touch,clear){
  const el=document.getElementById(touch?'powerTouch':'power'),a=run.ability
  const c=classFor(run.classId),fx=document.getElementById('powerLight')
  if(el.dataset.id!==c.id){
    el.dataset.state=""
    el.dataset.id=c.id
    el.style.setProperty('--tone',c.color)
    el.innerHTML=`<div class="powerTile">${classArt(c.id)}<b></b></div>${touch?'':'<kbd>F</kbd>'}`
  }
  const state=run.hp<=0||clear?'off':a.left>0?'active':a.cd>0?'wait':'ready'
  const time=state==='wait'?String(Math.ceil(a.cd)):''
  const ratio=state==='active'?a.left/c.duration:state==='wait'?Math.max(0,1-a.cd/cooldown(run,c)):1
  const label=state==='ready'?'Gotowe':state==='off'?'Poza walką':state==='active'?'Aktywne':'Odnowa '+time+' s'
  if(el.dataset.state!==state||el.dataset.time!==time){
    el.dataset.state=state
    el.dataset.time=time
    el.querySelector('b').textContent=time
    el.setAttribute('aria-label',c.name+' · '+c.skill+(touch?'':' · F')+' · '+label)
    fx.style.setProperty('--tone',c.color)
    fx.hidden=state!=='active'
  }
  el.style.setProperty('--charge',Math.round(ratio*360)+'deg')
}
