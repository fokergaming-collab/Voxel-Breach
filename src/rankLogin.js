import './rankLogin.css'
import {logo} from './logo.js'
import {icon,square} from './ui.js'
import {MIN_PASSWORD_LENGTH,normalizeName} from './rankRules.js'
import {legacyProfile} from './ranking.js'
import {profile,accountName} from './profileStore.js'

const glyphs={
  player:`<path fill="#557cb7" d="M4 3h2V1h8v2h2v8h-2v2H6v-2H4zM1 19v-4h3v-2h3v2h6v-2h3v2h3v4z"/>
    <path fill="#b9ddff" d="M5 4h2V2h6v2h2v2H5zm0 6h3v1h4v-1h3v1h-2v2H7v-2H5zM2 16h3v-2h2v2h6v-2h2v2h3v2H2z"/>
    <path fill="#081727" d="M4 6h12v4h-4v1H8v-1H4z"/><path fill="#4bf9ff" d="M5 7h10v2H5z"/><path fill="white" d="M6 7h4v1H6z"/>`,
  lock:`<path fill="#8db7ec" d="M5 9V3h2V1h6v2h2v6h-2V4h-2V3H9v1H7v5z"/>
    <path fill="#d87922" d="M3 8h14v11H3z"/><path fill="#ffbd45" d="M3 8h13v9H3z"/>
    <path fill="#ffec96" d="M3 8h13v2H5v5H3z"/><path fill="#643517" d="M8 11h4v3h-1v2H9v-2H8z"/>`,
  eye:`<path fill="currentColor" fill-rule="evenodd" d="M0 9h2V7h2V5h3V4h6v1h3v2h2v2h2v3h-2v2h-2v1h-3v1H7v-1H4v-1H2v-2H0zm3 0v3h2v1h2v1h6v-1h2v-1h2V9h-2V8h-2V7H7v1H5v1zM8 8h4v4H8z"/>`,
  key:`<path fill="#fcb044" fill-rule="evenodd" d="M1 7h2V5h6v2h2v2h8v6h-2v-3h-2v2h-2v-2h-2v2H9v2H3v-2H1zm3 1v5h4V8z"/><path fill="#ffef93" d="M3 5h6v2H3zM11 9h8v1h-8z"/>`,
  cloud:`<path fill="#4281b4" d="M1 10h2V8h2V5h2V3h6v2h2v4h2v1h2v6h-2v1H3v-1H1z"/>
    <path fill="#79f5fc" d="M1 10h2V8h2V5h2V3h6v2h2v4h2v1h2v4H1z"/><path fill="#124b6b" d="M9 7h2v2h2v2h-2v5H9v-5H7V9h2z"/>`
}
const glyph=id=>`<svg class="authGlyph" aria-hidden="true" viewBox="0 0 20 20" shape-rendering="crispEdges">${glyphs[id]}</svg>`
const brand=logo.replaceAll('VOXEL','authVOXEL').replaceAll('BREACH','authBREACH')
export function loginPage(){
  return `<section class="authScene">
    <div class="authEmbers" aria-hidden="true">${Array.from({length:26},(_,i)=>`<i style="left:${(i*41)%98}%;bottom:${(i*17)%67}%;animation-delay:-${i*.63}s"></i>`).join('')}</div>
    <div class="authStack">${brand}<div class="authFrame"></div></div>
  </section>`
}
const field=(id,text,g,placeholder,autocomplete,secret=false)=>`<label class="authField">
    <span>${text}</span>
    <span class="authBox">${glyph(g)}<input id="${id}" type="${secret?'password':'text'}" name="${id}" autocomplete="${autocomplete}"
      autocapitalize="off" spellcheck="false" autocorrect="off" placeholder="${placeholder}" required maxlength="${secret?128:64}"
      ${secret?`minlength="${MIN_PASSWORD_LENGTH}"`:''}>
      ${secret?`<button type="button" class="authEye" aria-label="Pokaż hasło" aria-pressed="false">${glyph('eye')}</button>`:''}
    </span>
  </label>`
