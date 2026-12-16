const galleryRoot=new URL(".",document.currentScript.src)
const $=s=>document.querySelector(s)
const menu=$('#menu'),toggle=$('#toggle')
function setMenu(open){menu.classList.toggle('open',open);toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Close menu':'Open menu')}
toggle.onclick=()=>setMenu(!menu.classList.contains('open'))
document.addEventListener('click',e=>{if(!toggle.contains(e.target))setMenu(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.classList.contains('open')){setMenu(false);toggle.focus()}})
const rooms=[[209,'Living room'],[176,'Dining room'],[200,'Kitchen'],[245,'Queen bedroom'],[296,'Mountain Room'],[320,'Work nook'],[388,'Patio'],[393,'Garden']]
const reviews=[['MCM meets cabin in the woods','Jordan','October','Jordan also enjoyed the nearby coffee shops and parks.'],['Felt like our own private oasis.','Carole','June','From the dining room, Carole watched a doe and her fawn cross the yard.'],['We saw deer every day','Donna','October','Donna stayed at CedarBlock to hike and bike in Cuyahoga Valley.'],['The ambiance is incredible','Krista','November','Krista appreciated the guidebook and the small instructions tucked around the house.'],['clean as a whistle','John','May','After about six stays, John highlighted the consistent care that goes into the house.']]
function cycle(parent,data,draw){
 let i=0,x,y
 function move(n){i=(i+n+data.length)%data.length;draw(data[i],i)}
 parent.querySelector('.prev').onclick=()=>move(-1)
 parent.querySelector('.next').onclick=()=>move(1)
 parent.addEventListener('touchstart',e=>{x=e.touches[0].clientX;y=e.touches[0].clientY},{passive:true})
 parent.addEventListener('touchend',e=>{let d=x-e.changedTouches[0].clientX;if(Math.abs(d)>Math.max(48,Math.abs(y-e.changedTouches[0].clientY)))move(Math.sign(d))},{passive:true})
 move(0)
}
cycle($('.gallery'),rooms,([n,name],i)=>{$('#room').src=new URL('../assets/'+n+'.jpg',galleryRoot);$('#room').alt=name;$('#label').textContent=(i+1)+' / '+rooms.length+'　'+name})
cycle($('#reviews'),reviews,([q,name,m,note],i)=>{$('#words').innerHTML='<blockquote>“'+q+'”</blockquote><p>'+note+'</p><small style="margin:auto">'+name+' · '+m+' 2026 · Airbnb</small>';$('#count').textContent=(i+1)+' / '+reviews.length})

if('IntersectionObserver'in window&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
 const reveal=new IntersectionObserver(entries=>entries.forEach(e=>{
  if(e.isIntersecting){e.target.classList.remove('entering');reveal.unobserve(e.target)}
 }),{rootMargin:'0px 0px 5% 0px'})
 document.querySelectorAll('#house,#tour,#guide,#stay').forEach(section=>{
  if(section.getBoundingClientRect().top>innerHeight){section.classList.add('entering');reveal.observe(section)}
 })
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
