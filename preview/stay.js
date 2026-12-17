const galleryRoot=new URL(".",document.currentScript.src)
const $=s=>document.querySelector(s)
const menu=$('#menu'),toggle=$('#toggle')
function setMenu(open){menu.classList.toggle('open',open);toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Close menu':'Open menu')}
toggle.onclick=()=>setMenu(!menu.classList.contains('open'))
document.addEventListener('click',e=>{if(!toggle.contains(e.target))setMenu(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.classList.contains('open')){setMenu(false);toggle.focus()}})
const rooms=[
 [209,'Living room','living'],[156,'Reading corner','reading'],[157,'Built-in sofa','sofa'],
 [194,'Fireplace','fireplace'],[348,'Living room at dusk','hearth'],[176,'Dining room','dining'],
 [200,'Kitchen','kitchen'],[245,'Queen bedroom','main'],[296,'Mountain Room','mountain'],
 [320,'Work nook','work'],[388,'Patio at dusk','terrace'],[393,'Garden at dusk','dusk']
]
const reviews=[['MCM meets cabin in the woods','Jordan','October','Jordan also enjoyed the nearby coffee shops and parks.'],['Felt like our own private oasis.','Carole','June','From the dining room, Carole watched a doe and her fawn cross the yard.'],['We saw deer every day','Donna','October','Donna stayed at CedarBlock to hike and bike in Cuyahoga Valley.'],['The ambiance is incredible','Krista','November','Krista appreciated the guidebook and the small instructions tucked around the house.'],['clean as a whistle','John','May','After about six stays, John highlighted the consistent care that goes into the house.']]
function cycle(parent,data,draw){
 let i=0
 function move(n){i=(i+n+data.length)%data.length;draw(data[i],i)}
 parent.querySelector('.prev').onclick=()=>move(-1)
 parent.querySelector('.next').onclick=()=>move(1)
 swipe(parent,move)
 move(0)
 return {show:index=>move(index-i),step:move,refresh:()=>move(0)}
}
function swipe(parent,step){
 let start,swiped=false
 parent.addEventListener('touchstart',e=>{swiped=false;start=e.touches.length===1?e.touches[0]:null},{passive:true})
 parent.addEventListener('touchend',e=>{
  if(!start||e.touches.length)return
  const dx=start.clientX-e.changedTouches[0].clientX,dy=start.clientY-e.changedTouches[0].clientY
  start=null
  if(Math.abs(dx)>Math.max(48,Math.abs(dy))){swiped=true;step(Math.sign(dx))}
 },{passive:true})
 parent.addEventListener('click',e=>{if(swiped&&e.detail){e.preventDefault();e.stopPropagation();swiped=false}},true)
}
const notes={
 209:'Two steps separate the dining area from the built-in sofa.',
 156:'The reading chair looks out onto the fenced patio.',
 157:'Open shelves divide the sofa from the dining table and let the daylight through.',
 194:'The stone hearth faces the sofa, just past the globe on the end shelf.',
 348:'Evening light through the patio windows reaches across the tile floor.',
 176:'The dining table sits beside the glass wall overlooking the hillside.',
 200:'Four stools line the breakfast bar, a few steps above the living room.',
 245:'One of two upstairs bedrooms with a queen bed.',
 296:'The Mountain Room has two single beds and a desk by the window.',
 320:'The work nook sits just off the main living space.',
 388:'The side patio is just outside the living room door.',
 393:'From the wooded slope, look back toward the house at dusk.'
}
const gallery=$('.gallery'),viewer=$('#viewer'),large=$('#largePhoto'),strip=$('#strip')
const studio=new URL('../studio/',galleryRoot)
function selectPhoto([n,name,route],i){
 const src=new URL('../assets/'+n+'.jpg',galleryRoot).href
 const title=String(i+1).padStart(2,'0')+' / '+rooms.length+'　'+name
 $('#room').src=src;$('#room').alt=name;$('#label').textContent=title
 $('#photoTitle').textContent=title
 $('#photoOpen').setAttribute('aria-label','Enlarge photo of '+name)
 $('#walkRoom').href=$('#walkLarge').href=studio.href+'#'+route
 for(const [j,btn] of [...strip.children].entries())btn.setAttribute('aria-current',i===j?'true':'false')
 if(viewer.open){
  large.src=src;large.alt=name;$('#photoNote').textContent=notes[n]
  const item=strip.children[i]
  strip.scrollLeft=item.offsetLeft+(item.offsetWidth-strip.clientWidth)/2
 }
}
const photos=cycle(gallery,rooms,selectPhoto)
rooms.forEach(([n,title],i)=>{
 const b=document.createElement('button'),thumb=new Image()
 b.type='button';b.setAttribute('aria-label',title);b.onclick=()=>photos.show(i)
 thumb.alt='';thumb.loading='lazy';thumb.src=new URL('../assets/'+n+'-thumb.jpg',galleryRoot)
 b.append(thumb);strip.append(b)
})
$('#photoOpen').onclick=()=>{
 viewer.showModal();photos.refresh()
}
$('#closePhoto').onclick=()=>viewer.close()
$('#photoPrev').onclick=()=>photos.step(-1)
$('#photoNext').onclick=()=>photos.step(1)
viewer.onkeydown=e=>{
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();photos.step(e.key==='ArrowRight'?1:-1)}
}
swipe(large,photos.step)
window.addEventListener('pageshow',()=>{if(viewer.open)photos.refresh()})
cycle($('#reviews'),reviews,([q,name,m,note],i)=>{$('#words').innerHTML='<blockquote>“'+q+'”</blockquote><p>'+note+'</p><small style="margin:auto">'+name+' · '+m+' 2026 · Airbnb</small>';$('#count').textContent=(i+1)+' / '+reviews.length})

