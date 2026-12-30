import {$,panel,btn} from './ui.js'

export const defaults={
  volume:62, muted:false, menuVolume:65, scoreVolume:100, scoreMuted:false,
  sensitivity:50, adsSensitivity:58, fov:64,
  shadows:true, shake:true, flyovers:true, calmChests:false, crossShape:'plus', crossColor:'#ffffff', crossSize:8,
  crossGap:5, crossWidth:2, crossEdge:true, dotColor:'#ff3547', dotSize:5,
}
// The old speaker muted both music channels (in 2.4 it set muted).
// Split its state once so subsequent changes stay independent.
export function migrateSound(prefs){
  if(prefs.muted||prefs.musicMuted){
    prefs.scoreMuted=true
    prefs.muted=false
    prefs.menuVolume=0
  }
  if(prefs.menuPaused)prefs.menuVolume=0
  delete prefs.menuPaused
  delete prefs.musicMuted
  return prefs
}
const shades=['#ffffff','#67ff92','#48ebff','#ffdb39','#ff3547','#fb80ff']
const types={plus:'Krzyż',dot:'Kropka',ring:'Okrąg',tee:'Litera T'}

function cross(p){
  const paths=[]
  if(p.crossShape==='ring')paths.push(`<circle cx="0" cy="0" style="r:calc(${p.crossGap+p.crossSize*.5}px + var(--drift,0px))"/>`)
  if(p.crossShape==='plus'||p.crossShape==='tee'){
    for(const angle of [0,90,180,270]){
      if(angle===270&&p.crossShape==='tee')continue
      paths.push(`<g transform="rotate(${angle})"><path d="M${p.crossGap} 0h${p.crossSize}" style="transform:translateX(var(--drift,0px))"/></g>`)
    }
  }
  const dot=p.crossShape==='dot'?1.5+p.crossSize*.25:1.25
  const group=(color,edge)=>`<g stroke="${color}" stroke-width="${p.crossWidth+edge*2}" stroke-linecap="round" fill="none">${paths.join('')}<circle fill="${color}" r="${dot+edge}" stroke="none"/></g>`
  return `<svg width="84" height="84" viewBox="-42 -42 84 84">${p.crossEdge?group('#101723',1.25):''}${group(p.crossColor,0)}</svg>`
}
function dot(p){
  return `<b style="--d:${p.dotSize}px;--light:${p.dotColor}"></b>`
}
export function paintSight(p){
  const shape=cross(p),lens=dot(p)
  $('reticle').innerHTML=shape
  $('optic').innerHTML=lens
  if($('demoSight')){
    $('demoSight').innerHTML=shape
    $('demoOptic').innerHTML=lens
  }
}
export function configPage(p,scope=false){
  const range=(key,title,min,max,suffix='',step=1)=>`<label class="setting">${title}<output>${p[key]}${suffix}</output>
    <input type="range" min="${min}" max="${max}" step="${step}" value="${p[key]}" id="${key}" data-suffix="${suffix}"></label>`
  const toggle=(key,title)=>`<label class="setting check">${title}<input type="checkbox" id="${key}" ${p[key]?'checked':''}></label>`
  const palette=(key,label)=>`<div class="palette"><span>${label}</span><div>${shades.map((color,i)=>`<button data-action="paint" data-key="${key}" value="${color}" aria-label="${label} – ${['biały','zielony','błękitny','żółty','czerwony','różowy'][i]}" aria-pressed="${p[key]===color}" style="--swatch:${color}"></button>`).join('')}</div></div>`
  const general=`<div class="sliders">${range('sensitivity','Czułość myszy',2,160,'%',.5)}
    ${range('adsSensitivity','Czułość przy celowaniu',5,125,'%')}
    ${range('fov','Pole widzenia',50,90,'°')}
    ${range('volume','Głośność ogólna',0,100,'%')}
    ${range('scoreVolume','Muzyka w grze',0,100,'%')}
    ${toggle('scoreMuted','Wycisz muzykę w grze')}
    ${toggle('shadows','Miękkie cienie')}${toggle('shake','Wstrząsy kamery')}
    ${toggle('flyovers','Przeloty nad mapą')}${toggle('calmChests','Ogranicz animacje skrzyń')}</div>`
  const sight=`<div class="sightDemos"><div><span id="demoSight">${cross(p)}</span><b>Z biodra</b></div>
    <div><span id="demoOptic" class="optic">${dot(p)}</span><b>Przybliżenie</b></div></div>
    <div class="shapes">${Object.entries(types).map(([v,n])=>`<button data-action="shape" value="${v}" aria-pressed="${v===p.crossShape}">${n}</button>`).join('')}</div>
    ${palette('crossColor','Kolor celownika')}${palette('dotColor','Punkt przy zbliżeniu')}
    <div class="sliders">${range('crossSize','Rozmiar',3,18)}${range('crossWidth','Grubość',1,5)}
    ${range('crossGap','Odstęp',2,13)}${range('dotSize','Rozmiar punktu',3,10)}${toggle('crossEdge','Obrys')}</div>`
  return panel('Ustawienia',`<div class="configTabs"><button data-action="general" aria-pressed="${!scope}">Gra</button>
    <button data-action="sight" aria-pressed="${scope}">Celownik</button></div>
    ${scope?sight:general}
    <div class="configFoot">${btn('restore','Domyślne','RotateCw')}${btn('back','Gotowe',null,'primary')}</div>`,'','config')
}
