import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3, Raycaster, Texture, Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

const {x,z,cartOffset,rimOffset}=JSON.parse(readFileSync(new URL('../court-layout.json',import.meta.url),'utf8'))

test('both mobile baskets have grounded casters and brake feet, an open chassis and rear-only board hardware',async()=>{
 const file=readFileSync(new URL('../public/campus.glb',import.meta.url))
 const loader=new GLTFLoader().register(()=>({name:'SkipImages',loadTexture:async()=>new Texture()}))
 const {scene}=await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'')
 scene.updateMatrixWorld()
 const near=(a,b)=>assert.ok(Math.abs(a-b)<.002,`${a} is not within 2 mm of ${b}`)
 for(const s of [-1,1]){
  const cart=scene.getObjectByName(s<0?'TrolleyNorth':'TrolleySouth')
  assert.ok(cart)
  const base=z+s*cartOffset, board=z+s*(rimOffset+.38)
  const ray=(u,h,v,direction)=>new Raycaster(new Vector3(x+u,h,base-s*v),direction)
  const down=new Vector3(0,-1,0),up=new Vector3(0,1,0)
  // Each forward caster and brake foot rests on the painted key. The
  // rear pair sits 10 mm lower on the blue deck outside the baseline.
  for(const side of [-1,1])for(const end of [-1,1]){
   for(const [offset,reach,name] of [[.53,.64,'TrolleyTread'],[.385,.804,'TrolleyAxle']]){
    const u=side*offset,v=end*reach
    const contact=ray(u,0,v,up).intersectObject(cart)[0]
    const floor=ray(u,.14,v,down).intersectObject(scene).find(hit=>!hit.object.material.name.startsWith('Trolley'))
    assert.equal(contact.object.material.name,name)
    assert.equal(floor.object.material.name,end>0?'SportKey':'SportBlue')
    near(floor.point.y,end>0?.118:.108)
    near(contact.point.y,floor.point.y)
   }
  }
  // The white counterweight stops short of the blue pad. Check the open
  // floor at both sides of the stays, not just the chassis silhouette.
  for(const u of [-.3,.3]){
   assert.equal(ray(u,.8,.28,down).intersectObject(cart).length,0)
   near(ray(u,.8,-.37,down).intersectObject(cart)[0].point.y,.757)
  }
  for(const h of [.45,1.62]){
   const nose=ray(0,h,1.1,new Vector3(0,0,s)).intersectObject(cart)[0]
   assert.equal(nose.object.material.name,'TrolleyPad')
   near(nose.point.z,base-s*(.835-.25*(h-.23)/1.71))
  }
  const bounds=new Box3().setFromObject(cart)
  const front=s<0?bounds.max.z:bounds.min.z
  assert.ok(s*(front-board)>.009 && s*(front-board)<.02,'steel frame immediately behind the glass')
  const glass=ray(.37,3.57,cartOffset,new Vector3(0,0,s)).intersectObject(scene).find(hit=>hit.object.material.name==='CourtGlass')
  near(glass.point.z,board-s*.009)
 }
})