// The card follows the sticky stage in normal flow. Read anchor positions
// before writes so gallery changes, accordions and rotation stay aligned.
{
 const card=document.getElementById('houseCard')
 const motion=matchMedia('(prefers-reduced-motion: reduce)')
 const blocks=[card,...document.querySelectorAll('main>section,footer')].filter(Boolean)
 let raf=0
 function settle(){
  raf=0
  const height=innerHeight,remaining=Math.max(0,document.documentElement.scrollHeight-height-scrollY),head=document.querySelector('header').offsetHeight
  const positions=blocks.map(node=>node.getBoundingClientRect().top)
  blocks.forEach((node,i)=>{
   const top=positions[i]
   const amount=motion.matches?0:Math.min(1,Math.max(0,Math.min(top-head,remaining)/(height-head)))
   // Slow the last few pixels while a section meets the navigation.
   const shift=amount*amount*(3-2*amount)
   node.style.setProperty('--rise',shift.toFixed(4))
   if(node===card)node.style.setProperty('--edge',Math.max(0,(shift-.12)/.88).toFixed(4))
  })
 }
 function follow(){if(!raf)raf=requestAnimationFrame(settle)}
 if(card){
  addEventListener('scroll',follow,{passive:true})
  addEventListener('resize',follow)
  addEventListener('pageshow',follow)
  motion.addEventListener('change',follow)
  if(window.ResizeObserver)new ResizeObserver(follow).observe(document.querySelector('main'))
  settle()
 }
}
if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
 document.addEventListener('click',e=>{
  const a=e.target.closest('a[href^="../studio/"],a[href^="./studio/"],#go,#outdoors,#pins a')
  if(!a||e.defaultPrevented||e.button||e.metaKey||e.shiftKey||e.ctrlKey||e.altKey)return
  e.preventDefault()
  const r=a.getBoundingClientRect()
  document.documentElement.style.setProperty('--focus',(r.left+r.width/2)+'px '+(r.top+r.height/2+scrollY)+'px')
  document.body.classList.add('entering-tour')
  setTimeout(()=>location.assign(a.href),370)
 })
 window.addEventListener('pageshow',()=>document.body.classList.remove('entering-tour'))
}

;(()=>{
 const scene=$('#gardenPhoto'),out=$('#outdoors')
 const names=['Spring','Summer','Autumn','Winter']
 const notes=[
 ['Find pale pink blossoms among the trees and butterflies near the first flowers.','Follow the stone steps past the blossoms and watch the squirrel with its acorn.'],
 ['Blue flowers frame the path. Switch to dusk in the tour to see fireflies.','Watch for butterflies at the steps. At dusk, look for fireflies along the fence.'],
 ['Look through the copper leaves toward the house. Watch for a chipmunk on the rocks.','Follow the drifting leaves down to the squirrel on the garden wall.'],
 ['Look for a red cardinal against the snow. Bare branches open up the view of the house.','Spot the cardinal beside the red berries as snow falls over the steps.']]
 let index=2,view=0,revision=0
 const seasons=[...document.querySelectorAll('#weather button')],views=[...document.querySelectorAll('#views button')]
 function change(){
  const key=++revision
  const name=names[index],path=view?'wildlife':'garden'
  const source=new URL('../assets/'+path+'-'+name.toLowerCase()+'.webp',galleryRoot)
  seasons.forEach((el,i)=>el.setAttribute('aria-pressed',i===index))
  views.forEach((el,i)=>el.setAttribute('aria-pressed',i===view))
  $('#weatherNote').textContent=notes[index][view]
  out.href=new URL('../studio/?season='+name.toLowerCase()+'#'+path,galleryRoot)
  out.textContent=view?'See wildlife in 3D ↗':'Explore the hillside in 3D ↗'
  const next=new Image()
  next.onload=()=>{if(key!==revision)return
   scene.src=source;scene.alt=name+' rendering of the '+(view?'garden steps':'hillside')+' at CedarBlock'
   if(!matchMedia('(prefers-reduced-motion:reduce)').matches)scene.animate([{opacity:.5},{opacity:1}],{duration:360})}
  next.src=source
 }
 views.forEach((b,i)=>b.onclick=()=>{view=i;change()})
 seasons.forEach((b,i)=>b.onclick=()=>{index=i;change()})
})()
