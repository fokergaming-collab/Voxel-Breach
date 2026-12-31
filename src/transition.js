import {MathUtils} from 'three'
import {chapterIndex,CHAPTERS,CHAPTER_SIZE} from './campaign.js'
import {$} from './ui.js'
import {sfx,playScore,stopScore} from './audio.js'
import {flyover,cutState,FLIGHT_TIME,CUTS} from './flyover.js'
import {bossScene,BOSS_TIME,REVEAL} from './bossIntro.js'
import {tactics} from './hud.js'
import {skull} from './sprites.js'
import './transition.css'
import {events} from './arenaEvents.js'
import {eventArt} from './eventArt.js'
import './event.css'

const {smoothstep,lerp}=MathUtils
const two=n=>String(n).padStart(2,'0')

// Solo pauses freeze the whole shot. In co-op the scene continues through
// local menus, while combat and the run timer wait for the host.
export function beginTransition(g,leaving=false){
  const screen=$('transition'), stage=g.run.stage, chapter=chapterIndex(stage)+1
  const boss=!leaving&&g.boss?.boss?g.boss:null
  const event=!leaving&&events[g.arenaEvent]
  const gentle=matchMedia('(prefers-reduced-motion: reduce)').matches
  // A system preference softens the flyover. Only the in-game switch
  // replaces it with a still, including for settings saved before this option.
  const reduced=leaving?gentle:g.prefs.flyovers===false
  const duration=leaving?(reduced?.2:.58):event?3.4:reduced&&!g.coop?2.8:boss?BOSS_TIME:FLIGHT_TIME
  g.transition={chapter,leaving,reduced,gentle,duration,elapsed:0,started:performance.now(),from:g.pos.clone(),yaw:g.yaw,pitch:g.pitch,
    event:event?g.arenaEvent:null,short:!!event,scene:boss?bossScene(g):null}
  g.events.cancelFire()
  $('touch').style.visibility='hidden'
  $('hud').classList.add('cinema')
  $('hud').style.opacity=1
  screen.hidden=false
  screen.className=leaving?'depart':boss?'arrive encounter':'arrive'
  screen.classList.toggle('still',reduced)
  screen.classList.toggle('gentle',gentle)
  screen.style.setProperty('--accent',boss?'#'+boss.cfg.color.toString(16).padStart(6,'0'):g.arena.mapColors.accent)
  const sparks=Array.from({length:36},(_,i)=>
    '<i style="--angle:'+i*10+'deg;--reach:'+(14+i*37%47)+'vmax;--size:'+(3+i%5)+'px"></i>').join('')
  screen.innerHTML='<div class="streaks">'+sparks+'</div><div class="gate"></div>'
  if(event){
    screen.classList.add('event-shot')
    screen.style.setProperty('--accent',event.color)
    const [first,...rest]=event.name.split(' ')
    screen.innerHTML=`<section class="event-intro">
      <div class="event-kicker">${eventArt(g.arenaEvent)} Wydarzenie <i></i> Arena ${two(stage)}</div>
      <div class="event-title">${first} <strong>${rest.join(' ')}</strong></div>
      <div class="event-rule"></div>
      <div class="event-tip">${g.run.sandbox&&g.arenaEvent==='gold'?'Trening • Kryształy nie zwiększają salda.':event.tip}</div>
      <div class="event-place">${g.arena.name}</div>
    </section>`
  }else if(boss){
    screen.innerHTML=`
      <div class="shock"></div>
      <div class="flare"></div>
      <div class="boss-title">
        <div class="boss-index">${skull} Boss ${two(chapter)} <i></i> ${g.arena.name}</div>
        <div class="boss-name">${boss.name}</div>
        <div class="boss-tip">${tactics[boss.kind]}</div>
      </div>
      <div class="curtain"></div>`
    sfx(reduced?'reveal':'summon',chapter)
  }else if(!leaving){
    const steps=Array.from({length:CHAPTERS},(_,i)=>'<i class="'+(i===chapter-1?'current':i<chapter?'past':'')+'"></i>').join('')
    screen.insertAdjacentHTML('beforeend',`
      <div class="chapter-title">
        <div class="chapter-label">Etap ${two(chapter)} · ${g.arena.mapDetails.name}</div>
        <div class="chapter-name">${g.arena.name}</div>
        <div class="chapter-range">Poziomy ${two(stage)} – ${stage+CHAPTER_SIZE-1}</div>
        <div class="chapter-path">${steps}</div>
        <div class="chapter-hint">${g.arena.mechanics.hint}</div>
      </div>
      <div class="flyby"><i></i></div>`)
  }
  if(!leaving){
    playScore(g.transition)
    const note=g.coop?.guest?'Gospodarz może pominąć zapowiedź':matchMedia('(pointer:coarse)').matches?'Dotknij, aby pominąć':'<span>Spacja</span> Pomiń'
    screen.insertAdjacentHTML('beforeend',`<div class="skip-flight">${note}</div>`)
  }
  animate(g,0)
}

