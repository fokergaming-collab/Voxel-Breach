import {REVEAL} from './bossIntro.js'
import {CUTS} from './flyover.js'

// Edit points in the existing Sound recordings, in seconds. Use the musical
// tail rather than stretching MP3 padding or the silence after each sting.
const themes=[
  // in, end, gain, start of the short title excerpt
  [.02,5.84,.41,2.95], // bazaar
  [.02,5.94,.47,.29],  // jungle
  [.03,5.9,.51,2.89],  // crater
  [.03,3.54,.48,.12],  // harbour
  [.04,5.81,.49,0],    // ice pass
  [.16,5.87,.6,.18],   // sakura
  [.02,5.87,.52,3.01], // neon
  [.02,5.41,.57,2.48], // valley
  [.04,3.38,.38,.04],  // giant forest
  [.06,5.93,.48,2.17], // abyss
]

// The first camera move quotes the chapter in a darker register. Crossfade
// into the battle phrase with its downbeat on the name and crest reveal.
// Recording, downbeat, playback rate, chapter excerpt, excerpt rate.
const entrances=[
  [10,2.3,.91,2.98,.75], // brass fanfare
  [11,1.91,.92,3.95,.83], // skin drums
  [11,1.91,.79,.02,.71], // anvil
  [10,2.3,.79,.03,.77], // low horns
  [12,1.74,.9,.03,.8], // chimes
  [11,1.91,.96,.18,.89], // plucked strings
  [11,1.91,.98,2.99,.94], // synth pulse
  [10,2.3,.9,2.5,.87], // frame drum
  [12,1.34,1.06,.02,.68], // spectral woodwind
  [12,1.99,.81,.06,.65], // low strings
]

export function scorePlan({chapter,duration,scene,short,offset=0}){
  const i=chapter-1
  const [start,end,volume,title]=themes[i]
  const tracks=[]
  function add(id,at,until,from,rate,level,attack=.03,fade=.28){
    tracks.push({id,at,until,from,rate,level,attack,fade})
  }
  if(scene){
    const [id,beat,rate,from,pitch]=entrances[i]
    // The static solo title is already visible at t=0. Keep a brief
    // pickup here instead of chopping off the closing beat.
    const reveal=duration<=2.8?.29:REVEAL
    add(i,0,reveal+.16,from,pitch,volume*.87,.04,.32)
    const pickup=Math.min(reveal,beat/rate,.67)
    add(id,reveal-pickup,duration,beat-pickup*rate,rate,.63,pickup,.28)
  }else if(short||duration<=2.8){
    // Restrict alternation on ordinary arenas to a voiced part of the cue.
    const from=short?start+offset%Math.max(.1,end-start-duration):title
    add(i,0,duration,from,1,short?volume*.58:volume,.045,.22)
  }else if(i===3||i===8){
    // Both masters go silent early. Answer the opening call on the low
    // tracking shot with the percussive phrase in a lower register.
    const cut=CUTS[0]+.51
    add(i,0,cut+.69,start,.94,volume,.025,.64)
    const from=i===3?1.06:1.55
    add(i,cut,duration,from,(end-from)/(duration-cut),volume*1.07,.23,.33)
  }else add(i,0,duration,start,(end-start)/duration,volume)
  return tracks
}
