// Shared by the lightweight scroll model and the full walk. Approximate the two
// window walls in the tile without rendering the house a second time per frame.
function cedarDining(T, parent, daylight) {
 const vertexShader=`
 varying vec2 st;
 varying vec3 eye;
 void main(){
   st=uv;
   vec4 world=modelMatrix*vec4(position,1.);
   eye=world.xyz-cameraPosition;
   gl_Position=projectionMatrix*viewMatrix*world;
 }`
 function surface(w,h,x,y,z,rx,ry,body,order){
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.ShaderMaterial({
   uniforms:{daylight},transparent:true,depthWrite:false,vertexShader,
   fragmentShader:`
    varying vec2 st;
    varying vec3 eye;
    uniform float daylight;
    // Soft mirrored dowels. The cone widens away from each contact point.
    float legs(vec2 p,vec2 slope,vec2 center){
     float shadow=0.;
     for(int i=0;i<4;i++){
      vec2 signPair=vec2(i<2?-1.:1.,i==0||i==2?-1.:1.);
      vec2 foot=center+signPair*vec2(.203,.212);
      vec2 axis=-.44*slope-signPair*.106;
      vec2 d=p-foot;
      float h=clamp(dot(d,axis)/max(.0001,dot(axis,axis)),0.,1.);
      float width=.012+.057*h;
      vec2 offset=(d-axis*h)/width;
      shadow+=exp(-dot(offset,offset))/(1.+h*4.);
     }
     return shadow;
    }
    void main(){
     ${body}
     #include <colorspace_fragment>
    }`
  }))
  mesh.position.set(x,y,z)
  mesh.rotation.set(rx,ry,0)
  mesh.renderOrder=order
  parent.add(mesh)
 }
 // Inward-facing glass keeps the yard visible and leaves the exterior clear.
 const glass=`
  float edge=1.-smoothstep(.0,.22,min(st.x,1.-st.x));
  float mist=mix(.08,.035,daylight)+.012*st.y+.012*edge;
  vec3 hue=mix(vec3(.13,.2,.34),vec3(.97,.951,.91),daylight);
  gl_FragColor=vec4(hue,mist*mix(.14,1.,daylight));`
 for(const z of [-2.44,-4.07])surface(1.555,1.91,-5.87,1.328,z,0,Math.PI/2,glass,4)
 surface(4.24,2.01,-3.82,1.357,-4.87,0,0,glass,4)
 surface(6.96,3.48,-2.42,.302,-3.24,-Math.PI/2,0,`
  vec2 p=vec2(st.x*6.96-5.90,-1.50-st.y*3.48);
  vec3 r=normalize(vec3(eye.x,-eye.y,eye.z));
  float noise=fract(52.982*fract(dot(floor(p*402.),vec2(.06711,.00584))));
  vec2 seam=abs(fract((p+vec2(.067,.166))/.735)-.5);
  float tile=.65+.35*smoothstep(.001,.006,min(seam.x,seam.y));
  float light=0.;
  if(r.x<-.02){
   vec2 hit=vec2(.302,p.y)+r.yz*((-5.88-p.x)/r.x);
   float pane=(1.-smoothstep(.34,1.98,abs(hit.x-1.32)))*(1.-smoothstep(1.,2.59,abs(hit.y+3.25)));
   light+=pane*(1.-.29*exp(-5.*abs(hit.y+3.258)));
  }
  if(r.z<-.02){
   vec2 hit=vec2(p.x,.302)+r.xy*((-4.91-p.y)/r.z);
   float pane=(1.-smoothstep(1.64,2.45,abs(hit.x+3.82)))*(1.-smoothstep(.72,1.31,abs(hit.y-1.32)));
   light+=.38*pane*(1.-.36*exp(-6.*abs(hit.x+3.72)));
  }
  // Project silhouettes of the six seats onto the reflected light.
  vec2 slope=r.xz/max(r.y,.05);
  vec2 q=p+.44*slope+vec2(3.62,3.25);
  vec2 sides=abs(q)-vec2(.452,.653);
  vec2 ends=vec2(abs(q.x)-1.384,q.y);
  float seat=1.-smoothstep(.0,.55,min(length(sides),length(ends)));
  vec2 under=abs(p+vec2(3.62,3.25));
  float shade=(1.-smoothstep(.53,1.12,under.y))*(1.-smoothstep(1.13,1.75,under.x));
  float streak=0.;
  if(p.x<.6){
   streak=legs(p,slope,vec2(-2.236,-3.25))+legs(p,slope,vec2(-5.004,-3.25));
   for(int i=0;i<4;i++){
    vec2 center=vec2(i<2?-3.168:-4.072,i==0||i==2?-2.597:-3.903);
    streak+=legs(p,slope,center);
   }
  }
  float blocker=clamp(.17*seat+.52*shade+.5*streak,0.,.99);
  float bounce=exp(-.23*abs(p.x+3.1)-.8*abs(p.y+3.37));
  float reflection=(light*.93+.21*bounce)*(.92+.145*noise)*tile*(1.-blocker);
  vec3 sky=vec3(.83,.862,.94);
  float fade=smoothstep(.0,.09,st.y)*smoothstep(.0,.24,st.x)*(1.-smoothstep(.67,1.,st.x));
  gl_FragColor=vec4(mix(vec3(.023,.021,.021),sky,clamp(reflection,0.,1.)),fade*min(.96,.56+.11*shade+.21*streak)*daylight);
 `,1)
 // Satin lacquer on the dining side of the divider. The highlight follows
 // the window as the visitor turns. Keep it off the cream shelf edges.
 surface(3.459,.669,-4.178,.669,-1.528,0,Math.PI,`
  vec3 ray=reflect(normalize(eye),vec3(0.,0.,-1.));
  vec3 p=cameraPosition+eye;
  vec3 hit=p+ray*(-5.88-p.x)/min(-.01,ray.x);
  float strip=exp(-2.7*abs(hit.y-1.31))*(1.-smoothstep(1.4,3.1,abs(hit.z+3.25)));
  float grain=smoothstep(.015,.052,abs(fract(st.x*7.)-.5));
  float rim=pow(1.-abs(ray.z),2.);
  gl_FragColor=vec4(.76,.84,.98,daylight*(.035+.16*strip+.075*rim)*(.97+.03*grain));
 `,2)
 // Reflected shades and the small keepsake box on the sideboard.
 surface(1.975,.51,.08,1.1095,-4.54,-Math.PI/2,0,`
  vec3 p=cameraPosition+eye;
  vec3 ray=reflect(normalize(eye),vec3(0.,1.,0.));
  vec2 reflected=p.xz+ray.xz*.685/max(.04,ray.y);
  vec2 d=vec2(abs(reflected.x-.08)-1.16,reflected.y+4.51);
  float lamp=exp(-dot(d,d)*4.);
  float pool=exp(-3.4*abs(abs(p.x-.08)-1.16));
  float shine=exp(-6.*abs(p.z+4.53))*smoothstep(.25,.92,st.x);
  vec2 box=abs(p.xz+ray.xz*.066/max(.04,ray.y)-vec2(-.489,-4.446));
  float shadow=1.-smoothstep(.0,.105,max(box.x-.156,box.y-.105));
  float seam=1.-smoothstep(.001,.005,abs(abs(p.x-.08)-.314));
  vec3 tint=mix(vec3(1.,.59,.19),vec3(.38,.55,.84),shine*.6);
  float occlusion=max(shadow*.51,seam*.51);
  gl_FragColor=vec4(mix(tint,vec3(.034,.019,.009),min(1.,occlusion*1.96)),clamp(.38*lamp+.22*pool+.16*shine*daylight+occlusion,0.,.77));
 `,2)
}
