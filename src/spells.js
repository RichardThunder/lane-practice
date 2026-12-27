import {distance as dist,pos,pt,towards,bounded,closest,icons,lookup,clamp} from './data.js'
export const power=(s,level)=>s.levels?.[level-1]?.power??Math.round(s.power*(1+.22*(level-1)))
export const cost=(s,level)=>s.levels?.[level-1]?.mp??Math.round(s.mp*(1+.08*(level-1)))
export const cooldown=(s,level)=>s.levels?.[level-1]?.cd??s.cd*(1-.055*(level-1))
export function skillAt(u,i){
 const s=u.kit[i],settings=s?.levels?.[u.ranks[i]-1]
 return settings?{...s,castPoint:settings.castPoint??s.castPoint,hpCost:settings.hpCost??s.hpCost,range:settings.range??s.range,radius:settings.radius??s.radius}:s
}
export const passiveRadius=(u,id)=>skillAt(u,u.kit.findIndex(s=>s.id===id))?.radius||0
export function available(u,i){
 const capacity=u.kit[i].charges||1
 return capacity>1?capacity-u.spent[i]:Number(!u.cd[i])
}
export function recover(u,i,dt,free){
 if(free){u.cd[i]=u.spent[i]=0;return}
 if(!u.cd[i])return
 u.cd[i]-=dt
 while(u.cd[i]<=1e-8){
  if(u.spent[i]>0)u.spent[i]--
  if(u.spent[i]===0){u.cd[i]=0;return}
  u.cd[i]+=cooldown(u.kit[i],u.ranks[i])
 }
}
export const passive=(u,id)=>{
 const i=u.kit?.findIndex(s=>s.id===id)??-1
 return i<0||!u.ranks[i]?0:power(u.kit[i],u.ranks[i])
}
export const has=(u,e)=>!!u.fx[e]
export function buff(u,id,time,value=1,src=null){
 u.fx[id]={time,value,src}
}
export function debuff(u,id,time,src){
 if(!u.fx.immune&&!u.building)buff(u,id,u.kind==='boss'?time*.28:time,1,src)
}
export const disabled=u=>has(u,'stun')||has(u,'taunt')
export const structures=u=>u.building||u.kind==='ward'||u.kind==='mine'
export const spellEnemy=(u,v)=>v.team!==u.team&&v.hp>0&&!structures(v)
const blockedByRoot=['jump','blink','swap','rush','restore']
export function cast(g,u,i,p,gear=null,releasing=false){
 const s=gear?lookup(gear.active):skillAt(u,i), r=gear?1:u.ranks[i], id=s.id
 const error=m=>{if(u===g.me)g.note(m);return false}
 if(!u.hp||disabled(u))return false
 if(!r)return error('技能尚未学习')
 if(s.aim==='passive')return error('被动技能，无需释放')
 if(has(u,'silence')&&!gear)return error('沉默中')
 if(has(u,'root')&&blockedByRoot.includes(id))return error('定身中，无法位移')
 if((gear?u.bag[i].cd>0:!available(u,i))&&!g.freeFor(u))return error('冷却中')
 if(u.mp<cost(s,r)&&!gear&&!g.freeFor(u))return error('法力不足')
 if(!gear&&!g.freeFor(u)&&u.hp<=(s.hpCost||0))return error('生命不足，无法施放')
 const aim=pos(p||u)
 let target
 if(s.aim==='unit'){
  // Clicking a specific unit must never silently retarget a nearer neighbor.
  target=p?.kind?p:g.nearest(aim,3.3,v=>spellEnemy(u,v)&&g.sees(u.team,v))
  if(!target||!spellEnemy(u,target)||!g.sees(u.team,target))return error('请指向可见的敌方单位')
  if(target.fx.immune)return error('目标处于法术免疫状态')
  if(['swap','pull'].includes(id)&&target.kind==='boss')return error('大型野怪不可移动')
  if(dist(u,target)>s.range+target.r){
   if(releasing||!u.player||u.auto||gear||u.fx.root)return error('目标超出施法距离')
   g.cancelAction(u);u.approach={i,target};u.recall=0;u.destination=null;u.order=null;g.queue=[]
   return true
  }
 }
 let a=pos(u),b=bounded(towards(a,aim,s.aim==='line'?s.range:Math.min(s.range,dist(a,aim))))
 if(s.aim==='line'&&dist(a,aim)<.1)b=pt(a.x+Math.sin(u.angle)*s.range,a.z+Math.cos(u.angle)*s.range)
 if(s.aim!=='self')u.angle=Math.atan2(b.x-a.x,b.z-a.z)
 if(!gear&&!releasing&&s.castPoint>0){
  g.cancelAction(u);u.recall=0;u.destination=null
  u.channel={preparing:true,name:s.name+' · 准备',color:icons[s.icon],duration:s.castPoint,left:s.castPoint,end:target||aim,
   broken:()=>u.kit[i]?.id!==id||!!(target&&(!target.hp||target.fx.immune||!g.sees(u.team,target))),
   release:()=>cast(g,u,i,target||aim,null,true)}
  return true
 }
 if(!g.freeFor(u)){
  if(gear)u.bag[i].cd=s.cd*1.35
  else {
   if(s.charges>1)u.spent[i]++
   if(!u.cd[i])u.cd[i]=cooldown(s,r)
   u.mp-=cost(s,r);u.hp-=s.hpCost||0
  }
 }
 g.cancelAction(u)
 delete u.fx.veil
 u.recall=0;u.destination=null;u.swing=.24
 const color=icons[s.icon], n=power(s,r), dmg=n*(1+u.ap), radius=s.radius
 const around=(center,fn,ally=false,rad=radius)=>{
  for(const v of [...g.units]){
   if((ally?v.team===u.team&&v.hp>0&&!structures(v):spellEnemy(u,v))&&dist(v,center)<=rad+v.r)fn(v)
  }
 }
 const ring=(p,r=radius||2,t=.44,c=color)=>g.emit('ring',p,p,c,r,t)
 const line=(p,q,width=.2)=>g.emit('bolt',p,q,color,width,.27)
 const tag=(v,key,t)=>debuff(v,key,t,u)
 const warp=(v,q)=>{Object.assign(v,g.open(q,v.r));if(v===u){v.order=null;v.focus=null}ring(v,1.5)}
 const hit=(v,d=dmg,type='magic')=>g.hurt(u,v,d,type)
 g.cue(id,u)
 if(s.aim==='self')ring(a)
 if(target)line(a,target)
 switch(id){
 case 'pierce':case 'split':case 'pull':{
  const theta=u.angle
  for(let k=id==='split'?-2:0;k<=(id==='split'?2:0);k++){
   const angle=theta+k*.225
   g.missiles.push({u,...a,dir:pt(Math.sin(angle),Math.cos(angle)),remain:s.range,speed:27,r:radius,color,hit:new Set(),pierce:id==='pierce',
    impact(v){if(id==='pull'&&!v.fx.immune&&v.kind!=='boss'){line(u,v);warp(v,towards(u,v,1.9));tag(v,'stun',.8)}hit(v)}})
  }
  break
 }
 case 'spin':around(a,v=>{hit(v,dmg,'physical');tag(v,'slow',2)});g.emit('slash',u,u,color,radius,.42);break
 case 'guard':buff(u,'shield',5,dmg);buff(u,'speed',5,.24);break
 case 'storm':
  g.emit('warn',b,b,color,radius,.65)
  g.later(.65,()=>{g.cue('thunder',u,b);ring(b);g.emit('thunder',b,b,color,1,.32);around(b,v=>{tag(v,'stun',1.5);hit(v)})})
  break
 case 'beam':
  u.channel={name:s.name,color,duration:.44,left:.44,end:b,release(){
   g.cue('discharge',u);line(a,b,1)
   for(let v of g.units)if(spellEnemy(u,v)&&dist(v,closest(v,a,b))<radius+v.r)hit(v)
  }}
  break
 case 'ice':case 'silence':case 'disarm':case 'vortex':
  ring(b);around(b,v=>{
   if(id==='vortex'&&!v.fx.immune&&v.kind!=='boss')warp(v,towards(b,v,1))
   tag(v,({ice:'slow',vortex:'root'})[id]||id,id==='vortex'?1.5:3);hit(v)
  });break
 case 'jump':case 'blink':case 'rush':
  line(a,b,.52);ring(a,1.7);warp(u,b)
  if(id==='blink')u.disjoint=(u.disjoint||0)+1
  if(id==='jump'){ring(b);around(b,v=>{tag(v,'stun',1);hit(v)})}
  if(id==='rush')for(let v of g.units)if(spellEnemy(u,v)&&dist(v,closest(v,a,b))<radius+v.r)hit(v)
  break
 case 'heal':around(u,v=>g.heal(v,dmg),true);break
 case 'haste':buff(u,'speed',6,n/100);buff(u,'haste',6,n/100);break
 case 'chain':{
  let at=target,seen=new Set()
  for(let j=0;j<5&&at;j++){
   seen.add(at);hit(at);let prev=at
   at=g.nearest(prev,radius,v=>spellEnemy(u,v)&&!seen.has(v))
   if(at)line(prev,at)
  }break
 }
 case 'burn':case 'healzone':
  g.emit('field',b,b,color,radius,5)
  for(let j=0;j<5;j++)g.later(.05+j,()=>{ring(b);around(b,v=>id==='burn'?hit(v):g.heal(v,dmg),id==='healzone')})
  break
 case 'drain':{
  let ticks=0
  u.channel={name:s.name,color,duration:2,left:2,end:target,
   broken:()=>!target.hp||target.fx.immune||dist(u,target)>s.range*1.3||!g.sees(u.team,target),
   tick(elapsed){
    while(ticks<4&&elapsed+1e-7>=(ticks+1)*.5){ticks++;g.heal(u,hit(target,dmg/4))}
   }}
  break
 }
 case 'root':case 'stun':tag(target,id,id==='root'?2.5:1.6);hit(target);break
 case 'veil':buff(u,'veil',6);break
 case 'execute':hit(target,dmg+.28*(target.max-target.hp),'pure');if(!target.hp)u.cd[i]=u.spent[i]=0;break
 case 'taunt':case 'knock':case 'nova':
  around(u,v=>{
   if(id==='knock'){if(!v.fx.immune&&v.kind!=='boss')warp(v,towards(a,v,dist(a,v)+6))}
   else tag(v,id==='nova'?'stun':'taunt',id==='nova'?1.4:2)
   hit(v)
  });break
 case 'purge':case 'immune':
  for(let e of ['slow','root','disarm','poison','mark'])delete u.fx[e]
  if(id==='immune')buff(u,'immune',4)
  else g.heal(u,dmg)
  break
 case 'poison':
  tag(target,'poison',5);tag(target,'slow',5)
  for(let k=0;k<5;k++)g.later(k+.05,()=>{if(target.fx.poison?.src===u)hit(target)})
  break
 case 'swap':warp(u,target);warp(target,a);hit(target);break
 case 'mana':{let amount=Math.min(target.mp,dmg);target.mp-=amount;hit(target,amount);break}
 case 'ward':case 'mine':case 'totem':g.place(u,b,id,n).area=radius;ring(b,1.6);break
 case 'summon':case 'clone':
  for(let k=0;k<(id==='clone'?1:2);k++)g.add(id,u.team,g.open(pt(u.x+(k?2:-2),u.z),.7),{owner:u,life:k||id==='summon'?25:16,max:n,atk:id==='clone'?u.atk*.65:48,range:id==='clone'?u.range:1.8,speed:6})
  break
 case 'reflect':buff(u,'reflect',5,n/100);break
 case 'reckless':u.hp=Math.max(1,u.hp*.88);buff(u,'rage',6,n);break
 case 'restore':{let h=u.history[0];if(h){warp(u,h);u.hp=clamp(h.hp,1,u.max)}break}
 case 'focus':buff(u,'focus',6,dmg);break
 case 'mark':tag(target,'mark',6);hit(target,dmg,'physical');break
 default:throw Error('Unknown ability '+id)
 }
 return true
}
