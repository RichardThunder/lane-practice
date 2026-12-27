import {pt,distance,clamp} from './data.js'
import {spellEnemy,skillAt} from './spells.js'

export const usingTouch=navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches||/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)
export const touchGuide='<p><b class="title">推进兵线</b>　带领小兵拆掉同一路的三座塔、兵营和敌方核心。你在蓝方，出生点在左下。</p><p><b class="title">移动与攻击</b>　左摇杆控制走位，松手停止移动。双剑键锁定附近敌人，射程内优先攻击敌方训练单位。点地面或单位也能移动、追击和反补。按停键打断当前操作。</p><p><b class="title">施法</b>　拖动技能调整方向和距离，松手释放。拖回原位或移到取消区放弃。轻点技能后也可点战场选目标。自身技能轻点即放。点击加号升级。长按技能查看说明。</p><p><b class="title">召唤单位</b>　施放「召集」或「镜像」后，点选单位或用上方按钮轮换、全选、召回。摇杆和普攻控制选中组，施法与物品始终由本体使用。</p><p><b class="title">战场</b>　双指缩放，拖动小地图查看远处，点击准星恢复跟随。选传送后点小地图上的己方建筑。加固使己方建筑暂时无敌。点击金币购买物品，点背包使用。暂停菜单可修改技能、对战阵容和难度。</p>'

