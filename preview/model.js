(async()=>{
const T=window.THREE,el=id=>document.getElementById(id),box=el('space'),slider=el('layers')
try{
const file=await fetch('house.bin')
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
 cam.lookAt(center);renderer.render(scene,cam)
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
}catch(e){console.warn('House preview',e)}
})()
