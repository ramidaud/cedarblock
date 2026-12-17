(async()=>{
const root=new URL('.',document.currentScript.src),T=window.THREE,el=id=>document.getElementById(id),box=el('space'),slider=el('layers')
try{
async function decode(asset,count){
const file=await fetch(new URL(asset,root))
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
const imgs=await Promise.all(data.imgs.map(async url=>{const img=new Image();img.src=url;await img.decode();return img}))
const tex=data.tex.map(([i,x,y,s,t,ox,oy,r,cs])=>{const v=new T.Texture(imgs[i]);v.wrapS=s;v.wrapT=t;v.repeat.set(x,y);v.offset.set(ox,oy);v.rotation=r;v.colorSpace=cs;v.needsUpdate=true;return v})
const mats=data.m.map(([color,i,transparent,opacity,side,alphaTest,depthWrite,vertexColors,basic,emissive])=>new (basic?T.MeshBasicMaterial:T.MeshLambertMaterial)({color,map:tex[i]||null,transparent,opacity,side,alphaTest,depthWrite,vertexColors,...(basic?{}:{emissive})}))
const geo=data.g.map(a=>{const g=new T.BufferGeometry()
 ;['position','normal','uv','color'].forEach((key,j)=>{if(a[j])g.setAttribute(key,unpack(a[j],j))})
 if(a[4])g.setIndex(unpack(a[4],4));return g})
// Both cedar meshes in rooms10 reference the same photographed boards.
if(count===6)for(const m of mats){
 if(!m.map||m.map.image.width!==224||m.map.image.height!==49||m.map.repeat.y!==3)continue
 m.customProgramCacheKey=()=> 'front-cedar'
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 localWall;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   localWall=(instanceMatrix*vec4(transformed,1.)).xyz;
   #include <project_vertex>`)
  shader.uniforms.porchGlow=porchGlow
  shader.fragmentShader='uniform float porchGlow; varying vec3 localWall;\n'+shader.fragmentShader.replace('#include <map_fragment>',cedarAtmosphere.siding('localWall')).replace('#include <opaque_fragment>',`
    if(localWall.z>12.){
     float fixture=clamp(floor((localWall.x+4.51)/1.3+.5),0.,3.);
     vec2 offset=localWall.xy-vec2(-4.51+1.3*fixture,1.083);
     outgoingLight+=vec3(.36,.17,.046)*porchGlow*exp(-5.6*length(offset));
    }
    #include <opaque_fragment>`)
 }
}
if(count===1)mats.forEach((m,i)=>yardMaterial(m,data.m[i][10],i))
const parts=Array.from({length:count},()=>new T.Group())
for(const [j,g,m,matrix,instances,colors] of data.objects){
 // Both packed gardens include the multi-stem shrub at the old stair center.
 // Move the 16 stems and their three leaf sprays each with the walkthrough.
 if(count===1&&instances&&(m===19||m===28)){
  const stems=m===28
  for(let i=0;i<instances.length;i+=16){
   if(Math.abs(instances[i+12]+4.87)>.1||Math.abs(instances[i+14]+8.4)>.1)continue
   const end=i+16*(stems?16:48)
   if(end>=instances.length||Math.abs(instances[end+12]-5.5)>.25)continue
   for(let k=i;k<end;k+=16){
    instances[k+12]+=.69;instances[k+13]-=.101;instances[k+14]+=.92
   }
   break
  }
 }
 // In house.bin clear11 the old straight binding sits above the new drape.
 if(count===6&&j===3&&instances){
  if(instances.length===16&&Math.abs(instances[13]-2.394)<.001&&Math.abs(instances[14]-11.048)<.001)continue
  // Align upper-floor boards with the long axis and tuck the fitted sheet over the frame.
  if(m===28&&mats[m].map){
   mats[m].map.center.set(.5,.5);mats[m].map.rotation=Math.PI/2;mats[m].map.repeat.set(5,8)
  }
  if(g===137&&m===111&&Math.abs(instances[13]-2.36)<.001){
   instances[0]=1.007;instances[5]=1.225
  }
  if(m===20)for(let i=0;i<instances.length;i+=16){
   if(Math.abs(instances[i+12]-2.44)<.001&&Math.abs(instances[i+13]-1.88)<.001&&Math.abs(instances[i+14]-10.79)<.001){
    instances[i]=1.502;instances[i+5]=.36;instances[i+10]=2.014;instances[i+13]=1.868
   }
  }
 }
 if(count===6&&j===2&&m===26)mats[m].userData.veneer=true
 // Superseded surface skins in rooms10. Keep the fitted sheets and folded cores.
 if(count===6&&j===3&&instances&&(
  (geo[g].attributes.position.count===2067&&(Math.abs(instances[13]-2.398)<.001||Math.abs(instances[13]-2.429)<.001&&Math.abs(instances[12]+4.78)<.001))||
  (geo[g].attributes.position.count===2781&&Math.abs(instances[13]-2.313)<.001)))continue
 const o=instances?new T.InstancedMesh(geo[g],mats[m],instances.length/16):new T.Mesh(geo[g],mats[m])
 if(instances)o.instanceMatrix.array.set(instances)
 if(colors)o.instanceColor=new T.InstancedBufferAttribute(new Float32Array(colors),3)
 o.matrix.fromArray(matrix);o.matrixAutoUpdate=false;parts[j].add(o)
}
return parts
}
const touchScreen=matchMedia('(pointer:coarse)').matches
const renderer=new T.WebGLRenderer({alpha:true,antialias:!touchScreen})
const canvas=renderer.domElement,scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.5,260)
const parts=await decode('house.bin?v=clear11',6)
// Keep the irradiance field in room coordinates while the floors separate.
const interiorDay={value:1}
const volume=new T.Data3DTexture(new Uint8Array([204,94,204,94]),1,1,1)
volume.minFilter=volume.magFilter=T.LinearFilter;volume.needsUpdate=true
async function lightRooms(){
 const res=await fetch(new URL('rooms.bin?v=1',root))
 if(!res.ok)throw Error('Light field unavailable')
 const bytes=new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
 if(bytes.length!==96*32*64*4)throw Error('Incomplete light field')
 // Release the 1×1×1 placeholder before allocating the full light field.
 volume.dispose()
 volume.image={data:bytes,width:96,height:32,depth:64};volume.needsUpdate=true
 queue()
}
function finishFloor(group,upper){
 const cache=new Map()
 group.traverse(o=>{
  const source=o.material
  if(!source?.isMeshLambertMaterial||source.transparent||source.customProgramCacheKey() === 'front-cedar')return
  if(cache.has(source)){o.material=cache.get(source);return}
  const m=source.clone()
  cache.set(source,m);o.material=m
  m.customProgramCacheKey=()=> 'room-light-'+upper+'-'+!!m.userData.veneer
  m.onBeforeCompile=s=>{
   if(m.userData.veneer)s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
    vec3 cabinetPoint=roomPos;
    ${cedarVeneer}`)
   s.uniforms.roomOffset={value:group.position}
   s.uniforms.illumination={value:volume}
   s.uniforms.interiorDay=interiorDay;s.uniforms.deepNight=darkness
   s.vertexShader='uniform vec3 roomOffset;varying vec3 roomPos;\n'+s.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    vec4 roomPoint=vec4(transformed,1.);
    #ifdef USE_INSTANCING
     roomPoint=instanceMatrix*roomPoint;
    #endif
    roomPos=(modelMatrix*roomPoint).xyz-roomOffset;
   `)
   s.fragmentShader='uniform highp sampler3D illumination;varying vec3 roomPos;uniform float interiorDay,deepNight;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 N=inverseTransformDirection(normal,viewMatrix);
    vec3 P=roomPos;
    vec3 uvw=(P+.104*N+vec3(6.,${upper?'-1.12,-3.':'0.5,5.'}))/vec3(12.,4.,${upper?'9.':'8.'});
    if(all(greaterThan(uvw,vec3(0.)))&&all(lessThan(uvw,vec3(1.)))){
     vec2 roomLight=texture(illumination,uvw).${upper?'ba':'rg'};
     float ao=smoothstep(.05,.91,roomLight.x);
     float windowLight=roomLight.y*interiorDay;
     vec3 reflected=diffuseColor.rgb*vec3(.23,.34,.48)*windowLight;
     outgoingLight=(outgoingLight*${upper?'vec3(.69,.71,.76)':'vec3(.97,1.,1.035)'}+reflected)*(.47+.61*ao);
     ${upper?`
      if(P.x< -3.13&&P.z>3.&&P.z<7.42){
       outgoingLight*=vec3(.76,.76,.72);
       if(P.z>7.37)outgoingLight*=vec3(.74,.95,1.1);
      }
      float lamp=length((P-vec3(-4.4,2.72,8.6))*vec3(1.,1.28,1.8));
      outgoingLight+=vec3(.56,.34,.12)*exp(-3.6*lamp);
      outgoingLight+=diffuseColor.rgb*vec3(.08,.13,.22)*exp(-abs(P.z-11.9))*interiorDay;
     `:`
      float windowWash=smoothstep(2.1,4.6,P.x)*exp(-.38*abs(P.z-.66));
      float gardenWash=smoothstep(1.8,4.8,-P.z)+smoothstep(3.5,5.8,-P.x);
      outgoingLight+=diffuseColor.rgb*interiorDay*(windowWash*vec3(.31,.39,.49)+gardenWash*vec3(.11,.16,.23));
      if(P.x>2.5&&P.z>-.93&&P.y<.34)outgoingLight+=diffuseColor.rgb*interiorDay*max(N.y,0.)*.68;
     `}
    }
    ${cedarFloorFinish}
    // Roll off highlights without clipping the painted millwork to white.
    if(P.x>2.5&&P.x<5.31&&P.z>-.99&&P.z<-.91&&P.y<1.2){
     outgoingLight+=diffuseColor.rgb*vec3(.44,.37,.32);
     outgoingLight+=interiorDay*vec3(.032,.028,.023)*smoothstep(.38,1.21,P.y);
    }
    if(P.z< -4.81&&P.x> -1.7&&P.x<1.9){
     float pool=length(vec2(abs(P.x-.08)-1.16,(P.y-1.85)*.64));
     outgoingLight*=.79;
     outgoingLight+=vec3(.87,.56,.245)*exp(-2.96*pool);
    }
    vec3 peak=max(outgoingLight-.48,vec3(0.));
    outgoingLight=min(outgoingLight,vec3(.48))+peak/(1.+peak*1.93);
    #include <opaque_fragment>`)
  }
 })
}
finishFloor(parts[2],false);finishFloor(parts[3],true)
cedarDining(T,parts[2],interiorDay)
// Frames 248 and 296, also packed in the walking tour.
const textiles={}
for(const key of ['waffle','quilt']){
 const tex=new T.TextureLoader().load(new URL('../studio/'+key+'.jpg',root).href,()=>requestAnimationFrame(()=>queue()))
 tex.colorSpace=T.SRGBColorSpace
 tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping
 textiles[key]=tex
}
cedarDetails(T,parts[2],parts[3],textiles)
// Reflect the en suite only when the camera is inside it, never during the orbit.
let glass,mirror,mirrorKey=''
const reflectedCam=new T.PerspectiveCamera()
function vanity(active){
 if(glass)glass.visible=active
 if(!active)return
 if(!mirror){
  mirror=new T.WebGLRenderTarget(touchScreen?288:448,touchScreen?192:304)
  mirror.texture.repeat.x=-1;mirror.texture.offset.x=1
  glass=new T.Mesh(new T.PlaneGeometry(1.814,1.208),new T.MeshBasicMaterial({map:mirror.texture,color:0xe4e6e4}))
  glass.rotation.y=-Math.PI/2;glass.position.set(4.394,3.305,6.475);parts[3].add(glass)
 }
 const {x,y,z}=cam.position
 const key=[x,y,z,interiorDay.value,volume.version,!!yard,foliage.value,darkness.value].join()
 if(key===mirrorKey)return
 mirrorKey=key
 const near=4.394-x
 reflectedCam.position.set(4.394+near,y,z);reflectedCam.rotation.y=Math.PI/2
 reflectedCam.projectionMatrix.makePerspective(z-7.382,z-5.568,3.909-y,2.701-y,near+.021,125)
 reflectedCam.projectionMatrixInverse.copy(reflectedCam.projectionMatrix).invert()
 // Match the garden blend pass. A different fog/light combination here
 // would compile a second set of house shaders on entering the bathroom.
 const previousFog=scene.fog
 if(yard){yard.visible=true;parts[0].visible=false;sky.position.copy(cam.position);scene.fog=duskFog}
 glass.visible=false
 try{
  renderer.setRenderTarget(mirror)
  renderer.render(scene,reflectedCam)
 }finally{
  renderer.setRenderTarget(null);glass.visible=true
  scene.fog=previousFog
  if(yard){yard.visible=false;parts[0].visible=true}
 }
}

