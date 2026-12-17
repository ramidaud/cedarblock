// Details shared by the cutaway and the walk. Heights are in house coordinates.
function cedarDetails(T,main,upper,textiles){
 const U=1.62
 function add(parent,g,m,x,y,z){
  const mesh=new T.Mesh(g,m)
  mesh.position.set(x,y,z);mesh.receiveShadow=true;parent.add(mesh)
  return mesh
 }
 // Continuous cloth from the center to the hem. The corner hangs farther
 // than the middle and the weave follows the bends of the cloth.
 function cloth(x,y,z,width,depth,drop,color,seed,quilt){
  const daybed=seed===4
  const g=new T.PlaneGeometry(1,1,108,68),p=g.attributes.position,colors=[]
  const {sin,cos,abs,max,min,PI}=Math
  for(let j=0;j<p.count;j++){
   const a=p.getX(j)*2,b=.5-p.getY(j)
   const side=max(0,(abs(a)-.80)*5),foot=max(0,(.18-b)/.18)
   const u=max(-1,min(1,a/.80)),v=max(0,(b-.18)/.82)
   const s=sin(side*PI/2),f=sin(foot*PI/2),edge=max(s,f)
   const wav=sin(23*v+seed)+.52*sin(46*v+3*side)+.22*cos(96*v)
   const ripple=sin(16*u+v*2)+.53*sin(34*u+4*v)
   const rib=quilt?(.5+.5*cos((a+.008*wav)*PI*24))**3:0
   const pull=.56*sin(u*18+v*3+seed)*Math.exp(-v*6)+.38*wav*Math.exp(-5*(1-abs(u)))
   const fold=quilt?.01*Math.exp(-40*v):.006*Math.exp(-28*(1-v))
   const corner=side*foot
   const hem=min(1-abs(a),b,1-b)
   const X=u*width/2+Math.sign(a)*s*(.041+corner*.028+.012*wav)
   const Z=(v-.5)*depth-f*(.046+.012*ripple+.057*corner)+.005*ripple
   const length=quilt||daybed?drop:drop*(.51+.49*Math.min(1,side*2.4))
   const Y=.016*(1-u*u)*sin(v*PI)+.002*(wav+ripple)-.004*rib+.008*pull+fold
    -length*(max(side,foot)**2+.025*corner)-.009*edge+.004*edge*wav+(daybed?.005*sin(85*u+7*v)*f:0)-.009*Math.exp(-hem*65)
   const shade=1-.14*edge-.075*rib-.16*Math.exp(-hem*90)+.015*(ripple+wav)
   p.setXYZ(j,X,Y,Z);colors.push(shade,shade,shade)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals()
  const material=new T.MeshLambertMaterial({color,vertexColors:true,side:T.DoubleSide})
  const swatch=quilt?textiles.quilt:textiles.waffle
  material.onBeforeCompile=s=>{
   s.uniforms.swatch={value:swatch}
   s.uniforms.isQuilt={value:quilt?1:0}
   s.vertexShader='varying vec2 threadUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nthreadUV=uv;')
   s.fragmentShader='uniform sampler2D swatch;uniform float isQuilt;varying vec2 threadUV;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    // Preserve photographed rib spacing through the drape and filter distant threads.
    vec2 clothUV=vec2(threadUV.x,1.-threadUV.y);
    vec2 grainUV=mix(clothUV*vec2(2.55,2.75),clothUV*vec2(1.65,1.17),isQuilt);
    vec3 weave=texture2D(swatch,grainUV).rgb;
    float luma=dot(weave,vec3(.3,.59,.11));
    float relief=clamp((luma-mix(.61,.17,isQuilt))*mix(.52,2.75,isQuilt),-.24,.24);
    float binding=min(min(threadUV.x,1.-threadUV.x),min(threadUV.y,1.-threadUV.y));
    float stitch=exp(-530.*abs(binding-.018))*(1.-smoothstep(.002,.012,fwidth(binding)));
    float rim=1.-abs(dot(normal,normalize(vViewPosition)));
    outgoingLight*=1.+relief-.17*stitch;
    outgoingLight+=vec3(.044,.052,.073)*rim*rim;
    vec2 yarn=threadUV*vec2(1340.,1650.);
    vec2 wave=cos(yarn)*exp(-.21*fwidth(yarn));
    outgoingLight*=vec3(.72,.81,.98)*(.92+.054*wave.x+.046*wave.y+.05*wave.x*wave.y);
    outgoingLight=outgoingLight/(1.+.38*outgoingLight);
    #include <opaque_fragment>`)
  }
  add(upper,g,material,x,U+y,z)
 }
 cloth(-4.78,.828,6.74,1.954,.994,.154,0xfff9ef,4,false)
 cloth(2.44,.79,10.254,1.592,1.22,.458,0xd8d7df,2,false)
 for(const x of [-5.361,-3.359])cloth(x,.699,10.026,.88,.868,.063,0x888ac7,x,true)
 // A soft contact edge around the textiles, cabinets and feet. Reuse one
 // draw call per floor, with feathered corners rather than dark ellipses.
 function contacts(parent,rows){
  const g=new T.PlaneGeometry(1,1)
  const m=new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   vertexShader:`varying vec2 st;varying vec3 detail;
    void main(){st=uv;detail=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 st;varying vec3 detail;
    void main(){
     vec2 d=(abs(st-.5)-.5)*detail.xy+1.;
     float fall=1.-smoothstep(0.,1.,length(max(d,0.)));
     gl_FragColor=vec4(.013,.007,.003,fall*detail.z);
     #include <colorspace_fragment>
    }`
  })
  const o=new T.InstancedMesh(g,m,rows.length)
  rows.forEach(([x,y,z,w,d,fade,alpha],i)=>{
   const M=new T.Matrix4().makeRotationX(-Math.PI/2)
   M.scale(new T.Vector3(w,d,1));M.setPosition(x,y,z);o.setMatrixAt(i,M)
   o.setColorAt(i,new T.Color(w/fade,d/fade,alpha))
  })
  parent.add(o)
 }
 contacts(upper,[
  [2.44,U+.035,10.74,2.23,2.62,.41,.46],
  [-4.78,U+.032,6.78,2.65,1.61,.32,.44],
  [4.08,U+.029,6.46,1.18,2.12,.32,.42],
  [3.525,U+.03,5.38,.82,1.02,.3,.42],
  [4.032,U+.938,6.009,.618,.686,.107,.49],
  [1.59,U+.008,8.12,1.42,1.23,.37,.30],
  ...[-5.361,-3.359].map(x=>[x,U+.006,9.512,1.53,2.54,.33,.41])
 ])
 contacts(main,[
  [-.212,.305,-4.57,2.43,.95,.35,.28],
  [-5.47,.308,-4.45,.75,.82,.31,.48],
  [4.15,1.256,-1.69,3.21,.47,.23,.28],
  ...[0,1,2,3].flatMap(i=>[-1,1].flatMap(a=>[-1,1].map(b=>[3.443+i*.65+a*.213,.307,-2.206+b*.207,.163,.163,.081,.68]))),
  [.08,.308,-4.54,2.42,.96,.26,.48],
  [4.02,.309,-1.29,3.19,1.31,.31,.49],[5.54,.309,.87,1.13,3.84,.36,.42],
  [-3.62,.307,-3.25,3.25,1.92,.68,.24],
  [-2.83,.018,-.61,4.3,1.43,.33,.44],
  [3.53,.318,-4.1,1.89,.96,.38,.32]
 ])
 // Frame 176 shows braided, warm clay-colored rounds on the oak table.
 const mats=new T.InstancedMesh(new T.CircleGeometry(.189,48),new T.ShaderMaterial({
  vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 st;void main(){
   float r=length(st-.5)*2.;
   float ridges=cos(r*172.)*exp(-fwidth(r)*58.);
   gl_FragColor=vec4(vec3(.53,.321,.229)*(.98+.095*ridges-.16*smoothstep(.962,1.,r)),1.);
   #include <colorspace_fragment>
  }`
 }),6)
 const places=[[-2.681,-3.25],[-4.559,-3.25]]
 for(const x of [-4.072,-3.168])for(const z of [-3.458,-3.042])places.push([x,z])
 places.forEach(([x,z],i)=>mats.setMatrixAt(i,new T.Matrix4().makeRotationX(-Math.PI/2).setPosition(x,1.101,z)))
 main.add(mats)
}

// Subtle seams and a low-contrast window reflection. These are evaluated in
// house coordinates so the grain stays attached during the exploded move.
// Broad pools projected from the garden and side windows, in house coordinates.
const cedarSpill=`
 if(interiorDay<.99&&P.y<1.65&&P.x<5.6&&P.z<2.){
  float rear=max(0.,-5.08-P.z),side=max(0.,-6.08-P.x);
  if((rear>0.&&rear<4.)||(side>0.&&side<4.)){
   float dining=1.-smoothstep(1.65,2.65,abs(P.x+3.75));
   float desk=1.-smoothstep(.88,1.74,abs(P.x-3.83));
   float lounge=1.-smoothstep(2.55,3.66,abs(P.z+1.85));
   float pool=(dining+.44*desk)*smoothstep(0.,.16,rear)*exp(-1.12*rear)
             +lounge*smoothstep(0.,.16,side)*exp(-1.18*side);
   outgoingLight+=vec3(1.,.52,.18)*(.09+.61*diffuseColor.rgb)*pool*(1.-interiorDay)*(1.-smoothstep(.58,1.65,P.y));
  }
 }
`
const cedarFloorFinish=`
 // Satin millwork and the stone facing. Keep room-specific work off landscape fragments.
 if(P.y>.28&&P.y<3.11&&P.z> -5.&&P.z<3.&&abs(P.x)<6.){
  if(P.y>2.57&&N.y<-.75){
   vec3 ray=reflect(normalize(P-cameraPosition),N);
   float skim=1.-abs(ray.y);
   float highlight=exp(-1.3*abs(P.x+2.35)-.45*abs(P.z+3.));
   float along=exp(-2.1*abs(P.x-4.85)-.48*abs(P.z-.34));
   outgoingLight+=vec3(.32,.25,.146)*(.32+skim*skim)*(highlight+along);
  }
  if(P.x>2.5&&P.x<5.39&&P.z> -1.04&&P.z<2.63&&P.y>.43&&P.y<1.2){
   bool front=abs(P.z+.981)<.014&&N.z>.9;
   bool side=abs(P.x-5.275)<.014&&N.x<-.9&&P.z>-.26;
   if(front||side){
    float across=front?P.x-2.613:P.z+.263;
    float width=front?.668:.702;
    float joint=abs(fract(across/width+.5)-.5)*width;
    float drawer=front&&across>.668&&across<2.004?min(abs(P.y-.741),abs(P.y-.991)):1.;
    float gap=min(joint,drawer);
    float under=exp(-16.*abs(P.y-1.19));
    outgoingLight*=vec3(1.04,1.01,.98)*(1.-.47*exp(-93.*gap)-.24*under);
    vec3 ray=reflect(normalize(P-cameraPosition),N);
    float glint=exp(-2.55*abs(ray.y-.12)-1.35*abs((front?ray.x:ray.z)+.45));
    outgoingLight+=vec3(.093,.104,.13)*glint*interiorDay;
   }
  }
  if(P.z< -1.874&&P.z> -1.9&&P.x>3.08&&P.y<1.32&&N.z<-.89){
   float groove=abs(fract((P.y-.3065)/.111+.5)-.5);
   outgoingLight*=1.-.44*exp(-13.*groove)-.23*exp(-7.*abs(P.y-1.32));
   outgoingLight+=vec3(.066,.059,.045);
  }
  if(P.x< -2.45&&P.z>2.43&&P.z<2.81&&P.y<2.78&&N.z<-.36){
   float grit=dot(diffuseColor.rgb,vec3(.28,.6,.12));
   outgoingLight*=vec3(1.01,1.06,1.08)*(.77+.36*smoothstep(.075,.48,grit));
  }
 }
 // Soft window bounce and a grazing reflection on the satin wood.
 if(P.x> -6.05&&P.x<5.33&&P.z> -5.02&&P.z<3.&&P.y>-.02&&P.y<3.05){
  float edge=min(abs(P.x+6.),abs(P.z+5.));
  float dusk=(1.-interiorDay)*(1.-deepNight);
  float bounce=exp(-.58*max(edge,0.))*dusk;
  outgoingLight+=vec3(.076,.142,.28)*bounce*(.12+diffuseColor.rgb);
  if(P.y>2.32&&N.y<-.65){
   float sheen=1.-abs(dot(N,normalize(cameraPosition-P)));
   outgoingLight+=vec3(.116,.077,.042)*sheen*sheen*(.48+.52*bounce);
  }
  if(N.y>.92&&P.y<.32){
   float shade=1.-smoothstep(0.,.46,edge);
   outgoingLight*=1.-.26*shade;
   vec3 ray=reflect(normalize(P-cameraPosition),N);
   if(ray.z<-.1){
    vec3 hit=P+ray*(-5.-P.z)/ray.z;
    float aperture=(1.-smoothstep(1.53,2.47,abs(hit.x+3.75)))*(1.-smoothstep(.73,1.47,abs(hit.y-1.43)));
    outgoingLight+=vec3(.072,.143,.265)*dusk*aperture;
   }
  }
 }
 if(N.y>.94){
  bool tile=abs(P.y)<.004&&P.x<2.4&&P.x> -5.96&&P.z> -1.1&&P.z<3.;
  bool oak=abs(P.y-1.62)<.003&&P.z>3.&&P.z<11.96&&P.x> -6.&&P.x<4.52;
  if(tile||oak){
   vec2 pitch=tile?vec2(.82,.82):vec2(.115,1.52);
   vec2 cell=(P.xz+vec2(6.,5.))/pitch;
   if(oak)cell.y+=fract(floor(cell.x)*.38197);
   vec2 width=max(fwidth(P.xz)/pitch,vec2(.0001));
   vec2 dist=abs(fract(cell+.5)-.5);
   vec2 seam=1.-smoothstep(vec2(0.),vec2(.003)/pitch+width,dist);
   seam*=1.-smoothstep(vec2(.06),vec2(.42),width);
   float tone=fract(dot(floor(cell),vec2(.371,.623)));
   outgoingLight*=mix(.9,.994,tone)*(1.-(tile?.27:.137)*max(seam.x,seam.y*(tile?1.:.35)));
   if(tile){
    outgoingLight*=vec3(.72,.78,.84);
    float reflection=exp(-.63*abs(P.z-1.21))*(1.-smoothstep(-5.9,-1.,P.x));
    outgoingLight+=vec3(.055,.078,.108)*reflection*interiorDay;
   }
  }
 }
 // West glazing and side patio. The window return lights the plaster
 // and catches fibers facing the garden without lifting the shadow seams.
 if(P.x<1.7&&P.x> -6.07&&P.y>-.025&&P.y<3.05&&P.z> -4.99&&P.z<2.98){
  float west=exp(-.38*abs(P.z+4.9))*smoothstep(.9,3.,-P.x);
  float side=exp(-.39*abs(P.x+5.94))*(1.-smoothstep(1.3,3.,abs(P.z)));
  float indirect=side*(.38+.62*max(0.,-N.x))+west*(.42+.58*max(0.,-N.z));
  vec3 blueSky=vec3(.61,.79,1.02)*interiorDay;
  outgoingLight+=blueSky*indirect*(.37*diffuseColor.rgb+.069);
  if(P.y>2.27){
   // Broad specular return along the satin boards between beams.
   float sheen=exp(-.8*abs(P.x+3.5))+.59*exp(-.61*abs(P.z+2.23));
   outgoingLight+=interiorDay*vec3(.119,.112,.101)*sheen*max(0.,-N.y);
  }
  if(P.x< -1.76&&P.x> -4.98&&P.z> -1.02&&P.z<-.125&&P.y>.19&&P.y<.9){
   float across=fract((P.x+4.9225)/1.035);
   float gap=min(across,1.-across);
   float seam=exp(-47.*gap)+.66*exp(-36.*abs(P.y-.354));
   float front=smoothstep(-.55,-.14,P.z);
   float roll=exp(-32.*abs(P.y-.328));
   float yarn=dot(P,vec3(470.,938.,371.));
   float grain=sin(yarn)*exp(-.35*fwidth(yarn));
   outgoingLight*=vec3(.99,.923,.87)*(.92-.39*min(seam,1.)+.084*grain);
   outgoingLight+=vec3(.09,.061,.05)*roll*front;
   outgoingLight+=vec3(.06,.078,.107)*interiorDay*smoothstep(1.96,5.2,-P.x)*(.46+.54*max(N.y,0.));
  }
  float chair=min(length(P.xz-vec2(-.993,-.387)),length(P.xz-vec2(-5.134,.705)));
  if(chair<.66&&P.y>.295&&P.y<1.15){
   float edge=pow(1.-clamp(abs(dot(N,inverseTransformDirection(normalize(vViewPosition),viewMatrix))),0.,1.),2.);
   outgoingLight+=vec3(.065,.069,.078)*(.25+interiorDay)*(.31+.64*max(N.y,0.)+edge);
  }
  if(P.z> -1.55&&P.z< -1.07&&P.y>1.025&&P.y<2.12&&P.x< -1.45){
   float joint=min(abs(P.x+4.435),abs(P.x+2.42));
   float cabinet=step(P.x< -3.?1.38:1.683,P.y)*(1.-smoothstep(.478,.487,joint));
   float gleam=exp(-3.9*abs(P.x+4.77));
   outgoingLight*=1.-.35*exp(-56.*joint)*cabinet;
   outgoingLight+=cabinet*max(N.z,0.)*vec3(.128,.111,.091)*(.28+gleam*interiorDay);
  }
  if(P.z> -4.83&&P.z< -4.7&&P.y>1.32&&P.y<2.58&&abs(P.x-.08)<.71)
   outgoingLight*=vec3(1.37,1.26,1.16);
  if(P.y<.025&&P.z> -1.12&&N.y>.86){
   vec3 reflected=reflect(normalize(-vViewPosition),normal);
   vec3 ray=inverseTransformDirection(reflected,viewMatrix);
   vec3 hit=P+ray*((-5.94-P.x)/min(-.04,ray.x));
   float glass=(1.-smoothstep(.93,1.52,abs(hit.z-.04)))*(1.-smoothstep(.6,1.22,abs(hit.y-1.26)));
   float post=1.-.49*exp(-7.*abs(hit.z-.066));
   outgoingLight+=blueSky*glass*post*.13*smoothstep(.1,.48,-ray.x);
  }
 }
`
// Shared apertures for the walk and the packed cutaway. Coordinates along
// the wall, height, clear width and clear height for each casement.
const cedarOpenings={
 sink:[-.084,.552,1.188,1.824].map(z=>[z,1.829,.568,.703]),
 front:[-5.23,-4.11,-2.99,1.252,2.383,3.514].map(x=>[x,3.8425,1.035,.503]),
 west:[[3.9545,3.8535,1.289,.513],[5.3255,3.8535,1.289,.513],
       [10.1355,3.3915,.987,1.403],[11.2045,3.3915,.987,1.403]],
 rear:[[-5.48,3.8425,.655,.503],[-4.748,3.8425,.655,.503],[.128,3.806,1.138,.488]],
 bath:[[3.216,3.781,1.788,.544]],
 garage:[[.364,-.048,.316,.486]]
}
// Split only wall boxes, leaving collision boundaries intact. One set of
// measurements cuts the plaster, trim and exterior cladding in register.
function cedarCut(a){
 const [x,y,z]=a.slice(12,15),w=a[0],h=a[5],d=a[10]
 if(a[1]||a[2]||a[4]||a[6]||a[8]||a[9])return
 let row,side=false
 if(x>=5.88&&x<6.14&&d>7&&h>2){row='sink';side=true}
 else if(x<=-5.99&&x> -6.14&&d>8&&h>2){row='west';side=true}
 else if(z>=11.92&&z<12.2&&w>4&&h>2)row=y>2?'front':'garage'
 else if(z>=3&&z<3.1&&y>2.8&&w>1.7&&h>1)row='rear'
 else if((z===4.85||z===4.78)&&w>1.7&&h>2)row='bath'
 else return
 const axis=side?2:0,c=a[12+axis],r=a[5*axis]/2
 let pieces=[[c-r,c+r,y-h/2,y+h/2]]
 // The bathroom is set back behind the low roof. Leave the roof recess open.
 const holes=row==='rear'&&w>10?[...cedarOpenings.rear,[2.95,3.79,3.12,1.08]]:cedarOpenings[row]
 for(const [u,v,width,height] of holes){
  const l=u-width/2,r=u+width/2,b=v-height/2,t=v+height/2
  pieces=pieces.flatMap(([L,R,B,T])=>{
   if(l>=R||r<=L||b>=T||t<=B)return [[L,R,B,T]]
   const low=Math.max(B,b),high=Math.min(T,t)
   return [[L,R,B,low],[L,R,high,T],[L,l,low,high],[r,R,low,high]].filter(([i,j,k,l])=>j-i>.0001&&l-k>.0001)
  })
 }
 return pieces.map(([l,r,b,t])=>{
  const m=a.slice();m[axis*5]=r-l;m[axis+12]=(r+l)/2;m[5]=t-b;m[13]=(t+b)/2;return m
 })
}
function cedarCasements(T,lower,main,upper){
 const glass=new T.MeshBasicMaterial({color:0xaac5d5,transparent:true,opacity:.055,depthWrite:false,side:T.DoubleSide})
 glass.forceSinglePass=true
 const trim=new T.MeshLambertMaterial()
 for(const [row,holes] of Object.entries(cedarOpenings)){
  const [room,side,outer,inner]={
   sink:[main,true,6.15,5.815],front:[upper,false,12.207,11.895],
   west:[upper,true,-6.15,-5.91],rear:[upper,false,2.965,3.117],
   bath:[upper,false,4.772,4.94],garage:[lower,false,12.16,11.91]
  }[row]
  const frames=new T.InstancedMesh(new T.BoxGeometry(),trim,holes.length*8)
  const panes=new T.InstancedMesh(new T.PlaneGeometry(),glass,holes.length)
  let index=0
  holes.forEach(([u,v,w,h],i)=>{
   const mid=(outer+inner)/2
   const m=new T.Matrix4().makeRotationY(side?Math.PI/2:0).scale(new T.Vector3(w,h,1))
   panes.setMatrixAt(i,m.setPosition(side?mid:u,v,side?u:mid))
   for(const face of [outer,inner]){
    const thick=.032
    function rail(x,y,width,height){
     const m=new T.Matrix4().makeScale(side?.035:width,height,side?width:.035)
     frames.setMatrixAt(index,m.setPosition(side?face:x,y,side?x:face))
     frames.setColorAt(index++,new T.Color(face===outer?0x302e28:0xf8f5ee))
    }
    for(const sign of [-1,1]){
     rail(u+sign*(w+thick)/2,v,thick,h)
     rail(u,v+sign*(h+thick)/2,w+2*thick,thick)
    }
   }
  })
  frames.castShadow=frames.receiveShadow=true
  room.add(frames,panes)
 }
}

function cedarLounge(T,room,light){
 // Frame 209: cream door inserts, center drawer, turned legs and brass pulls.
 const pieces=[]
 function box(x,y,z,w,h,d,color){pieces.push([x,y,z,w,h,d,color])}
 for(const x of [-.553,.713]){
  box(x,.826,-4.251,.578,.431,.013,0xd8c8ab)
  box(x,.993,-4.239,.112,.008,.015,0xb29b6b)
 }
 box(.08,.771,-4.25,.574,.323,.014,0xb9a484)
 box(.08,1.016,-4.243,.107,.009,.019,0xb99d61)
 for(const x of [-1.08,1.24])box(x,.319,-4.51,.278,.034,.278,0x50453b)
 for(const x of [-4.405,-3.37,-2.335]){
  box(x,.351,-.161,.949,.006,.008,0x874d40)
 }
 const millwork=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),pieces.length)
 pieces.forEach(([x,y,z,w,h,d,color],i)=>{
  millwork.setMatrixAt(i,new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z))
  millwork.setColorAt(i,new T.Color(color))
 })
 room.add(millwork)
 // Soft pools on the wall and a rim around the glass reading light.
 const halo=new T.ShaderMaterial({
  uniforms:{light},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 st;uniform float light;void main(){
   float r=length(st-.5)*2.;
   gl_FragColor=vec4(1.,.76,.44,pow(max(0.,1.-r),2.6)*(.59-.24*light));
  }`
 })
 for(const x of [-1.08,1.24]){
  const wash=new T.Mesh(new T.PlaneGeometry(1.17,2.34),halo)
  wash.position.set(x,1.833,-4.818);room.add(wash)
 }
}

// Continuous cabinet fronts in both the assembled and exploded views.
const cedarVeneer=`
   vec2 grainUV=vec2((cabinetPoint.x+cabinetPoint.z)*1.13,cabinetPoint.y*1.08);
   vec3 wood=texture2D(map,grainUV).rgb;
   float neutral=dot(wood,vec3(.3,.59,.11));
   diffuseColor.rgb*=mix(wood,neutral*vec3(1.62,.81,.46),.49);
`
