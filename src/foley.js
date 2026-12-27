// Layered sound effects. The sample bank is embedded in the build and mixed to mono once per cue.
export const rate=24000
export function readBank(bytes){
 const names=['whip','steel','clank','glass','snap','crackle','wood','thud','bells','breath']
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),bank={}
 let offset=0
 for(const key of names){
  const len=view.getUint16(offset,true),data=new Float32Array(len)
  offset+=2
  let max=.001
  for(let i=0;i<len;i++,offset+=2){data[i]=view.getInt16(offset,true)/32768;max=Math.max(max,Math.abs(data[i]))}
  for(let i=0;i<len;i++)data[i]/=max
  bank[key]=data
 }
 return bank
}
// sample, delay (s), speed, gain, excerpt start (s), maximum duration (s)
// Tone layers use start and end frequencies. Noise layers sweep a resonant filter.
const clip=(id,t=0,s=1,g=1,offset=0,len=1.5)=>({id,t,s,g,offset,len})
const tone=(a,b,len,g=.3,t=0)=>({a,b,len,g,t})
const air=(a,b,len,g=.35,t=0)=>({a,b,len,g,t,noise:true})
const hit=(t=0,g=.65)=>tone(178,43,.18,g,t)
const roll=(name,count,delay,speed,step,g=.7)=>Array.from({length:count},(_,i)=>clip(name,i*delay,speed+i*step,g*Math.pow(.76,i),0,delay*2.6))
const frost=()=>clip('glass',0,1.18,.86)
const cut=()=>air(750,3200,.18,.33)
const chime=(hz,t=0,g=.24)=>tone(hz,hz*.98,.35,g,t)
export const designs={
 pierce:[clip('whip',0,1.62,.9,.14),tone(1680,290,.24,.16),clip('snap',.15,1.7,.6),air(4300,400,.3,.26)],
 spin:[air(580,5600,.19),air(3800,410,.22,.45,.15),clip('steel',.065,.81,.56),clip('clank',.24,1.28,.6),hit(.24)],
 guard:[clip('clank',0,.78,.64),tone(188,520,.42,.35),clip('bells',.056,1.36,.52),chime(1340,.18,.12)],
 storm:[clip('crackle',0,.82,.26,0,.55),tone(82,454,.61,.56),air(210,3260,.59,.37),clip('snap',.032,.66,.24)],
 ice:[frost(),clip('glass',.1,1.6,.44,.18),air(5700,850,.52,.19),chime(2500,0,.11)],
 jump:[clip('whip',0,.87,.56,.19),tone(336,62,.25,.46),clip('wood',.135,.64),hit(.13)],
 heal:[clip('bells',0,1.02,.69),tone(455,914,.38,.2),chime(1160,.085,.16),air(340,1660,.63,.14)],
 haste:[...roll('snap',3,.096,1.08,.35),air(310,4800,.33,.35),tone(110,720,.4,.14)],
 chain:[...roll('crackle',5,.069,1.12,.25),tone(1590,108,.085),tone(1920,286,.085,.25,.126),tone(2470,370,.076,.2,.24)],
 pull:[clip('steel',0,1.5,.6),...roll('clank',5,.056,1.6,-.2,.42),tone(1080,105,.36,.16),clip('wood',.32,.71)],
 blink:[clip('snap',0,1.6,.67),tone(1600,3200,.052,.18),air(180,3850,.15,.27),tone(1700,355,.15,.2,.117),clip('whip',.125,2,.51,.33)],
 burn:[clip('thud',0,.87,.7),air(1100,140,.85,.7),clip('crackle',.06,.62,.9),clip('snap',.3,.89,.35)],
 drain:[clip('breath',0,.83,.65,.12),tone(490,64,.64,.43),air(1530,136,.59,.29),tone(380,128,.51,.27,.21)],
 silence:[clip('breath',0,1.24,.65,.12,.34),air(3700,80,.32,.48),tone(890,44,.28,.18),clip('wood',.25,1.5,.68,0,.07)],
 root:[...roll('wood',3,.081,1.1,-.185,.7),clip('crackle',.05,.47,.72),tone(88,240,.29,.25)],
 veil:[air(620,3900,.24,.24),air(3200,185,.67,.21,.24),clip('bells',.18,.71,.29,.22),tone(460,98,.83,.18)],
 execute:[cut(),clip('steel',0,.54,.74),clip('thud',.074,.62,1),hit(.068,.93),clip('glass',.13,.89,.56)],
 taunt:[clip('breath',0,.51,1,.15),clip('clank',.05,.51,.6),tone(122,68,.53,.65),tone(129,74,.53,.38)],
 purge:[clip('glass',0,1.73,.68),air(256,6500,.33),clip('bells',.035,1.82,.75),tone(869,1760,.2,.12)],
 immune:[clip('steel',0,.66,.76),clip('bells',.07,.74,.5),tone(250,259,.77,.29),tone(515,492,.69,.16),hit()],
 knock:[clip('thud',0,.71),hit(),air(3230,150,.46,.7),tone(480,55,.23,.33)],
 split:[...roll('whip',5,.046,2.6,-.27,.86),...roll('snap',3,.075,1.93,-.38,.57),cut()],
 poison:[clip('crackle',0,.64,.54),tone(242,650,.087,.4),tone(480,936,.116,.29,.108),tone(216,398,.14,.45,.25),air(2600,1390,.5,.14)],
 stun:[clip('clank',0,.83,.9),hit(),clip('steel',.014,1.32,.62),chime(2200,.055,.14)],
 disarm:[...roll('steel',2,.118,1.34,-.44),clip('snap',.15,.76,.55),tone(1110,405,.28,.14)],
 vortex:[air(140,1600,.34,.51),air(2700,130,.48,.54,.21),tone(78,348,.47,.48),tone(320,48,.44,.42,.29),clip('wood',.43,.52,.84)],
 swap:[clip('whip',0,1.5,.76,.17),tone(300,1490,.16,.19),tone(1390,265,.17,.18,.18),clip('snap',.17,1.1,.86)],
 mana:[clip('glass',0,.8,.56),tone(1170,93,.45,.21),tone(1480,130,.44,.17,.038),air(4700,350,.34,.29)],
 beam:[tone(162,1020,.44,.28),tone(176,996,.44,.27),clip('bells',0,1.75,.54,0,.42),air(870,3930,.42,.22)],
 ward:[clip('wood',0,1.35,.65),tone(816,1430,.1,.18),chime(1700,.073,.14)],
 mine:[...roll('clank',2,.098,1.58,-.58,.63),tone(2100,2100,.069,.13,.17)],
 summon:[...roll('thud',2,.185,.62,.24,.88),clip('steel',.23,.49,.41),air(433,1730,.63,.34),tone(105,294,.51,.59),tone(111,301,.6,.38)],
 clone:[...roll('glass',2,.152,1.56,-.58,.59),tone(471,710,.27,.22),tone(477,318,.29,.19,.12),air(2100,590,.34,.26)],
 reflect:[clip('steel',0,1.02,.82),clip('steel',.126,1.68,.45),tone(1860,810,.18,.14),tone(800,1630,.23,.13,.124)],
 reckless:[clip('breath',0,.74,.87,.1),hit(),hit(.186),clip('snap',.15,.64,.46),tone(67,113,.51,.32)],
 restore:[clip('bells',0,.91,.49),air(290,4300,.39,.35),tone(1120,236,.22,.18),tone(236,1120,.36,.18,.22),clip('wood',.391,1.3,.76)],
 healzone:[air(780,120,.78,.32),clip('bells',.02,.63,.8),tone(284,482,.66,.26),chime(946,.23,.14)],
 totem:[...roll('wood',3,.133,.61,.2),clip('clank',.189,.84,.67),tone(150,96,.36,.2)],
 rush:[clip('whip',0,2.2,.98,.058),cut(),clip('thud',.114,1.14,.83),tone(430,65,.19,.38)],
 nova:[clip('glass',0,.64,.84),clip('glass',.08,1.38,.58),air(200,4230,.51,.38),hit(),chime(1220,.11,.14)],
 focus:[clip('snap',0,1.44,.81),clip('clank',.15,1.72,.65),tone(565,1320,.33,.22),chime(1410,.24,.12)],
 mark:[...roll('snap',2,.065,.94,.66,.65),clip('steel',.082,.89,.49),tone(1880,542,.16,.24)],
 aura:[clip('steel',0,1.34,.59),chime(694,.027,.21),tone(345,360,.67,.23)],
 regen:[tone(265,456,.38,.22),clip('bells',.05,1.28,.38,.08),air(210,1150,.41,.14)],
 crit:[clip('thud',0,.82,.93),clip('glass',.015,1,.83),clip('clank',0,.73,.74),hit(.013,.85)],
 leech:[air(1530,130,.19,.28),tone(132,553,.15,.32),tone(561,60,.21,.28,.114)],
 cleave:[cut(),clip('steel',.026,.78,.38,0,.22),...roll('snap',3,.091,1.7,-.29,.72),air(2700,490,.22,.47,.14)],
 bash:[hit(),clip('wood',0,.79),clip('clank',.02,.59,.59),tone(966,317,.29,.18)],
 evade:[air(223,5170,.089,.39),air(5010,490,.14,.3,.057),clip('whip',0,2.18,.34,.146,.089)],
 revive:[hit(),clip('glass',0,.79,.59),clip('bells',.061,.71,.76),tone(115,768,.83,.29),chime(1010,.22,.19),chime(2028,.32,.11)],
 melee:[air(410,3570,.14,.53),clip('steel',0,1.52,.35,0,.16),clip('whip',0,1.89,.38,.16,.128)],
 ranged:[clip('snap',0,1.68,.85),tone(795,205,.113,.3),air(3260,535,.21,.38),clip('wood',.006,1.64,.36)],
 impact:[clip('thud',0,1.27,.87),clip('snap',.004,1.18,.34,0,.106),hit(0,.46)],
 stone:[clip('wood',0,.71,.89),clip('crackle',0,1.38,.5),hit()],
 tower:[clip('clank',0,.49,.65),tone(397,58,.25,.52),air(2840,270,.29,.34)],
 thunder:[hit(0,.93),clip('crackle',0,.47,.89),air(1380,62,.89,.71),tone(82,37,.68,.56)],
 discharge:[clip('snap',0,1.18),tone(1630,103,.29,.35),air(4730,170,.35,.45)],
 tick:[clip('snap',0,2.26,.41,0,.072),tone(755,340,.047,.22)],
 move:[clip('wood',0,1.8,.43,0,.125),tone(411,176,.07,.21)]
}
export function mix(key,bank){
 const layers=designs[key]
 const out=new Float32Array(Math.ceil(rate*Math.max(...layers.map(p=>p.t+Math.min(p.len,p.id?(bank[p.id].length/rate-p.offset)/p.s:p.len)))))
 let seed=17
 for(const p of layers){
  const start=Math.round(p.t*rate),src=bank[p.id],offset=Math.floor(p.offset*rate)
  const n=Math.floor(src?Math.min((src.length-1-offset)/p.s,rate*p.len):rate*p.len)
  let phase=0,lp=0,bp=0
  for(let i=0;i<n;i++){
   const progress=i/n
   let sample
   if(src){
    const z=offset+i*p.s,j=Math.floor(z)
    sample=(src[j]+(src[j+1]-src[j])*(z-j))*Math.min(1,i/28,(n-i)/450)
   }else{
    const hz=p.a*(p.b/p.a)**progress
    if(p.noise){
     seed=(Math.imul(seed,1664525)+1013904223)>>>0
     const gain=2*Math.sin(Math.PI*Math.min(hz,3700)/rate)
     lp+=gain*bp
     bp+=gain*((seed/2147483648-1)-lp-.74*bp)
     sample=bp*Math.min(1,i/300)*Math.pow(1-progress,1.55)
    }else{
     phase+=Math.PI*2*hz/rate
     sample=Math.sin(phase)*Math.min(1,i/72)*Math.pow(1-progress,1.85)
    }
   }
   out[start+i]+=sample*p.g
  }
 }
 let peak=0,maxEnergy=0,energy=0,mean=0
 for(let i=0;i<out.length;i++){
  mean+=.007*(out[i]-mean);out[i]-=mean
  peak=Math.max(peak,Math.abs(out[i]))
  energy+=out[i]**2-(i>=2400?out[i-2400]**2:0)
  maxEnergy=Math.max(maxEnergy,energy)
 }
 const gain=Math.min(1.28/peak,.215/Math.sqrt(maxEnergy/2400))
 for(let i=0;i<out.length;i++)out[i]=.89*Math.tanh(out[i]*gain)*Math.min(1,(out.length-i)/160)
 return out
}