const sun=new T.DirectionalLight(0xffe2ae,2.06),fill=new T.DirectionalLight(0xe0efff,.65)
sun.position.set(-5,10,4);fill.position.set(4,4,-6)
const skyFill=new T.HemisphereLight(0xfff9ed,0xc6aea1,1.89),dayBlue=new T.Color(0xd2e7ff),groundBlue=new T.Color(0x898ca3)
scene.add(...parts,sun,fill,skyFill)
const fans=cedarMotion(T,scene,parts.slice(1));const pins=[['Upstairs',3,.6,3,8,'upstairs'],['Living room',2,0,1,1,'living'],['Entrance',1,1.9,-.6,12,'entry']].map(([title,j,x,y,z,route])=>{
 const a=document.createElement('a');a.href=new URL('../studio/#'+route,root);a.textContent=title;el('pins').append(a);return {a,j,x,y,z}
})
let w,h,angle=-.97,elev=.51,k=1,target=1,az=-.97,tilt=.51,raf=0,drag=null,zoom=1
const embedded=document.documentElement.classList.contains('embedded'),lead=embedded&&document.documentElement.classList.contains('lead')
const host='https://ramidaud.com'
const report=(event,detail={})=>{if(embedded)parent.postMessage({cedar:event,...detail},host)}
let inView=true

