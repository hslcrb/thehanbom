// Blender 4.3 writes a sequence of Zstd frames. Node 22.15+ and 23.8+
// can read them directly. Older local Vite runtimes can still pack the ZIPs.
import * as compression from 'node:zlib'

const evening=new Set(['Hanbom','Palace','Paldalmun','Stadium'])
export const canReadScenes=typeof compression.zstdDecompressSync==='function'
export function checkScene(path,buffer){
 const name=path.match(/^tools\/(\w+)\.blend$/)?.[1]
 if(!canReadScenes||(!evening.has(name)&&name!=='Window'))return
 const data=compression.zstdDecompressSync(buffer,{maxOutputLength:64*1024*1024})
 const ids=name==='Window'?['OBWindow dolly','CAWindow dolly']:
  ['SCSuwon 20.30 KST','WOSuwon blue hour','CA'+name+' evening']
 for(const id of ids){
  if(!data.includes(id+'\0'))throw Error(path+' lacks '+id+' — see docs/'+(name==='Window'?'window-blender':'night')+'.md')
 }
}
