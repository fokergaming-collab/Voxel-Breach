// Two rows of hand-drawn block lettering, with a stepped 3D edge.
const paths = {
  V:'M0 0H25L40 63L56 0H80L55 88H25Z',
  O:'M10 0H70L80 10V78L70 88H10L0 78V10ZM25 20V68H55V20Z',
  X:'M0 0H28L40 24L52 0H80L56 43L80 88H52L40 62L28 88H0L24 43Z',
  E:'M0 0H80V20H25V34H70V53H25V68H80V88H0Z',
  L:'M0 0H26V67H80V88H0Z',
  B:'M0 0H69L79 10V36L70 44L80 52V78L70 88H0ZM25 18V35H54V18ZM25 52V70H55V52Z',
  R:'M0 0H69L79 10V48L68 58L80 88H53L43 60H25V88H0ZM25 20V41H54V20Z',
  A:'M0 88L23 0H57L80 88H54L51 73H29L26 88ZM33 54H47L40 20Z',
  C:'M10 0H70L80 10V35H55V20H25V68H55V52H80V78L70 88H10L0 78V10Z',
  H:'M0 0H25V33H55V0H80V88H55V54H25V88H0Z',
}
function row(name,y,depth) {
  const size=504/(name.length*86-6)
  const shape=[...name].map((letter,i)=>'<path fill-rule="evenodd" transform="translate('+i*86+')" d="'+paths[letter]+'"/>').join('')
  const layer=(dy,fill,stroke,width=0)=>'<use href="#'+name+'" y="'+dy+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'"/>'
  const dark='#0a0f18'
  return '<g transform="translate(0 '+y+') scale('+size+' 1)"><defs><g id="'+name+'">'+shape+'</g></defs>'+
    layer(depth,dark,dark,10)+layer(0,dark,dark,10)+
    Array.from({length:depth},(_,i)=>layer(depth-i,name==='VOXEL'?'#828c9d':'#ac3a0c',dark,0)).join('')+
    layer(0,'url(#'+name+'Face)','none')+'</g>'
}
export const logo = `<h1 aria-label="Voxel Breach"><svg viewBox="0 0 542 215" aria-hidden="true">
<defs>
<linearGradient id="VOXELFace" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".58" stop-color="#fff"/><stop offset="1" stop-color="#e2e8ee"/></linearGradient>
<linearGradient id="BREACHFace" x2="0" y2="1"><stop stop-color="#ffab31"/><stop offset=".55" stop-color="#ff7819"/><stop offset="1" stop-color="#ff5910"/></linearGradient>
</defs><g transform="translate(29 6) skewX(-6)">${row('VOXEL',0,10)}${row('BREACH',100,11)}</g></svg></h1>`
