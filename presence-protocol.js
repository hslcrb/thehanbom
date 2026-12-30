// Compact numeric snapshots. Sequence numbers increase across both transports.
export const walkSpeed=4.2
export const maxPeople=32, maxDirect=5
export const areas={spectator:0,city:1,school:2,library:3,gym:4}
export const heartbeat=15000
export function pose(seq,area,p,yaw,sitting=false){
 if(!area)return [seq,0,0,0,0,0,0]
 return [seq,area,Math.round(p.x*100),Math.round(p.y*100),Math.round(p.z*100),
         Math.round(Math.atan2(Math.sin(yaw),Math.cos(yaw))*1000),Number(sitting)]
}
export function validPose(a){
 if(!Array.isArray(a)||a.length!==7||!a.every(Number.isSafeInteger))return false
 const [seq,area,x,y,z,angle,seat]=a
 return seq>0&&seq<=0x7fffffff&&area>=0&&area<=areas.gym&&
  x>=-511000&&x<=1535000&&Math.abs(y)<=120000&&Math.abs(z)<=1023000&&Math.abs(angle)<=3142&&
  (seat===0||seat===1)&&(area!==0||(!x&&!y&&!z&&!angle&&!seat))
}
export function samePosition(a,b){
 return !!b&&a.every((v,i)=>!i||b[i]===v)
}
// Only a single application channel is allowed. Camera and audio are never negotiated.
export function validDescription(type,sdp){
 if(!['offer','answer'].includes(type)||typeof sdp!=='string'||sdp.length>6144||!sdp.startsWith('v=0'))return false
 const media=sdp.split(/\r?\n/).filter(line=>line.startsWith('m='))
 return media.length===1&&/^m=application \d{1,5} UDP\/DTLS\/SCTP webrtc-datachannel$/.test(media[0])
}
