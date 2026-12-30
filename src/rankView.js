import './rankView.css'
import {rankModes,rankPoints,unlocks} from './rankRules.js'
import {icon,square} from './ui.js'

// Draw the same little cup at two resolutions in the menu and in the full table.
const cup=`<svg class="rankCup" viewBox="0 0 32 28" shape-rendering="crispEdges" aria-hidden="true">
  <path fill="#612c1e" d="M7 1h18v2h5v7h-2v3h-3v2h-4v2h-2v4h4v2h2v4H7v-4h2v-2h4v-4h-2v-2H7v-2H4v-3H2V3h5z"/>
  <path fill="#18253b" d="M5 6h3v5H7V9H5zm19 0h3v3h-2v2h-1z"/>
  <path fill="#ffb02c" d="M3 4h6v2H5v3h2v2h2v2H6v-2H4V9H3zm20 0h6v5h-1v2h-2v2h-3v-2h2V9h2V6h-4zM14 15h4v6h3v2H11v-2h3z"/>
  <path fill="#da5718" d="M8 3h16v8h-1v3h-2v1h-2v2h-6v-2h-2v-1H9v-3H8z"/>
  <path fill="#ff9920" d="M9 3h14v8h-2v2h-2v2h-6v-2h-2v-2H9z"/>
  <path fill="#ffd43f" d="M9 4h11v7h-2v2h-5v-1h-2v-2H9zm6 14h1v3h-1zM8 2h16v2H8zM10 21h12v2H10z"/>
  <path fill="#fffaac" d="M8 2h13v1H8zm2 3h2v4h-2zm1 16h6v1h-6zM3 4h4v1H3zm22 0h4v1h-4z"/>
  <path fill="#a94519" d="M15 5h2v2h2v2h-2v2h-2V9h-2V7h2z"/>
  <path fill="#fff49e" d="M15 6h2v2h-2z"/>
  <path fill="#8a4930" d="M8 23h16v3H8z"/><path fill="#ffbb3c" d="M12 24h8v2h-8z"/>
  <path fill="#fff8b7" d="M2 14h1v2h2v1H3v2H2v-2H0v-1h2zm26 4h1v1h1v1h-1v1h-1v-1h-1v-1h1zM26 0h2v2h-2z"/>
</svg>`
const number=n=>n.toLocaleString('pl-PL')
const pageSize=50

// Nicknames come from other players. Insert them as text, even on an older server.
function fillName(el,row){
  const name=el.querySelector('.rankName')
  if(row.name!=='*****'){
    name.title=name.textContent=row.name
    return
  }
  const mask=document.createElement('span')
  mask.className='rankMask'
  mask.setAttribute('role','img')
  mask.setAttribute('aria-label','Ukryta nazwa gracza')
  mask.textContent=row.name
  name.title='Ukryta nazwa gracza'
  name.append(mask)
}

const modeButtons=`<div class="rankModes" role="group" aria-label="Tryb gry">
  ${Object.entries(rankModes).map(([mode,label])=>
    `<button type="button" data-mode="${mode}">${label}</button>`).join('')}
</div>`

function bindModes(parent,choose){
  const group=parent.querySelector('.rankModes')
  const buttons=[...group.querySelectorAll('button')]
  function select(mode){
    for(const button of buttons)button.setAttribute('aria-pressed',String(button.dataset.mode===mode))
  }
  buttons.forEach((button,index)=>{
    button.onclick=()=>{
      if(button.getAttribute('aria-pressed')==='true')return
      select(button.dataset.mode)
      choose(button.dataset.mode)
    }
    button.onkeydown=e=>{
      const step={ArrowLeft:-1,ArrowRight:1,Home:-index,End:buttons.length-1-index}[e.key]
      if(step===undefined)return
      e.preventDefault()
      e.stopPropagation()
      const target=buttons[(index+step+buttons.length)%buttons.length]
      target.focus()
      target.click()
    }
  })
  return select
}

