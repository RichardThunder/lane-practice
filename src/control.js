import {pt,distance} from './data.js'

export const companion=(g,u)=>!!u?.hp&&u.owner===g.me&&(u.kind==='clone'||u.kind==='summon')

// Selection holds concrete units. Reinforcements won't inherit a previous group's orders.
export class Control{
 constructor(g){
  this.g=g
  this.selected=[g.me]
 }
 pets(){return this.g.units.filter(u=>companion(this.g,u))}
 refresh(){
  const live=this.selected.filter(u=>u===this.g.me?u.hp:companion(this.g,u))
  if(!live.length)live.push(this.g.me.hp?this.g.me:this.pets()[0]||this.g.me)
  this.selected=live
  return live
 }
 pick(which,add=false){
  const {g}=this,others=this.pets(),roster=[g.me,...others].filter(u=>u.hp)
  let next=[]
  if(which==='main')next=[g.me]
  else if(which==='all')next=roster
  else if(which==='pets')next=others
  else if(which==='next'&&others.length)next=[others[(others.indexOf(this.selected[0])+1)%others.length]]
  else if(Array.isArray(which))next=which
  else next=[which]
  next=next.filter(u=>roster.includes(u))
  if(!next.length)return false
  if(add){
   const union=new Set(this.selected)
   for(const u of next){if(union.has(u)&&next.length===1)union.delete(u);else union.add(u)}
   next=[...union]
  }
  if(!next.length)return false
  this.release()
  this.selected=roster.filter(u=>next.includes(u))
  return true
 }
 release(){
  for(const u of this.selected)if(u.order?.mode==='steer')u.order=null
 }
 rally(){
  const list=this.pets()
  for(const u of list){
   this.g.cancelAction(u);u.manual=false;u.order=null;u.focus=null;u.pending=[]
   u.returning=!!this.g.me.hp
  }
  this.pick('main')
 }
 steer(dir){
  if(!dir){this.release();return}
  for(const u of this.refresh()){
   if(!u.hp)continue
   if(u.order?.mode!=='steer'||u.channel||u.approach){
    this.g.cancelAction(u);this.queue(u).length=0
    u.recall=0;u.destination=null;u.focus=null
   }
   if(u!==this.g.me){u.manual=true;u.returning=false}
   u.order={mode:'steer',dir}
  }
 }
 queue(u){return u===this.g.me?this.g.queue:(u.pending??=[])}
 issue(p,target,mode,append){
  const g=this.g,units=this.refresh().filter(u=>u.hp)
  if(!units.length)return false
  if(target&&target.team===0&&(!target.creep||target.hp>target.max*.5))target=null
  if(target&&(!target.hp||!g.sees(0,target)))return false
  if(target&&g.locked(target)){g.note('请先摧毁本路外层防御塔和兵营');return false}
  const queued=u=>append&&(u.order||u.recall||u.channel||u.approach)&&u.order?.mode!=='hold'
  if(units.some(u=>queued(u)&&this.queue(u).length>=12)){g.note('指令队列已满');return false}
  const slots=formation(units,p)
  for(const [i,u] of units.entries()){
   if(u!==g.me){u.manual=true;u.returning=false}
   const instruction={p:g.open(target||slots[i],u.r),mode,target}
   const queue=this.queue(u)
   if(queued(u))queue.push(instruction)
   else{
    if(!u.windup||u.windup.target!==target)g.cancelAction(u)
    queue.length=0;u.order=instruction;u.focus=null;u.recall=0;u.destination=null
   }
  }
  g.emit('marker',target||p,p,target?'#ff8464':'#91ffc1',1.05,.55)
  return true
 }
 strike(){
  const g=this.g,units=this.refresh()
  const enemy=v=>v.team!==0&&g.sees(0,v)&&!g.locked(v)
  for(const u of units){
   if(!u.hp)continue
   const target=g.nearest(u,u.range+1,v=>v.kit&&enemy(v))||g.nearest(u,Math.max(12,u.range+2),enemy)
   if(target)return this.issue(target,target,'move',false)
  }
  return false
 }
}

