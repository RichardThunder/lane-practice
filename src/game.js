import {positionInfo} from './lineup.js'
import {visibleFrom} from './sight.js'
import {pt,pos,distance as d,bounded,towards,clamp,closest,blue,red,paths,along,towers,rocks,camps,shrines,items,lookup,defaults,lanes,initial} from './data.js'
import {derive} from './attributes.js'
import {skillAt,passiveRadius,available,recover,cooldown,passive,buff,debuff,disabled,structures,spellEnemy,cast} from './spells.js'

export const bases=[blue,red]
const routes=[paths,paths.map(p=>[...p].reverse())]
const direction=[1,-1]
const zero=()=>[0,0,0,0]
const fort=u=>u.building||['mine','ward','totem'].includes(u.kind)
const mobile=u=>!fort(u)&&u.hp>0
export const config={lane:1,difficulty:1,practice:false,kit:initial,speed:1}
export const expTo=u=>220+u.level*46
export const validRank=(u,i)=>u.points>0&&u.ranks[i]<(i===3?3:4)&&u.level>=(i===3?6+u.ranks[i]*4:u.ranks[i]*2+1)
export const label=u=>u.name?u.name:u.player?'训练单位':u.kind==='bot'?'对战单位 '+u.num:({base:'核心',tower:'防御塔',barracks:'兵营',boss:'远古巨兽',wild:'野怪',melee:'近战兵',ranged:'远程兵',siege:'攻城车',mine:'地雷',ward:'侦察守卫',clone:'镜像',summon:'召唤物',totem:'炮台'})[u.kind]
export function recipe(u,item){
 let used=[],price=item.cost
 for(let id of item.recipe){
  let k=u.bag.findIndex((v,i)=>v?.id===id&&!used.includes(i))
  if(k>=0){used.push(k);price-=items[id].cost}
 }
 return {price,used}
}
export class Match{
 constructor(options={}){
  this.opts={...config,...options}
  this.practice=this.opts.practice
  this.queue=[];this.tp=0;this.fortifyCD=0;this.t=0;this.seed=37191;this.wave=0;this.score=[0,0];this.winner=null
  this.units=[];this.nextId=1;this.events=[];this.missiles=[];this.jobs=[];this.teams=[[],[]]
  this.runes=shrines.map((p,i)=>({...p,type:i,ready:0}))
  this.buildings=[];this.spawnCamps=camps.map(()=>0);this.night=false
  for(let team=0;team<2;team++){
   this.add('base',team,bases[team],{max:4600,r:3.2,range:10,atk:166,period:.9,armor:12,building:true})
   for(let lane=0;lane<3;lane++){
    let path=routes[team][lane]
    this.add('barracks',team,along(path,11),{building:true,max:1520,lane,r:1.65,armor:6,atk:0})
    towers[lane].forEach((s,tier)=>this.add('tower',team,along(path,s),{lane,tier,building:true,max:1850+(2-tier)*350,r:1.6,range:11,atk:126+(2-tier)*14,period:1.08,armor:7}))
   }
   for(let i=0;i<5;i++){
    const seat=team*5+i, player=seat===0, entry=this.opts.lineup?.[seat]
    const {style,lane}=positionInfo(seat,this.opts.lane)
    const s=direction[team],path=routes[team][lane]
    let start=lane===1?pt(-8*s,4.8*s):along(path,114+(style>=3?6:0))
    const picks=player?(options.kit??entry?.kit??initial):(entry?.kit??defaults[style])
    const kit=picks.map(k=>typeof k==='string'?lookup(k):k)
    let u=this.add('bot',team,start,{player,seat,name:entry?.name,growth:entry?.growth,attributes:entry?.attributes,spent:zero(),style,lane,num:i+1,r:1.02,max:1070,mp:520,mpMax:520,level:6,xp:0,points:0,kit,ranks:[2,2,1,1],cd:zero(),order:null,
    kills:0,deaths:0,assists:0,last:0,denies:0,damage:0,history:[],streak:0,gold:650,bag:[{id:0,cd:0},{id:1,cd:0},null,null,null,null],
    recall:0,buyback:0,dead:0,reeval:0,retreat:false,auto:!player,hitters:new Map(),hits:0,period:1.07,range:style===1||style===3?2.4:8.4,step:lane===1?2:1,stats:entry?.stats??(player?this.opts.stats:null)})
    if(player)this.me=u
    this.teams[team].push(u);this.restat(u);u.hp=u.max;u.mp=u.mpMax
   }
  }
  this.bots=this.teams.flat()
  this.spawn(true);this.jungle();this.vision()
 }
 random(){this.seed=(1664525*this.seed+1013904223)>>>0;return this.seed/4294967296}
 freeFor(u){return u===this.me&&this.free}
 add(kind,team,p,extra={}){
  let u={kind,team,...pos(p),id:this.nextId++,max:340,mp:0,mpMax:0,armor:2,atk:38,range:1.7,period:1.4,wait:0,
  speed:3.45,r:.62,fx:{},angle:team===0?2.11:-1.03,visible:[true,true],swing:0,walking:false,...extra}
  u.hp=u.max;this.units.push(u);if(u.building)this.buildings.push(u)
  return u
 }
 place(u,p,k,n=0,time=0){
  return this.add(k,u.team,this.open(p,.45),{owner:u,max:k==='totem'?350:105,life:time||({ward:70,mine:45,totem:15})[k],r:.44,range:10,atk:n})
 }
 emit(type,a,b,color,r=1,t=.45,str=''){
  if(this.events.length<350)this.events.push({type,a:pos(a),b:pos(b),color,r,t,str})
 }
 cue(key,u,at=u,gain=1){
  if(this.events.length>=350||!this.sees(0,u)||u.fx.veil&&u.team===1&&!this.visibleAt(u))return
  const own=u.player||u.owner?.player
  this.events.push({type:'sound',key,a:pos(at),gain,own,minor:!u.kit&&!own})
 }
 note(str){this.emit('note',this.me,this.me,'',0,2,str)}
 later(t,fn){this.jobs.push({t,fn})}
 nearest(p,max,filter){
  let best=null
  for(let v of this.units){
   if(v.hp<=0||Math.abs(p.x-v.x)>max||Math.abs(p.z-v.z)>max)continue
   const l=d(p,v)
   if(l<=max&&filter(v)){max=l;best=v}
  }
  return best
 }
 spawn(first=false){
  for(let team of [0,1])for(let lane of [0,1,2]){
   const standing=this.buildings.filter(v=>v.hp&&v.team!==team&&v.kind==='barracks')
   const elite=!standing.length, bonus=!standing.some(v=>v.lane===lane)
   const siege=elite||this.wave%3===2, route=routes[team][lane]
   for(let j=0;j<(siege?6:5);j++){
    const start=(first?(lane===1?94.3:134):9)-Math.floor(j/2)*2.25
    let a=along(route,start),b=along(route,start+.1),z=j%2?1.18:-1.18
    a.x+=(b.z-a.z)*z*10;a.z-=(b.x-along(route,start).x)*z*10
    let range=j>2?7.1:1.65,heavy=j===5,scale=(elite?2.4:bonus?1.65:1)+this.wave*.037
    this.add(heavy?'siege':j>2?'ranged':'melee',team,a,{lane,step:first?(lane===1?2:3):1,
     range,atk:(heavy?72:j>2?37:28)*scale,max:(heavy?760:j>2?275:415)*scale,r:heavy?.88:.6,speed:elite?4.1:3.7,creep:true,elite})
   }
  }
  this.wave++
 }
 jungle(){
  this.spawnCamps.forEach((t,i)=>{
   if(this.t<t||this.units.some(u=>u.camp===i&&u.hp))return
   const p=camps[i],boss=i===8
   for(let j=0;j<(boss?1:2);j++)this.add(boss?'boss':'wild',2,pt(p.x+1.5*(boss?0:j?1:-1),p.z),{r:boss?2:1,camp:i,home:p,max:boss?4300:680,atk:boss?155:61,range:boss?3.5:2.2,armor:boss?9:3})
  })
 }
 restat(u){
  Object.assign(u,derive(u.stats,u.growth,u.attributes,u.level,u.stats?.range??u.range))
  for(let a of u.bag)if(a)for(let [k,v] of Object.entries(items[a.id].stats))u[k==='hp'?'max':k==='mp'?'mpMax':k]+=v
  u.hp=Math.min(u.max,u.hp);u.mp=Math.min(u.mpMax,u.mp)
 }
 buy(u,id){
  const item=items[id],{price,used}=recipe(u,item),k=used[0]??u.bag.indexOf(null)
  const fail=m=>{if(u.player)this.note(m);return false}
  if(k<0)return fail('背包已满，可在商店出售装备')
  if(price>u.gold)return fail('金币不足')
  if(id>2&&u.bag.some(a=>a?.id===id)&&id!==4)return fail('已有这件装备')
  if([3,8,15].includes(id)&&u.bag.some((a,i)=>[3,8,15].includes(a?.id)&&!used.includes(i)))return fail('只能穿戴一双靴子')
  u.gold-=price
  let cd=0
  for(let j of used){cd=Math.max(cd,u.bag[j].cd);u.bag[j]=null}
  u.bag[k]={id,cd};this.restat(u);return true
 }
 sell(i){
  let a=this.me.bag[i];if(!a)return
  this.me.gold+=Math.floor(items[a.id].cost*.6);this.me.bag[i]=null;this.restat(this.me)
 }
 use(u,i,p){
  const a=u.bag[i];if(!a||!u.hp||disabled(u))return false
  let item=items[a.id]
  if(!item.active){if(u.player)this.note('常驻属性，已生效');return false}
  if(item.id<=2){
   if(item.id===0)this.heal(u,260)
   if(item.id===1)u.mp=Math.min(u.mpMax,u.mp+180)
   if(item.id===2)this.place(u,u,'ward',0,90)
   u.bag[i]=null;return true
  }
  return cast(this,u,i,p,item)
 }
 rank(u,i){if(validRank(u,i)){u.points--;u.ranks[i]++;return true}return false}
 gain(u,n,gold=0){
  u.gold+=gold;u.xp+=n
  while(u.level<20&&u.xp>=expTo(u)){
   u.xp-=expTo(u);u.level++
   if(u.level<=15)u.points++
   this.restat(u);if(u.hp){this.heal(u,120);u.mp=Math.min(u.mpMax,u.mp+60)}
   this.emit('ring',u,u,'#ffe288',2.4)
   if(!u.player)for(let i of [3,0,1,2])if(this.rank(u,i))break
   if(u.player)this.note('升至 '+u.level+' 级'+(u.points?' · 点击 + 提升技能':''))
  }
  if(u.player&&gold)this.emit('text',u,u,'#ffdb65',1,.95,'+'+gold+' 金')
 }
 heal(u,h){
  if(!u.hp)return
  let amount=Math.min(h,u.max-u.hp);u.hp+=amount
  if(amount>30)this.emit('text',u,u,'#80ffaf',1,.84,'+'+Math.round(amount))
 }
 open(p,r=.6){
  let q=bounded(p)
  for(let h of rocks)if(d(q,h)<h.r+r)q=towards(h,d(q,h)<.001?pt(h.x+1,h.z):q,h.r+r+.01)
  return bounded(q)
 }
 locked(v){
  if(!v.building)return false
  const team=this.buildings.filter(b=>b.team===v.team&&b.hp)
  if(v.kind==='base')return team.filter(b=>b.kind==='barracks').length===3
  return team.some(b=>b.kind==='tower'&&b.lane===v.lane&&(v.kind==='barracks'||b.tier>v.tier))
 }
 visibleAt(v){
  return this.units.some(u=>!u.team&&u.hp&&u.kind!=='mine'&&visibleFrom(u,v,this.night))
 }
 sees(team,v){return team===v.team||team===2||v.visible[team]}
 vision(){
  for(let team=0;team<2;team++){
   let sources=this.units.filter(u=>u.hp&&u.team===team&&u.kind!=='mine')
   for(let v of this.units){
    if(v.team===team||v.building)continue
    let stealth=v.fx.veil||['ward','mine'].includes(v.kind)
    v.visible[team]=v.fx.mark?.src.team===team||sources.some(u=>visibleFrom(u,v,this.night,stealth))
   }
  }
  const sources=this.teams.map(team=>team.filter(v=>v.hp&&passive(v,'aura')).map(v=>({v,r:passiveRadius(v,'aura'),amount:passive(v,'aura')})))
  for(const team of sources)for(const {v,r} of team){
   const shared=this.teams[v.team].some(t=>t!==v&&t.hp&&d(v,t)<=r)
   if(shared&&!v.sharing&&this.t>0&&this.t>=(v.nextAura??0)){
    this.cue('aura',v,v,.41);v.nextAura=this.t+6
   }
   v.sharing=shared
  }
  for(const u of this.units)if(u.team!==2)u.aura=sources[u.team].reduce((n,s)=>d(u,s.v)<=s.r?Math.max(n,s.amount):n,0)
 }
 hurt(a,v,n,type='magic'){
  if(!v.hp||v.fx.fortified||!n||this.winner!==null||type==='magic'&&v.fx.immune||this.locked(v))return 0
  const src=a.owner||a,ally=a.team===v.team
  let armor=v.armor+(v.aura||0)-(v.fx.mark?10:0)
  if(type==='physical')n*=1-armor*.056/(1+.056*Math.abs(armor))
  if(type==='magic'&&v.kit)n*=.82
  if(v.building){
   if(a.kind==='siege')n*=3.1
   if(a.creep||a.kit)n*=1+clamp((this.t-240)/225,0,1.45)
  }
  if(v.fx.shield){let sub=Math.min(n,v.fx.shield.value);v.fx.shield.value-=sub;n-=sub;if(!v.fx.shield.value)delete v.fx.shield}
  n=Math.min(v.hp,n)
  if(n<=0)return 0
  v.hp-=n;v.hit=.12
  if(v.kit){
   if(!ally){this.interrupt(v);if(src.kit)v.hitters.set(src,this.t)}
   if(v.fx.reflect&&a.hp&&!a.building&&type!=='pure')this.hurt(v,a,n*v.fx.reflect.value,'pure')
  }
  if(v.team===2)v.focus=a
  if(src.kit&&!ally)src.damage+=n
  if(src.player||v.player)this.emit('text',v,v,v.player?'#ff9780':type==='magic'?'#8cdbff':'#fff2c9',1,.65,''+Math.round(n))
  if(!v.hp)this.die(src,v,ally)
  return n
 }
 die(a,v,ally){
  this.cancelAction(v);v.disjoint=(v.disjoint||0)+1
  if(v.kit){
   let k=v.kit.findIndex(s=>s.id==='revive')
   if(v.lifeToken||k>=0&&passive(v,'revive')&&!v.cd[k]){
    v.hp=v.max*(v.lifeToken?.65:passive(v,'revive')/100)
    if(v.lifeToken)v.lifeToken=false;else {v.cd[k]=cooldown(v.kit[k],v.ranks[k]);this.cue('revive',v)}
    v.fx={};buff(v,'immune',2);this.emit('ring',v,v,'#ffe179',4);return
   }
   if(v.player)this.queue=[]
   this.score[1-v.team]++
   let credit=a.kit?a:[...v.hitters].filter(([u,t])=>this.t-t<8).sort((x,y)=>y[1]-x[1])[0]?.[0]
   if(credit){
    this.gain(credit,380,240+Math.min(v.streak*45,430));credit.kills++;credit.streak++
    for(let [u,t] of v.hitters)if(u!==credit&&this.t-t<9){u.assists++;this.gain(u,200,105)}
   }
   this.note((v.team?'敌方':'我方')+' '+(v.name||v.num+' 号')+'被击败')
   v.streak=0;v.deaths++;v.dead=6+v.level*.82;v.order=null;v.focus=null;v.hitters.clear();v.fx={};v.history=[]
  }else if(v.building){
   if(v.kind==='base'){this.winner=1-v.team;return}
   if(v.kind==='barracks'&&!this.buildings.some(b=>b.hp&&b.team===v.team&&b.kind==='barracks'))
    this.note((v.team?'我方':'敌方')+'三路兵线升级，每波附带攻城车')
   else this.note((v.team?'敌方':'我方')+lanes[v.lane]+label(v)+'已被摧毁')
   this.teams[1-v.team].forEach(u=>this.gain(u,190,165))
  }else if(v.team===2){
   this.spawnCamps[v.camp]=this.t+(v.kind==='boss'?130:46)
   if(a.kit){
    this.gain(a,v.kind==='boss'?780:125,v.kind==='boss'?500:90)
    if(v.kind==='boss'){a.lifeToken=true;this.note((a.team?'敌方':'我方')+a.num+' 号获得一次原地复活')}
   }
  }else if(v.creep){
   if(a.kit){if(ally)a.denies++;else {a.last++;this.gain(a,0,v.kind==='siege'?88:46)}}
   for(let u of this.teams[1-v.team])if(u.hp&&d(u,v)<18)this.gain(u,ally?27:66)
  }
  this.emit('ring',v,v,v.team===1?'#ff836a':'#65d6ff',v.r*1.8)
 }
 revive(u){
  Object.assign(u,towards(bases[u.team],pt(0,0),4),{hp:u.max,mp:u.mpMax,dead:0,step:1,retreat:false,focus:null,order:null,recall:0})
  buff(u,'immune',2)
 }
 buyBack(){
  let u=this.me,price=180+u.level*40
  if(u.hp||u.buyback>0||u.gold<price)return
  u.gold-=price;u.buyback=75;this.revive(u)
 }
 cancelAction(u){
  u.windup=null
  u.channel=null
  u.approach=null
 }
 interrupt(u){
  if(u.recall>0&&u.player)this.note(u.destination?'传送被打断':'回城被打断')
  u.destination=null;u.recall=0
 }
 teleport(p){
  const u=this.me
  if(this.tp>0||!u.hp||disabled(u)||u.fx.root||u.fx.silence){this.note('暂时无法传送');return false}
  const b=this.nearest(p,6,v=>v.building&&v.team===u.team)
  if(!b){this.note('请点击己方建筑');return false}
  this.cancelAction(u);u.destination=b;u.recall=3;u.order=null;u.focus=null;this.queue=[]
  this.tp=this.freeFor(u)?0:48;this.emit('ring',b,b,'#72dbff',3)
  return true
 }
 fortify(){
  if(this.fortifyCD>0)return false
  for(let b of this.buildings)if(!b.team&&b.hp)buff(b,'fortified',5)
  this.note('己方建筑无敌 5 秒');this.fortifyCD=this.freeFor(this.me)?0:115;return true
 }
 steer(dir){
  const u=this.me
  if(!dir||!u.hp){
   if(u.order?.mode==='steer')u.order=null
   return
  }
  if(u.order?.mode!=='steer'||u.channel||u.approach){
   this.cancelAction(u);this.queue=[];u.recall=0;u.destination=null;u.focus=null
  }
  u.order={mode:'steer',dir}
 }
 strike(){
  const u=this.me
  if(!u.hp)return false
  const enemy=v=>v.team!==u.team&&this.sees(u.team,v)&&!this.locked(v)
  const target=this.nearest(u,u.range+1,v=>v.kit&&enemy(v))||
   this.nearest(u,Math.max(12,u.range+2),enemy)
  if(!target)return false
  this.command(target,target)
  return true
 }
 command(p,target,mode='move',append=false){
  const u=this.me
  if(!u.hp)return
  if(target&&target.team===0&&(!target.creep||target.hp>target.max*.5))target=null
  if(target&&this.locked(target)){this.note('请先摧毁本路外层防御塔和兵营');return}
  const instruction={p:this.open(p,u.r),mode,target}
  if(append&&(u.order||u.recall||u.channel||u.approach)&&u.order?.mode!=='hold'){
   if(this.queue.length>=12){this.note('指令队列已满');return}
   this.queue.push(instruction)
  }else{
   if(!u.windup||u.windup.target!==target)this.cancelAction(u)
   this.queue=[];u.order=instruction;u.focus=null;u.recall=0;u.destination=null
  }
  this.emit('marker',target||p,p,target?'#ff8464':'#91ffc1',1.05,.55)
 }
 back(){
  if(this.me.hp&&!disabled(this.me)){this.cancelAction(this.me);this.queue=[];this.me.destination=null;this.me.recall=3;this.me.order=null;this.me.focus=null}
 }
 hitTarget(u,v,damage,count,enhanced=false){
  if(!v.hp||this.winner!==null)return
  if(u.team===v.team&&v.hp>v.max*.5)return
  if(this.random()<passive(v,'evade')/100){this.cue('evade',v);this.emit('text',v,v,'#fff',1,.6,'闪避');return}
  if(enhanced&&v.team!==u.team)debuff(v,'stun',.8,u)
  let dealt=this.hurt(u,v,damage,'physical')
  if(dealt){
   this.cue(v.building?'stone':'impact',u,v,.78)
   if(count%3===0&&passive(u,'crit'))this.cue('crit',u,v)
  }
  if(!u.kit||v.team===u.team||structures(v)||!dealt)return
  const cleave=passive(u,'cleave'),bash=passive(u,'bash'),leech=passive(u,'leech')
  if(u.hp){
   if(leech&&u.hp<u.max)this.cue('leech',u,u,.56)
   this.heal(u,dealt*(u.vamp+leech/100+(u.fx.rage?.24:0)))
  }
  if(v.hp&&bash&&count%4===0){this.cue('bash',u,v);debuff(v,'stun',.8,u);this.hurt(u,v,bash)}
  if(cleave){
   const radius=passiveRadius(u,'cleave')
   let splash=0
   for(let t of this.units)if(t!==v&&spellEnemy(u,t)&&d(v,t)<radius)splash+=this.hurt(u,t,damage*cleave/100,'physical')
   if(splash>0)this.cue('cleave',u,v,.72)
  }
 }
 attack(u,v,dt){
  if(!v||!v.hp)return
  const delta=d(u,v)
  if(delta>u.range+v.r){this.walk(u,v,dt);return}
  u.angle=Math.atan2(v.x-u.x,v.z-u.z)
  if(u.wait>0||u.fx.disarm)return
  if(u.windup||u.channel||u.approach)return
  const rate=1+(u.as||0)+(u.fx.haste?.value||0)
  const period=u.period/rate
  const defaultPoint=u.kit?u.range>4?.23:.29:u.building?.15:.19
  const duration=Math.min(period*.8,(u.stats?.attackPoint??defaultPoint)/rate)
  u.windup={target:v,duration,left:duration,period}
  if(duration===0)this.finishAttack(u,0)
 }
 finishAttack(u,dt){
  const w=u.windup,v=w.target
  if(!u.hp||!v.hp||u.fx.disarm||u.fx.stun||u.fx.taunt&&u.fx.taunt.src!==v||
    !this.sees(u.team,v)||d(u,v)>u.range+v.r+1.1||v.team===u.team&&v.hp>v.max*.5){
   u.windup=null;return
  }
  u.angle=Math.atan2(v.x-u.x,v.z-u.z)
  w.left-=dt
  if(w.left>1e-7)return
  u.windup=null
  u.wait=Math.max(0,w.period-w.duration+w.left)
  u.swing=.25;delete u.fx.veil
  const enhanced=!!u.fx.focus
  let damage=u.atk+(u.fx.rage?.value||0)
  if(u.kit){
   if(++u.hits%3===0)damage*=1+passive(u,'crit')/100
   if(enhanced){damage+=u.fx.focus.value;delete u.fx.focus}
   if(v.kit&&u.team!==v.team)for(let t of this.units)if((t.creep||t.kind==='tower')&&t.team===v.team&&d(t,u)<t.range+3){t.focus=u;t.aggro=2}
  }
  let color=u.team===0?'#6deaff':u.team===1?'#ff855a':'#ffcc72'
  this.cue(u.building?'tower':u.range>4?'ranged':'melee',u)
  if(u.range>4)this.missiles.push({u,...pos(u),target:v,enhanced,disjoint:v.disjoint||0,speed:u.stats?.projectileSpeed??(u.building?23:21),color,r:u.building?.4:.22,count:u.hits,damage})
  else {this.hitTarget(u,v,damage,u.hits,enhanced);this.emit('slash',u,v,color,1.5,.17)}
 }
 moveMissiles(dt){
  this.missiles=this.missiles.filter(m=>{
   let a=pos(m),step=m.speed*dt
   if(m.target){
    if(m.target.hp<=0||m.disjoint!==(m.target.disjoint||0))return false
    if(d(m,m.target)<=step+.45){this.hitTarget(m.u,m.target,m.damage,m.count,m.enhanced);return false}
    Object.assign(m,towards(m,m.target,step));return true
   }
   m.x+=m.dir.x*step;m.z+=m.dir.z*step;m.remain-=step
   for(let v of this.units){
    if(!spellEnemy(m.u,v)||m.hit.has(v)||d(m,v)>v.r+m.r+step||d(closest(v,a,m),v)>v.r+m.r)continue
    m.hit.add(v);m.impact(v);if(!m.pierce)return false
   }
   return m.remain>0
  })
 }
 walk(u,p,dt){
  if(fort(u)||u.fx.root||d(u,p)<.05)return
  let target=p
  for(let h of rocks){
   const dist=d(u,h),r=h.r+u.r+.12
   if(dist>r+4||d(closest(h,u,p),h)>=r-.1)continue
   let a=Math.atan2(u.z-h.z,u.x-h.x),side=Math.sin(Math.atan2(p.z-h.z,p.x-h.x)-a)
   if(u.bypass!==h){u.bypass=h;u.side=side>=0?1:-1}
   a+=u.side*(Math.acos(Math.min(1,r/dist))+.46)
   target=pt(h.x+(r+.5)*Math.cos(a),h.z+(r+.5)*Math.sin(a));break
  }
  if(target===p)u.bypass=null
  let step=u.speed*dt*(u.fx.slow?.52:1)*(1+(u.fx.speed?.value||0)+(u.fx.veil?.3:0))
  let b=this.open(towards(u,target,Math.min(step,d(u,target))),u.r)
  u.angle=Math.atan2(b.x-u.x,b.z-u.z);u.walking=true;Object.assign(u,b)
 }
 laneMove(u,dt){
  let path=routes[u.team][u.lane]
  while(u.step<path.length-1){
   let p=path[u.step],prev=path[u.step-1]
   if(d(p,u)>3.7&&(p.x-u.x)*(p.x-prev.x)+(p.z-u.z)*(p.z-prev.z)>0)break
   u.step++
  }
  this.walk(u,path[u.step],dt)
 }
 player(u,dt){
  if(u.recall>0){
   let b=u.destination
   if(b&&(!b.hp||u.fx.root||u.fx.silence)){this.interrupt(u);return}
   if((u.recall-=dt)<=0){
    let destination=b?this.open(towards(b,b.kind==='base'?bases[1-u.team]:bases[u.team],b.r+1.4),u.r):towards(bases[u.team],bases[1-u.team],4)
    Object.assign(u,destination);u.recall=0;u.destination=null;this.emit('ring',u,u,'#58afff',3)
   }
   return
  }
  if(!u.order&&u.player&&this.queue.length)u.order=this.queue.shift()
  let o=u.order
  if(o?.target&&(!o.target.hp||!this.sees(0,o.target)||o.target.team===0&&o.target.hp>o.target.max*.5))u.order=o=null
  if(o?.target){this.attack(u,o.target,dt);return}
  if(o?.mode==='hold')return
  if(o?.mode==='steer'){this.walk(u,pt(u.x+o.dir.x*5,u.z+o.dir.z*5),dt);return}
  if(o?.mode==='move'){if(d(u,o.p)<.32)u.order=null;else this.walk(u,o.p,dt);return}
  let v=this.nearest(u,o?Math.max(8,u.range):u.range+.45,v=>v.team===1&&v.visible[0]&&!this.locked(v))
  if(v)this.attack(u,v,dt)
  else if(o){if(d(u,o.p)<.45)u.order=null;else this.walk(u,o.p,dt)}
 }
 bot(u,dt){
  const home=bases[u.team],life=u.hp/u.max
  if(life<.22)u.retreat=true
  if(life>.89)u.retreat=false
  if(u.retreat){
   if(d(home,u)>6){if(u.hit>0||u.flee>0){u.flee=u.hit>0?1.6:u.flee-dt;this.walk(u,home,dt)}else{if(!u.recall)u.recall=3;this.player(u,dt)}}
   else u.step=1
   return
  }
  if(u.reeval<=0){
   let level=u.team===1?this.opts.difficulty:1
   u.reeval=.72-.19*level+this.random()*.23
   const enemy=v=>v.team===1-u.team&&this.sees(u.team,v)&&!this.locked(v)
   let objective=this.nearest(u,10,v=>v.building&&enemy(v))
   const siege=objective&&(objective.hp<objective.max*.3||this.nearest(objective,10,v=>v.team===u.team&&v.creep))
   u.focus=(siege&&objective)||this.nearest(u,10,v=>v.kit&&enemy(v))||this.nearest(u,11,enemy)
   let f=u.focus
   if(f&&!f.building&&this.random()<.5+level*.23){
    for(let i of [3,0,1,2]){
     let s=skillAt(u,i)
     if(!available(u,i)||s.aim==='passive'||(s.aim==='self'&&s.radius&&d(u,f)>s.radius+.5&&s.id!=='heal')||(s.id==='heal'||s.id==='guard')&&life>.82||s.id==='execute'&&f.hp>f.max*.38||i===3&&!f.kit)continue
     if(cast(this,u,i,f))break
    }
   }
   for(let k of [0,1])if(u.bag[k]?.id===k&&(k?u.mp/u.mpMax:life)<.52)this.use(u,k,u)
   for(let id of [3,4,5,8,9,10,12,11]){
    if(u.bag.some(a=>a&&(a.id===id||items[a.id].recipe.includes(id))))continue
    this.buy(u,id);break
   }
  }
  if(u.channel)return
  if(u.focus?.hp&&this.sees(u.team,u.focus)&&d(u,u.focus)<14)this.attack(u,u.focus,dt)
  else this.laneMove(u,dt)
 }
 think(u,dt){
  if(u.recall&&disabled(u))this.interrupt(u)
  if(u.windup){this.finishAttack(u,dt);return}
  if(u.channel){
   const ch=u.channel
   if(disabled(u)||u.fx.silence||ch.broken?.()){
    u.channel=null
    if(u.player)this.note(ch.name+'已中断')
   }else{
    ch.left-=dt
    ch.tick?.(ch.duration-Math.max(0,ch.left))
    if(ch.left<=1e-7){u.channel=null;ch.release?.()}
    return
   }
  }
  if(u.approach){
   const {i,target}=u.approach,s=skillAt(u,i)
   if(!target.hp||!this.sees(u.team,target)||disabled(u)||u.fx.silence||target.fx.immune){
    u.approach=null
    if(u.player)this.note('目标失效，停止追击')
   }else{
    if(d(u,target)>s.range+target.r)this.walk(u,target,dt)
    else {u.approach=null;cast(this,u,i,target)}
    return
   }
  }
  if(u.fx.stun)return
  if(u.fx.taunt?.src.hp){this.attack(u,u.fx.taunt.src,dt);return}
  if(u.kit){
   if(u.auto)this.bot(u,dt);else this.player(u,dt)
   return
  }
  if(u.team===2){
   if(d(u.home,u)>11||!u.focus?.hp||d(u,u.focus)>11)u.focus=null
   if(u.focus)this.attack(u,u.focus,dt)
   else if(d(u,u.home)>1.9)this.walk(u,u.home,dt)
   else u.hp=Math.min(u.max,u.hp+dt*32)
   return
  }
  if(u.kind==='ward'||u.kind==='barracks')return
  if(u.kind==='mine'){
   const area=u.area??3.4
   if(this.nearest(u,Math.min(area,2.6),v=>spellEnemy(u,v))){
    for(let v of this.units)if(spellEnemy(u,v)&&d(u,v)<=area+v.r)this.hurt(u,v,u.atk)
    this.cue('thunder',u);this.emit('ring',u,u,'#ff713d',area);u.hp=0
   }
   return
  }
  let range=fort(u)?u.range+.3:Math.max(u.range,8.5)
  if(!u.focus?.hp||d(u,u.focus)>range+(fort(u)?0:1)||!this.sees(u.team,u.focus)||u.aggro<=0||this.locked(u.focus)){
   u.focus=this.nearest(u,range,v=>v.team===1-u.team&&this.sees(u.team,v)&&!this.locked(v))
   u.aggro=.65
  }
  if(u.focus)this.attack(u,u.focus,dt)
  else if(u.creep)this.laneMove(u,dt)
  else if(!fort(u)&&u.owner&&d(u,u.owner)>3)this.walk(u,u.owner,dt)
 }
 step(dt){
  if(this.winner!==null)return
  this.tp=Math.max(0,this.tp-dt);this.fortifyCD=Math.max(0,this.fortifyCD-dt)
  let old=this.t;this.t+=dt
  const tenth=Math.floor(old*5)!==Math.floor(this.t*5),second=Math.floor(old)!==Math.floor(this.t)
  if(this.t>=this.wave*19)this.spawn()
  if(second){this.night=Math.floor(this.t/95)%2===1;this.jungle()}
  if(tenth)this.vision()
  this.jobs=this.jobs.filter(job=>{if((job.t-=dt)>0)return true;job.fn();return false})
  this.moveMissiles(dt)
  for(let u of this.units){
   if(u.life!=null&&(u.life-=dt)<=0)u.hp=0
   u.walking=false;u.swing=Math.max(0,u.swing-dt);u.wait-=dt;u.aggro=(u.aggro||0)-dt;u.hit=Math.max(0,(u.hit||0)-dt)
   for(let k in u.fx)if((u.fx[k].time-=dt)<=0)delete u.fx[k]
   if(u.kit){
    u.buyback=Math.max(0,u.buyback-dt);u.reeval-=dt
    for(let i=0;i<4;i++)recover(u,i,dt,this.freeFor(u))
    for(let i of u.bag)if(i)i.cd=Math.max(0,i.cd-dt)
    if(second)u.gold+=4+(u.team?this.opts.difficulty-1:0)
    if(!u.hp){if((u.dead-=dt)<=0)this.revive(u);continue}
    if(tenth){
     u.history.push({...pos(u),hp:u.hp});if(u.history.length>16)u.history.shift()
     for(let rune of this.runes)if(this.t>=rune.ready&&d(u,rune)<2){
      if(rune.type===0)buff(u,'speed',18,.52)
      if(rune.type===1){this.heal(u,420);u.mp=u.mpMax}
      if(rune.type===2)this.gain(u,210,200)
      if(rune.type===3)buff(u,'rage',24,67)
      rune.ready=this.t+53;this.note((u.team?'敌方':'我方')+u.num+' 号拾取'+['加速','恢复','财富','强攻'][rune.type]+'符文')
     }
    }
    let fountain=d(u,bases[u.team])<8
    const regen=passive(u,'regen')
    if(regen&&u.hp<u.max&&!fountain){
     if(!u.recovering&&this.t>=(u.nextRegen??0)){this.cue('regen',u,u,.35);u.nextRegen=this.t+8}
     u.recovering=true
    }else u.recovering=false
    u.hp=Math.min(u.max,u.hp+dt*(fountain?u.max*.2:u.regen+regen))
    u.mp=Math.min(u.mpMax,u.mp+dt*(fountain?u.mpMax*.2:u.manaRegen))
    if(this.freeFor(u))u.mp=u.mpMax
   }
   if(!u.hp||this.practice&&u.auto)continue
   this.think(u,dt)
   if(!mobile(u))continue
   for(let v of this.units){
    if(u===v||!v.hp||Math.abs(u.x-v.x)>5||v.kind==='ward'||v.kind==='mine')continue
    const r=(u.r+v.r)*.93,delta=d(u,v)
    if(delta>=r)continue
    if(delta<.001)u.x+=.05
    else Object.assign(u,this.open(towards(v,u,delta+(r-delta)*(fort(v)?.82:.34)),u.r))
   }
  }
  if(tenth)this.units=this.units.filter(v=>v.hp||v.kit||v.building)
 }
}