const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
const essay=document.body.classList.contains('essay')
const shots=[
 [209,'living','Living room','The original shoot','In October 2022 I photographed a friend’s rental in West Akron. Four years later, I wanted to see if I could walk through those pictures.','A built-in sofa faces the stone fireplace, two steps below the kitchen.'],
 [200,'kitchen','Kitchen','Two steps up','I used the edge of the oven and the corner of the counter to check the scale. My first clue that the floor was wrong was where the steps met the bar.','Two oak steps meet the tiled landing at the end of the breakfast bar.'],
 [171,'bar','Breakfast bar','The reverse angle','From the other side, four stools show how far the counter projects. The post appears in both photographs and ties the views together.','Four stools face the kitchen. A writing desk looks out on the hill behind you.'],
 [176,'dining','Dining room','Reading the beams','The ceiling beams continue into the dining space. Following them from frame to frame helped me check which way the table should face.','Follow the windows to the dining table at the far end of the room.'],
 [245,'queen','Main bedroom','Upstairs, the light changes','I matched the high windows to the headboard and rebuilt the folds at the foot of the bed. The light on the original fabric is still softer.','A queen bed sits below the high windows, opposite a writing desk.'],
 [257,'ensuite','En suite','A second viewpoint','The doorway in the bedroom photograph gave me a starting point. This reverse angle helped place the vanity and shower.','The wood vanity and striped shower curtain are just off the main bedroom.'],
 [296,'mountain','Mountain Room','The missing corner','An early model put the doorway right beside the bed. Looking through the adjoining frames, I found the mural continued past it. The exact recess is still an estimate.','A painted mountain range spans the twin beds. The desk is tucked around the corner.'],
 [287,'daybed','Daybed room','Back to the photographs','The photographs tell me what was in each frame. The model lets me test what might have been between them. Its dimensions remain estimates.','A white daybed, reading chair and high windows make this the quiet end of the upstairs hall.'],
 [393,'dusk','Garden','Looking back at the house','From the wooded slope you can see how the house sits below the hill. Overlapping outdoor photographs were how the slope was estimated.','Look back from the wooded slope to see how the house sits below the hill.']
]
// The compact export flattens the door and hardware into world space.
const hinge=new T.Group()
hinge.position.set(1.368,-1.62,12.074)
for(const mesh of [...parts[1].children]){
 if(mesh.isInstancedMesh||Math.abs(mesh.matrix.elements[14]-12.074)>.13)continue
 mesh.matrix.premultiply(new T.Matrix4().makeTranslation(-1.368,1.62,-12.074))
 hinge.add(mesh)
}
parts[1].add(hinge)
const story=el('story'),journey=el('journey'),stage=el('stage'),header=document.querySelector('header'),brand=header.querySelector('.logo')
const miniature=document.createElement('canvas')
miniature.width=144;miniature.height=144;miniature.hidden=true;brand.prepend(miniature)
const clamp=n=>Math.max(0,Math.min(n,1)),smooth=n=>{n=clamp(n);return n*n*(3-2*n)}
const rad=Math.PI/180
const lenses=[
 [.657,1.356,2.353,-30.31,1.49,61,1.501],
 [1.502,1.42,2.202,41.825,.154,59.38,1.501],
 [2.76,1.535,-3.855,147.72,-7.75,55,1.501],
 [1.505,1.644,-3.774,273.55,2,60.5,1.501],
 [.45,3.124,8.94,137.6,-14.78,57,1.501],
 [2.907,3.034,7.116,41.1,-6.36,69,1.501],
 [-4.52,2.661,11.514,19.42,.86,48,2.061],
 [-3.254,2.622,4.401,216.5,-2.92,52,1.501],
 [.06,4.616,-17.34,178.809,-11.115,69,1.5]
]
const paths=[
 [lenses[0],[.95,1.39,2.38,5,0,64,1.5],lenses[1]],
 [lenses[1],[1.52,1.43,.77,38,-4,66,1.5],[1.66,1.48,-1.04,57,-6,67,1.5],[1.72,1.73,-2.2,103,-8,65,1.5],lenses[2]],
 [lenses[2],[1.96,1.585,-3.454,206,-3,65,1.5],lenses[3]],
 [lenses[3],[.83,1.71,-2.15,236,-5,70,1.5],[.58,1.46,-.77,193,-3,69,1.5],[.18,1.48,1.91,176,8,68,1.5],[.1,1.57,3.15,180,14,69,1.5],[.1,2.34,4.7,180,12,67,1.5],[.12,3,6.27,179,1,66,1.5],[.12,3.04,7.52,174,-5,64,1.5],lenses[4]],
 [lenses[4],[1.19,3.05,8.93,101,-8,67,1.5],[2.61,3.05,8.6,46,-5,68,1.5],[2.75,3.05,7.57,9,-3,67,1.5],lenses[5]],
 [lenses[5],[2.73,3.05,7.92,14,-3,70,1.5],[2.39,3.05,8.7,-58,-5,68,1.5],[.55,3.08,8.64,-22,-3,70,1.5],[.12,3.05,7.52,-5,-6,69,1.5],[-.12,3.05,6.78,-70,-4,72,1.5],[-1.49,3.04,6.76,-104,-3,72,1.5],[-2.31,3.03,6.88,-149,-4,71,1.5],[-2.31,2.98,7.88,-181,-5,70,1.5],[-2.47,2.94,8.98,-145,-9,69,1.6],[-2.61,2.9,10.76,-85,-9,66,1.8],[-3.87,2.74,11.26,-25,-6,60,1.98],lenses[6]],
 [lenses[6],[-3.52,2.79,11.26,57,-4,65,1.55],[-2.61,2.94,10.83,31,-7,67,1.5],[-2.51,3,9.28,6,-5,69,1.5],[-2.31,3,8.05,-16,0,69,1.5],[-2.36,3,6.79,-85,-5,69,1.5],[-3.32,2.98,6.74,-82,-14,64,1.5],[-3.49,2.91,5.53,-112,-13,64,1.5],[...lenses[7].slice(0,3),-143.5,-2.92,52,1.501]],
 [lenses[7],[-3.21,5.85,4.19,208,-26,60,1.5],[-2,9,-1,195,-38,58,1.5],[-.6,8.2,-9.5,184,-22,62,1.5],[-.2,5.7,-14.6,180,-12,72,1.5],lenses[8]]
]
function track(keys,u){
 const n=keys.length-1,x=u*n,j=Math.min(n-1,Math.floor(x)),t=x-j
 const a=keys[Math.max(0,j-1)],b=keys[j],c=keys[j+1],d=keys[Math.min(n,j+2)]
 return b.map((v,i)=>v+(c[i]-v)*t*t*(3-2*t)+.5*t*(1-t)*((1-t)*(c[i]-a[i])-t*(d[i]-v)))
}
const stops=[2.05,3.83,5.92,7.78,10.57,12.56,15.99,18.7,22.3],lastStop=stops.length-1
// After the garden the camera pulls back out and the house comes apart again, mirroring the opening.
const outroA=stops[lastStop]+1.25,outroB=outroA+1.8,end=outroB+(el("houseCard")&&!embedded ? .24 : 5.2)
let progress=0,requested=0,current=-1,last=0,start=Infinity,manual=false,paused=reduced,unit=1
// The embedded portfolio drives its own timeline. Extend the guest tour
// before the first room without changing its existing chapter coordinates.
const front=!embedded&&!essay,approach=front?3.25:0,total=end+approach
const panel=el('visit'),jump=el('walkNow'),back=el('resume'),page=el('page'),hold=el('revealModel')
const images=shots.map(([id,route,name],i)=>{
 const img=new Image();img.alt=name+' photographed by Rami Daud in October 2022';img.decoding='async';img.onload=queue;el('prints').append(img)
 const button=document.createElement('button');button.textContent='0'+(i+1);button.setAttribute('aria-label',name);button.title=name
 button.onclick=()=>seek(stops[i]+.75);el('chapters').append(button);return img
})
const sound=cedarAtmosphere.sound(el('storyHead'))
const enter=document.createElement('button')
enter.id='arrivalNext';enter.textContent='Scroll to enter ↓'
enter.hidden=true;stage.append(enter)
enter.onclick=()=>seek(stops[0]+.12)
const clock=document.createElement('select')
clock.id='lightMode';clock.setAttribute('aria-label','Time of day');clock.title='Time of day'
for(const [label,value] of [['◷ Auto','auto'],['☀ Day','day'],['☾ Dusk','dusk'],...front?[['◷ 24 hours','solar']]:[]])clock.add(new Option(label,value))
clock.onchange=()=>{
 if(clock.value!=='solar'){
  climate={season:climate.season}
  clock.querySelector('[value=custom]')?.remove()
 }
 if(clock.value==='solar'){
  clock.value=climate.date?'custom':'auto'
  walk(jump.hash.slice(1)||'drive',true)
 }else queue()
}
el('storyHead').prepend(clock)
window.cedarTime=value=>{if(panel.open)clock.value=value}
window.cedarPosition=(outside,dark)=>{if(panel.open)sound.set(outside,dark)}
const porchGlow={value:0},morning={value:0},breeze={value:0},twilight={value:0},porch=[]
const foliage={value:2}
cedarLounge(T,parts[2],interiorDay)
cedarCasements(T,parts[1],parts[2],parts[3])
let drift,animateGarden=false
const amber=new T.Color(0xffb267),cool=new T.Color(0xaabcdf),violet=new T.Color(0x997c83)
// The hill and the miniature share one camera. Stream the Studio landscape
// separately and only draw both grounds while the lot changes size.
let yard,loading=false,readyTime=0,blendTarget
const darkness={value:0},nightFog=new T.Color(0x263656)
const duskFog=new T.FogExp2(0x8993a7,.029)
const sky=new T.Mesh(new T.SphereGeometry(110,32,16),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:{twilight,morning,darkness},
 vertexShader:`varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform float twilight,morning,darkness; varying vec3 v;void main(){
 float h=normalize(v).y;
 gl_FragColor=vec4(mix(mix(vec3(1.,.68,.28),vec3(.52,.57,.675),twilight),mix(vec3(.23,.43,.72),vec3(.036,.073,.19),twilight),smoothstep(-.11,.34,h)),1.);
 gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(vec3(.86,.89,.88),vec3(.23,.48,.78),smoothstep(-.1,.52,h)),morning);
 gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.006,.012,.036),darkness);
 #include <colorspace_fragment>
 }`
}))
function yardMaterial(m,kind,index){
 if(!kind)return
 // garden v2 and grove-mobile v1 share the material table, slots 18–27.
 const species=['ivyLeaf','oakLeaf','lemonLeaf','wideLeaf','patioLeaf','redLeaf','amberLeaf','redShrub','juniper','seedheads'][index-18]
 m.customProgramCacheKey=()=> 'grove'+kind+cedarAtmosphere.groundCover(species)
 m.onBeforeCompile=s=>{
  s.uniforms.foliage=foliage;s.uniforms.darkness=darkness
  s.uniforms.breeze=breeze
  s.vertexShader='uniform float breeze; varying vec3 patchPoint;\n'+s.vertexShader.replace('#include <project_vertex>',`
   vec4 p=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    p=instanceMatrix*p;
   #endif
   patchPoint=(modelMatrix*p).xyz;
   ${kind===1?`
   float gust=sin(.84*breeze+patchPoint.x*.73+patchPoint.z*.48);
   float flex=(gust+.38*sin(2.17*breeze+patchPoint.y*3.))*smoothstep(.0,1.6,patchPoint.y);
   patchPoint.xz+=vec2(.046,.024)*flex;
   vec4 mvPosition=viewMatrix*vec4(patchPoint,1.);
   gl_Position=projectionMatrix*mvPosition;`:'#include <project_vertex>'}`)
  s.fragmentShader='uniform float breeze,foliage,darkness; varying vec3 patchPoint;\n'+s.fragmentShader
  if(kind===2){
   s.uniforms.twilight=twilight
   s.fragmentShader='uniform float twilight;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 P=patchPoint;
    float interiorDay=1.-twilight;
    ${cedarSpill}
    #include <opaque_fragment>`)
   s.uniforms.litter={value:litter}
   s.fragmentShader='uniform sampler2D litter;\n'+s.fragmentShader.replace('#include <map_fragment>',`
    vec2 g=patchPoint.xz;
    float drift=sin(g.x*1.5+g.y)+cos(2.2*g.y-g.x)+.38*sin(g.x*5.2+g.y*6.2);
    vec2 skew=mat2(.8,.6,-.6,.8)*g;
    vec3 bed=mix(texture2D(map,g*vec2(.38,.62)).rgb,texture2D(litter,skew*vec2(.41,.68)).rgb,smoothstep(-1.4,1.1,drift));
    vec2 shadeUV=skew+vec2(.085*sin(breeze*.71+g.x),.14*cos(.48*breeze+g.y*.67));
    float shade=sin(shadeUV.x*4.)+sin(shadeUV.y*2.8)+cos(dot(shadeUV,vec2(6.3,3.)));
    diffuseColor.rgb*=(foliage>2.5?mix(vec3(.88,.92,1.),bed,.1):bed*(foliage<1.5?vec3(.78,1.,.7):vec3(1.06,.97,.87)))*mix(.66,1.27,smoothstep(-1.2,1.4,shade));`)
  }else{
   s.uniforms.twilight=twilight
   s.vertexShader='varying float leafTone;\n'+s.vertexShader.replace('patchPoint.xz+=',`vec3 wp=patchPoint;
    ${cedarAtmosphere.branchTint}
    patchPoint.xz+=`)
   s.fragmentShader='uniform float twilight; varying float leafTone;\n'+s.fragmentShader
   const leafFinish=cedarAtmosphere.foliage(species,s)
   // Feather the alpha cutout on leaves close enough to cross the lens.
   s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>',`
    diffuseColor.a*=smoothstep(1.6,4.0,distance(cameraPosition,patchPoint));
    #include <alphatest_fragment>`).replace('#include <opaque_fragment>',`
    float dayL=1.-twilight,season=foliage;
    ${leafFinish}
    outgoingLight*=1.-.83*darkness;
    #include <opaque_fragment>`)
  }
 }
}
let litter
async function grow(){
 if(loading)return
 loading=true
 try{
  const loader=new T.TextureLoader()
  const [groups,map]=await Promise.all([decode(touchScreen?'grove-mobile.bin?v=1':'garden.bin?v=2',1),loader.loadAsync(new URL('../studio/hillLitter.webp',root).href)])
  litter=map;litter.wrapS=litter.wrapT=T.RepeatWrapping;litter.colorSpace=T.SRGBColorSpace
  yard=groups[0];yard.add(sky)
  const terrain=yard.children.find(o=>o.geometry.attributes.position.count===145*145).geometry.attributes.position
  drift=cedarAtmosphere.leaves(T,yard,(x,z)=>terrain.getY(Math.round((z+26)*144/52)*145+Math.round((x+26)*144/52)))
  for(const x of [-.988,1.27]){
   const light=new T.PointLight(0xffcb80,3.8,4,2)
   light.position.set(x,2.05,-5.65);yard.add(light);porch.push(light)
  }
  const warm=new T.PointLight(0xffcf89,5,6,2)
  warm.position.set(-3.5,2.18,-3.85);yard.add(warm);porch.push(warm)
  scene.add(yard);yard.visible=false
  // Prepare both screen and offscreen variants. A fast swipe can skip the
  // driveway blend and make the mirror the first offscreen render.
  if(touchScreen&&renderer.extensions.has('KHR_parallel_shader_compile')){
   yard.visible=true;scene.fog=duskFog
   const probe=new T.WebGLRenderTarget(1,1)
   try{
    renderer.compileAsync(scene,cam).catch(err=>console.warn('Garden shaders',err))
    renderer.setRenderTarget(probe)
    renderer.compileAsync(scene,cam).catch(err=>console.warn('Reflection shaders',err))
   }finally{
    renderer.setRenderTarget(null);probe.dispose()
    scene.fog=null;yard.visible=false
   }
  }
  readyTime=performance.now();queue()
 }catch(err){console.warn('Garden unavailable',err)}
}
const composite=new T.Scene(),screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
const overlay=new T.MeshBasicMaterial({transparent:true,depthTest:false,depthWrite:false})
composite.add(new T.Mesh(new T.PlaneGeometry(2,2),overlay))
function renderGarden(mix,frontView,outside){
 if(touchScreen&&blendTarget&&(mix===0||mix===1)){
  blendTarget.dispose();blendTarget=null;overlay.map=null
 }
 if(!yard||!mix){renderer.render(scene,cam);return}
 const partial=mix<1
 if(partial){
  if(!blendTarget){
   blendTarget=new T.WebGLRenderTarget(canvas.width,canvas.height)
   overlay.map=blendTarget.texture
  }
  blendTarget.setSize(canvas.width,canvas.height)
  renderer.setRenderTarget(blendTarget)
 }
 parts[0].visible=false;yard.visible=true;sky.position.copy(cam.position)
 scene.fog=duskFog
 const light=sun.intensity,ambient=skyFill.intensity
 const dusk=twilight.value
 if(!climate.day&&outside>.5){sun.intensity=1.94-1.58*dusk+.34*morning.value;skyFill.intensity=1.62-.47*dusk}
 // Reuse the three warm lights on the visible side of the house.
 porch.forEach((lamp,i)=>{
  if(frontView){
   if(i===2)lamp.position.set(1.89,.52,12.88)
   else lamp.position.set(-3.86+2.6*i,1.06,13.52)
   lamp.intensity=(i===2?4.5:.65)*(.11+.89*dusk)
  }else{
   if(i===2)lamp.position.set(-3.5,2.18,-3.85)
   else lamp.position.set(i===0?-.988:1.27,2.05,-5.65)
   lamp.intensity=(i===2?6:4.2)*(.16+.84*dusk)
  }
 })
 duskFog.color.set(0x8993a7).lerp(nightFog,darkness.value)
 duskFog.density=.019+.01*dusk
 skyFill.color.set([0xffefe3,0xfff5de,0xffe4bb,0xe1eeff][foliage.value]??0xffe4bb).lerp(cool,dusk).lerp(dayBlue,morning.value);skyFill.groundColor.set(0xc89969).lerp(violet,dusk)
 renderer.render(scene,cam)
 sun.intensity=light;skyFill.intensity=ambient
 skyFill.color.set(0xfff9ed);skyFill.groundColor.set(0xc6aea1)
 scene.fog=null;parts[0].visible=true;yard.visible=false
 if(partial){
  renderer.setRenderTarget(null)
  renderer.render(scene,cam)
  overlay.opacity=mix;renderer.autoClear=false;renderer.render(composite,screen);renderer.autoClear=true
 }
}
function load(i){
 if(images[i]&&!images[i].src)images[i].src=new URL('../assets/'+shots[i][0]+'.jpg',root)
}
load(0)
function seek(q){
 const top=scrollY+journey.getBoundingClientRect().top-header.offsetHeight+(q+(q>=stops[0]?approach:0))*unit
 scrollTo({top,behavior:reduced?'instant':'smooth'})
}
function sync(){
 if(embedded)return
 const top=journey.getBoundingClientRect().top
 unit=(journey.offsetHeight-stage.offsetHeight)/total
 const q=clamp((header.offsetHeight-top)/(unit*total))*total
 const compact=top+journey.offsetHeight<=header.offsetHeight
 miniature.hidden=!compact;brand.classList.toggle('compact',compact)
 if(flight&&Math.abs(scrollY-flight.anchor)>2){flight=null;spread=0;pickFloor(0);manual=false}
 if(Math.abs(q-requested)>.0001){
  manual=false;drag=null
  if(floor&&!flight){pickFloor(0);manual=false}
 }
 requested=q;queue()
}
let restoreY=0,savedFocus,walkPose=null
// Cover the iframe navigation itself, then hand off to the tour's loader.
window.addEventListener('message',event=>{
 if(!panel.open||event.origin!==location.origin||event.source!==panel.querySelector('iframe')?.contentWindow)return
 if(event.data==='cedar-loading'||event.data==='cedar-ready'){
  panel.classList.add('started')
  panel.classList.toggle('loaded',event.data==='cedar-ready')
 }
})
function walk(route,solar=false){
 if(panel.open)return
 savedFocus=document.activeElement;restoreY=scrollY
 window.scrollTo({top:restoreY,behavior:'instant'})
 document.documentElement.classList.add('exploring')
 panel.append(sound.button);panel.showModal();back.focus({preventScroll:true})
 const frame=document.createElement('iframe')
 frame.title='Walk through CedarBlock'
 frame.allow='fullscreen'
 const dest=new URL('../studio/?from=story&v=33#'+route,root)
 if(flight)dest.searchParams.set('eye',lenses[flight.i].join(','))
 else if(walkPose&&(shots[current][1]===route||route==='entry'||route==='drive'))dest.searchParams.set('eye',walkPose.map(v=>v.toFixed(4)).join(','))
 if(climate.season)dest.searchParams.set('season',climate.season)
 if(climate.date){
  dest.searchParams.set('date',climate.date)
  dest.searchParams.set('minute',climate.minute)
  if(climate.live)dest.searchParams.set('live','1')
 }
 if(solar)dest.searchParams.set('time','solar')
 else if(!climate.date&&clock.value!=='auto')dest.searchParams.set('time',clock.value)
 frame.src=dest
 frame.onload=()=>{
  frame.contentWindow.addEventListener('keydown',e=>{if(e.key==='Escape')panel.close()})
  frame.focus({preventScroll:true})
 }
 panel.append(frame)
}
panel.onclose=()=>{
 panel.classList.remove('started','loaded')
 const snapshot=atlas&&panel.querySelector('iframe')?.contentWindow?.cedarSettings?.()
 if(snapshot){
  climate=snapshot
  clock.querySelector('[value=custom]')?.remove()
  if(climate.date){
   climate.day=cedarSun.day(climate.date)
   const custom=new Option(climate.live?'◷ Live':'◷ Custom','custom')
   custom.disabled=true;clock.add(custom);clock.value='custom'
  }
  foliage.value=['spring','summer','autumn','winter'].indexOf(climate.season)
 }
 el('storyHead').prepend(sound.button);panel.querySelector('iframe')?.remove()
 document.documentElement.classList.remove('exploring')
 scrollTo({top:restoreY,behavior:'instant'});savedFocus?.focus({preventScroll:true});sync()
}
back.onclick=()=>panel.close()
document.addEventListener('click',e=>{
 const a=e.target.closest('#walkNow,#go,#pins a,#lead .enter')
 if(!a||e.metaKey||e.shiftKey||e.ctrlKey||e.altKey)return
 e.preventDefault();walk(a.hash?.slice(1)||shots[Math.max(current,0)][1])
},true)
let peeking=false
function peek(value){peeking=value;hold.setAttribute('aria-pressed',value);hold.textContent=value?'Show photo':'Show model';queue()}
hold.onclick=()=>peek(!peeking)
// After the pull-out the title is back on screen; its button then returns to the start, standing in for Back to the house.
let ended=false
el('startStory').onclick=()=>seek(ended?0:front?1.99:stops[0]+.12)
el('restart').onclick=()=>returnPlan()
const pause=el('stopMotion')
function halt(value){paused=value;fans.pause(value);pause.textContent=value?'▷':'Ⅱ';pause.setAttribute('aria-label',value?'Play motion':'Pause motion');queue()}
pause.onclick=()=>halt(!paused);halt(paused)
// Floor picker uses the same coordinates and lens indices as the story.
const atlas=front&&el('houseCard')
let floor=0,activeLevel=1,spread=0,flight=null,litRoom=-1,idleTimer,climate={}
const mapUI=document.createElement('div'),tabs=document.createElement('div')
const directory=document.createElement('div')
const spot=new T.PointLight(0xffc276,0,5,1.5)
const anchors=[[-3.85,1,.8],[4.45,1.4,1],[3.6,1.45,-3.6],[-3,.95,-3.75],
 [1.8,2.95,10],[4.55,2.85,6.6],[-3.65,2.9,9.95],[-3.75,2.85,4.7]]
