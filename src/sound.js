import {mix,rate,readBank} from './foley.js'
import {distance,clamp,skills} from './data.js'

export const attackSounds={melee:'近战挥击',ranged:'远程发射',impact:'命中单位',stone:'击中建筑',tower:'防御塔发射'}
export class Sound{
 constructor(){
  this.enabled=true;this.volume=.73;this.buffers=new Map();this.last=new Map();this.voices=new Set()
 }
 unlock(){
  if(!this.enabled)return
  try{
   if(!this.ctx){
    const ctx=this.ctx=new AudioContext({latencyHint:'interactive'})
    this.bus=ctx.createGain()
    const compressor=ctx.createDynamicsCompressor()
    compressor.threshold.value=-14;compressor.knee.value=12;compressor.ratio.value=5
    compressor.attack.value=.003;compressor.release.value=.22
    this.bus.connect(compressor).connect(ctx.destination)
    this.bus.gain.value=this.volume
    this.bank=readBank(Uint8Array.from(atob(FOLEY),c=>c.charCodeAt(0)))
   }
   if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{})
  }catch{this.enabled=false}
 }
 setVolume(level){
  this.volume=clamp(level,0,1)
  this.bus?.gain.setTargetAtTime(this.enabled?this.volume:0,this.ctx.currentTime,.012)
 }
 toggle(){
  this.enabled=!this.enabled;this.unlock();this.setVolume(this.volume)
  if(!this.enabled)this.quiet()
 }
 quiet(){
  for(const source of this.voices)source.stop()
  this.voices.clear();this.last.clear()
 }
 play(key,gain=1,pan=0,priority=true,preview=false){
  const ctx=this.ctx
  if(!ctx||!this.enabled||!this.volume||!gain||document.hidden)return
  const attack=Object.hasOwn(attackSounds,key)
  const tag=(priority?'p':'n')+key,t=ctx.currentTime
  if(!preview&&((!priority&&this.voices.size>=7)||t-(this.last.get(tag)??-1)<(priority?.045:attack?.14:.115)))return
  if(this.voices.size>=15){
   const first=this.voices.values().next().value;first.stop();this.voices.delete(first)
  }
  this.last.set(tag,t)
  if(!this.buffers.has(key)){
   const samples=mix(key,this.bank),b=ctx.createBuffer(1,samples.length,rate)
   b.copyToChannel(samples,0)
   this.buffers.set(key,b)
  }
  const source=ctx.createBufferSource(),amp=ctx.createGain()
  source.buffer=this.buffers.get(key)
  if(attack&&!preview)source.playbackRate.value=.957+Math.random()*.086
  amp.gain.value=gain*(attack?.61:.84)
  source.connect(amp)
  if(ctx.createStereoPanner){
   const pos=ctx.createStereoPanner();pos.pan.value=pan; amp.connect(pos).connect(this.bus)
  }else amp.connect(this.bus)
  this.voices.add(source)
  source.onended=()=>{this.voices.delete(source);source.disconnect();amp.disconnect()}
  source.start()
 }
 event(e,view){
  const d=distance(view.at,e.a)
  if(!e.own&&d>=27)return
  const volume=e.own?1:clamp(1-d/27,0,1)*(e.minor?.22:.55)
  this.play(e.key,volume*e.gain,clamp((e.a.x-view.at.x)/20,-.8,.8),e.own)
 }
}
export function soundMenu(sound,button,art){
 const audition=(id,label,icon='')=>'<button class="pick audition" data-do="playcue-'+id+'">'+icon+label+'</button>'
 return '<div class="row soundHead">'+button('sound',sound.enabled?'音效开启':'已静音',sound.enabled)+'<label>音量 <input id="volume" type="range" min="0" max="100" value="'+Math.round(sound.volume*100)+'"><output id="volText">'+Math.round(sound.volume*100)+'%</output></label>'+button('close','返回战场')+'</div>'+
  '<h3>普攻试听</h3><div class="soundGrid">'+Object.entries(attackSounds).map(([id,name])=>audition(id,name)).join('')+'</div>'+
  '<h3>技能试听　·　'+skills.length+' 种</h3><div class="soundGrid">'+skills.map(s=>audition(s.id,s.name,art(s.icon))).join('')+'</div>'
}
