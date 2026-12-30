import {perkIcon} from './perkArt.js'
import {weaponIcon,skull,star,heart,rounds} from './sprites.js'

// Stepped sprites share the cards' 36×36 artboard. Each additional glyph
// is drawn once, then reused for both the tile and the large inspection.
const svg=body=>`<svg viewBox="0 0 36 36" aria-hidden="true">${body}</svg>`
const shape=(fill,d)=>`<path fill="${fill}" d="${d}"/>`
const clover=svg(
  shape('#168930','M17 15H21V25H19V29H16V33H11V30H14V27H16Z')+
  [0,90,180,270].map(deg=>`<g transform="rotate(${deg} 18 17)">
    <path fill="#126c29" d="M3 9H6V5H9V2H15V4H17V17H7V15H3Z"/>
    <path fill="#3ec517" d="M3 8H6V5H9V2H15V4H17V16H8V14H3Z"/>
    <path fill="#7cf513" d="M3 8H6V5H9V2H15V11H12V13H6V11H3Z"/>
    <path fill="#c6ff4e" d="M6 5H9V2H15V5H12V8H9V11H3V8H6Z"/>
    <path fill="#f3ffb0" d="M9 2H12V5H9Z"/>
    <path fill="#36a80a" d="M12 11H15V14H12ZM15 14H17V16H15Z"/>
    </g>`).join('')+shape('#eeff65','M16 15H20V19H16Z'))
const dagger=svg(shape('#94b2dc','M10 21L27 4H33L30 13L16 26Z')+
  shape('white','M11 20L27 4H33L13 24Z')+shape('#416088','M13 24L33 4L30 13L17 26Z')+
  shape('#c44917','M3 28L12 19L17 24L8 33H3Z')+
  shape('#ffb021','M8 16L11 13L23 25L20 28ZM2 29H8V34H2Z')+shape('#ffe770','M8 16L11 13L13 15L10 18Z'))
const aim=svg(`<circle cx="18" cy="18" r="13" fill="#711331" stroke="#ff4847" stroke-width="3"/><circle cx="18" cy="18" r="10" fill="#291c3a" stroke="#ffaf7c"/>`+
  shape('#fffadc','M17 1H19V12H17ZM17 24H19V35H17ZM1 17H12V19H1ZM24 17H35V19H24Z')+
  shape('#ff4847','M15 15H21V21H15Z'))
const trophy=svg(shape('#db631e','M2 7H34V16H31V19H26V22H21V28H27V31H30V34H6V31H9V28H15V22H10V19H5V16H2ZM5 10V15H10V10ZM26 10V15H31V10Z')+
  shape('#ffbe24','M8 4H28V17H25V21H20V28H26V31H10V28H16V21H11V17H8Z')+
  shape('#ffed65','M8 4H22V15H19V20H12V17H8ZM11 27H23V30H11Z')+shape('#fff','M8 4H28V7H8ZM10 8H13V15H10Z'))
const gem=svg(shape('#7a24dd','M2 12L9 4H27L34 12V16L18 33L2 16Z')+
  shape('#d687ff','M2 12L9 4H27L34 12L18 30Z')+shape('#a652fb','M2 12H34L18 30Z')+
  shape('#ffdefe','M11 12L15 4H21L25 12L18 30Z')+shape('#fff','M9 4H15L11 12H2Z'))
const badge=(base,small)=>`<span class="duo">${base}${small}</span>`
const gun=id=>`<span class="mini-gun">${weaponIcon(id)}</span>`
const swap=svg(shape('#6be8ff','M3 8H22V3L34 12L22 20V15H3Z')+
  shape('#ffffb2','M33 21H14V16L2 25L14 33V28H33Z')+shape('#fff','M3 8H22V10H3ZM14 21H33V23H14Z'))
const wing=svg(shape('#5bbdef','M2 4H33V10H29V15H25V20H20V25H14V31H6V15H2Z')+
  shape('#e3faff','M2 4H33V8H29V10H14V13H29V15H25V17H12V20H24V22H16V25H10V29H6V15H2Z')+
  shape('#fff','M2 4H33V6H2Z'))
const chest=svg(shape('#8f401e','M3 8H6V5H30V8H33V30H3Z')+shape('#ed8320','M4 8H31V26H4Z')+
  shape('#491e26','M3 15H33V20H3Z')+shape('#ffd132','M6 5H10V29H6ZM26 5H30V29H26ZM14 13H22V22H14Z')+
  shape('#fff6a4','M6 6H29V9H6ZM14 13H22V15H14Z')+shape('#482638','M17 16H19V20H17Z'))
const cards=svg(shape('#7846f2','M6 7H22V33H6Z')+shape('#f77c27','M10 5H26V31H10Z')+
  shape('#fff4cb','M14 3H30V29H14Z')+shape('#f52f50','M16 10H19V12H24V10H28V15L22 21L16 15Z'))
const p=perkIcon
const special={
  luck:clover,blade:dagger,edge:badge(dagger,p('charge')),lunge:badge(dagger,wing),
  elite:skull,boss:badge(skull,trophy),crit:aim,critPower:badge(aim,p('power')),far:badge(p('scope'),aim),
  opener:badge(p('power'),rounds),steady:badge(rounds,p('guard')),zoom:badge(p('scope'),star),execute:badge(aim,skull),
  glide:wing,crouch:badge(p('speed'),p('armor')),strafe:badge(p('speed'),aim),focus:badge(aim,p('charge')),swap,
  xp:star,eliteXP:badge(skull,star),bossXP:trophy,card:cards,rare:chest,divine:badge(clover,gem),
  shell:badge(p('armor'),star),aura:badge(p('guard'),gem),rest:badge(heart,p('regen')),vamp:badge(skull,heart),
  feast:badge(trophy,heart),stim:badge(p('boost'),p('regen')),revive:badge(heart,wing),
  sidearm:gun('pistol'),smg:gun('smg'),rifle:gun('rifle'),marksman:gun('marksman'),railgun:gun('railgun'),
  shotgun:gun('shotgun'),minigun:gun('minigun'),plasma:gun('plasma'),close:badge(rounds,aim),relic:badge(gem,star)
}
export const skillArt=id=>special[id]??p(id)
export const token=gem.replace('#7a24dd','#d7650a').replace('#d687ff','#ffbf24').replace('#a652fb','#ff9c00').replace('#ffdefe','#fff480')
