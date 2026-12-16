(async()=>{
const root=new URL('.',document.currentScript.src),T=window.THREE,el=id=>document.getElementById(id),box=el('space'),slider=el('layers')
try{
const file=await fetch(new URL('house.bin?v=rooms5',root))
if(!file.ok)throw Error('House download failed')
const buffer=await new Response(file.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
const length=new DataView(buffer).getUint32(0,true)
const data=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,length)))
// The compact mesh stores position, normal, UV and color components in separate delta streams.
function unpack([offset,count],j){
 const width=[3,3,2,3,1][j]
 const delta=new Int16Array(buffer,4+length+offset,count*width)
 const result=j===4?new Uint16Array(count):new Float32Array(count*width)
 for(let c=0;c<width;c++){
  let sum=0
  for(let k=0;k<count;k++){
   sum=(sum+delta[c*count+k])<<16>>16
   result[k*width+c]=j===4?sum:sum/data.scales[j]
  }
 }
 return new T.BufferAttribute(result,width)
}
const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
const canvas=renderer.domElement,scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.5,260)
const imgs=await Promise.all(data.imgs.map(async url=>{const img=new Image();img.src=url;await img.decode();return img}))
const tex=data.tex.map(([i,x,y,s,t,ox,oy,r,cs])=>{const v=new T.Texture(imgs[i]);v.wrapS=s;v.wrapT=t;v.repeat.set(x,y);v.offset.set(ox,oy);v.rotation=r;v.colorSpace=cs;v.needsUpdate=true;return v})
const mats=data.m.map(([color,i,transparent,opacity,side,alphaTest,depthWrite,vertexColors,basic,emissive])=>new (basic?T.MeshBasicMaterial:T.MeshLambertMaterial)({color,map:tex[i]||null,transparent,opacity,side,alphaTest,depthWrite,vertexColors,...(basic?{}:{emissive})}))
const geo=data.g.map(a=>{const g=new T.BufferGeometry()
 ;['position','normal','uv','color'].forEach((key,j)=>{if(a[j])g.setAttribute(key,unpack(a[j],j))})
 if(a[4])g.setIndex(unpack(a[4],4));return g})