export function mountRanking(menu,onOpen,onMode){
  const widget=document.createElement('section')
  widget.id='rankWidget'
  widget.setAttribute('aria-label','Ranking graczy')
  widget.innerHTML=`<button class="rankOpen">
    <span class="rankTitle">${cup} Ranking <b>Top 10</b>${icon('ChevronsRight')}</span>
    <span class="rankTop"></span><span class="rankSelf"></span>
  </button>${modeButtons}`
  const open=widget.querySelector('.rankOpen')
  open.addEventListener('click',onOpen)
  const select=bindModes(widget,mode=>{
    render(null,mode)
    onMode(mode)
  })
  menu.append(widget)
  const top=widget.querySelector('.rankTop'),self=widget.querySelector('.rankSelf')
  function render(data,mode='solo'){
    select(mode)
    open.setAttribute('aria-label',`Ranking ${rankModes[mode]} • Zobacz pełną listę`)
    const me=data?.me
    self.innerHTML=me?`<span>#${number(me.rank)}</span> Ty <span class="rankName"></span><b>${number(me.score)} pkt</b>`:
      !data?'Wczytywanie…':data.error?'Ranking niedostępny':data.unranked?'Poza rankingiem':
      data.total?(data.notPlayed?'Brak wyniku':'Zobacz ranking'):'Brak wyników'
    if(me)fillName(self,me)
    top.replaceChildren()
    top.hidden=!data?.rows?.length
    if(top.hidden)return
    for(const row of data.rows.slice(0,10)){
      const el=document.createElement('span')
      el.className='rankMini'
      el.classList.toggle('isMine',row.rank===me?.rank)
      el.innerHTML=`<span class="rankPlace">${row.rank}</span><span class="rankName"></span><b>${number(row.score)}</b>`
      fillName(el,row)
      top.append(el)
    }
  }
  render(null)
  return render
}

export function rankingPage(){
  return `<section class="panel rankPage" aria-label="Ranking graczy">
    <header>${cup}<div><h2>Ranking graczy</h2>
      <p>Najwyższa arena × ${rankPoints.arena} pkt · Eliminacja +${rankPoints.kill} pkt · Odkrycie +${rankPoints.discovery} pkt · Premia za bossa +${rankPoints.boss} pkt</p></div>
      ${square('back','X','Wróć')}
    </header>
    ${modeButtons}
    <div class="rankPersonal"></div>
    <div class="rankGrid rankHead"><span>#</span><span>Gracz</span><span class="rankArena">Arena</span><span class="rankItems">Odkrycia</span><span class="rankKills">Eliminacje</span><span class="rankBosses">Bossowie</span><span>Wynik</span></div>
    <div class="rankRows" tabindex="0" aria-label="Miejsca w rankingu"></div>
    <div class="rankControls" hidden>
      <button class="square" data-page="prev" aria-label="Poprzednia strona">${icon('ChevronLeft')}</button>
      <span class="rankCount" role="status"></span>
      <button class="square" data-page="next" aria-label="Następna strona">${icon('ChevronRight')}</button>
      <form class="rankJump">
        <label for="rankNumber">Miejsce</label>
        <input id="rankNumber" aria-label="Miejsce" type="number" inputmode="numeric" min="1" required placeholder="#">
        <button class="square" aria-label="Przejdź do miejsca">${icon('MoveRight')}</button>
      </form>
    </div>
  </section>`
}

function entry(row,me){
  const el=document.createElement('details')
  el.className='rankRow'
  el.dataset.rank=row.rank
  el.classList.toggle('isMine',row.rank===me?.rank)
  el.innerHTML=`<summary class="rankGrid">
    <span class="rankPlace">${number(row.rank)}</span><span class="rankName"></span>
    <span class="rankArena">${row.best}</span><span class="rankItems">${unlocks(row)}</span>
    <span class="rankKills">${number(row.kills)}</span><span class="rankBosses">${number(row.bosses)}</span>
    <b>${number(row.score)}</b>${icon('ChevronRight')}
  </summary>
  <div class="rankBreakdown">
    <span>Bronie <b>${row.weapons}</b></span><span>Klasy <b>${row.classes}</b></span>
    <span>Umiejętności <b>${row.skills}</b></span><span>Skórki <b>${row.skins}</b></span>
    <span class="rankMore">Eliminacje <b>${number(row.kills)}</b></span>
    <span class="rankMore">Bossowie <b>${number(row.bosses)}</b></span>
    <span class="rankExtra">Arena <b>${row.best}</b></span>
    <span class="rankExtra">Odkrycia <b>${unlocks(row)}</b></span>
  </div>`
  fillName(el,row)
  return el
}