const $=id=>document.getElementById(id)
const coords=e=>pt(e.clientX,e.clientY)
// Some mobile browsers still zoom on the second tap despite touch-action.
// Keep native editing, scrolling and multi-touch separate from fast single-finger taps.
function preventTapZoom(){
 const editable='input,select,textarea,label,[contenteditable]'
 const listen=(type,handler,passive=true)=>document.addEventListener(type,handler,{capture:true,passive})
 let start=null,last=null
 function reset(){start=last=null}
 listen('touchstart',e=>{
  if(e.touches.length!==1||e.target.closest(editable))return reset()
  start=coords(e.touches[0])
 })
 listen('touchmove',e=>{
  if(start&&distance(start,coords(e.touches[0]))>10)reset()
 })
 listen('touchcancel',reset)
 listen('touchend',e=>{
  if(!start||e.touches.length||e.changedTouches.length!==1)return reset()
  const p=coords(e.changedTouches[0])
  if(distance(start,p)>10)return reset()
  start=null
  const previous=last
  last={p,time:e.timeStamp}
  if(!previous||e.timeStamp-previous.time>350||distance(previous.p,p)>32||!e.cancelable||e.defaultPrevented)return
  e.preventDefault()
  // Cancelling touchend also suppresses the native click. Only replay click-based
  // actions. The battlefield, stick, attacks and abilities already use pointer events.
  const button=e.target.closest('[data-do]')
  if(button?.isConnected&&!button.classList.contains('skill'))button.click()
 },false)
 listen('dblclick',e=>{if(!e.target.closest(editable))e.preventDefault()},false)
}
export function installTouch({view,game,enable,field,action,notice,blocked,start,setAim,getAim,fire}){
 preventTapZoom()
 const stick=$('stick'),knob=stick.firstElementChild,abort=$('abort'),fingers=new Map()
 let move=null,spell=null,pinch=null,mini=null
 function release(){
  game().steer(null);move=null
  knob.style.transform='';stick.classList.remove('pressed')
 }
 function clearSpell(){
  clearTimeout(spell?.timer);spell=null
  abort.classList.remove('danger')
 }
 function reset(){
  release();clearSpell();fingers.clear();pinch=null;mini=null
  setAim(-1)
 }
 function steer(e){
  const b=stick.getBoundingClientRect(),r=b.width*.34
  const x=e.clientX-b.x-b.width/2,y=e.clientY-b.y-b.height/2
  const length=Math.hypot(x,y),scale=r/Math.max(r,length)
  knob.style.transform='translate('+x*scale+'px,'+y*scale+'px)'
  if(length<6){game().steer(null);return}
  const origin=view.world(0,0),p=view.world(x,y),d=distance(origin,p)
  view.follow=true;start()
  game().steer(pt((p.x-origin.x)/d,(p.z-origin.z)/d))
 }
 function aimAt(e){
  const {origin,s}=spell,b=abort.getBoundingClientRect()
  const delta=distance(coords(e),origin)
  if(delta>9){
   clearTimeout(spell.timer);spell.drag=true;spell.help=false
   if(getAim()!==spell.i)setAim(spell.i)
  }
  if(!spell.drag)return
  spell.cancel=delta<=9||e.clientX>=b.left-6&&e.clientX<=b.right+6&&e.clientY>=b.top-6&&e.clientY<=b.bottom+6
  abort.classList.toggle('danger',spell.cancel)
  const p=view.world(e.clientX,e.clientY),o=view.world(origin.x,origin.z)
  spell.ratio=clamp(delta/Math.min(80,innerHeight*.18),0,1)
  const len=distance(o,p)||1
  spell.dir=pt((p.x-o.x)/len,(p.z-o.z)/len)
 }
 function preview(){
  if(!spell?.drag||spell.cancel)return null
  const {s,dir,ratio}=spell,g=game(),u=g.me,l=ratio*s.range
  const p=pt(u.x+dir.x*l,u.z+dir.z*l)
  if(s.aim==='unit')return g.nearest(p,3.3,v=>spellEnemy(u,v)&&g.sees(u.team,v))||p
  return p
 }
 function look(e,finish=false){
  const b=$('mini').getBoundingClientRect()
  const p=pt(clamp((e.clientX-b.x)/b.width*160-80,-80,80),clamp((e.clientY-b.y)/b.height*160-80,-80,80))
  if(getAim()===10){
   if(finish){if(game().teleport(p)){start();view.follow=true}setAim(-1)}
  }else{view.follow=false;view.at=p}
 }
 function spread(){
  const [a,b]=fingers.values()
  return Math.max(1,distance(a.p,b.p))
 }
 function down(e){
  if(blocked())return
  const el=e.target.closest('#scene,#mini,#strike,#stick,.skill')
  if(!el||e.target.closest('.up'))return
  const id=e.pointerId
  enable();el.setPointerCapture(id);e.preventDefault()
  if(el===stick&&move===null){move=id;stick.classList.add('pressed');steer(e)}
  if(el.id==='strike'){
   setAim(-1)
   if(game().strike()){start();view.follow=true}else notice('附近没有可攻击的目标')
  }
  if(el.id==='mini'&&mini===null){mini=id;look(e)}
  if(el.id==='scene'){
   fingers.set(id,{p:coords(e),tap:true})
   if(fingers.size===2){
    pinch={spread:spread(),zoom:view.zoom}
    for(const f of fingers.values())f.tap=false
   }else if(fingers.size>2)fingers.get(id).tap=false
  }
  if(el.classList.contains('skill')&&!spell){
   const i=+el.id.slice(1),s=skillAt(game().me,i),armed=getAim()===i
   spell={origin:coords(e),i,id,s,armed}
   spell.timer=setTimeout(()=>{spell.help=true;notice(s.name+' · '+s.desc)},430)
   if(s.aim!=='self'&&s.aim!=='passive')setAim(i)
  }
 }
 function drag(e){
  if(blocked())return
  const id=e.pointerId
  if(id===move)steer(e)
  if(id===mini)look(e)
  if(id===spell?.id)aimAt(e)
  if(fingers.has(id)){
   const f=fingers.get(id)
   if(distance(coords(e),f.p)>12)f.tap=false
   if(pinch&&fingers.size===2){
    f.p=coords(e);view.zoom=clamp(pinch.zoom*spread()/pinch.spread,.72,1.65);view.project()
   }
  }
 }
 function up(e){
  const id=e.pointerId,ok=e.type==='pointerup'&&!blocked()
  if(id===move)release()
  if(id===mini){mini=null;if(ok)look(e,true)}
  if(id===spell?.id){
   if(ok)aimAt(e)
   const {cancel,drag,help,i,armed,s}=spell
   if(!ok||cancel||help||armed&&!drag)setAim(-1)
   else if(drag||s.aim==='self'||s.aim==='passive'){fire(i,preview()||game().me);setAim(-1)}
   else action('cast-'+i)
   clearSpell()
  }
  if(fingers.has(id)){
   if(ok&&fingers.get(id).tap&&!spell)field(e)
   fingers.delete(id)
   if(fingers.size<2)pinch=null
  }
 }
 document.addEventListener('pointerdown',down)
 document.addEventListener('pointermove',drag)
 for(const type of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(type,up)
 return {reset,preview}
}
