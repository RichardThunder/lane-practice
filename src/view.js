import {Fog} from './sight.js'
import * as T from 'three'
import {scenery,model,teamColors} from './world.js'
import {pt,pos,distance as d,clamp,paths,river,rocks,camps,shrines,lanes,icons,towards} from './data.js'
import {skillAt} from './spells.js'
import {label} from './game.js'
const tau=2*Math.PI
function circle(c,x,y,r,f,s,w=1){
 c.beginPath();c.arc(x,y,r,0,tau);if(f){c.fillStyle=f;c.fill()}if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke()}
}
function line(c,x,y,l,h,color,w){
 c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(l,h);c.stroke()
}
const sin=.765,cos=Math.sqrt(1-sin*sin)
const get=id=>document.getElementById(id)
const c=get('overlay').getContext('2d'),map=get('mini').getContext('2d')
const mapxy=v=>2*(v+80)
const m=mapxy
function miniBackground(){
 const off=document.createElement('canvas');off.width=off.height=320;let b=off.getContext('2d')
 b.fillStyle='#203c36';b.fillRect(0,0,320,320)
 b.fillStyle='#463437';b.beginPath();b.moveTo(0,0);b.lineTo(320,0);b.lineTo(320,320);b.fill()
 b.fillStyle='#0c1c23aa'
 for(let j=0;j<170;j++)circle(b,(j*71.28)%320,160+152*Math.cos(j),2+j%8,'#0f1d24a1')
 for(let h of rocks)circle(b,m(h.x),m(h.z),2*h.r,'#142627')
 b.lineJoin='round'
 b.lineWidth=20;b.strokeStyle='#247788';b.beginPath()
 for(let z=-80;z<=80;z+=3)b.lineTo(m(river(z)),m(z));b.stroke()
 for(let path of paths){
  b.lineWidth=11;b.strokeStyle='#b09568';b.beginPath()
  for(let p of path)b.lineTo(m(p.x),m(p.z))
  b.stroke()
 }
 for(let camp of camps)circle(b,m(camp.x),m(camp.z),4,'#ffc565')
 return off
}
function drawMini(g,v){
 map.drawImage(v.bg,0,0)
 map.drawImage(v.fog.off,-25,-25,368,368)
 for(let u of g.units){
  if(!u.hp||!g.sees(0,u))continue
  const x=m(u.x),y=m(u.z),col=u.team===0?'#2cd7ff':u.team===1?'#ff6048':'#ffbe56'
  if(u.building){
   let r=u.kind==='base'?11:6
   map.fillStyle=col;map.fillRect(x-r,y-r,r*2,r*2);map.strokeStyle='#191b23';map.lineWidth=2;map.strokeRect(x-r,y-r,r*2,r*2)
  }else if(u.kit){
   circle(map,x,y,10,u.player?'#ffd570':col,'#120e1c',2)
   map.font='bold 14px sans-serif';map.fillStyle='#102330';map.textAlign='center';map.fillText(u.num,x,y+5)
  }else circle(map,x,y,2.5,col)
 }
 let w=v.w/v.scale,h=v.h/v.scale/sin
 map.lineWidth=2;map.strokeStyle='#fff';map.strokeRect(m(v.at.x)-w,m(v.at.z)-h,w*2,h*2)
}
export class View{
 constructor(touch=false){
  this.touch=touch
  const renderer=this.ren=new T.WebGLRenderer({canvas:get('scene'),antialias:true,alpha:false,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  this.scene=new T.Scene()
  this.scene.background=new T.Color('#193648')
  const key=this.key=new T.DirectionalLight(0xffefd6,2.28)
  key.castShadow=true;key.shadow.mapSize.setScalar(touch?1024:2048)
  Object.assign(key.shadow.camera,{left:-42,right:42,top:42,bottom:-42,near:2,far:150});key.shadow.normalBias=.045;key.shadow.bias=-.0003
  this.sky=new T.HemisphereLight(0xc6eaff,0xe2d7ac,1.65)
  this.scene.add(key,key.target,this.sky)
  this.cam=new T.OrthographicCamera(-30,30,20,-20,1,200)
  scenery(this.scene)
  this.fog=new Fog();this.bg=miniBackground();this.models=new Map();this.fx=[];this.zoom=1;this.at=pt(-1,1.6);this.follow=true
  this.resize()
 }
 resize(){
  this.w=window.innerWidth;this.h=window.innerHeight
  const dpi=Math.min(devicePixelRatio,1.65)
  this.ren.setPixelRatio(this.touch?Math.min(1.35,dpi):dpi);this.ren.setSize(this.w,this.h,false)
  c.canvas.width=this.w*dpi;c.canvas.height=this.h*dpi;c.setTransform(dpi,0,0,dpi,0,0)
  this.project()
 }
 project(){
  this.scale=(this.w<this.h?Math.min(this.h/32,this.w/24):Math.max(this.w/59,this.h/32))*this.zoom
  let x=this.w/this.scale/2,z=this.h/this.scale/2
  Object.assign(this.cam,{left:-x,right:x,top:z,bottom:-z})
  this.cam.updateProjectionMatrix()
 }
 reset(){
  for(let [u,obj] of this.models)this.remove(obj)
  this.models.clear();this.fx=[];this.follow=true
 }
 remove(obj){this.scene.remove(obj);obj.traverse(a=>{if(a.isInstancedMesh)a.dispose()})}
 screen(u,h=0){return [this.w*.5+(u.x-this.at.x)*this.scale,this.h*.5+((u.z-this.at.z)*sin-h*cos)*this.scale]}
 world(x,y){return pt(this.at.x+(x-this.w*.5)/this.scale,this.at.z+(y-this.h*.5)/(sin*this.scale))}
 ring(p,r,color,width=2,fill=null){
  let [x,y]=this.screen(p,.1);c.beginPath();c.ellipse(x,y,r*this.scale,r*this.scale*sin,0,0,tau)
  if(fill){c.fillStyle=fill;c.fill()}c.strokeStyle=color;c.lineWidth=width;c.stroke()
 }
 glow(p,h,r,color){
  const [x,y]=this.screen(p,h),rad=this.scale*r
  let grad=c.createRadialGradient(x,y,0,x,y,rad)
  grad.addColorStop(0,color+'cf');grad.addColorStop(.4,color+'66');grad.addColorStop(1,color+'00')
  c.save();c.globalCompositeOperation='lighter';c.fillStyle=grad;c.fillRect(x-rad,y-rad,rad*2,rad*2);c.restore()
 }
 draw(g,dt,t,hover,aim,mouse){
  const selected=g.control.selected,leader=aim?g.me:selected[0]
  let me=g.me,lead=leader===me&&me.lane===1?Math.min(7,this.w/this.scale*.31)*Math.max(0,1-g.t/3):0
  if(this.follow){
   let a=clamp(dt*9,0,1)
   if(!g.t)a=1
   this.at.x+=(leader.x+lead-this.at.x)*a
   this.at.z+=(leader.z+2.6-lead*.75-this.at.z)*a
  }
  let {x,z}=this.at
  this.cam.position.set(x,80*sin,z+80*cos);this.cam.lookAt(x,0,z)
  this.key.position.set(x-34,67,z-26);this.key.target.position.set(x,0,z)
  this.sky.intensity=g.night?1.02:1.76;this.key.intensity=g.night?1.15:2.18
  this.key.color.set(g.night?'#819dff':'#fff0db')
  c.clearRect(0,0,this.w,this.h)
  let active=new Set()
  for(let u of g.units){
   if(!u.hp||!g.sees(0,u))continue
   let [sx,sy]=this.screen(u)
   if(sx< -140||sy< -100||sx>this.w+150||sy>this.h+250)continue
   active.add(u)
   let obj=this.models.get(u)
   if(!obj){obj=this.actors?.[u.seat]??model(u);this.scene.add(obj);this.models.set(u,obj)}
   obj.userData.update?.(u,dt)
   obj.position.set(u.x,.05+(u.walking?Math.abs(Math.sin(t*10))*.18:.026*Math.sin(t*3+u.id)),u.z)
   obj.rotation.y=u.building?0:u.angle+Math.sin(u.swing*10)*.3
   const pull=u.windup?clamp(1-u.windup.left/u.windup.duration,0,1):0
   obj.rotation.x=u.walking?Math.sin(t*12)*.085:0
   obj.rotation.z=u.building?0:u.swing*.46-pull*.18
  }
  for(let [u,o] of this.models)if(!active.has(u)){this.remove(o);this.models.delete(u)}
  this.ren.render(this.scene,this.cam)
  this.fog.update(g)
  const [fx,fz]=this.screen(pt(-92.5,-92.5))
  c.drawImage(this.fog.off,fx,fz,184*this.scale,184*sin*this.scale)
  for(const u of selected){
   const queue=g.control.queue(u)
   if(!queue.length&&!(u.manual&&u.order?.mode==='move'))continue
   const list=[u,u.order?.p,...queue.map(o=>o.p)].filter(Boolean)
   c.save();c.setLineDash([5,7])
   for(let i=1;i<list.length;i++){
    const [x,y]=this.screen(list[i-1]),[xx,yy]=this.screen(list[i])
    line(c,x,y,xx,yy,'#d6ff97',2);circle(c,xx,yy,5,'#d4fc89')
   }
   c.restore()
  }
  if(g.night){c.fillStyle='#0a1b5129';c.fillRect(0,0,this.w,this.h)}
  for(let rune of g.runes)if(g.t>=rune.ready&&g.visibleAt(rune)){
   let color=['#98f23b','#45fff1','#ffd041','#ec5143'][rune.type]
   this.ring(rune,1.15,color,1.6,'#10222b55');let [x,y]=this.screen(rune,1+.26*Math.sin(t*3))
   this.glow(rune,1,1.45,color);c.save();c.translate(x,y);c.rotate(Math.PI/4);c.fillStyle=color;c.fillRect(-7,-7,14,14);c.strokeStyle='#fff';c.strokeRect(-7,-7,14,14);c.restore()
  }
  for(let u of active){
   let color=teamColors[u.team]
   if(u.channel){
    const ch=u.channel,[ax,ay]=this.screen(u,1.45),[bx,by]=this.screen(ch.end,1.45)
    this.ring(u,2.2,ch.color,1.7,ch.color+'33')
    if(ch.preparing){
     this.ring(u,2.2*ch.left/ch.duration,'#fff7c5',2.2)
    }else{
    line(c,ax,ay,bx,by,ch.color,5)
    line(c,ax,ay,bx,by,'#ffffff',1.4)
    const p=(t*2)%1
    circle(c,bx+(ax-bx)*p,by+(ay-by)*p,3.2,'#ffffff',ch.color,1)
    }
   }
   if(u===me&&me.approach){
    const target=me.approach.target
    this.ring(target,target.r+.52,'#ffb34e',2)
    this.ring(u,skillAt(u,me.approach.i).range,'#87deff9c',1)
   }
   if(u===me&&selected.includes(u)){
    this.ring(u,1.62,'#101a14aa',4);this.ring(u,1.62,'#adff78',2.2)
   }
   if(u.owner===me&&['summon','clone'].includes(u.kind)){
    const chosen=selected.includes(u)
    this.ring(u,u.r+.45,'#071727db',chosen?4:2)
    this.ring(u,u.r+.45,chosen?'#b0ff76':'#74d4f0',chosen?2.5:1)
   }
   if(u===hover||selected.some(v=>v.order?.target===u)){
    this.ring(u,u.r+.25,color,2.5)
    if(u.building&&u.atk)this.ring(u,u.range,color+'a6',1.5,color+'13')
   }
   if(u.fx.fortified)this.ring(u,u.r+1.2,'#ffdf7e',3,'#ffd14752')
   if(u.fx.shield||u.fx.immune||u.fx.reflect)this.ring(u,1.9,u.fx.immune?'#ffe962':u.fx.shield?'#4bfedb':'#ff8739',3,'#94ffed32')
   if(u.recall)this.ring(u,1+u.recall,'#a2f6ff',3)
   if(u.building&&(!u.team||g.visibleAt(u)))this.glow(u,u.kind==='tower'?5.34:u.kind==='base'?8.2:2.54,1.85,color)
   if(u.hit&&(!u.building||!u.team||g.visibleAt(u)))this.glow(u,1,u.r+.6,'#ffc78d')
  }
  for(let a of g.missiles){
   if(a.u.team&&!g.visibleAt(a))continue
   const color=a.color,[x,y]=this.screen(a,1.65)
   this.glow(a,1.65,a.target?.8:1.75,color)
   let end=a.dir?pt(a.x-a.dir.x*2.4,a.z-a.dir.z*2.4):towards(a,a.target,-.85)
   let [dx,dy]=this.screen(end,1.65)
   line(c,x,y,dx,dy,color,a.target?4:10);line(c,x,y,dx,dy,'#fff',a.target?1.5:4);circle(c,x,y,a.target?4:7,'white')
  }
  if(aim?.id==='tp'){
   for(let b of g.buildings)if(!b.team&&b.hp)this.ring(b,b.r+1.1,'#75ffdd',2,'#5df7d941')
  }else if(aim&&me.hp){
   this.ring(me,aim.range||aim.radius,'#8df2ff',1,'#5dceff18')
   let end=towards(me,mouse,aim.aim==='line'?aim.range:Math.min(d(mouse,me),aim.range))
   if(aim.aim==='line'){
    let [x,y]=this.screen(me),[xx,yy]=this.screen(end)
    line(c,x,y,xx,yy,'#98f5ff59',this.scale*aim.radius*2);line(c,x,y,xx,yy,'#c3ffff',2)
   }else if(aim.range)this.ring(end,aim.radius||1.1,icons[aim.icon],2,icons[aim.icon]+'35')
  }
  this.fx=this.fx.filter(e=>{
   e.left-=dt;if(e.left<=0)return false
   let k=1-e.left/e.t,color=e.color,[x,y]=this.screen(e.a,1.8),[xx,yy]=this.screen(e.b,1.8)
   c.save();c.globalAlpha=Math.min(1,(1-k)*3)
   if(e.type==='text'){
    y-=26+50*k;c.textAlign='center';c.font='bold 17px Arial'
    c.strokeStyle='#132125';c.lineWidth=3;c.strokeText(e.str,x,y);c.fillStyle=color;c.fillText(e.str,x,y)
   }else if(e.type==='slash'){
    c.beginPath();c.ellipse(x,y,e.r*this.scale,e.r*this.scale*sin,0,k*5,k*5+3.5)
    c.strokeStyle=color;c.lineWidth=8*(1-k);c.stroke()
   }else if(e.type==='bolt'||e.type==='thunder'){
    if(e.type==='thunder')y-=430
    c.shadowColor=color;c.shadowBlur=16;line(c,x,y,xx,yy,color,e.r*this.scale*(1-k));line(c,x,y,xx,yy,'white',3)
   }else if(e.type==='warn'||e.type==='field'){
    this.ring(e.a,e.r,color,2,color+'49');this.ring(e.a,e.r*(1-k),color)
   }else this.ring(e.a,e.r*(e.type==='marker'?1-k:k**.54),color,1+(1-k)*4,color+'22')
   c.restore();return true
  })
  for(let u of active){
   if(u.building&&(u.hp===u.max&&u!==hover||u.team&&!g.visibleAt(u)))continue
   if(u.team===2&&!u.focus&&u!==hover&&u.kind!=='boss')continue
   let [x,y]=this.screen(u,u.building?7.9:u.kit?4.2:u.kind==='boss'?6.5:2.7)
   let w=u.kit?clamp(this.scale*4.25,72,125):u.building?115:clamp(this.scale*1.53,23,45),h=u.kit?8:5
   x=Math.round(x-w/2);y=Math.round(y)-(u.kit?7:0)
   c.fillStyle='#10191e';c.fillRect(x-1.5,y-1.5,w+3,h+(u.kit?8:3))
   c.fillStyle=u.player?'#87ec55':u.team===0?'#52cfff':u.team===1?'#ff564a':'#ffb72e'
   c.fillRect(x,y,w*u.hp/u.max,h)
   if(u.owner===me&&(u.kind==='summon'||u.kind==='clone')){
    c.fillStyle='#092338';c.fillRect(x-1,y+h+1,w+2,4)
    c.fillStyle='#fed882';c.fillRect(x,y+h+2,w*clamp(u.life/(u.kind==='summon'?25:16),0,1),2)
   }
   if(u.elite){
    c.strokeStyle='#ffdb75';c.lineWidth=1.25;c.strokeRect(x-1,y-1,w+2,h+2)
   }
   if(!u.kit)continue
   for(let j=1;j<10;j++)line(c,x+j*w/10,y,x+j*w/10,y+h,'#14272478',1)
   c.fillStyle='#4ca5ff';c.fillRect(x,y+h+1,w*u.mp/u.mpMax,3)
   c.fillStyle='#15202d';c.fillRect(x-21,y-4,20,21);c.strokeStyle='#d7b474';c.lineWidth=1;c.strokeRect(x-21,y-4,20,21)
   c.textAlign='center';c.font='bold 13px Arial';c.fillStyle='#ffdd8b';c.fillText(u.level,x-11,y+11)
   let tag=u.fx.stun?'眩晕':u.fx.root?'定身':u.fx.silence?'沉默':u.fx.veil?'隐身':u.fx.disarm?'缴械':u.fx.taunt?'嘲讽':u.channel?u.channel.name+' '+u.channel.left.toFixed(1):u.recall?(u.destination?'传送 ':'回城 ')+u.recall.toFixed(1):u.name?u.name.slice(0,14):(u.team?'敌方':'我方')+' · 0'+u.num
   c.fillStyle='#fff';c.lineWidth=3;c.strokeStyle='#101a20cb';c.strokeText(tag,x+w/2,y-7);c.fillText(tag,x+w/2,y-7)
   if(u.fx.shield){c.fillStyle='#9efff6';c.fillRect(x,y+h+5,w*Math.min(1,u.fx.shield.value/u.max),3)}
   if(u.channel||u.windup&&u.player){
    const action=u.channel||u.windup
    c.fillStyle='#132026';c.fillRect(x,y+h+10,w,4)
    c.fillStyle=action.color||'#ffda7b';c.fillRect(x,y+h+10,w*(1-action.left/action.duration),4)
   }
   if(u.player){
    c.fillStyle='#d3ff6e';let cx=x+w/2,cy=y-23+2*Math.sin(t*4)
    c.beginPath();c.moveTo(cx,cy);c.lineTo(cx-8,cy-10);c.lineTo(cx+8,cy-10);c.fill()
   }
  }
  if(hover?.hp&&g.sees(0,hover)&&(!hover.team||!hover.building||g.visibleAt(hover))){
   let [x,y]=this.screen(hover)
   const text=label(hover)+'  '+Math.ceil(hover.hp)+' / '+Math.ceil(hover.max)+(g.locked(hover)?'  ·  保护中':'')
   c.font='bold 13px sans-serif';let w=c.measureText(text).width+24
   x=clamp(x,w*.5+7,this.w-w*.5-7);y=Math.min(this.h-23,y+36)
   c.fillStyle='#0e1b28eb';c.fillRect(x-w/2,y-17,w,25)
   c.fillStyle='#fff2c7';c.textAlign='center';c.fillText(text,x,y)
  }
  drawMini(g,this)
 }
}