const plane=i=>i<4?2:3
function wake(){
 mapUI.classList.remove('idle')
 clearTimeout(idleTimer)
 if(touchScreen)idleTimer=setTimeout(()=>{mapUI.classList.add('idle');highlight(-1)},4300)
}
function highlight(i){
 litRoom=i
 for(const b of mapUI.children)b.classList.toggle('hot',Number(b.dataset.index)===i)
 for(const b of directory.querySelectorAll('button'))b.classList.toggle('hot',Number(b.dataset.index)===i)
 if(i>=0)load(i)
 queue()
}
function pickFloor(n){
 floor=n
 stage.classList.toggle('browsing',!!floor)
 directory.replaceChildren()
 if(n){
  const title=document.createElement('h2')
  title.textContent=n===1?'Main floor':'Upstairs'
  directory.append(title)
  for(let i=(n-1)*4;i<n*4;i++){
   const b=document.createElement('button');b.dataset.index=i;b.textContent=shots[i][2]
   b.onfocus=b.onmouseenter=()=>highlight(i)
   b.onblur=b.onmouseleave=()=>highlight(-1)
   b.onclick=()=>launch(i);directory.append(b)
  }
 }
 manual=true;target=1;zoom=1
 az=n?-.27:-.97;tilt=n?1.17:.51
 highlight(-1);wake()
 for(const [j,b] of [...tabs.children].entries())b.setAttribute('aria-pressed',String(n===j))
}
function launch(i){
 load(i);peek(false);highlight(-1)
 const y=scrollY
 flight={i,y,base:progress,k,angle,elev,spread,p:0,sign:1}
 const top=scrollY+journey.getBoundingClientRect().top-header.offsetHeight+(stops[i]+approach+.65)*unit
 scrollTo({top,behavior:'instant'})
 requested=progress=stops[i]+approach+.65
 flight.anchor=scrollY
 queue()
}
function returnPlan(){
 if(!flight){seek(0);return}
 peek(false);flight.sign=-1;queue()
}
if(atlas){
 mapUI.id='roomPoints';tabs.id='floorTabs'
 tabs.role='group';tabs.setAttribute('aria-label','Choose a floor')
 directory.id='floorRooms'
 stage.append(mapUI,tabs,directory);scene.add(spot)
 ;['House','Main floor','Upstairs'].forEach((label,n)=>{
  const b=document.createElement('button')
  b.textContent=label;b.setAttribute('aria-pressed',String(n===0))
  b.onclick=()=>pickFloor(n);tabs.append(b)
 })
 anchors.forEach((_,i)=>{
  const b=document.createElement('button')
  b.dataset.index=i;b.setAttribute('aria-label',shots[i][2])
  const label=document.createElement('span');label.textContent=shots[i][2]+' ↗';b.append(label)
  b.onpointerenter=e=>{if(e.pointerType==='mouse')highlight(i)}
  b.onpointerleave=e=>{if(e.pointerType==='mouse')highlight(-1)}
  b.onfocus=()=>{if(b.matches(':focus-visible'))highlight(i)}
  b.onblur=()=>highlight(-1)
  b.onclick=e=>{
   if((e.pointerType==='touch'||touchScreen&&e.detail)&&litRoom!==i){wake();highlight(i);return}
   launch(i);el('restart').focus({preventScroll:true})
  }
  mapUI.append(b)
 })
 stage.addEventListener('pointerdown',wake,{passive:true})
 wake()
}
const stairCut=new T.Plane(new T.Vector3(0,0,-1),0)
function planView(wide,ar,vfov){
 const point=flight,level=activeLevel
 const s=point?point.spread:spread
 const a=point?point.angle:angle,b=point?point.elev:elev
 const lift=point?smooth(point.p/.72):0
 const d=point?point.k*(1-lift):k
 const cut=s*(1-lift)
 // Trim the stair partition at the main-floor cutaway.
 if(level===1&&cut>.4){
  stairCut.constant=3.15-2.56*d+16*(1-smooth((cut-.4)/.53))
  renderer.clippingPlanes=[stairCut]
 }
 // Pull the other slabs out along the view's vertical, even at a steep pitch.
 const shift=80*cut*Math.sin(b)
 for(const [j,part] of parts.entries()){
  const move=j<2||j===2&&level===2?shift:j===2||j===3&&level===2?0:-shift
  part.position.x=move*Math.sin(a)
  part.position.z=move*Math.cos(a)
 }
 // Move the roof away before descending to the eye point.
 const open=point?smooth(point.p/.23)*(1-smooth((point.p-.62)/.16)):0
 const upstairs=point?point.i>=4:level===2
 parts[0].position.y=-2.32*d-36*cut
 parts[1].position.y=-36*cut
 parts[2].position.y=3.19*d-(upstairs?36*cut:0);parts[2].position.z-=2.56*d
 parts[3].position.y=11.33*d+(upstairs?0:40*(cut+open))
 parts[4].position.y=8.91*d+43*(cut+open);parts[4].position.z-=2.56*d
 parts[5].position.y=17.05*d+43*(cut+open)
 const scale=point?point.k:k
 const span=Math.max(35+(wide?11.6:10)*scale,(wide?43:37)/ar)
 const r0=(span+(Math.max(23,19/ar)-span)*s)*1.76/zoom
 const c=new T.Vector3(-.36,1.6+6.55*scale,4).lerp(new T.Vector3(0,level===2?14.2:4.3,level===2?7.9:-3.5),s)
 const t=point?smooth(point.p/.78):0
 const radius=3.1*Math.pow(r0/3.1,1-t)
 let bearing=a,pitch=b
 if(point){
  const yaw=-lenses[point.i][3]*rad
  bearing+=Math.atan2(Math.sin(yaw-a),Math.cos(yaw-a))*smooth(t)
  const overhead=smooth(t/.57),levelOut=smooth((t-.51)/.49)
  pitch=(b+(1.46-b)*overhead)*(1-levelOut)-lenses[point.i][4]*rad*levelOut
  c.lerp(endPos.clone().addScaledVector(dir,3.1),smooth(t*1.36))
 }
 cam.position.setFromSphericalCoords(radius,Math.PI/2-pitch,bearing).add(c)
 if(point){
  // Descend over the lens, then tilt to the photographed sightline.
  // Orbiting the focus alone can carry the eye through the exterior wall.
  const view=c.clone().sub(cam.position)
  const drop=endPos.clone().add(parts[plane(point.i)].position)
  drop.y+=Math.max(0,radius-3.1)
  cam.position.lerp(drop,smooth((t-.27)/.33))
  c.copy(cam.position).add(view)
 }
 cam.lookAt(c);cam.fov=32+(vfov-32)*t;cam.near=Math.max(.04,(radius-30)*.5)
 const offset=1-smooth(t*1.6)
 cam.setViewOffset(ar*1000,1000,(wide?-.155:0)*ar*1000*offset,(wide?42:-46)*offset,ar*1000,1000)
}
function projectRooms(visible){
 tabs.hidden=!visible||!!flight
 mapUI.hidden=tabs.hidden||k<.76||!!drag||floor&&activeLevel!==floor
 spot.intensity=0
 if(mapUI.hidden)return
 const used=[]
 for(const [i,b] of [...mapUI.children].entries()){
  const pos=new T.Vector3(...anchors[i]).add(parts[plane(i)].position)
  const v=pos.clone().project(cam),x=(1+v.x)*w/2,y=(1-v.y)*h/2
  const skip=floor?plane(i)!==floor+1:![0,1,4,6].includes(i)
  b.hidden=skip||x<18||x>w-18||y<55||y>h-68||used.some(([u,v])=>Math.hypot(u-x,v-y)<38)
  if(b.hidden)continue
  used.push([x,y]);b.style.left=x+'px';b.style.top=y+'px'
  b.style.setProperty('--nudge',Math.min(w-85-x,Math.max(85-x,0))+'px')
  if(litRoom===i){spot.position.copy(pos);spot.intensity=7}
 }
}

