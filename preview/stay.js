const $=s=>document.querySelector(s)
const film=$('#film'),video=$('video'),pause=$('#pause')
let wait,closing=false
function finish(){
 if(closing||!film.open)return
 closing=true;clearTimeout(wait);video.pause();film.classList.add('done')
 setTimeout(()=>{film.close();closing=false},480)
}
function start(){
 film.classList.remove('done');film.showModal()
 if(!video.src)video.src='assembly.mp4'
 video.currentTime=0;video.muted=true
 wait=setTimeout(finish,5000)
 video.play().catch(()=>{pause.textContent='Play';clearTimeout(wait);wait=setTimeout(finish,4500)})
}
video.onplaying=()=>{clearTimeout(wait);pause.textContent='Pause'}
video.onwaiting=()=>{clearTimeout(wait);wait=setTimeout(finish,5000)}
video.onpause=()=>pause.textContent='Play'
video.onended=video.onerror=$('#skip').onclick=finish
video.ontimeupdate=()=>$('#progress').style.transform='scaleX('+(video.currentTime/video.duration||0)+')'
film.oncancel=e=>{e.preventDefault();finish()}
pause.onclick=()=>{clearTimeout(wait);if(video.paused)video.play().catch(finish);else video.pause()}
$('#replay').onclick=start
if(!location.hash&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&performance.getEntriesByType('navigation')[0]?.type!=='back_forward')start()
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
cycle($('.gallery'),rooms,([n,name],i)=>{$('#room').src='../assets/'+n+'.jpg';$('#room').alt=name;$('#label').textContent=(i+1)+' / '+rooms.length+'　'+name})
cycle($('#reviews'),reviews,([q,name,m,note],i)=>{$('#words').innerHTML='<blockquote>“'+q+'”</blockquote><p>'+note+'</p><small style="margin:auto">'+name+' · '+m+' 2026 · Airbnb</small>';$('#count').textContent=(i+1)+' / '+reviews.length})
const coffee=['Angel Falls Coffee Company','Start with coffee in Highland Square.','https://linktr.ee/angelfallscoffee']
const plans=[
 [coffee,['Cuyahoga Valley National Park','Walk or ride the Towpath Trail. Check trail conditions before setting out.','https://www.nps.gov/cuva/planyourvisit/conditions.htm'],['Blossom Music Center','Find a summer concert and spend the evening on the lawn.','https://www.blossommusic.com/']],
 [['Stan Hywet Hall & Gardens','Tour the historic house and leave time to wander the grounds.','https://stanhywet.org/visit'],['Akron Art Museum','See what’s on downtown, especially on a rainy afternoon.','https://akronartmuseum.org/'],['Dinner on the patio','Bring dinner back and linger under the lights. Preview the patio in 3D.','../studio/#patio']],
 [['Rock & Roll Hall of Fame','Start your day on the Cleveland waterfront. Check exhibits and admission.','https://rockhall.com/'],['Lake Erie','Take a waterfront stroll before heading back to Akron. Find the lakefront in Maps.','https://www.google.com/maps/search/?api=1&query=Voinovich+Park+Cleveland+Ohio'],['Back by the fireplace','Take a look around the living room in 3D.','../studio/#living']]]
const tabs=[...document.querySelectorAll('#plans button')]
tabs.forEach((b,i)=>b.onclick=()=>{
 tabs.forEach(t=>t.setAttribute('aria-pressed',String(t===b)))
 $('#list').innerHTML=plans[i].map(([name,copy,url])=>'<a class="outing" href="'+url+'"><b>'+name+'</b>'+copy+' ↗</a>').join('')
})
tabs[0].click()