const parts=Array.from({length:6},()=>new T.Group())
for(const [j,g,m,matrix,instances,colors] of data.objects){
 const o=instances?new T.InstancedMesh(geo[g],mats[m],instances.length/16):new T.Mesh(geo[g],mats[m])
 if(instances)o.instanceMatrix.array.set(instances)
 if(colors)o.instanceColor=new T.InstancedBufferAttribute(new Float32Array(colors),3)
 o.matrix.fromArray(matrix);o.matrixAutoUpdate=false;parts[j].add(o)
}
const sun=new T.DirectionalLight(0xffe2ae,2.06),fill=new T.DirectionalLight(0xe0efff,.65)
sun.position.set(-5,10,4);fill.position.set(4,4,-6)
scene.add(...parts,sun,fill,new T.HemisphereLight(0xfff9ed,0xc6aea1,1.89))
const fans=cedarMotion(T,scene,parts.slice(1));const pins=[['Upstairs',3,.6,3,8,'upstairs'],['Living room',2,0,1,1,'living'],['Entrance',1,1.9,-.6,12,'entry']].map(([title,j,x,y,z,route])=>{
 const a=document.createElement('a');a.href=new URL('../studio/#'+route,root);a.textContent=title;el('pins').append(a);return {a,j,x,y,z}
})
let w,h,angle=-1.22,elev=.48,k=1,target=1,az=-.83,tilt=.48,raf=0,drag=null,zoom=1
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
// Reference image, studio route, model layer, eye and viewing direction in studio coordinates.
const shots=[
 [209,'living',2,[.657,1.356,2.353],[-1.389,-1.147,.026],'Living room','A built-in sofa faces the stone fireplace. The dining table sits just beyond the beams.'],
 [200,'kitchen',2,[1.044,1.54,1.671],[4.868,-.43,-.068],'Kitchen','A few steps above the sofa, four stools line the breakfast bar.'],
 [245,'main',3,[.564,3.035,9.153],[2.718,11.46,-.247],'Main bedroom','Upstairs, a queen bed and a writing desk share the corner of the house.'],
 [296,'mountain',3,[-4.573,2.578,11.243],[-2.743,7.552,.021],'Mountain Room','Two single beds sit beneath the mountain mural. There’s a place to work together by the window.']
]
const story=el('story'),journey=el('journey'),stage=el('stage')
const brand=document.querySelector('header .logo')
const miniature=document.createElement('canvas')
miniature.width=144;miniature.height=144;miniature.hidden=true
brand.prepend(miniature)
let progress=0,current=-1,unit=1
const smooth=n=>{n=Math.min(1,Math.max(0,n));return n*n*(3-2*n)}
const images=shots.map(([id,,,,,name],i)=>{
 const img=new Image();img.alt=name+' at CedarBlock';img.decoding='async';el('prints').append(img)
 const button=document.createElement('button');button.textContent='0'+(i+1);button.setAttribute('aria-label',name)
 button.onclick=()=>scrollTo({top:scrollY+journey.getBoundingClientRect().top-document.querySelector('header').offsetHeight+unit*(i+.71),behavior:'smooth'})
 el('chapters').append(button);return img
})
function sync(){
 const top=journey.getBoundingClientRect().top
 unit=(journey.offsetHeight-stage.offsetHeight)/shots.length
 const q=Math.max(0,Math.min(shots.length,(document.querySelector('header').offsetHeight-top)/unit))
 const compact=top+journey.offsetHeight<0
 if(compact===miniature.hidden){
  miniature.hidden=!compact;brand.classList.toggle('compact',compact)
  queue()
 }
 if(requested===q)return
 requested=q
 if(q>.035){stop();drag=null}
 queue()
}
// Camera stops use studio metres, yaw, pitch, vertical field of view and source aspect.
const lenses=[
 [.657,1.356,2.353,-30.31,1.49,61,1.501],
 [1.502,1.42,2.202,41.825,.154,59.38,1.501],
 [.45,3.124,8.94,137.6,-14.78,57,1.501],
 [-4.52,2.661,11.514,19.42,.86,48,2.061]
]
// Keep the camera between the rails, through the hall and inside the door jambs.
const paths=[
 [lenses[0],[.63,1.38,2.45,2,0,64,1.501],lenses[1]],
 [lenses[1],[1.05,1.46,2.13,100,1,66,1.5],[.23,1.49,2.38,167,10,69,1.5],
 [.1,1.57,3.15,180,14,69,1.5],[.1,2.34,4.7,180,12,67,1.5],[.12,3,6.27,179,1,66,1.5],
 [.12,3.04,7.52,174,-5,64,1.5],lenses[2]],
 [lenses[2],[.13,3.08,7.96,169,-9,63,1.5],[.12,3.05,7.42,201,-6,69,1.5],
 [-.12,3.05,6.78,245,-4,72,1.5],[-1.49,3.04,6.76,263,-3,72,1.5],
 [-2.31,3.03,6.88,211,-4,71,1.5],[-2.31,2.98,7.88,179,-5,70,1.5],
 [-2.47,2.94,8.98,215,-9,69,1.6],[-2.61,2.9,10.76,275,-9,66,1.8],
 [-3.87,2.74,11.26,335,-6,60,1.98],[...lenses[3].slice(0,3),379.42,...lenses[3].slice(4)]]
]
function track(keys,u){
 const n=keys.length-1,x=u*n,j=Math.min(n-1,Math.floor(x)),t=x-j
 const a=keys[Math.max(0,j-1)],b=keys[j],c=keys[j+1],d=keys[Math.min(n,j+2)]
 return b.map((v,i)=>v+(c[i]-v)*t*t*(3-2*t)+.5*t*(1-t)*((1-t)*(c[i]-a[i])-t*(d[i]-v)))
}
const rad=Math.PI/180
let requested=0
function fly(){
 const i=Math.min(3,Math.floor(progress)),t=progress-i
 const [,route,,,,name,note]=shots[i]
 if(i!==current){
  if(current>=0)images[current].style.opacity=0
  current=i
  for(const n of [i,i+1,i-1])if(images[n]&&!images[n].src){
   images[n].onload=queue
   images[n].src=new URL('../assets/'+shots[n][0]+'.jpg',root)
  }
  el('name').textContent=name;el('step').textContent='0'+(i+1)+' / 04';el('note').textContent=note
  el('go').href=new URL('../studio/#'+route,root)
  ;[...el('chapters').children].forEach((b,n)=>b.setAttribute('aria-current',n===i))
 }
 const image=images[i]
 const dissolve=image.complete&&image.naturalWidth?smooth((t-.49)/.18)*(i===3?1:1-smooth((t-.78)/.15)):0
 image.style.opacity=dissolve
 canvas.style.opacity=1-smooth((dissolve-.84)/.16)
 const entry=smooth((progress-.025)/.47)
 cam.near=.5;cam.fov=32
 if(!entry){cam.updateProjectionMatrix();return}
 // Glide away from each fixed photograph only after the corresponding model view is visible.
 let pose=lenses[i]
 if(progress>.925&&progress<3.51){
  const leg=Math.min(2,Math.floor(progress-.925))
  pose=track(paths[leg],smooth((progress-.925-leg)/.58))
 }
 const [x,y,z,yaw,pitch,fov,aspect]=pose
 const end=new T.Vector3(x,y,z)
 const dir=new T.Vector3(Math.sin(yaw*rad)*Math.cos(pitch*rad),Math.sin(pitch*rad),-Math.cos(yaw*rad)*Math.cos(pitch*rad))
 const rise=smooth(entry*3)*(1-smooth((entry-.78)/.22))
 parts[3].position.y+=rise*36;parts[4].position.y+=rise*38;parts[5].position.y+=rise*38
 cam.near=.04
 // Match the CSS cover crop for the original lens on all viewport shapes.
 const vfov=2*Math.atan(Math.tan(fov*rad/2)*Math.min(1,aspect/cam.aspect))/rad
 if(entry<1){
  const center=new T.Vector3(-.36,1.6+6.55*k,4)
  const dist=cam.position.distanceTo(center)
  const delta=Math.atan2(Math.sin(-yaw*rad-angle),Math.cos(-yaw*rad-angle))
  const pitchIn=elev*(1-entry)+.55*Math.sin(Math.PI*entry)-entry*pitch*rad
  const r=3.25*Math.pow(dist/3.25,1-entry)
  center.lerp(end.clone().addScaledVector(dir,3.25),smooth(entry*1.36))
  cam.position.setFromSphericalCoords(r,Math.PI/2-pitchIn,angle+smooth(entry)*delta).add(center)
  cam.lookAt(center);cam.fov=32+smooth(entry)*(vfov-32)
  cam.near=Math.max(.04,r-(dist+1)*(1-smooth(entry*1.5))-3.6)
 }else{
  cam.position.copy(end);cam.lookAt(end.add(dir));cam.fov=vfov
 }
 cam.updateProjectionMatrix()
}
let last=0
function draw(){
 raf=0
 const now=performance.now(),f=reduced?1:1-Math.exp(-.0048*Math.min(70,now-last));last=now
 const diff=requested-progress
 progress+=diff*(1-Math.pow(1-f,2.35))
 if(Math.abs(diff)<.0006||Math.abs(diff)>1.6)progress=requested
 else queue()
 const on=progress>.035
 if(on===story.hidden){stage.classList.toggle('travel',on);story.hidden=!on}
 k+=(target-k)*f;angle+=(az-angle)*f;elev+=(tilt-elev)*f
 if(document.activeElement!==slider||Math.abs(slider.value-target*100)>1)slider.value=Math.round(k*100)
 parts[0].position.y=-2.32*k
 parts[2].position.set(0,3.19*k,-2.56*k)
 parts[3].position.y=11.33*k
 parts[4].position.set(0,10.65*k,-2.56*k)
 parts[5].position.y=18.79*k
 const center=new T.Vector3(-.36,1.6+6.55*k,4)
 const radius=Math.max(31+11*k,36/cam.aspect)*1.78/zoom
 cam.position.setFromSphericalCoords(radius,Math.PI/2-elev,angle).add(center)
 cam.lookAt(center)
 if(!miniature.hidden){
  cam.fov=32;cam.near=.5;cam.updateProjectionMatrix()
 }else{
  const separation=1-smooth(progress/.32)
  parts.forEach(g=>g.position.multiplyScalar(separation))
  fly()
 }
 fans(now);if(!miniature.hidden||canvas.style.opacity!=="0")renderer.render(scene,cam)
 if(!miniature.hidden){
  const ctx=miniature.getContext('2d'),side=Math.min(canvas.width,canvas.height)
  ctx.clearRect(0,0,144,144)
  ctx.drawImage(canvas,(canvas.width-side)/2,(canvas.height-side)/2,side,side,0,0,144,144)
 }
 if(!on)pins.forEach(({a,x,y,z,j})=>{
 const v=new T.Vector3(x,y,z).add(parts[j].position).project(cam)
 a.style.left=(v.x+1)*w/2+'px';a.style.top=(1-v.y)*h/2+'px'
 a.hidden=k<.78||!!drag||Math.abs(v.x)>.67||Math.abs(v.y)>.92
 })
 if(Math.abs(target-k)+Math.abs(az-angle)+Math.abs(tilt-elev)>.001)queue()
}
function queue(){if(!raf)raf=requestAnimationFrame(draw)}
function resize(){
 w=box.clientWidth;h=box.clientHeight;cam.aspect=w/h;cam.updateProjectionMatrix()
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.65,Math.sqrt(1650000/Math.max(1,w*h))));renderer.setSize(w,h);queue()
}
box.prepend(canvas);resize();cancelAnimationFrame(raf);draw()
box.classList.add('ready');el('dock').hidden=el('tools').hidden=false
canvas.addEventListener('webglcontextlost',()=>{box.classList.remove('ready');el('dock').hidden=el('tools').hidden=true})
let timer
setInterval(()=>{if(!document.hidden&&!reduced&&progress<.035&&box.getBoundingClientRect().top<innerHeight&&box.getBoundingClientRect().bottom>0)queue()},55)
function stop(){clearTimeout(timer)}
function play(){
 target=0;az=-.23
 timer=setTimeout(()=>{target=1;az=-.84;queue()},1420);queue()
}
if(!reduced&&!location.hash&&scrollY<20)timer=setTimeout(play,650)
slider.oninput=()=>{stop();target=Number(slider.value)/100;k=target;queue()}
el('openHouse').onclick=()=>{stop();target=1;queue()}
el('closeHouse').onclick=()=>{stop();target=0;queue()}
el('spin').onclick=()=>{stop();az-=Math.PI/4;queue()}
el('spinR').onclick=()=>{stop();az+=Math.PI/4;queue()}
el('reset').onclick=()=>{stop();target=1;az=-.83;tilt=.48;zoom=1;queue()}
canvas.onpointerdown=e=>{stop();canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,az,tilt];queue()}
canvas.onpointermove=e=>{if(!drag)return;az=drag[2]-(e.clientX-drag[0])*.01;tilt=Math.max(.13,Math.min(1.29,drag[3]+(e.clientY-drag[1])*.006));queue()}
canvas.onlostpointercapture=()=>{drag=null;queue()}
new ResizeObserver(resize).observe(box)
if(!reduced){
 const section=location.hash ? document.getElementById(location.hash.slice(1)) : null
 const top=section?.getBoundingClientRect().top
 journey.classList.add('active')
 if(section&&section.matches('main>section')&&Math.abs(top-76)<96){
  window.scrollBy({top:section.getBoundingClientRect().top-top,behavior:'instant'})
 }
 window.addEventListener('scroll',sync,{passive:true})
 window.addEventListener('resize',sync)
 sync()
}
}catch(e){console.warn('House preview',e)}
})()