const center=new T.Vector3(),endPos=new T.Vector3(),dir=new T.Vector3()
function draw(){
 raf=0
 if(panel.open||document.hidden)return
 const now=performance.now(),dt=Math.min(90,now-last),f=reduced?1:1-Math.exp(-.011*dt);last=now
 if(flight){
  flight.p=clamp(flight.p+flight.sign*(reduced?1:dt/1480))
  if(flight.p===0&&flight.sign<0){
   const f=flight;flight=null
   scrollTo({top:f.y,behavior:'instant'})
   requested=progress=f.base;manual=true;k=target=f.k;angle=az=f.angle;elev=tilt=f.elev
   spread=f.spread;wake()
   requestAnimationFrame(()=>mapUI.children[f.i].focus({preventScroll:true}))
  }else if(flight.p<1)queue()
 }
 const diff=requested-progress
 // Native touch scrolling already supplies momentum. Track it in this frame.
 if(touchScreen||reduced||Math.abs(diff)<.001||Math.abs(diff)>2.2)progress=requested
 else {progress+=f*diff;queue()}
 const raw=miniature.hidden?progress:0
 const arriving=front&&raw<stops[0]+approach
 const q=arriving?Math.min(raw,1.99):raw-approach,out=smooth((q-outroA)/(outroB-outroA)),entry=arriving?1:q<outroA?smooth((q-1.08)/.97):1-out
 const on=q>1.16&&q<outroA+.9
 if((q>=outroA+.9)!==ended){ended=q>=outroA+.9;el('startStory').innerHTML=ended?'Back to the start &nbsp; ↑':'Scroll to assemble &nbsp; ↓'}
 el('walkNow').classList.toggle('visible',q<end||stage.getBoundingClientRect().bottom>header.offsetHeight+75);if(on===story.hidden){stage.classList.toggle('travel',on);story.hidden=!on}
 stage.style.setProperty('--travel',smooth((q-.78)/.44)*(1-smooth((q-outroA-.3)/.8)))
 const departing=front?smooth((q-outroA-.88)/.96):0
 stage.style.setProperty('--depart',departing)
 stage.classList.toggle('departing',departing>0)
 stage.style.setProperty('--page',raw/total)
 stage.style.setProperty('--inside',smooth((q-1.46)/.47)*(1-smooth((q-outroA)/.6)))
 let i=0
 while(i<lastStop&&q>(stops[i]+1.14+stops[i+1])*.5)i++
 if(i!==current){
  if(current>=0)images[current].style.opacity=0
  current=i
  for(const n of [i,i+1,i-1])load(n)
  const [id,route,name,headline,note,guest]=shots[i]
  report('room',{route,name})
  el('name').textContent=essay?headline:name
  el('note').textContent=essay?note:guest
  el('step').textContent='0'+(i+1)+' / 0'+shots.length+'   ·   '+(essay?name:'CedarBlock')
  if(essay)el('frameNo').textContent='Oct 2022   /   '+String(id).padStart(5,'0')
  el('go').href=jump.href=new URL('../studio/#'+route,root)
  ;[...el('chapters').children].forEach((b,n)=>b.setAttribute('aria-current',n===i))
 }
 enter.hidden=!arriving||raw<1.76||raw>2.68
 if(!enter.hidden)enter.style.opacity=smooth((raw-1.76)/.12)*(1-smooth((raw-2.53)/.15))
 const driveway=arriving&&raw<3.31
 el('chapters').style.opacity=arriving?smooth((raw-4.65)/.6):1
 el('chapters').inert=arriving&&raw<4.94
 jump.href=new URL('../studio/#'+(driveway?'drive':arriving?'entry':shots[i][1]),root)
 el('go').href=jump.href
 const portrait=cam.aspect<.9
 const drive=portrait?[-2.65,-.103,23.5,10,6,88,1]:[-2.18,-.103,20.94,9.1,8,59,1.5]
 const approachPath=[drive,[.35,-.12,16.82,14,2,64,1.5],[1.86,-.13,13.56,1,0,69,1.5],
  [1.89,-.13,11.6,0,-1,68,1.5],[2.12,-.13,8.92,-4,1,67,1.5],
  [1.82,-.12,6.28,-6,10,70,1.5],[1.81,.72,4.57,-9,9,69,1.5],[1.68,1.46,2.64,-39,1,66,1.5],lenses[0]]
 let pose=lenses[i]
 for(let j=0;j<lastStop;j++){
  const a=stops[j]+1.13,b=stops[j+1]
  if(q>a&&q<b)pose=reduced?lenses[i]:track(paths[j],smooth((q-a)/(b-a)))
 }
 // Start moving as the orbit lands, then rejoin the timed door approach.
 const landed=touchScreen?1.88:2.53
 if(arriving){
  const pathTime=raw<2.88?(raw-landed)*.35/(2.88-landed):raw-2.53
  pose=raw<=landed||reduced?drive:track(approachPath,pathTime/2.77)
 }
 hinge.rotation.y=arriving?1.56*smooth((raw-2.78)/.38)*(1-smooth((raw-3.69)/.35)):0
 walkPose=pose!==lenses[i]?pose:null
 const t=q-stops[i],image=images[i]
 const dissolve=image.complete&&image.naturalWidth?(flight?smooth((flight.p-.77)/.23):smooth((t-.21)/.32))*(1-smooth((t-.91)/.22)):0
 if(dissolve===0&&peeking)peek(false)
 const reveal=peeking?0:dissolve
 clock.hidden=reveal>.5
 image.style.opacity=reveal
 hold.hidden=dissolve<.95
 el('frameNo').hidden=(essay?reveal:dissolve)<.85
 if(!essay && dissolve>=.85){
  const label=peeking?'3D model':'House photo · Oct 2022'
  if(el('frameNo').textContent!==label)el('frameNo').textContent=label
 }
 el('restart').hidden=!flight&&q<end-.32
 stage.classList.toggle('flying',!!flight)
 if(flight){
  stage.style.setProperty('--travel',smooth(flight.p/.34))
  stage.style.setProperty('--land',smooth((flight.p-.36)/.35))
 }
 el('introCopy').style.opacity=arriving?0:smooth((t+.21)/.29)*(1-smooth((t-1.02)/.25))
 canvas.style.opacity=1-smooth((reveal-.94)/.06)
 const ar=cam.aspect,wide=(!embedded||lead)&&matchMedia('(min-width:881px) and (min-aspect-ratio:119/100), (max-height:580px) and (orientation:landscape)').matches
 const [x,y,z,yaw,pitch,fov,aspect]=pose
 const fit=Math.max(ar/aspect,aspect/ar)
 // Keep the lens and the print registered while the frame opens to the full photograph.
 const framing=1+(fit-1)*(flight?1-smooth((flight.p-.58)/.34):1-smooth((t-.12)/.42)*(1-smooth((t-.91)/.22)))
 image.style.transform='scale('+framing+')'
 const inset=50*(1-framing/fit)
 canvas.style.clipPath=inset<.001?'none':ar>aspect?'inset(0 '+inset+'%)':'inset('+inset+'% 0)'
 if(!loading&&((front&&raw>.02&&raw<4)||(q>1&&q<outroB)))grow()
 const arrival=arriving?smooth((raw-3.12)/.36):smooth((q-1.08)/.9)
 const loaded=yard?smooth((now-readyTime)/350):0
 if(yard&&loaded<1)queue()
 const frontMix=arriving?smooth((raw-1.27)/.51)*(1-smooth((raw-3.5)/.45)):0
 const gardenMix=loaded*Math.max(frontMix,arrival*(1-smooth((out-.36)/.27)))
 const kitchen=smooth((q-3.38)/.45)*(1-smooth((q-7.04)/.68))
 sun.color.set(0xffe2ae).lerp(dayBlue,kitchen)
 skyFill.groundColor.set(0xc6aea1).lerp(groundBlue,kitchen)
 skyFill.color.set(0xfff9ed).lerp(dayBlue,kitchen)
 sun.intensity=2.06-.64*kitchen
 fill.intensity=.65+.21*kitchen
 // Scroll is the clock for daylight. Idle motion uses a separate, pausable clock.
 const sunset=clock.value==="auto"?smooth((q-13)/7.5)*(1-smooth((out-.32)/.39)):Number(clock.value==='dusk')
 twilight.value=clock.value==='auto'?smooth((q-20.47)/1.8):Number(clock.value==='dusk')
 porchGlow.value=frontMix*(.1+.9*twilight.value)
 morning.value=clock.value==='day'?1:frontMix*(1-twilight.value)
 if(clock.value==='dusk'){
  skyFill.intensity=1.16;skyFill.groundColor.set(0xaf7860)
  fill.intensity=.84;sun.intensity=.84
 }else skyFill.intensity=1.89
 sun.color.lerp(amber,sunset)
 sun.position.set(-5,10-7.9*sunset,4-10*sunset)
 skyFill.color.lerp(cool,.26*sunset)
 sun.intensity+=.23*sunset
 darkness.value=0
 if(climate.day){
  const pos=climate.live?cedarSun.position(Date.now()):climate.day.at(climate.minute)
  const light=smooth((pos.alt+7)/17)
  darkness.value=1-smooth((pos.alt+13)/10)
  twilight.value=1-light;morning.value=light;porchGlow.value=frontMix*(1-.9*light)
  sun.position.set(pos.x,pos.y,pos.z).multiplyScalar(34)
  sun.intensity=2.15*smooth((pos.alt+.83)/12.83)
  sun.color.set(0xffa05e).lerp(dayBlue,smooth((pos.alt-2)/30))
  skyFill.intensity=.96+.93*light;skyFill.color.set(0x94a8d5).lerp(dayBlue,light)
  fill.intensity=.34+.31*light
 }
 const outside=arriving?1-smooth((raw-3.27)/.48):1-smooth((q-.86)/1.24)+smooth((q-19.94)/1.28)
 sound.set(outside,twilight.value*(1-out),inView&&miniature.hidden&&q<end-.01)
 animateGarden=outside>.5&&gardenMix===1&&reveal<1&&!paused&&!reduced
 if(!paused&&!reduced&&gardenMix)breeze.value+=dt*.001
 if(drift&&gardenMix)drift(breeze.value,!reduced&&foliage.value===2)
 const settle=paused||manual?1:smooth((now-start-150)/980)
 if(settle<1)queue()
 if(!manual&&!flight){
  k=Math.max(1-smooth((q-.025)/.87),smooth((q-outroA-1.02)/.78));target=k
  az=-.97+.46*smooth(q/1.08)-.9*smooth((q-outroA)/(end-outroA));tilt=.51-.14*smooth(q/1.08)+.1*smooth((q-outroA)/1.8)
 }
 const u=reduced?1:1-Math.exp(-dt*.008)
 const orbitStep=touchScreen&&!manual&&!flight?1:u
 k+=(target-k)*orbitStep;angle+=(az-angle)*orbitStep;elev+=(tilt-elev)*orbitStep
 if(Math.abs(target-k)+Math.abs(az-angle)+Math.abs(tilt-elev)>.002)queue()
 if(!manual||document.activeElement!==slider)slider.value=Math.round(k*100)
 // The first crest retains the original 7.46 m separation. Rest at 5.72 m.
 const crest=smooth((now-start)/340)
 const roof=k*(5.72+1.74*(paused||manual?0:crest*(1-smooth((now-start-340)/760))))
 if(atlas)for(const group of parts)group.position.set(0,0,0)
 parts[0].position.y=-2.32*k
 parts[2].position.set(0,3.19*k,-2.56*k)
 parts[3].position.y=11.33*k
 parts[4].position.set(0,3.19*k+roof,-2.56*k)
 parts[5].position.y=11.33*k+roof+14*smooth((q-19.82)/.4)*(1-smooth((q-20.8)/.38))
 const startSpan=Math.max(35+(wide?11.6:10)*k,(wide?43:37)/ar)
 const radius=startSpan*1.76/zoom
 center.set(-.36,1.6+6.55*k,4)
 cam.clearViewOffset();cam.near=.04;cam.fov=32
 const matchFov=2*Math.atan(Math.tan(fov*rad/2)*Math.max(1,aspect/ar)/framing)/rad
 const vfov=arriving?fov+(matchFov-fov)*smooth((raw-4.72)/.58):matchFov
 endPos.set(x,y,z);dir.set(Math.sin(yaw*rad)*Math.cos(pitch*rad),Math.sin(pitch*rad),-Math.cos(yaw*rad)*Math.cos(pitch*rad))
 if(arriving&&raw<=landed){
  const u=reduced?Number(raw>1.24):smooth((raw-.93)/.95)
  const r=10*Math.pow(radius/10,1-u)
  center.lerp(endPos.clone().addScaledVector(dir,10),u)
  cam.position.setFromSphericalCoords(r,Math.PI/2-elev*(1-u)+pitch*rad*u,angle*(1-u)-yaw*rad*u).add(center)
  cam.lookAt(center);cam.fov=32+(vfov-32)*u
  cam.near=Math.max(.04,(r-30)*.5)
  cam.setViewOffset(ar*1000,1000,(wide?-.155:0)*ar*1000*(1-u),(wide?42:-46)*(1-u),ar*1000,1000)
 }else if(q>=outroA&&out<1&&!reduced){
  // Start at the exact photo lens. Lift above the trees before orbiting
  // around the eaves, keeping the house assembled until the camera clears.
  const turn=smooth((out-.34)/.66)
  const focus=endPos.clone().addScaledVector(dir,16)
  const offset=endPos.clone().sub(focus)
  const bearing=Math.atan2(offset.x,offset.z)
  focus.lerp(center,turn)
  const climb=smooth(out/.36)
  const r=16-7.8*smooth(out/.16)+2.8*smooth((out-.16)/.22)+(radius-11)*Math.pow(turn,1.33)
  const elevation=-pitch*rad+(.94+pitch*rad)*climb+(elev-.94)*turn
  cam.position.setFromSphericalCoords(r,Math.PI/2-elevation,bearing+turn*(angle-bearing)).add(focus)
  cam.lookAt(focus);cam.fov=vfov+(32-vfov)*turn
  // Clear near branches as the camera rises above the rear eave.
  cam.near=Math.max(.04,(r-30)*.5,3.8*smooth((out-.17)/.12)*(1-smooth((out-.52)/.18)))
  const shift=smooth((out-.24)/.42)
  cam.setViewOffset(ar*1000,1000,(wide?-.155:0)*ar*1000*shift,(embedded&&!lead?90:wide?42:-46)*shift,ar*1000,1000)
 }else if(entry<1&&!reduced||entry===0){
  const lift=smooth(entry*3)*(1-smooth((entry-.78)/.22))
  parts[3].position.y+=lift*36;parts[4].position.y+=lift*38;parts[5].position.y+=lift*38
  const delta=Math.atan2(Math.sin(-yaw*rad-angle),Math.cos(-yaw*rad-angle))
  const pitchIn=elev*(1-entry)+.52*Math.sin(Math.PI*entry)-entry*pitch*rad
  const r=3.25*Math.pow(radius/3.25,1-entry)
  center.lerp(endPos.clone().addScaledVector(dir,3.25),smooth(entry*1.36))
  // Keep depth precision on thin trim at the overview distance.
  cam.near=Math.max(.04,(r-30)*.5)
  cam.position.setFromSphericalCoords(r,Math.PI/2-pitchIn,angle+smooth(entry)*delta).add(center)
  cam.lookAt(center);cam.fov=32+smooth(entry)*(vfov-32)
  const shift=(1-smooth(entry*1.6))
  cam.setViewOffset(ar*1000,1000,(wide?-.155:0)*ar*1000*shift,(embedded&&!lead?90:wide?42:-46)*shift,ar*1000,1000)
 }else{cam.position.copy(endPos);cam.lookAt(endPos.clone().add(dir));cam.fov=vfov}
 if(atlas){
  if(!flight){
   if(floor&&(spread<.02||reduced))activeLevel=floor
   const delta=Number(floor===activeLevel)-spread
   spread+=Math.abs(delta)<.001?delta:delta*u
   if(Math.abs(delta)>.001)queue()
  }
  if(renderer.clippingPlanes.length)renderer.clippingPlanes=[]
  if(flight||spread>0&&!on)planView(wide,ar,vfov)
 }
 cam.updateProjectionMatrix()
 if(atlas){cam.updateMatrixWorld();projectRooms(raw<.75&&miniature.hidden)}
 interiorDay.value=1-twilight.value
 vanity(i===5&&Math.abs(t-.65)<.68&&(!flight||flight.p>.8)&&reveal<1&&cam.position.x<4.3)
 fans(now);if(!miniature.hidden||reveal<1)renderGarden(gardenMix,frontMix>0,outside)
 if(!miniature.hidden){
  const ctx=miniature.getContext('2d'),side=Math.min(canvas.width,canvas.height)
  ctx.clearRect(0,0,144,144);ctx.drawImage(canvas,(canvas.width-side)/2,(canvas.height-side)/2,side,side,0,0,144,144)
 }
 if(!on)pins.forEach(({a,x,y,z,j})=>{
  const v=new T.Vector3(x,y,z).add(parts[j].position).project(cam)
  a.style.left=(v.x+1)*w/2+'px';a.style.top=(1-v.y)*h/2+'px'
  a.hidden=k<.78||!!drag||Math.abs(v.x)>.8||Math.abs(v.y)>.92
 })
}
function queue(){if(!raf)raf=requestAnimationFrame(draw)}
function resize(){
 w=box.clientWidth;h=box.clientHeight;cam.aspect=w/h;cam.updateProjectionMatrix()
 const ratio=Math.min(devicePixelRatio,1.65,Math.sqrt((touchScreen?540000:1650000)/Math.max(1,w*h)))
 if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio)||renderer.getPixelRatio()!==ratio){
  renderer.setDrawingBufferSize(w,h,ratio)
 }
 canvas.style.width=w+'px';canvas.style.height=h+'px';queue()
}
if(embedded)window.addEventListener('message',e=>{
 if(e.origin!==host||e.source!==parent||!e.data)return
 const {cedar,value,visible}=e.data
 if(cedar==='pause')halt(Boolean(value))
 if(cedar==='scroll'&&Number.isFinite(value)){
  inView=visible===true
  requested=clamp(value)*end
  if(reduced)requested=requested<1?0:stops.reduce((a,b)=>Math.abs(b-requested)<Math.abs(a-requested)?b:a)+.7
  queue()
 }
})
box.prepend(canvas);resize();cancelAnimationFrame(raf);draw()
// Let the resting frame paint before the roof lifts, even on slow GPUs.
requestAnimationFrame(()=>{start=performance.now()+250;queue()})
if(touchScreen&&front)setTimeout(grow,350)
lightRooms().catch(err=>console.warn('Room lighting',err))
el('modelWait')?.remove();box.classList.add('ready');report('ready',{paused,stops,end,outro:[outroA,outroB]});el('dock').hidden=el('tools').hidden=false
canvas.addEventListener('webglcontextlost',()=>{box.classList.remove('ready');el('dock').hidden=el('tools').hidden=true})

