// Blade matrices share instance buffers with the stationary trim. Rotate only the blades.
function cedarMotion(T,scene,floors){
 const fans=[[1.989,9.82],[-3.746,9.92],[-4.647,5.26]]
 const blades=[],buffers=new Set(),tmp=new T.Matrix4()
 scene.traverse(mesh=>{
  if(!mesh.isInstancedMesh)return
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,tmp)
   const a=tmp.elements
   if(Math.abs(a[13]-3.999)>.002||Math.abs(a[5]-.034)>.002)continue
   const j=fans.findIndex(([x,z])=>Math.abs(Math.hypot(a[12]-x,a[14]-z)-.412)<.003)
   if(j<0)continue
   const [x,z]=fans[j]
   blades.push([mesh,i,j,tmp.clone().premultiply(new T.Matrix4().makeTranslation(-x,0,-z))])
   buffers.add(mesh.instanceMatrix)
  }
 })
 const motion=matchMedia('(prefers-reduced-motion:reduce)')
 let paused=false
 const update=t=>{
  if(paused||motion.matches)return
  for(const [mesh,i,j,base] of blades){
   const [x,z]=fans[j]
   tmp.makeRotationY(t*(.00156+.00016*j)).setPosition(x,0,z).multiply(base)
   mesh.setMatrixAt(i,tmp)
  }
  for(const b of buffers)b.needsUpdate=true
 }
 update.pause=p=>paused=p
 if(floors){
  const c=document.createElement('canvas');c.width=c.height=96
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(48,48,0,48,48,48)
  for(const [at,alpha] of [[0,1],[.07,.9],[.19,.36],[.48,.1],[1,0]])g.addColorStop(at,'rgba(255,202,116,'+alpha+')')
  ctx.fillStyle=g;ctx.fillRect(0,0,96,96)
  const map=new T.CanvasTexture(c),halo=new T.SpriteMaterial({map,blending:T.AdditiveBlending,transparent:true,depthWrite:false})
  const lamp=(layer,x,y,z,size,power)=>{
   const o=new T.Sprite(halo);o.scale.setScalar(size);o.position.set(x,y,z);floors[layer].add(o)
   if(power){const l=new T.PointLight(0xffc071,power,5.7,1.65);l.position.set(x,y-.18,z);floors[layer].add(l)}
  }
  for(const [x,z] of fans)lamp(2,x,3.86,z,2.3,5.8)
  lamp(2,-4.44,2.7,8.69,1.42,1.65)
  lamp(1,-5.2,1.25,-1.2,1.45,4.1)
  lamp(1,-1.73,1.25,-1.31,1.5,3.8)
  lamp(1,4.18,2.36,-1.26,1.8,6.1)
  lamp(1,3.4,1.63,-4.59,1.22,1.8)
  lamp(0,2.45,.48,10.2,1.8,4.8)
 }
 return update
}