export function mountDetails(screen,load,signUp,mode='solo',onMode){
  const page=screen.querySelector('.rankPage')
  const rows=page.querySelector('.rankRows'),self=page.querySelector('.rankPersonal')
  const controls=page.querySelector('.rankControls'),count=controls.querySelector('.rankCount')
  const prev=controls.querySelector('[data-page=prev]'),next=controls.querySelector('[data-page=next]')
  const jump=controls.querySelector('.rankJump'),input=jump.querySelector('input')
  const head=page.querySelector('.rankHead')
  let request=0
  const select=bindModes(page,choice=>{
    mode=choice
    onMode(mode)
    go()
  })
  select(mode)
  function personal(me,unranked=false){
    self.hidden=false
    if(unranked||!me&&!signUp){
      self.textContent=unranked?'To konto nie bierze udziału w rankingu.':
        `Zagraj w trybie ${rankModes[mode]}, aby zdobyć miejsce.`
      return
    }
    self.replaceChildren()
    const button=document.createElement('button')
    if(me){
      button.innerHTML=`<span>Twoje miejsce</span><strong>#${number(me.rank)}</strong><span class="rankName"></span><b>${number(me.score)} pkt</b>${icon('Target')}`
      button.title='Pokaż moje miejsce w rankingu'
      fillName(button,me)
      button.onclick=()=>go(me.rank)
    }else{
      button.innerHTML='Dołącz do rankingu'+icon('ChevronsRight')
      button.onclick=signUp
    }
    self.append(button)
  }
  async function go(target){
    // A previous page or mode may take longer to load than the new selection.
    const id=++request
    const start=target?Math.floor((target-1)/pageSize)*pageSize:0
    self.hidden=controls.hidden=head.hidden=true
    rows.setAttribute('aria-label','Ranking '+rankModes[mode])
    rows.innerHTML='<div class="rankStatus" role="status">Wczytywanie…</div>'
    let data
    try{data=await load(start)}
    catch{
      if(request!==id||!page.isConnected)return
      if(signUp)personal(null)
      rows.innerHTML='<div class="rankStatus" role="alert">Nie udało się pobrać rankingu.<button class="btn">Spróbuj ponownie</button></div>'
      rows.querySelector('button').onclick=()=>go(target)
      return
    }
    if(request!==id||!page.isConnected)return
    const {total,rows:list,me,offset}=data
    personal(me,data.unranked)
    if(!total){
      rows.innerHTML=`<div class="rankStatus" role="status">Brak wyników w trybie ${rankModes[mode]}.</div>`
      return
    }
    rows.replaceChildren(...list.map(row=>entry(row,me)))
    rows.scrollTop=0
    controls.hidden=head.hidden=false
    count.textContent=`${number(offset+1)}–${number(offset+list.length)} z ${number(total)}`
    input.max=total
    input.value=''
    prev.disabled=!offset
    next.disabled=offset+list.length>=total
    prev.onclick=()=>go(offset-pageSize+1)
    next.onclick=()=>go(offset+pageSize+1)
    if(target){
      const selected=rows.querySelector('[data-rank="'+target+'"]')
      selected?.querySelector('summary').focus({preventScroll:true})
      selected?.scrollIntoView({block:'center'})
    }
  }
  jump.onsubmit=e=>{
    e.preventDefault()
    input.blur()
    go(input.valueAsNumber)
  }
  return go()
}