function stop(){manual=true}
setInterval(()=>{if(inView&&!paused&&!document.hidden&&!panel.open&&(progress<1.12||animateGarden)&&stage.getBoundingClientRect().bottom>0)queue()},touchScreen?75:55)
addEventListener('visibilitychange',sync)
slider.oninput=()=>{if(floor)pickFloor(0);stop();target=Number(slider.value)/100;k=target;queue()}
el('openHouse').onclick=()=>{stop();target=1;queue()}
el('closeHouse').onclick=()=>{if(floor)pickFloor(0);stop();target=0;queue()}
el('spin').onclick=()=>{stop();az-=Math.PI/4;queue()}
el('spinR').onclick=()=>{stop();az+=Math.PI/4;queue()}
el('reset').onclick=()=>{if(floor)pickFloor(0);stop();target=1;az=-.83;tilt=.48;zoom=1;queue()}
canvas.onpointerdown=e=>{stop();canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,az,tilt];queue()}
canvas.onpointermove=e=>{if(!drag)return;az=drag[2]-(e.clientX-drag[0])*.01;tilt=Math.max(.13,Math.min(1.29,drag[3]+(e.clientY-drag[1])*(e.pointerType==='touch'?-.006:.006)));queue()}
canvas.onlostpointercapture=()=>{drag=null;queue()}
new ResizeObserver(resize).observe(box)
{
 const section=location.hash ? document.getElementById(location.hash.slice(1)) : null
 const top=section?.getBoundingClientRect().top
 journey.classList.add('active')
 if(section&&section.matches('main>section,#house')&&Math.abs(top-76)<96){
  window.scrollBy({top:section.getBoundingClientRect().top-top,behavior:'instant'})
 }
 window.addEventListener('scroll',sync,{passive:true})
 window.addEventListener('resize',sync)
 sync()
}
}catch(e){el('modelWait')?.remove();console.warn('House preview',e)}
})()
