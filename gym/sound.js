// Short impact transients. Bake the room reflections into each buffer so
// there is no running oscillator or reverb graph between contacts.
function impact(context,kind){
 const rate=context.sampleRate
 const buffer=context.createBuffer(1,Math.ceil(.43*rate),rate)
 const data=buffer.getChannelData(0)
 const hit=kind==='hit',net=kind==='net'
 let phase=0,low=0
 for(let i=0;i<data.length;i++){
  const t=i/rate,noise=Math.random()*2-1
  low+=.33*(noise-low)
  let pressure
  if(net){
   // A loose rustle followed by two smaller ticks as the mesh recoils.
   const tick=(at,decay)=>t<at?0:Math.exp(-(t-at)/decay)
   pressure=(noise-low)*(.36*tick(0,.032)+.18*tick(.017,.023)+.13*tick(.041,.025))
  }else{
   // The hand slap is brighter and shorter than the hollow floor bounce.
   phase+=2*Math.PI*((hit?132:94)+61*Math.exp(-t/.013))/rate
   const shell=.54*Math.sin(phase)*Math.exp(-t/(hit ? .031 : .048))
   const slap=(hit ? .58 : .32)*noise*Math.exp(-t/(hit ? .009 : .005))
   pressure=shell+slap+.44*low*Math.exp(-t/.029)
  }
  data[i]=pressure*(1-Math.exp(-t*4800))
 }
 // Filtered early reflections from the walls, ceiling and far end.
 for(const [delay,gain] of [[.029,.21],[.053,.16],[.087,.105]]){
  const samples=Math.round(delay*rate)
  let reflection=0
  for(let i=samples;i<data.length;i++){
   reflection+=.36*(data[i-samples]-reflection)
   data[i]+=gain*reflection
  }
 }
 return buffer
}

export function practiceSound(){
 let context,buffers
 function disable(){
  const old=context
  context=buffers=undefined
  if(old)old.close().catch(()=>{})
 }
 async function enable(){
  const Audio=globalThis.AudioContext||globalThis.webkitAudioContext
  if(!Audio)return false
  let current
  try{
   context??=new Audio({latencyHint:'interactive'})
   current=context
   if(current.state!=='running')await current.resume()
   if(context!==current)return false
   if(current.state!=='running'){disable();return false}
   buffers??={hit:impact(current,'hit'),net:impact(current,'net'),floor:impact(current,'floor')}
   return true
  }catch{
   if(current===context)disable()
   return false
  }
 }
 function play(kind,level){
  if(!buffers||context.state!=='running'||!(level>0))return
  const source=context.createBufferSource(),gain=context.createGain()
  source.buffer=buffers[kind]
  source.playbackRate.value=.975+Math.random()*.05
  gain.gain.value=level
  source.connect(gain)
  gain.connect(context.destination)
  source.start()
 }
 return {
  enable,disable,
  hit:()=>play('hit',.67),
  net:()=>play('net',.62),
  bounce(verticalSpeed){
   const speed=Math.abs(verticalSpeed)
   if(speed>.32)play('floor',.57*Math.min(1,speed/7))
  }
 }
}
