import * as T from 'three'

// Divide a painted rectangle along EVERY terrain triangle edge it crosses,
// including the diagonal. Sloping junctions otherwise swallow the paint.
export function split(points,axis) {
  const v=points.map(([x,z])=>axis===0?x:axis===1?z:x+z)
  const edge=(Math.floor(Math.min(...v)/40)+1)*40
  if (Math.max(...v)<=edge+1e-7) return [points]
  const a=[],b=[]
  for(let i=0;i<v.length;i++) {
    const j=(i+1)%v.length
    if(v[i]<=edge) a.push(points[i])
    if(v[i]>=edge) b.push(points[i])
    if ((v[i]-edge)*(v[j]-edge)<0) {
      const f=(edge-v[i])/(v[j]-v[i])
      const p=points[i].map((x,k)=>x+f*(points[j][k]-x))
      a.push(p); b.push(p)
    }
  }
  return [a,b]
}

export function paintGrain() {
  // A tiny repeatable fleck pattern breaks up the gloss of fresh paint.
  const data=new Uint8Array(128*128*4)
  let seed=71
  for(let i=0;i<data.length;i+=4) {
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    const v=seed<85000000?89:219+(seed>>>27)
    data[i]=data[i+1]=data[i+2]=v
    data[i+3]=255
  }
  const map=new T.DataTexture(data,128,128)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}
