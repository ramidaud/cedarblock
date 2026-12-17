// Details shared by the cutaway and the walk. Heights are in house coordinates.
function cedarDetails(T,main,upper){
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
   const rib=quilt?(.5+.5*cos(a*PI*32))**3:0
   const corner=side*foot
   const hem=min(1-abs(a),b,1-b)
   const X=u*width/2+Math.sign(a)*s*(.041+corner*.028+.012*wav)
   const Z=(v-.5)*depth-f*(.046+.012*ripple+.057*corner)+.005*ripple
   const length=quilt||daybed?drop:drop*(.51+.49*Math.min(1,side*2.4))
   const Y=.016*(1-u*u)*sin(v*PI)+.004*(wav+ripple)-.005*rib
    -length*(max(side,foot)**2+.025*corner)-.009*edge+.008*edge*wav+(daybed?.005*sin(85*u+7*v)*f:0)-.009*Math.exp(-hem*65)
   const shade=1-.14*edge-.12*rib-.16*Math.exp(-hem*90)+.023*(ripple+wav)
   p.setXYZ(j,X,Y,Z);colors.push(shade,shade,shade)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals()
  const material=new T.MeshLambertMaterial({color,vertexColors:true,side:T.DoubleSide})
  material.onBeforeCompile=s=>{
   s.vertexShader='varying vec2 threadUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nthreadUV=uv;')
   s.fragmentShader='varying vec2 threadUV;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 yarn=threadUV*vec2(1340.,1650.);
    vec2 wave=cos(yarn)*exp(-.21*fwidth(yarn));
    outgoingLight*=vec3(.68,.76,.89)*(.92+.054*wave.x+.046*wave.y+.05*wave.x*wave.y);
    outgoingLight=outgoingLight/(1.+.38*outgoingLight);
    #include <opaque_fragment>`)
  }
  add(upper,g,material,x,U+y,z)
 }
 cloth(-4.78,.828,6.74,1.954,.994,.154,0xfff9ef,4,false)
 cloth(2.44,.79,10.362,1.646,1.42,.505,0xd8d4d2,2,false)
 for(const x of [-5.361,-3.359])cloth(x,.699,10.026,.88,.868,.063,0x858ac6,x,true)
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
const cedarFloorFinish=`
 if(N.y>.94){
  bool tile=abs(P.y)<.004&&P.x<2.4&&P.x> -5.96&&P.z> -1.1&&P.z<3.;
  bool oak=abs(P.y-1.62)<.003&&P.z>3.&&P.z<11.96&&P.x> -6.&&P.x<4.52;
  if(tile||oak){
   vec2 pitch=tile?vec2(.854,.893):vec2(.117,1.42);
   vec2 cell=(P.xz+vec2(6.,5.))/pitch;
   if(oak)cell.y+=fract(floor(cell.x)*.38197);
   vec2 width=max(fwidth(P.xz)/pitch,vec2(.0001));
   vec2 dist=abs(fract(cell+.5)-.5);
   vec2 seam=1.-smoothstep(vec2(0.),vec2(.003)/pitch+width,dist);
   seam*=1.-smoothstep(vec2(.06),vec2(.42),width);
   float tone=fract(dot(floor(cell),vec2(.371,.623)));
   outgoingLight*=mix(.88,.98,tone)*(1.-(tile?.27:.19)*max(seam.x,seam.y));
   if(tile){
    outgoingLight*=vec3(.72,.78,.84);
    float reflection=exp(-.63*abs(P.z-1.21))*(1.-smoothstep(-5.9,-1.,P.x));
    outgoingLight+=vec3(.055,.078,.108)*reflection*interiorDay;
   }
  }
 }
`
