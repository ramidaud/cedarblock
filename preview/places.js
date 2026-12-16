(()=>{
const mapRoot=new URL("map/",document.currentScript.src).href
const places=[
['Stan Hywet Hall & Gardens','Culture',41.11883,-81.55122,'8–12','714 N Portage Path, Akron','Tour the manor, then leave time for the gardens. Check the seasonal calendar before heading out.','stanhywet.org/visit','Hall','Stan Hywet Hall'],
['Angel Falls Coffee Company','Coffee',41.09613,-81.54287,'6–10','792 W Market St, Akron','Start the morning in Highland Square with a coffee or tea before you head to Stan Hywet.','linktr.ee/angelfallscoffee','Coffee','Latte art · illustrative photo'],
['Akron Coffee Roasters','Coffee',41.08573,-81.51542,'10–15','30 N High St, Akron','Try a locally roasted coffee before the art museum. Both stops are on High Street.','www.akron.coffee/','City','Akron skyline'],
['The Merchant Tavern','Dining',41.13493,-81.55528,'10–15','1824 Merriman Rd, Akron','Settle in for a tavern dinner in the Merriman Valley after a day on the trails. Reserve ahead for a group.','www.themerchanttavern.com/eat','Park','Towpath Trail · outing pairing'],
['Crave','Dining',41.08121,-81.51936,'10–15','156 S Main St, Akron','Pair an afternoon downtown with dinner on Main Street. Look for the baked goat cheese to share.','www.eatdrinkcrave.com/eat','City','Akron skyline'],
['Akron Art Museum','Culture',41.08444,-81.5156,'10–15','1 S High St, Akron','Try a gallery afternoon when the weather turns. Check current exhibitions, then head down Main Street for dinner.','akronartmuseum.org/','Museum','Akron Art Museum'],
['Blossom Music Center','Culture',41.18643,-81.55232,'18–25','1145 W Steels Corners Rd, Cuyahoga Falls','Catch a summer show on the lawn. Allow extra time for concert traffic, parking and the walk to your seat.','www.blossommusic.com/','Music','Blossom Music Center'],
['Cuyahoga Valley National Park','Outdoors',41.26172,-81.5604,'25–30','6947 Riverview Rd, Peninsula','Start at Boston Mill Visitor Center for trail advice and a walk along the Towpath. Check conditions before setting out.','www.nps.gov/cuva/planyourvisit/conditions.htm','Park','Ohio & Erie Canal Towpath'],
['Rock & Roll Hall of Fame','Day trip',41.50855,-81.69543,'45–55','1100 Rock and Roll Blvd, Cleveland','Spend the morning exploring music history in Cleveland, then take a stroll by Lake Erie.','rockhall.com/','Rock','Rock & Roll Hall of Fame']
]
const node=id=>document.getElementById(id)
let map,markers=[],active=0,view=[]
function choose(i,focus=true){
 active=i;const [name,type,lat,lng,time,address,desc,site,img,caption]=places[i]
 node('spot').innerHTML='<figure><img src="'+mapRoot+img+'.webp" alt="'+caption+'"><figcaption>'+caption+'</figcaption></figure><div><small>'+type+' &nbsp; / &nbsp; '+time+' min drive</small><h3>'+name+'</h3><small>'+address+'</small><p>'+desc+'</p><div class="actions"><a class="solid" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&travelmode=driving&destination='+encodeURIComponent(address+', OH')+'">Directions ↗</a><a class="under" target="_blank" rel="noopener" href="https://'+site+'">'+(type==='Dining'?'Menu':'Visit site')+' ↗</a></div></div>'
 node('places').querySelectorAll('button').forEach(a=>a.setAttribute('aria-pressed',Number(a.dataset.id)===i))
 markers.forEach(([id,m])=>{m.getElement()?.classList.toggle('here',id===i);m.setZIndexOffset(id===i?900:0)})
 if(map&&focus)map.setView([lat,lng],16,{animate:false});if(map)groupPins()
}
function groupPins(){
 const groups=[]
 for(const [i,m] of markers){
  const pt=map.latLngToLayerPoint(m.getLatLng())
  const group=groups.find(g=>g.pt.distanceTo(pt)<39)
  if(group)group.ids.push(i)
  else groups.push({pt,ids:[i]})
 }
 markers.forEach(([id,m])=>{
  const group=groups.find(g=>g.ids.includes(id))
  const el=m.getElement()
  if(!el)return
  el.hidden=group.ids[0]!==id
  el.style.display=el.hidden?'none':''
  const many=group.ids.length>1
  el.classList.toggle('cluster',many)
  el.classList.toggle('here',group.ids.includes(active))
  el.textContent=many?'+'+group.ids.length:String(id+1)
  el.title=many?'Zoom to '+group.ids.length+' stops':places[id][0]
  el.setAttribute('aria-label',el.title)
  m.groupIds=group.ids
 })
}
function plot(){
 if(!map)return
 markers.forEach(([,m])=>m.remove())
 markers=view.map(i=>{
 const p=places[i],marker=L.marker([p[2],p[3]],{title:p[0],alt:p[0],icon:L.divIcon({className:'dot',iconSize:[34,34],html:String(i+1)})}).addTo(map)
 marker.on('click',()=>{
 if(marker.groupIds?.length>1){
  map.fitBounds(marker.groupIds.map(n=>places[n].slice(2,4)),{padding:[46,46],maxZoom:17,animate:false})
 }else choose(i,false)
 });return [i,marker]
 })
 map.fitBounds(markers.map(([,m])=>m.getLatLng()),{padding:[38,38],maxZoom:14,animate:false})
 choose(active,false);groupPins()
}
function filter(cat){
 for(const a of node('filters').children)a.setAttribute('aria-pressed',a.textContent===cat)
 view=places.map((p,i)=>i).filter(i=>cat==='Akron area'?places[i][1]!=='Day trip':places[i][1]===cat)
 node('places').replaceChildren()
 for(const i of view){
 const p=places[i],a=document.createElement('button');a.dataset.id=i
 a.innerHTML='<span>'+(i+1)+'</span>'+p[0]+'<small>'+p[4]+' min</small>'
 a.onclick=()=>{choose(i);if(innerWidth<850)node('planner').scrollIntoView({block:'start'})}
 node('places').append(a)
 }
 choose(view[0],false);plot()
}
for(const c of ['Akron area','Coffee','Dining','Culture','Outdoors','Day trip']){
 const b=document.createElement('button');b.textContent=c;b.onclick=()=>filter(c);node('filters').append(b)
}
filter('Akron area')
function init(){
 if(!window.L)return
 map=L.map('map',{scrollWheelZoom:false,dragging:true,tapHold:false,zoomControl:false,attributionControl:true})
 L.control.zoom({position:'topright'}).addTo(map)
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map)
 plot();map.on("zoomend",groupPins)
 new ResizeObserver(()=>map.invalidateSize()).observe(node('map'))
 const b=document.createElement('button');b.className='fit';b.textContent='Show all pins';b.onclick=plot
 L.DomEvent.disableClickPropagation(b);node('map').append(b)
}
const observer=new IntersectionObserver(entries=>{if(entries[0].isIntersecting){observer.disconnect();init()}},{rootMargin:'450px'})
observer.observe(node('guide'))
})()
