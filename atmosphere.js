// Shared by the story and the free walk. No audio context until a user gesture.
window.cedarAtmosphere=(()=>{
 function sound(host){
  const button=document.createElement('button')
  button.type='button';button.id='soundscape'
  button.innerHTML='<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3z"/><path class="off" d="m16 10 5 5m0-5-5 5"/><path class="on" d="M16 9q3 3 0 6m3-9q6 6 0 12"/></svg>'
  let ctx,master,air,rustle,room,evening,timer,enabled=false,active=true,out=.35,dusk=0,stop
  const Context=window.AudioContext||window.webkitAudioContext
  if(Context)host.prepend(button)
  function label(){
   button.setAttribute('aria-pressed',String(enabled))
   button.setAttribute('aria-label','Ambient sound')
   button.title=enabled?'Mute ambient sound':'Turn on ambient sound'
   button.querySelector('.off').style.display=enabled?'none':''
   button.querySelector('.on').style.display=enabled?'':'none'
  }
  label()
  function gain(target){
   const node=ctx.createGain();node.gain.value=0;node.connect(target);return node
  }
  function init(){
   ctx=new Context()
   master=gain(ctx.destination)
   const noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*4.3),ctx.sampleRate)
   const a=noise.getChannelData(0)
   for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
   function band(hz,q,rate,depth){
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),level=gain(master)
    src.buffer=noise;src.loop=true;filter.type='bandpass';filter.Q.value=q;filter.frequency.value=hz
    const sweep=ctx.createOscillator(),range=ctx.createGain()
    sweep.frequency.value=rate;range.gain.value=depth;sweep.connect(range).connect(filter.frequency)
    src.connect(filter).connect(level);src.start(0,Math.random()*4);sweep.start()
    return level.gain
   }
   room=band(155,.84,.093,15);air=band(430,.65,.097,150)
   rustle=band(2370,1.5,.31,880);evening=band(4260,17,3.8,85)
  }
  function mix(){
   if(!ctx)return
   const t=ctx.currentTime
   room.setTargetAtTime(.18*(1-out),t,.52)
   air.setTargetAtTime(.024+.125*out,t,.55)
   rustle.setTargetAtTime(.003+.043*out,t,.46)
   evening.setTargetAtTime(.055*out*dusk,t,.8)
  }
  function calls(){
   if(out>.42&&dusk<.96){
    const pan=ctx.createStereoPanner?.(),f=1650+Math.random()*570
    if(pan){pan.pan.value=Math.random()*1.4-.7;pan.connect(master)}
    for(const [delay,rise,len] of [[0,1.32,.16],[.21,1.11,.24],[.53,1.27,.12]]){
     const t=ctx.currentTime+delay,bird=ctx.createOscillator(),level=gain(pan||master),g=level.gain
     bird.connect(level)
     bird.frequency.setValueAtTime(f,t);bird.frequency.exponentialRampToValueAtTime(f*rise,t+len*.34)
     bird.frequency.exponentialRampToValueAtTime(f*.94,t+len)
     g.setValueAtTime(0,t);g.linearRampToValueAtTime(.012*out,t+.026);g.exponentialRampToValueAtTime(.00001,t+len)
     bird.start(t);bird.stop(t+len+.01)
    }
   }
   timer=setTimeout(calls,9500+Math.random()*13500)
  }
  function update(){
   if(!ctx)return
   clearTimeout(timer);clearTimeout(stop)
   const audible=enabled&&active&&!document.hidden
   if(audible){ctx.resume().catch(()=>{enabled=false;label()});mix();timer=setTimeout(calls,3600)}
   master.gain.setTargetAtTime(audible ? .74 : 0,ctx.currentTime,audible ? .22 : .035)
   if(!audible)stop=setTimeout(()=>ctx.suspend(),180)
  }
  button.onclick=()=>{if(!ctx)init();enabled=!enabled;label();update()}
  document.addEventListener('visibilitychange',update)
  window.addEventListener('pagehide',()=>{if(ctx){clearTimeout(timer);ctx.suspend()}})
  window.addEventListener('pageshow',update)
  return {button,set(o,d,a=true){
   if(Math.abs(o-out)+Math.abs(d-dusk)>.015){out=o;dusk=d;mix()}
   if(active!==a){active=a;update()}
  }}
 }
 // Small folded maple silhouettes, instanced so all leaves share one draw.
 function leaves(T,group,ground){
  const geo=new T.BufferGeometry(),points=[]
  const rim=[[0,-.63],[-.32,-.18],[-.2,-.14],[-.55,.16],[-.22,.12],[0,.62],[.22,.12],[.55,.16],[.2,-.14],[.32,-.18]]
  rim.forEach(([x,y],i)=>points.push(0,0,.1,x,y,0,...rim[(i+1)%rim.length],0))
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.computeVertexNormals()
  const mesh=new T.InstancedMesh(geo,new T.MeshLambertMaterial({side:T.DoubleSide}),30),o=new T.Object3D()
  mesh.frustumCulled=false;group.add(mesh)
  const seeds=Array.from({length:mesh.count},(_,j)=>{
   mesh.setColorAt(j,new T.Color([0xf09632,0xb63813,0xe26421,0xffbc50][j%4]))
   const x=7.7*Math.sin(j*2.4),z=-7.1-(j*3.31%8.6)
   return {x,z,h:ground(x,z),a:j*1.75}
  })
  return (t,show)=>{
   mesh.visible=show
   if(!show)return
   seeds.forEach(({x,z,h,a},i)=>{
    const p=(t*(.084+.009*(i%5))+i*.618)%1,s=t*1.8+a
    o.position.set(x+1.27*p+.36*Math.sin(s),h+6.1*(1-p)+.12*Math.sin(s*1.7),z+.34*Math.cos(s*.76))
    o.rotation.set(.4+Math.cos(s*2),s,.8*Math.sin(s))
    o.scale.setScalar((.078+.012*(i%4))*Math.min(1,p*10,(1-p)*14))
    o.updateMatrix();mesh.setMatrixAt(i,o.matrix)
   })
   mesh.instanceMatrix.needsUpdate=true
  }
 }
 // The source photo contains converging board joints. Sample only the
 // grain between each measured pair, then put seams on a level 127.5 mm grid.
 function siding(point){
  return `
   vec3 wallPoint=${point};
   float course=wallPoint.y*7.84;
   float row=floor(course),v=fract(course);
   float u=(wallPoint.x+wallPoint.z)*.245;
   float along=1.-abs(mod(u+row*.713,2.)-1.);
   float span=.124+.013*along;
   float photoY=.096+.183*along+span*(mod(row*5.,6.)+.5+(.5-v)*.59);
   vec3 timber=textureGrad(map,vec2(along,1.-photoY),dFdx(vec2(u,course*.077)),dFdy(vec2(u,course*.077))).rgb;
   float aa=max(.003,fwidth(course)*.55);
   float gap=1.-smoothstep(.017-aa,.017+aa,min(v,1.-v));
   float lip=1.-smoothstep(.015-aa,.015+aa,abs(v-.963));
   diffuseColor.rgb*=timber*(.97+.054*sin(row*14.41))*
    (1.+(.105*lip-.48*gap)*(1.-smoothstep(.18,.53,aa)));
  `
 }
 // Same photographed cutouts in both renderers. Vary pigment across branches
 // in the vertex stage so leaf edges retain the original high-frequency detail.
 const branchTint=`
  leafTone=clamp(.48+.24*sin(wp.x*.84+wp.z*.46)+.22*cos(wp.y*1.17-wp.z*.66)
    +.12*sin(wp.x*4.2+wp.y*2.3),0.,1.);
 `
 const groundCover=species=>['ivyLeaf','wideLeaf','juniper','ivyLow','seedheads'].includes(species)
 function foliage(species,shader){
  const low=groundCover(species)
  const bias=({redLeaf:-.27,redShrub:-.34,lemonLeaf:.24,amberLeaf:.09,patioLeaf:-.09})[species]||0
  shader.uniforms.leafBias={value:bias}
  shader.fragmentShader='uniform float leafBias;\n'+shader.fragmentShader
  return `{
   vec3 rawLeaf=diffuseColor.rgb;
   float density=dot(rawLeaf,vec3(.29,.6,.11));
   float value=dot(outgoingLight,vec3(.29,.6,.11));
   float pigment=clamp(leafTone+leafBias+.36*(density-.18),0.,1.);
   vec3 tone;
   if(season<1.5){
    tone=mix(vec3(.39,.87,.32),vec3(.96,1.29,.51),pigment);
    if(season>.5)tone*=vec3(.77,.88,.86);
   }else if(season<2.5){
    ${low?`
     tone=mix(vec3(.49,.61,.43),vec3(.99,1.03,.65),pigment);
    `:`
     tone=mix(vec3(1.21,.115,.075),vec3(1.94,.59,.123),smoothstep(.04,.58,pigment));
     tone=mix(tone,vec3(2.11,1.42,.34),smoothstep(.55,.99,pigment));
    `}
   }else{
    tone=mix(vec3(.43,.63,.59),vec3(1.24,1.39,1.54),pigment);
   }
   // Soft shoulder for pale leaf edges, diffuse skylight in the shaded crown.
   float energy=value+.165*density*dayL;
   vec3 painted=tone*energy/(1.+.72*energy);
   ${low?'painted=mix(painted,outgoingLight,.29);':'if(season<1.5)painted=mix(painted,outgoingLight,.12);'}
   outgoingLight=painted*(.84+.31*leafTone);
  }`
 }
 return {sound,leaves,siding,groundCover,branchTint,foliage}
})()
