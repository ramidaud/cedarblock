(async()=>{
const T=window.THREE,el=id=>document.getElementById(id),box=el('space'),slider=el('layers')
try{
const file=await fetch('house.bin?v=rooms')
const data=await new Response(file.body.pipeThrough(new DecompressionStream('gzip'))).json()
const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
const canvas=renderer.domElement,scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.5,260)
const imgs=await Promise.all(data.imgs.map(async url=>{const img=new Image();img.src=url;await img.decode();return img}))
const tex=data.tex.map(([i,x,y,s,t,ox,oy,r,cs])=>{const v=new T.Texture(imgs[i]);v.wrapS=s;v.wrapT=t;v.repeat.set(x,y);v.offset.set(ox,oy);v.rotation=r;v.colorSpace=cs;v.needsUpdate=true;return v})
const mats=data.m.map(([color,i,transparent,opacity,side,alphaTest,depthWrite,vertexColors,basic,emissive])=>new (basic?T.MeshBasicMaterial:T.MeshLambertMaterial)({color,map:tex[i]||null,transparent,opacity,side,alphaTest,depthWrite,vertexColors,...(basic?{}:{emissive})}))
const geo=data.g.map(a=>{const g=new T.BufferGeometry()
 ;['position','normal','uv','color'].forEach((key,j)=>{if(a[j])g.setAttribute(key,new T.Float32BufferAttribute(a[j],j===2?2:3))})
 if(a[4])g.setIndex(a[4]);return g})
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
const pins=[['Upstairs',3,.6,3,8,'upstairs'],['Living room',2,0,1,1,'living'],['Entrance',1,1.9,-.6,12,'entry']].map(([title,j,x,y,z,route])=>{
 const a=document.createElement('a');a.href='../studio/#'+route;a.textContent=title;el('pins').append(a);return {a,j,x,y,z}
})
let w,h,angle=-1.22,elev=.48,k=1,target=1,az=-.83,tilt=.48,raf=0,drag=null,zoom=1
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
// Reference image, studio route, model layer, eye and viewing direction in studio coordinates.
const shots=[
 [209,'living',2,[-.018,1.33,1.909],[-2.42,-1.45,-.035],'Living room','A built-in sofa faces the stone fireplace. The dining table sits just beyond the beams.'],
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
 const compact=q>=shots.length&&top+journey.offsetHeight<innerHeight*.6
 if(compact===miniature.hidden){
  miniature.hidden=!compact;brand.classList.toggle('compact',compact)
  if(compact)queue()
 }
 if(progress===q)return
 progress=q
 const on=q>.035&&q<3.992
 if(on){stop();if(drag)drag=null}
 stage.classList.toggle('travel',on);story.hidden=!on
 queue()
}
function fly(){
 const i=Math.min(3,Math.floor(progress)),t=progress-i
 const [id,route,layer,eye,look,name,note]=shots[i]
 if(i!==current){
  if(current>=0)images[current].style.opacity=0
  current=i
  for(const n of [i,i+1])if(images[n]&&!images[n].src)images[n].src='../assets/'+shots[n][0]+'.jpg'
  el('name').textContent=name;el('step').textContent='0'+(i+1)+' / 04';el('note').textContent=note
  el('go').href='../studio/#'+route
  ;[...el('chapters').children].forEach((b,n)=>b.setAttribute('aria-current',n===i))
 }
 const approach=smooth((t-.035)/.49)*(1-smooth((t-.79)/.21))
 const dissolve=smooth((t-.455)/.14)*(1-smooth((t-.765)/.11))
 const image=images[i]
 image.style.opacity=dissolve
 canvas.style.opacity=1-smooth((dissolve-.4)/.58)
 const clear=smooth(approach*2.5)
 parts[4].position.y+=clear*38;parts[5].position.y+=clear*38
 if(layer===2)parts[3].position.y+=clear*38
 image.style.transform='scale('+(1+.042*(1-dissolve))+')'
 el('prints').classList.toggle('visible',dissolve>.97)
 cam.near=.5;cam.fov=32
 if(approach>0){
  const end=new T.Vector3(...eye).add(parts[layer].position)
  const dir=new T.Vector3(look[0]-eye[0],0,look[1]-eye[2]).normalize()
  dir.y=Math.tan(look[2]);dir.normalize()
  const aim=end.clone().addScaledVector(dir,3.25)
  const center=new T.Vector3(-.36,1.6+6.55*k,4)
  const dist=cam.position.distanceTo(center)
  const xz=Math.atan2(-dir.x,-dir.z)
  const delta=Math.atan2(Math.sin(xz-angle),Math.cos(xz-angle))
  const rot=smooth(approach)
  const pitch=elev+(.99-elev)*Math.sin(Math.PI*approach)-approach*(elev+look[2])
  const r=3.25*Math.pow(dist/3.25,1-approach)
  center.lerp(aim,smooth(approach*1.32))
  cam.position.setFromSphericalCoords(r,Math.PI/2-pitch,angle+rot*delta).add(center)
  cam.lookAt(center);cam.fov=32+smooth(approach)*27
  cam.near=Math.max(.06,r-(dist+1)*(1-smooth(approach*1.5))-3.6)
 }
 cam.updateProjectionMatrix()
}

let last=0
function draw(){
 raf=0
 const now=performance.now(),f=reduced?1:1-Math.exp(-.0048*Math.min(70,now-last));last=now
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
 fly()
 renderer.render(scene,cam)
 if(!miniature.hidden){
  const ctx=miniature.getContext('2d'),side=Math.min(canvas.width,canvas.height)
  ctx.clearRect(0,0,144,144)
  ctx.drawImage(canvas,(canvas.width-side)/2,(canvas.height-side)/2,side,side,0,0,144,144)
 }
 pins.forEach(({a,x,y,z,j})=>{
 const v=new T.Vector3(x,y,z).add(parts[j].position).project(cam)
 a.style.left=(v.x+1)*w/2+'px';a.style.top=(1-v.y)*h/2+'px'
 a.hidden=k<.78||!!drag||Math.abs(v.x)>.67||Math.abs(v.y)>.92
 })
 if(Math.abs(target-k)+Math.abs(az-angle)+Math.abs(tilt-elev)>.001)queue()
}
function queue(){if(!raf)raf=requestAnimationFrame(draw)}
function resize(){
 w=box.clientWidth;h=box.clientHeight;cam.aspect=w/h;cam.updateProjectionMatrix()
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.setSize(w,h);queue()
}
box.prepend(canvas);resize();cancelAnimationFrame(raf);draw()
box.classList.add('ready');el('dock').hidden=el('tools').hidden=false
canvas.addEventListener('webglcontextlost',()=>{box.classList.remove('ready');el('dock').hidden=el('tools').hidden=true})
let timer
function stop(){clearTimeout(timer)}
function play(){
 target=0;az=-.23
 timer=setTimeout(()=>{target=1;az=-.84;queue()},1420);queue()
}
if(!reduced&&!location.hash)timer=setTimeout(play,650)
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
 document.getElementById('journey').classList.add('active')
 window.addEventListener('scroll',sync,{passive:true})
 window.addEventListener('resize',sync)
 sync()
}
}catch(e){console.warn('House preview',e)}
})()
