// Solar coordinates following NOAA Solar Calculator, evaluated in UTC.
// The road runs north/south. In the walk model +Z faces east and +X north.
const cedarSun=(()=>{
 const rad=Math.PI/180,lat=41.11*rad,lon=-81.59
 const civil=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
 function local(ms=Date.now()){
  const p=Object.fromEntries(civil.formatToParts(ms).map(v=>[v.type,v.value]))
  return {date:p.year+'-'+p.month+'-'+p.day,minute:p.hour*60+Number(p.minute)}
 }
 function midnight(date){
  const utc=Date.parse(date+'T00:00:00Z')
  return utc+(300-local(utc+18000000).minute)*60000
 }
 function position(ms){
  const {sin,cos,tan,asin}=Math
  const t=(ms/86400000-10957.5)/36525
  const L=(280.46646+t*(36000.76983+.0003032*t))*rad
  const m=(357.52911+t*(35999.05029-.0001537*t))*rad
  const e=.016708634-t*(.000042037+.0000001267*t)
  const w=(125.04-1934.136*t)*rad
  const lambda=L+rad*((1.914602-.004817*t)*sin(m)+(.019993-.000101*t)*sin(2*m)+.000289*sin(3*m)-.00569-.00478*sin(w))
  const ob=(23.439291-.013004*t+.00256*cos(w))*rad
  const d=asin(sin(ob)*sin(lambda)),v=tan(ob/2)**2
  const eq=4/rad*(v*sin(2*L)-2*e*sin(m)+4*e*v*sin(m)*cos(2*L)-.5*v*v*sin(4*L)-1.25*e*e*sin(2*m))
  const h=((ms/60000%1440+eq)/4+lon-180)*rad
  const x=cos(lat)*sin(d)-sin(lat)*cos(d)*cos(h),y=sin(lat)*sin(d)+cos(lat)*cos(d)*cos(h),z=-cos(d)*sin(h)
  return {x,y,z,alt:asin(y)/rad}
 }
 function day(date){
  const start=midnight(date),end=midnight(new Date(Date.parse(date)+86400000).toISOString().slice(0,10))
  const length=(end-start)/60000,at=n=>position(start+n*60000)
  function cross(rising){
   let a=rising?0:length/2,b=rising?length/2:length
   for(let i=0;i<16;i++){
    const m=(a+b)/2
    if((at(m).alt<-.833)===rising)a=m
    else b=m
   }
   return Math.round((a+b)/2)
  }
  return {date,start,length,at,rise:cross(true),set:cross(false)}
 }
 return {day,local,position}
})()