// Compact rows perpendicular to travel. A single destination would jam every unit at one point.
export function formation(units,p){
 const n=units.length
 if(n<2)return [p]
 const cx=units.reduce((a,u)=>a+u.x,0)/n,cz=units.reduce((a,u)=>a+u.z,0)/n
 const d=distance({x:cx,z:cz},p)
 const dx=d?(p.x-cx)/d:0,dz=d?(p.z-cz)/d:1
 const cols=Math.ceil(Math.sqrt(n*1.8)),rows=Math.ceil(n/cols)
 const spacing=2*Math.max(...units.map(u=>u.r))+.32
 const result=[]
 for(let i=0;i<n;i++){
  const row=Math.floor(i/cols),size=Math.min(cols,n-row*cols)
  const across=(i%cols-(size-1)/2)*spacing,forward=((rows-1)/2-row)*spacing
  result.push(pt(p.x+across*dz+forward*dx,p.z-across*dx+forward*dz))
 }
 return result
}

export function updateSquad(g){
 const panel=document.getElementById('squad'),other=g.control.pets(),selected=g.control.selected
 panel.hidden=!other.length
 document.getElementById('hud').classList.toggle('withSquad',!!other.length)
 if(!other.length)return
 const main=selected.includes(g.me),pets=selected.filter(u=>u!==g.me),first=pets[0]
 const number=first?other.indexOf(first)+1:0
 const remaining=first?Math.ceil(first.life):0
 const title=!pets.length?'本体':main?(pets.length===other.length?'全队 ':'编队 ')+selected.length:pets.length===1?(first.kind==='clone'?'镜像':'召唤物')+' '+number:'召唤单位 '+pets.length
 panel.querySelector('b').textContent=title
 panel.querySelector('small').textContent=first?(pets.length===1?Math.ceil(first.hp)+' 生命 · '+remaining+' 秒':pets.length+' 个随从'):other.length+' 个随从'
 const active=main?(pets.length?(pets.length===other.length?'all':'custom'):'main'):pets.length>1?'pets':'next'
 for(const btn of panel.querySelectorAll('button')){
  btn.setAttribute('aria-pressed',String(btn.dataset.do==='select-'+active))
  btn.disabled=btn.dataset.do==='select-main'&&!g.me.hp
 }
 panel.dataset.group=active
 panel.dataset.count=selected.length
 panel.dataset.unit=String(selected[0].id)
 panel.dataset.order=selected[0].order?.mode??(selected[0].manual?'idle':'auto')
 panel.dataset.queued=g.control.queue(selected[0]).length
}

// Keep a left click available for moving while a drag selects only units owned by this player.
export function dragSelection(scene,game,view,field,canSelect,onSelect){
 const box=document.getElementById('dragBox')
 let from=null
 function clear(){from=null;box.hidden=true}
 function bounds(e){
  return {left:Math.min(from.x,e.clientX),top:Math.min(from.y,e.clientY),
   width:Math.abs(from.x-e.clientX),height:Math.abs(from.y-e.clientY)}
 }
 scene.addEventListener('pointerdown',e=>{
  if(e.button!==0||!canSelect()||!game().control.pets().length){clear();field(e);return}
  from={x:e.clientX,y:e.clientY,id:e.pointerId}
  scene.setPointerCapture(e.pointerId)
 })
 scene.addEventListener('pointermove',e=>{
  if(from?.id!==e.pointerId)return
  const rect=bounds(e)
  if(Math.max(rect.width,rect.height)<6&&box.hidden)return
  box.hidden=false
  for(const [k,v] of Object.entries(rect))box.style[k]=v+'px'
 })
 scene.addEventListener('pointerup',e=>{
  if(from?.id!==e.pointerId)return
  const g=game(),rect=bounds(e),click=box.hidden
  clear()
  if(!canSelect())return
  if(click){field(e);return}
  const units=[g.me,...g.control.pets()].filter(u=>{
   const [x,y]=view.screen(u,.85)
   return x>=rect.left&&y>=rect.top&&x<=rect.left+rect.width&&y<=rect.top+rect.height
  })
  if(units.length&&g.control.pick(units,e.shiftKey))onSelect()
 })
 for(const event of ['pointercancel','lostpointercapture'])scene.addEventListener(event,clear)
 window.addEventListener('blur',clear)
 window.addEventListener('resize',clear)
 return clear
}
