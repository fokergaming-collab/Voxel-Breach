import {Color} from 'three'

// Patterns use the original receiver coordinates in millimetres. This keeps
// the finish fixed to moving parts without UVs or extra meshes/draw calls.
const patterns=[
  '',
  // Arid and forest digital camouflage.
  ...[1,2].map(i=>`
    vec2 grid = floor(uv/${i===1?'15.0':'11.0'});
    float camo = .52 * grain(floor(grid/3.0)) + .29 * grain(floor(grid/2.0)) + .19 * grain(grid);
    vec3 paint = ${i===1
      ? 'mix(vec3(.25,.095,.028),vec3(.69,.38,.14),step(.4,camo))'
      : 'mix(vec3(.026,.054,.03),vec3(.136,.225,.065),step(.4,camo))'};
    if(camo>.61)paint=${i===1?'vec3(.89,.68,.37)':'vec3(.36,.39,.148)'};
    if(camo<.26)paint=vec3(.044,.026,.022);
  `),
  `float stripe = fract((uv.x-.52*uv.y)/72.0);
    vec3 paint = stripe<.15 ? vec3(.002,.97,1.) : stripe<.82 ? vec3(.023,.011,.094) : vec3(.94,.002,.45);
    if(marked)paint=vec3(.06,.98,.98);`,
  `float foil = .5+.5*cos((uv.x-.5*uv.y)*.105);
    vec3 paint = mix(vec3(.82,.30,.015),vec3(1.,.68,.12),foil);
    if(marked)paint=vec3(1.,.88,.52);`,
  `vec2 tiles=vec2(uv.x+.63*uv.y,uv.x-.63*uv.y)/42.;
    float facet = grain(floor(tiles));
    vec3 paint=mix(vec3(.023,.27,.68),vec3(.50,.96,1.),facet);
    if(min(fract(tiles).x,fract(tiles).y)<.036||marked)paint=vec3(.79,1.,1.);`,
  `vec2 blocks = floor(uv/8.);
    float t = .19*blocks.x + .28*blocks.y + .68*sin(.41*blocks.y+uAbyss) - 1.65*uAbyss;
    float wave = .5+.5*cos(t+grain(blocks)*.46);
    vec3 paint=mix(vec3(.005,.003,.045),vec3(.37,.009,.83),wave*wave);
    if(wave>.94)paint=vec3(.88,.095,.92);
    if(grain(blocks)>.954||marked)paint=mix(vec3(.09,.31,1.),vec3(.22,1.,.97),wave);`
]
const lamps=[null,0xffd48d,0xc0fb72,0x68fff9,0xffedb5,0xa0f7ff,0xfb8dff]

export function applyFinish(group,skin){
  if(!Number.isInteger(skin)||skin<1||skin>=patterns.length)return
  const phase={value:0}
  const animated=skin===6&&!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  group.userData.skin=skin
  for(const part of group.children){
    const material=part.material
    if(material.isMeshBasicMaterial){
      const tint=new Color(lamps[skin])
      const c=part.geometry.attributes.color
      for(let i=0;i<c.count;i++)c.setXYZ(i,tint.r,tint.g,tint.b)
      continue
    }
    if(animated)part.onBeforeRender=()=>{phase.value=(performance.now()*.001)%10000}
    material.customProgramCacheKey=()=>'vb-finish-'+skin
    material.onBeforeCompile=shader=>{
      shader.uniforms.uAbyss=phase
      shader.vertexShader='varying vec3 vPaint;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\n vPaint=position;')
      shader.fragmentShader=`
        varying vec3 vPaint;
        uniform float uAbyss;
        float grain(vec2 cell){
          vec3 a=fract(cell.xyx*vec3(.1031,.11369,.13787));
          a+=dot(a,a.yzx+19.19);
          return fract((a.x+a.y)*a.z);
        }
      `+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 base=diffuseColor.rgb;
        float brightness=max(base.r,max(base.g,base.b));
        if(brightness>.022){
          vec2 uv=vec2(vPaint.z+.64*vPaint.x,vPaint.y-.41*vPaint.x);
          bool marked=brightness>2.65*min(base.r,min(base.g,base.b));
          ${patterns[skin]}
          float contrast=marked?1.:clamp(.27+.91*sqrt(brightness),.26,1.);
          diffuseColor.rgb=paint*contrast;
          ${[3,6].includes(skin)?'totalEmissiveRadiance+=paint*.24;':''}
        }
      `)
    }
  }
}
