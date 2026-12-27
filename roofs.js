// Low-rise roofs based on photos of Ji-dong. Individual rooftop structures
// are inferred. Stay inside a single triangle so even concave roofs work.
export function roofTint(kind,h,seed){
 if((kind!==1&&kind!==6)||h>18)return [.68,.65,.59]
 if(seed<.12)return [.14,.33,.57]
 if(seed<.27)return [.27,.26,.24]
 if(seed<.45)return [.55,.57,.56]
 if(seed<.54)return [.54,.31,.23]
 return [.12+.2*seed,.45+.17*seed,.34+.15*seed]
}

export function roofDetail(buffers,verts,tris,y,seed){
 const {pos,uv,col,idx,band}=buffers
 const course=[.68,.64,.57],side=course.map(c=>c*.61)
 function face(a,b,c,d,colour){
  const n=pos.length/3
  pos.push(...a,...b,...c,...d)
  idx.push(n,n+1,n+2,n,n+2,n+3)
  uv.push(0,0,.17,0,.17,.19,0,.19)
  for(let i=0;i<4;i++){col.push(...colour);band.push(7)}
 }
 // Coping and outer panels are modelled at the mapped roof edge.
 for(let i=0;i<verts.length;i++){
  const a=verts[i],b=verts[(i+1)%verts.length]
  const h=y+.39
  face([a.x,y,a.y],[b.x,y,b.y],[b.x,h,b.y],[a.x,h,a.y],course)
 }
 if(seed<.16)return
 let best=0,cx,cz,ux,uz
 for(const [i,j,k] of tris){
  const a=verts[i],b=verts[j],c=verts[k]
  const w=a.distanceTo(b),u=b.distanceTo(c),v=c.distanceTo(a),p=u+v+w
  const r=Math.abs((a.x-c.x)*(b.y-c.y)-(b.x-c.x)*(a.y-c.y))/p
  if(!w||!(r>best))continue
  best=r
  cx=(a.x*u+b.x*v+c.x*w)/p
  cz=(a.y*u+b.y*v+c.y*w)/p
  const [s,t]=w>=u&&w>=v?[a,b]:u>=v?[b,c]:[c,a]
  ux=(t.x-s.x)/s.distanceTo(t)
  uz=(t.y-s.y)/s.distanceTo(t)
 }
 if(best<1.42)return
 const size=Math.min(best,2.58)
 const ring=(z,w)=>[[-1,1],[1,1],[1,-1],[-1,-1]].map(([a,b])=>
  [cx+w*(.68*a*ux-.55*b*uz),z,cz+w*(.68*a*uz+.55*b*ux)])
 const h=y+(best<1.9?1.35:2.26)
 const base=ring(y,size),top=ring(h,size),eave=ring(h,size*1.09),cap=ring(h+.14,size*1.09)
 for(let i=0;i<4;i++){
  const j=(i+1)%4
  face(base[i],base[j],top[j],top[i],i%2===1?course:side)
  face(eave[i],eave[j],cap[j],cap[i],side)
 }
 face(...cap,seed>.42?[.41,.46,.39]:course)
}