const errorBox='<p id="rankError" role="alert"></p>'
const submit=label=>`<button class="btn primary" type="submit" id="rankSubmit"><span>${label}</span>${icon('ChevronsRight')}</button>`
const hint=`<p class="authNote">Wybierz publiczną nazwę gracza. Użyj 3–16 znaków, w tym przynajmniej jednej litery.</p>`
function readPassword(root){
  const password=root.querySelector('#rankPassword').value
  if(password.length<MIN_PASSWORD_LENGTH||!password.trim())throw Error(`Hasło musi mieć co najmniej ${MIN_PASSWORD_LENGTH} znaków.`)
  return password
}
function passwordButtons(root){
  for(const toggle of root.querySelectorAll('.authEye')){
    toggle.onclick=e=>{
      e.preventDefault()
      const input=toggle.previousElementSibling
      const reveal=input.type==='password'
      input.type=reveal?'text':'password'
      toggle.setAttribute('aria-pressed',String(reveal))
      toggle.setAttribute('aria-label',reveal?'Ukryj hasło':'Pokaż hasło')
    }
  }
}
function handle(form,action){
  const error=form.querySelector('#rankError')
  form.oninput=()=>error.textContent=''
  form.onsubmit=async e=>{
    e.preventDefault()
    if(form.inert)return
    error.textContent=''
    form.inert=true
    form.setAttribute('aria-busy','true')
    try{await action()}
    catch(err){error.textContent=err.message||'Nie udało się połączyć.'}
    finally{form.inert=false;form.removeAttribute('aria-busy')}
  }
  passwordButtons(form)
}
function showCode(root,code,next,reset=false){
  root.innerHTML=`<div class="authCode">
    ${glyph('key')}<h2>Kod odzyskiwania</h2>
    <p>${reset?'Hasło zmienione. Poprzedni kod już nie działa. ':''}Zapisz ten jednorazowy kod poza grą. Pozwoli Ci ustawić nowe hasło bez e-maila.</p>
    <code id="recoveryCode"></code>
    <button id="copyCode">${icon('Copy')} Kopiuj kod</button>
    <p class="authNote">Nie udostępniaj kodu innym graczom. Wyświetlimy go tylko raz.</p>
    <button id="codeContinue" class="btn primary">${reset?'Przejdź do logowania':'Kod zapisany, dalej'} ${icon('ChevronsRight')}</button>
  </div>`
  const output=root.querySelector('code'),copy=root.querySelector('#copyCode')
  output.textContent=code
  copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(code);copy.textContent='Skopiowano'}
    catch{
      const range=document.createRange()
      range.selectNodeContents(output)
      window.getSelection().removeAllRanges()
      window.getSelection().addRange(range)
      copy.textContent='Skopiuj zaznaczony kod'
    }
  }
  root.querySelector('#codeContinue').onclick=next
  root.closest('#screen').scrollTop=0
}
export function mountLogin(screen,board,enter,skip,reason=''){
  const root=screen.querySelector('.authFrame'),legacy=legacyProfile()
  function draw(mode,name=''){
    const claim=mode==='claim',login=mode==='login',register=mode==='register',recover=mode==='recover'
    const title=claim?'Zabezpiecz profil':recover?'Odzyskaj konto':''
    const tabs=`<div class="authTabs">
      <button type="button" data-auth="login" aria-pressed="${login}">Logowanie</button>
      <button type="button" data-auth="register" aria-pressed="${register}">Rejestracja</button>
    </div>`
    root.innerHTML=`<form id="rankLogin" novalidate>
      ${title?`<h2>${title}</h2>`:tabs}
      ${claim?'<p class="authNote">Ustaw hasło, aby zachować swój nick, ranking i zapisy na innych urządzeniach.</p>':register?hint:''}
      ${field('rankName','Nazwa gracza','player','Twój nick','username')}
      ${recover?field('rankCode','Kod odzyskiwania','key','Wklej jednorazowy kod','off'):''}
      ${field('rankPassword',recover?'Nowe hasło':'Hasło','lock',login?'Wpisz hasło':`Minimum ${MIN_PASSWORD_LENGTH} znaków`,login?'current-password':'new-password',true)}
      ${login?'':field('rankConfirm','Powtórz hasło','lock','Wpisz hasło ponownie','new-password',true)}
      <div class="authOptions">
        ${recover?'':'<label><input id="rankRemember" type="checkbox" checked>Zapamiętaj mnie</label>'}
        ${login?'<button type="button" data-auth="recover">Nie pamiętam hasła</button>':''}
      </div>
      ${errorBox}${submit(login?'Zaloguj się':register?'Utwórz konto':recover?'Zmień hasło':'Zapisz hasło')}
      ${title?'<button type="button" data-auth="login">Wróć do logowania</button>':''}
      ${legacy&&!claim?'<button type="button" data-auth="claim">Zabezpiecz stary profil</button>':''}
      <button type="button" id="rankOffline">${icon('Play')} Graj offline</button>
    </form>`
    const form=root.querySelector('form'),user=form.querySelector('#rankName')
    user.value=claim?legacy.name:name
    user.readOnly=claim&&!!legacy.name
    form.querySelector('#rankError').textContent=reason
    reason=''
    for(const btn of form.querySelectorAll('[data-auth]'))btn.onclick=()=>draw(btn.dataset.auth,user.value)
    form.querySelector('#rankOffline').onclick=skip
    handle(form,async()=>{
      const name=normalizeName(user.value)
      if(!name)throw Error('Użyj 3–16 znaków, w tym litery. Dozwolone są też cyfry, myślnik i podkreślenie.')
      const password=readPassword(form)
      if(!login&&password!==form.querySelector('#rankConfirm').value)throw Error('Hasła muszą być takie same.')
      const code=form.querySelector('#rankCode')?.value
      if(recover&&!code.trim())throw Error('Wpisz kod odzyskiwania konta.')
      const result=await board.authenticate({action:mode,name,password,code,remember:!!form.querySelector('#rankRemember')?.checked})
      if(result.code)showCode(root,result.code,recover?()=>draw('login',name):enter,recover)
      else enter()
    })
    screen.scrollTop=0
  }
  draw(legacy?.name?'claim':'login')
}