function animate(g,t,dt=0){
  const screen=$('transition'), {leaving,from,yaw,pitch,reduced,gentle,scene}=g.transition
  const time=g.transition.elapsed
  const motion=reduced?0:smoothstep(t,.04,.96)
  const flash=leaving?smoothstep(t,.38,.96):1-smoothstep(time,0,.46)
  screen.style.setProperty('--flash',flash)
  screen.style.setProperty('--rush',reduced?0:leaving?t:1+time*2.5)
  const cam=g.camera
  if(leaving){
    const {x,z}=g.arena.exit
    g.pos.set(lerp(from.x,x,motion),lerp(from.y,1.9,motion),lerp(from.z,z,motion))
    cam.rotation.set(pitch*(1-motion),yaw-motion*Math.atan2(Math.sin(yaw),Math.cos(yaw)),0,'YXZ')
    cam.fov=g.prefs.fov+25*motion
  }else if(g.transition.event){
    const steady=reduced||gentle
    const enter=steady?1:smoothstep(time,0,.54),exit=smoothstep(t,.76,.98)
    const glide=steady?0:1-smoothstep(t,.01,.99)
    screen.style.setProperty('--title',enter*(1-exit))
    screen.style.setProperty('--reveal',steady?1:smoothstep(time,.18,.77))
    screen.style.setProperty('--bars',1-exit)
    screen.style.opacity=1-exit
    g.pos.y=from.y+glide*3.6
    const moon=g.arenaEvent==='blood'
    const turn=moon?Math.max(.06,.46-.19*cam.aspect):-.11
    cam.rotation.set((moon?.18:-.095)*glide,-turn*glide,0,'YXZ')
    cam.fov=g.prefs.fov+glide*7
  }else if(scene){
    scene.frame(dt,time,reduced,gentle)
    const appear=reduced?1:smoothstep(time,REVEAL-.2,REVEAL+.15)
    const settle=reduced?1:smoothstep(time,REVEAL+.12,REVEAL+.43)
    const exit=smoothstep(t,.87,.96)
    screen.style.setProperty('--reveal',appear)
    screen.style.setProperty('--settle',settle)
    screen.style.setProperty('--title',appear*(1-exit))
    screen.style.setProperty('--flare',reduced?0:(gentle?.22:.78)*(1-smoothstep(Math.abs(time-REVEAL),.02,.37)))
    screen.style.setProperty('--blast',reduced||gentle?1:smoothstep(time,REVEAL-.12,REVEAL+.7))
    screen.style.setProperty('--shut',Math.max(exit,1-smoothstep(time,0,.32)))
    screen.style.setProperty('--sweep',reduced?1:smoothstep(time,REVEAL-.21,REVEAL+.67))
  }else{
    const enter=smoothstep(time,.12,.59)
    const exit=reduced?smoothstep(t,.75,.98):smoothstep(time,CUTS[0]-.52,CUTS[0]-.07)
    screen.style.setProperty('--title',enter-exit)
    screen.style.setProperty('--reveal',reduced?1:enter)
    screen.style.opacity=1-smoothstep(t,.88,.998)
    if(reduced){
      flyover(cam,g.arena,g.run.stage,1.08,g.prefs.fov)
    }else{
      flyover(cam,g.arena,g.run.stage,time,g.prefs.fov,gentle)
      const {strength,wipe}=cutState(time)
      screen.style.setProperty('--cut',strength)
      screen.style.setProperty('--travel',wipe)
      screen.style.setProperty('--bars',1-smoothstep(time,CUTS[1]+.28,FLIGHT_TIME))
    }
  }
  cam.updateProjectionMatrix()
}

// Returns true at the cut, when the caller can load the next arena.
export function updateTransition(g,dt){
  const shot=g.transition
  const before=shot.elapsed
  // Match Web Audio even on a peer whose render frames take longer than the simulation cap.
  const elapsed=g.coop?(performance.now()-shot.started)*.001:before+dt
  shot.elapsed=Math.min(shot.duration,shot.skipped?shot.duration:elapsed)
  if(!shot.reduced&&!shot.leaving&&!shot.skipped&&!shot.event){
    if(shot.scene){
      if(before<REVEAL&&shot.elapsed>=REVEAL)sfx('reveal',chapterIndex(g.run.stage)+1)
    }else for(const cut of CUTS)if(before<cut-.13&&shot.elapsed>=cut-.13)sfx('flyby')
  }
  const t=Math.min(1,shot.elapsed/shot.duration)
  animate(g,t,dt)
  g.sceneryTime+=dt
  g.arena.update(dt,g.sceneryTime,undefined,g.boss?.position)
  g.objects.update(dt,g.time+shot.elapsed,false)
  if(t<1){g.draw();return false}
  endTransition(g)
  if(!shot.leaving){
    g.pos.copy(shot.from)
    g.camera.rotation.set(shot.pitch,shot.yaw,0,'YXZ')
    g.camera.fov=g.prefs.fov
    g.camera.updateProjectionMatrix()
    g.draw()
  }
  return true
}

export function endTransition(g){
  stopScore()
  g.transition.scene?.dispose()
  $('transition').hidden=true
  $('transition').removeAttribute('style')
  $('hud').classList.remove('cinema')
  $('touch').style.visibility=''
  g.transition=null
}
