import './rankLogin.css'
import {logo} from './logo.js'
import {icon} from './ui.js'
import {normalizeName} from './rankRules.js'

// Draw half the insignia on a pixel grid, then mirror it around the visor.
const half=`
  <path fill="#091529" d="M37 3H44V36H37V34H33V32H29V30H23V28H19V26H15V24H11V20H8V16H5V12H2V7H10V9H16V11H22V13H28V9H31V6H37Z"/>
  <path fill="#d35216" d="M4 9H10V11H16V13H22V15H28V28H23V26H19V24H15V22H13V20H10V16H7V12H4Z"/>
  <path fill="#ff9e21" d="M4 9H10V11H16V13H22V15H28V26H23V24H19V22H15V20H12V17H9V14H6V12H4Z"/>
  <path fill="#ffdf72" d="M4 9H10V11H16V13H22V15H28V17H21V15H15V13H9V11H4Z"/>
  <path fill="#772824" d="M7 14H12V16H17V18H22V20H17V18H12V16H7ZM12 20H17V22H22V24H17V22H12Z"/>
  <path fill="#091529" d="M25 14H30V29H27V26H25Z"/>
  <path fill="#547298" d="M38 5H44V34H38V32H34V30H31V25H27V16H30V10H33V8H38Z"/>
  <path fill="#aec9df" d="M38 5H44V14H30V10H33V8H38ZM27 17H30V23H27ZM32 22H37V25H40V28H34V26H32ZM39 30H44V33H39Z"/>
  <path fill="#f3faff" d="M38 5H44V8H36V10H33V8H38ZM32 10H35V13H32ZM32 22H35V25H32Z"/>
  <path fill="#264367" d="M38 10H44V14H39V12H38ZM29 16H31V25H29ZM36 28H40V30H36Z"/>
  <path fill="#071729" d="M31 14H44V27H41V25H38V23H35V21H31ZM40 28H44V31H40Z"/>
  <path fill="#087ac4" d="M33 16H44V24H41V22H38V20H33Z"/>
  <path fill="#2af5ff" d="M33 16H44V21H40V20H37V19H33Z"/>
  <path fill="#e1ffff" d="M33 16H40V17H37V18H33Z"/>
  <path fill="#ff9e21" d="M41 5H44V12H42V9H41ZM32 26H34V29H32Z"/>
  <path fill="#ffdb6c" d="M41 5H44V7H41ZM18 3H20V5H22V7H20V9H18V7H16V5H18ZM8 27H10V29H8Z"/>
  <path fill="#85fbff" d="M22 31H24V33H26V35H24V37H22V35H20V33H22ZM27 4H29V6H27Z"/>`
const insignia=`<svg aria-hidden="true" viewBox="0 0 88 40" shape-rendering="crispEdges">
  <g id="rankWing">${half}</g><use href="#rankWing" transform="translate(88 0) scale(-1 1)"/>
</svg>`

export function loginPage(){
  const title=logo.replaceAll('VOXEL','loginVOXEL').replaceAll('BREACH','loginBREACH')
  return `<section class="rank-login" aria-labelledby="rankTitle">
    ${title}
    <form class="panel" id="rankLogin" novalidate>
      <header>
        ${insignia}
        <h2 id="rankTitle">Wybierz nazwę gracza</h2>
        <p>Twoja unikalna nazwa i wynik trafią do publicznego rankingu. Ta przeglądarka zapamięta Twoją nazwę.</p>
      </header>
      <div class="rank-fields">
        <label>${icon('Users')}
          <input id="rankName" aria-label="Nazwa gracza" aria-describedby="rankHelp rankError" required
            placeholder="np. KamilKOX" autocomplete="nickname" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go">
        </label>
        <p id="rankHelp">3–16 znaków · litery, cyfry, myślnik lub podkreślenie</p>
        <p id="rankError" role="alert"></p>
        <button id="rankSubmit" class="btn primary" type="submit"><span>Zaloguj bez hasła</span>${icon('ChevronsRight')}</button>
        <button id="rankOffline" type="button">Graj offline</button>
      </div>
    </form>
  </section>`
}

export function mountLogin(screen,submit,skip,reason=''){
  const form=screen.querySelector('#rankLogin')
  const input=form.querySelector('#rankName'),error=form.querySelector('#rankError')
  const join=form.querySelector('#rankSubmit'),offline=form.querySelector('#rankOffline')
  const label=join.querySelector('span')
  error.textContent=reason
  if(matchMedia('(pointer:fine)').matches)input.focus()
  offline.onclick=()=>skip()
  input.oninput=()=>{
    error.textContent=''
    input.removeAttribute('aria-invalid')
  }
  form.onsubmit=async event=>{
    event.preventDefault()
    if(join.disabled)return
    const name=normalizeName(input.value)
    if(!name){
      input.setAttribute('aria-invalid','true')
      error.textContent='Wpisz 3–16 znaków bez spacji, w tym co najmniej jedną literę.'
      input.focus()
      return
    }
    input.value=name
    input.readOnly=offline.disabled=join.disabled=true
    error.textContent=''
    label.textContent='Łączenie…'
    try{
      await submit(name)
    }catch(err){
      input.readOnly=offline.disabled=join.disabled=false
      label.textContent='Zaloguj bez hasła'
      error.textContent=err?.message||'Nie udało się połączyć. Spróbuj ponownie lub zagraj offline.'
      input.focus()
    }
  }
}
