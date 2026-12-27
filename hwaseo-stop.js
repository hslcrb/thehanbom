// Way 770798671, towards Suwon. The rotation is baked into HwaseoStop.blend.
export const hwaseoStop = { x:1743, z:-2652, angle:0 }
const s = Math.sin(.418), c = Math.cos(.418)
export function hwaseoStopLocal(x,z){
  const dx=x-hwaseoStop.x, dz=z-hwaseoStop.z
  return [s*dx+c*dz,c*dx-s*dz]
}

function view(u,v,h,toU,toV,pitch){
  const du=u-toU,dv=v-toV
  return [hwaseoStop.x+s*u+c*v,hwaseoStop.z+c*u-s*v,h,Math.atan2(s*du+c*dv,c*du-s*dv),pitch]
}

export const hwaseoStopView=view(-23,90,42,-95,2,-.306)
export const hwaseoStopPlatformView=view(5.22,-14.844,3.14,.7,-12.023,.007)

export function hwaseoStopFootprint([h,x,z]){
  return h>0&&x===1658&&z===-2776 // 479479094
}

export function hwaseoStopClear(x,z){
  if(Math.abs(x-1743)>165||Math.abs(z+2652)>165)return false
  const [u,v]=hwaseoStopLocal(x,z)
  return u>=-151&&u<=114&&Math.abs(v)<(u< -72?31:23)
}

// Local aisle geometry is shared by lift and collisions. The stairs and ticket
// gates remain scenery, the two platforms can be explored via the presets.
function position(u,v){
  const west=v<0
  const edge=west?-13.1277+(u+112.658)*2.1722/221.0695:
    11.81127+(u+138.94416)*1.46711/210.6389
  const back=west?-20.2551+(u+116.4024)*1.6535/224.75:21.24
  return [west?-89:-75,west?108.34:111.13,(v-edge)*(west?-1:1),Math.abs(back-edge)]
}

export function hwaseoStopLift(x,z){
  if(!hwaseoStopClear(x,z))return 0
  const [u,v]=hwaseoStopLocal(x,z)
  const [start,end,d,width]=position(u,v)
  return u>=-101&&u<=end&&d>0&&d<width?1.41:0
}

export function hwaseoStopBlocked(x,z){
  if(!hwaseoStopClear(x,z))return false
  const [u,v]=hwaseoStopLocal(x,z)
  if(u< -149||u>112)return false
  if(u< -74.4&&v>21.1&&v<29.9)return true
  if(u< -90&&v< -19.9&&v> -27.4)return true
  const [start,end,d,width]=position(u,v)
  if(d>width+.3)return false
  if(u< -100.5||u>end-.51||d<.58||d>width-.44)return true
  if(u<start+.52)return d>1.59
  if(Math.abs(d-3.87)>.84)return false
  const bay=(101-start)/32
  const i=Math.floor((u-start)/bay)
  const bench=(u-start)/bay-2.72/bay
  const j=Math.floor(bench)
  const dx=u-start-(i+.5)*bay
  return i<32&&((Math.abs(d-3.87)<.52&&dx>-.48&&dx<.61)||
    (j%6===3&&Math.abs(bench-j-.5)*bay<1.66))
}

// One rigid node per leaf direction, 40 openings, no per-frame geometry edits.
const moving=new WeakMap()
export function hwaseoStopDoors(group,fraction){
  if(!group)return
  let leaves=moving.get(group)
  if(!leaves){
    leaves=[group.getObjectByName('HwaseoPSDN'),group.getObjectByName('HwaseoPSDS')]
    if(!leaves[0]||!leaves[1])return
    moving.set(group,leaves)
  }
  const u=Math.max(0,Math.min(1,fraction))*.65
  const v=u*2.1722/221.0695
  leaves[0].position.set(-s*u-c*v,0,-c*u+s*v)
  leaves[1].position.set(s*u+c*v,0,c*u-s*v)
}
