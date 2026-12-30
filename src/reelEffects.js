// The strip runs on its own timeline. Every click reuses two short spark
// showers, anchored to the stationary catches above and below the strip.
export function mountReelEffects(root,reduced){
  if(reduced)return {tick(){},lock(){},pause(){},dispose(){}}

  const frame=root.querySelector('.reel-frame')
  const emitters=[],flashes=[]
  for(const edge of ['top','bottom']){
    const emitter=document.createElement('div')
    emitter.className='reel-emitter '+edge
    emitter.innerHTML='<div class="reel-rail"></div><div class="reel-arc"></div><div class="reel-arc"></div><div class="reel-flare"></div>'
    const flare=emitter.lastElementChild
    // Hot fragments carried away from each catch by the fast strip.
    // One bank per edge, faded out before the last few individual clicks.
    const jets=document.createElement('div')
    jets.className='reel-jets'
    jets.innerHTML=Array.from({length:10},(_,i)=>
      `<i style="--lift:${3+i*7%11}vh;--length:${5+i*3%8}vw;animation-delay:-${i*.137}s"></i>`).join('')
    emitter.append(jets)
    frame.append(emitter)
    emitters.push(emitter)
    flashes.push(flare.animate([{opacity:1},{opacity:0}],{duration:225,easing:'ease-out'}))
    for(const [x,y] of [[-.62,.12],[.45,.19],[-.32,.28],[.71,.09],[-.24,.16],[.21,.29]]){
      const spark=document.createElement('i')
      flare.append(spark)
      flashes.push(spark.animate([
        {transform:'translate(0,0) rotate(0) scale(1)'},
        {transform:`translate(${x}em,${-y}em) rotate(${x*320}deg) scale(.42)`}
      ],{duration:225,easing:'cubic-bezier(.12,.48,.34,1)'}))
    }
  }
  function fire(){
    for(const flash of flashes){
      flash.currentTime=0
      flash.play()
    }
  }
  return {
    tick:fire,
    lock:fire,
    pause(hidden){
      for(const flash of flashes){
        if(hidden&&flash.playState==='running')flash.pause()
        else if(!hidden&&flash.playState==='paused')flash.play()
      }
    },
    dispose(){
      for(const flash of flashes)flash.cancel()
      for(const emitter of emitters)emitter.remove()
    }
  }
}