export function accountButton(){
  return `<button type="button" id="accountButton" class="square">${glyph('player')}<span></span></button>`
}
export function updateAccount(button){
  const player=profile(),label=accountName()||'Zaloguj się'
  button.querySelector('span').textContent=label
  button.dataset.status=!player?'guest':player.failure||player.conflict||player.storageError?'error':player.dirty?'saving':'saved'
  button.title=player?'Konto • '+label+(button.dataset.status==='error'?' • Sprawdź synchronizację':''):label
  button.setAttribute('aria-label',button.title)
}
export function accountPage(){
  return `<section class="panel profilePanel">${square('back','X','Wróć')}<h2>Moje konto</h2><div class="accountBody"></div></section>`
}
export function mountAccount(screen,board,{exit,login,reload}){
  const player=profile(),root=screen.querySelector('.accountBody')
  const status=player.conflict?'W chmurze jest inny zapis. Wybierz wersję, którą chcesz zachować. Druga zostanie zastąpiona.':
    player.storageError&&player.dirty?'Nie udało się utworzyć lokalnej kopii. Zapisz grę w chmurze przed zamknięciem.':
    player.failure?.message|| (player.dirty?'Zmiany czekają na synchronizację.':'Wszystkie zapisy są w chmurze.')
  function details(cloud){
    const stages=[1,2,3].map(i=>cloud['slot'+i]?.run?.stage||'–')
    return 'Areny '+stages.join(' / ')+' · '+(cloud.stats?.kills||0)+' elim.'
  }
  root.innerHTML=`<h3>${glyph('player')} ${accountName()}</h3>
    <p class="syncInfo">${glyph('cloud')} <span></span></p>
    <div class="profileActions">
    ${player.conflict?`<p>Chmura · ${details(player.conflict.cloud)}</p><button id="useCloud" class="btn">Wczytaj z chmury</button>
      <p>To urządzenie · ${details(player.cloud)}</p><button id="useLocal" class="btn">Zachowaj lokalny zapis</button>`:
    player.failure?.kind==='session'?'<button class="btn" id="renew">Zaloguj się ponownie</button>':
    `<button class="btn" id="syncNow">${icon('Save')} Zapisz w chmurze</button>
    <button class="btn" id="rotateCode">${glyph('key')} Nowy kod odzyskiwania</button>
    <button class="btn" id="logoutButton">${icon('DoorOpen')} Wyloguj się</button>`}
    </div>${errorBox}`
  root.querySelector('.syncInfo span').textContent=status
  const bind=(id,fn)=>{
    const button=root.querySelector('#'+id)
    if(button)button.onclick=async()=>{
      screen.inert=true
      try{await fn()}
      catch(e){
        if(player.conflict||player.failure?.kind==='session')reload()
        else root.querySelector('#rankError').textContent=e.message
      }finally{screen.inert=false}
    }
  }
  bind('syncNow',async()=>{await board.sync();reload()})
  bind('useCloud',async()=>{await board.resolve(true);exit()})
  bind('useLocal',async()=>{await board.resolve(false);exit()})
  bind('logoutButton',async()=>{await board.logout();login()})
  bind('renew',login)
  bind('rotateCode',()=>{
    root.innerHTML=`<form novalidate><p>Poprzedni kod przestanie działać. Potwierdź zmianę hasłem.</p>
      ${field('rankPassword','Hasło','lock','Wpisz hasło','current-password',true)}${errorBox}${submit('Utwórz nowy kod')}</form>`
    handle(root.querySelector('form'),async()=>{
      // Keep Escape and the back button from hiding a newly issued code.
      screen.inert=true
      try{
        const {code}=await board.authenticate({action:'rotate',name:player.name,password:readPassword(root)})
        showCode(root,code,reload)
      }finally{screen.inert=false}
    })
  })
}
