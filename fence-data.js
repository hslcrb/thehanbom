// Stable addresses shared by the renderer and the Worker. Local metres are
// measured from the school origin, before its rotation into the Suwon grid.
export const fenceNames={south:'교문 앞 담장',east:'동쪽 담장',court:'농구장 철망'}
export const fenceColors=['#83cdf2','#ffe583','#ffa8b0','#b2e28e','#c4abfa','#ffa775']
export const anchors=[]

function anchor(area,x,y,z){
 anchors.push({slot:anchors.length,area,x,y,z,angle:area==='south'?0:Math.PI/2})
}

// tools/gatehouse.py: one picket every sixth of a metre, top rail at
// 1.557..1.609. Leave every other picket free and skip the opening.
for(let i=-55;i<50;i++)for(const j of [1,3,5])anchor('south',i+j/6,1.583,63.2)
for(const j of [1,3,5])anchor('south',61+j/6,1.583,63.2)
for(let j=1;j<43;j+=2)anchor('east',62,1.598,63.2-j/6)

// tools/basketball.py: intersect strands with slopes ±1.18. Leave room
// beside the padded posts and the east basket's support.
for(let k=17;k<231;k+=2){
 const z=17.5+k*.151
 if(Math.abs(z-2.5-Math.round((z-2.5)/5)*5)<.21)continue
 for(const row of [9,5])anchor('court',31,row*.151*1.18,z)
}

export const validSlot=slot=>Number.isInteger(slot)&&slot>=0&&slot<anchors.length

export function cleanMessage(input){
 if(typeof input!=='string')return null
 const value=input.normalize('NFC').trim()
 if([...value].length>80||!value.replace(/[\s\p{Default_Ignorable_Code_Point}\p{M}]/gu,'')||
    /[\p{Cc}\p{Cs}\p{Bidi_Control}\u2028\u2029]/u.test(value))return null
 // Reject common contact details and links in public notes. This cannot
 // guarantee detection of every possible identifying detail.
 const plain=value.normalize('NFKC').replace(/[\s\p{Pd}.()\p{Cf}]/gu,'')
 if(/https?:|www\.|@/i.test(value.normalize('NFKC'))||/(?:^|\D)(?:(?:0|\+?82)1[016789]\d{7,8}|\d{6}[1-8]\d{6})(?!\d)/u.test(plain))return null
 return value
}
