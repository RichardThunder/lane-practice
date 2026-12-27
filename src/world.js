import * as T from 'three'
import {paths,river,laneDistance,rocks,bounded,pt,distance,shrines,camps,blue,red} from './data.js'
let seed
const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
const pick=a=>a[Math.floor(rnd()*a.length)]
const PI=Math.PI, TAU=2*PI
const stone=['#7e8891','#919b9d','#aaa99f','#646f7d','#9c9d99']
const canopy=['#448343','#569348','#49874a','#267659','#307953','#508639']
const pine=['#0d5854','#175e56','#1e6853','#20685a','#285b58']
const leaves=['#80a944','#7bad50','#388257','#539841','#396c3c']
const geo={
 box:new T.BoxGeometry(1,1,1), rock:new T.DodecahedronGeometry(.5), gem:new T.OctahedronGeometry(.5),
 tip:new T.ConeGeometry(.5,1,7), trunk:new T.CylinderGeometry(.38,.5,1,8), drum:new T.CylinderGeometry(.5,.5,1,12),
 rod:new T.CylinderGeometry(.5,.5,1,6), leaf:new T.IcosahedronGeometry(.5), blade:new T.ConeGeometry(.5,1,4)
}
const lit=new T.MeshStandardMaterial({roughness:.91,flatShading:true})
const shine=new T.MeshBasicMaterial()
const tmp=new T.Object3D()
class Batch{
 constructor(){this.m=new Map()}
 add(shape,c,x,y,z,w,h,l,rx=0,ry=0,rz=0,glow=false){
  const key=(glow?'!':'')+shape
  if(!this.m.has(key))this.m.set(key,[])
  tmp.position.set(x,y,z);tmp.rotation.set(rx,ry,rz,'YXZ');tmp.scale.set(w,h,l);tmp.updateMatrix()
  this.m.get(key).push([tmp.matrix.clone(),new T.Color(c)])
 }
 mesh(){
  const group=new T.Group()
  for(let [key,all] of this.m){
   let glow=key[0]==='!',mesh=new T.InstancedMesh(geo[glow?key.slice(1):key],glow?shine:lit,all.length)
   for(let i=0;i<all.length;i++){mesh.setMatrixAt(i,all[i][0]);mesh.setColorAt(i,all[i][1])}
   mesh.castShadow=!glow;mesh.receiveShadow=!glow;group.add(mesh)
  }
  return group
 }
}
function ground(){
 const c=document.createElement('canvas');c.width=c.height=3072
 const ctx=c.getContext('2d'),k=c.width/182
 ctx.setTransform(k,0,0,k,c.width/2,c.height/2)
 ctx.fillStyle='#638947';ctx.fillRect(-91,-91,182,182)
 function oval(x,z,w,h,col){
  ctx.beginPath();ctx.ellipse(x,z,w,h,0,0,TAU);ctx.fillStyle=col;ctx.fill()
 }
 for(let i=0;i<18000;i++){
  let x=rnd()*182-91,z=rnd()*182-91,l=rnd()**4*4+.18
  oval(x,z,l,l*.75,pick(['#9fbd551d','#23463821','#225b3925','#caca5f19','#32603730']))
 }
 for(let center of camps)oval(center.x,center.z,5,4,'#a59467bb')
 function path(points,width,color){
  ctx.beginPath();ctx.lineCap=ctx.lineJoin='round'
  for(let p of points)ctx.lineTo(p.x,p.z)
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
 }
 let water=[]
 for(let z=-93;z<95;z+=.42)water.push(pt(river(z)+rnd()*.5,z))
 for(let [w,col] of [[14,'#476842'],[12.8,'#968a60'],[11.7,'#76b28c'],[10.7,'#50aa96'],[9.5,'#2c9693'],[7.5,'#26898d'],[6,'#227b85']])path(water,w,col)
 for(let i=0;i<3100;i++){
  let z=rnd()*170-85,x=river(z)+(rnd()-.5)*13
  oval(x,z,.06+rnd()*.72,.02+rnd()*.13,pick(['#b9fff727','#c0fff827','#18476325','#78ffe52e']))
 }
 for(let points of paths){
  for(let [w,col] of [[10.8,'#86794e48'],[9.5,'#998958b0'],[8.8,'#ac9463'],[7.7,'#b19a70'],[6.4,'#bca879']])path(points,w,col)
  for(let i=1;i<points.length;i++){
   let a=points[i-1],b=points[i],t=Math.atan2(b.z-a.z,b.x-a.x)
   ctx.save();ctx.translate(a.x,a.z);ctx.rotate(t)
   for(let x=0;x<distance(a,b);x+=1.2)for(let j=-4;j<=4;j++){
    let z=j*1.05
    if(rnd()<(Math.abs(j)>2?.64:.15))continue
    let w=.53+rnd()*.12,h=.41+rnd()*.13
    ctx.beginPath()
    for(let [dx,dz] of [[-w+.16,-h],[w-.12,-h],[w,-h+.18],[w,h-.15],[w-.18,h],[-w+.05,h],[-w,h-.22],[-w,-h+.13]])ctx.lineTo(x+dx+.32*(j%2)+rnd()*.17,z+dz+rnd()*.16)
    ctx.closePath();ctx.fillStyle=pick(['#d3c69ba6','#f5e3b152','#8e845d42','#9c91795a','#f9ecc04f']);ctx.fill()
    ctx.lineWidth=.065;ctx.strokeStyle='#6259493a';ctx.stroke()
   }
   ctx.restore()
  }
 }
 for(let p of [blue,red])for(let [r,col] of [[13,'#767059'],[12.5,'#b7ac90'],[8.7,'#dcc997'],[8.2,'#a59877'],[7,'#c7ba96']])oval(p.x,p.z,r,r,col)
 for(let j=0;j<43000;j++){
  let x=rnd()*178-89,z=rnd()*178-89,r=rnd()**4*.16+.025
  oval(x,z,r*1.6,r,pick(['#112a2333','#edf1b12c','#fff5ba37','#14443324']))
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 const plane=new T.Mesh(new T.PlaneGeometry(182,182),new T.MeshStandardMaterial({map:tex,roughness:1}))
 plane.rotation.x=-PI/2;plane.position.y=-.045;plane.receiveShadow=true
 return plane
}
function tree(b,x,z,s,fir,autumn){
 const col=autumn?pick(['#d07d37','#efac41','#b6582a','#d15229']):pick(fir?pine:canopy)
 b.add('trunk','#685133',x,s*.32,z,s*.19,s*.79,s*.19,.04,0,.045)
 if(fir){
  for(let j=0;j<3;j++){
   let w=s*(.7-.126*j)
   b.add('tip',new T.Color(col).multiplyScalar(.81+j*.26),x,s*(.52+j*.22),z,w,s*.62,w,.025,rnd(),.012)
  }
 }else{
  for(let j=0;j<5;j++){
   let t=j*1.57,q=j===4?0:s*.22,w=s*(j===4?.72:.6)
   b.add('rock',new T.Color(col).multiplyScalar(j===4?1.52:.89+rnd()*.28),x+Math.sin(t)*q,s*(j===4?.91:.61+rnd()*.11),z+Math.cos(t)*q,w,w*.87,w,rnd(),rnd())
  }
 }
}
function bridge(b){
 const a=-Math.atan(.6),cs=Math.cos(a),sn=Math.sin(a)
 const add=(type,c,x,y,z,w,h,l,glow=false)=>b.add(type,c,x*cs-z*sn,y,z*cs+x*sn,w,h,l,0,-a,0,glow)
 for(let i=-6;i<=6;i++)for(let j=-2;j<=2;j++)add('box',pick(['#aea795','#bbb59f','#c3b9a2','#b2af9d','#bebaa4']),i*1.17,-.14,j*1.76,1.14,.39,1.73)
 for(let k of [-1,1]){
  for(let j=-6;j<=6;j++){
   if(Math.abs(j)===1||!j)continue
   add('box','#888171',j*1.17,.18,k*4.57,1.12,.72,.7)
   add('box','#dbccab',j*1.17,.6,k*4.57,1.15,.19,.8)
  }
  for(let j of [-6,-2,2,6]){
   add('box','#665e50',j*1.17,.65,k*4.57,.94,1.62,.94)
   add('box','#cdbd9b',j*1.17,1.42,k*4.57,1.08,.28,1.08)
   add('box','#463b2c',j*1.17,1.7,k*4.57,.76,.25,.76)
   add('gem','#ffbd41',j*1.17,2.15,k*4.57,.54,1,.54,true)
  }
 }
}
export function scenery(scene){
 seed=988
 scene.add(ground())
 let chunks=new Map()
 const area=(x,z)=>{
  let key=Math.floor(x/22)+','+Math.floor(z/22)
  if(!chunks.has(key))chunks.set(key,new Batch())
  return chunks.get(key)
 }
 bridge(area(0,0))
 for(let h of rocks){
  let b=area(h.x,h.z)
  for(let j=0;j<13;j++){
   let a=rnd()*TAU,r=rnd()*h.r*.82,w=h.r*(.52+rnd()*.58)
   b.add('rock',pick(stone),h.x+Math.cos(a)*r,.45,h.z+Math.sin(a)*r,w,w*(1.05+rnd()*.8),w,rnd(),rnd())
  }
  tree(b,h.x,h.z,5.5,true,false)
 }
 for(let i=0;i<3900;i++){
  let x=rnd()*170-85,z=rnd()*170-85,p=pt(x,z)
  if(Math.abs(x-river(z))<8||laneDistance(p)<7||[...camps,blue,red].some(q=>distance(q,p)<6.5))continue
  let forest=rocks.some(h=>distance(p,h)<h.r+1.5)||Math.abs(x-z)>118||Math.sin(z*.53)+Math.cos(x*.44)>1.3
  let b=area(x,z)
  if(forest||rnd()<.08)tree(b,x,z,3.1+rnd()*3.7,rnd()<.64,Math.sin(x*.23+z*.18)>.71)
  else if(rnd()<.58)b.add('rock',pick(leaves),x,.44,z,1+rnd()*1.8,.7+rnd()*1.2,1.64,0,rnd())
 }
 for(let i=0;i<1600;i++){
  let z=rnd()*164-82,s=rnd()<.5?1:-1,x=river(z)+(6+rnd()*2.7)*s
  if(laneDistance(pt(x,z))<5)continue
  let w=rnd()*1.64+.21
  area(x,z).add('rock',rnd()>.23?pick(stone):pick(leaves),x,0,z,w,w*(.5+rnd()*.88),w*.88,rnd(),rnd())
 }
 for(let i=0;i<12000;i++){
  let x=rnd()*164-82,z=rnd()*164-82
  if(laneDistance(pt(x,z))<4.1||Math.abs(x-river(z))<7.1)continue
  let b=area(x,z),flower=rnd()<.16
  for(let j=0;j<3;j++)b.add('blade',pick(leaves),x+rnd()*.62,.15,z+rnd()*.58,.29,.38+rnd()*.55,.23,0,rnd()*3,rnd()-.5)
  if(flower)b.add('leaf',pick(['#ebc64b','#fba451','#fff6d0','#bdbaf6']),x+.18,.54,z+.31,.28,.23,.28)
 }
 for(let z of [-1,1]){
  let b=area(0,0),x=12*z
  for(let side of [-1,1]){
   let xx=x+3*side,zz=-7*z+5.3*side
   b.add('trunk','#605341',xx,2,zz,.24,4.6,.24)
   b.add('gem','#f6cf72',xx,4.5,zz,.36,.8,.36)
   b.add('box',z<0?'#207de1':'#d1392f',xx+.76,3.25,zz,1.62,1.9,.12,0,.12)
   b.add('box','#ffd88a',xx+.76,3.3,zz+.13,.55,.55,.1,0,.12,.785,true)
   b.add('trunk','#847b6b',xx,.45,zz,.9,1,.88)
  }
 }
 for(let b of chunks.values())scene.add(b.mesh())
}
export const teamColors=['#4fcaff','#ff6751','#f9b549']
const dark='#32394e',metal='#9cadba',gold='#e8b457', ivory='#f1e9da'
export function model(u){
 let b=new Batch(),color=teamColors[u.team],cloth=['#164da1','#b62927','#835733'][u.team],trim=u.player?gold:metal
 let item=(...args)=>b.add(...args)
 let round=(shape,c,y,w,h)=>item(shape,c,0,y,0,w,h,w)
 if(u.building){
  let base=u.kind==='base',barracks=u.kind==='barracks',s=base?1.58:1
  round('drum','#57576a',.16,4,.45)
  round('trunk','#92928e',.53,3.62,.58)
  round('drum','#c3b292',.88,3.36,.21)
  round('trunk',dark,1.71,2.91,1.6)
  round('drum',cloth,2.54,2.4,.63)
  round('drum',gold,2.97,2.87,.23)
  round('drum','#504e55',3.2,3.04,.4)
  round('drum',ivory,3.48,2.78,.24)
  for(let j=0;j<6;j++){
   let a=j*PI/3
   item('trunk','#b8ac93',Math.sin(a)*1.27,1.85,Math.cos(a)*1.27,.62,2.14,.58,0,a)
   item('blade',gold,Math.sin(a)*1.26,3.92,Math.cos(a)*1.26,.52,1.34,.62,.22,a)
  }
  item('drum',color,0,3.65,0,2,.17,2,0,0,0,true)
  round('tip',cloth,4.05,1.39,1.56)
  item('gem',color,0,5.34,0,1.52,3.19,1.52,0,.45,0,true)
  item('gem','#f7ffff',0,5.45,.27,.94,2.19,.94,0,.52,0,true)
  let obj=b.mesh();obj.scale.set(s,barracks?.47:s,s);return obj
 }
 if(u.kind==='mine'||u.kind==='ward'||u.kind==='totem'){
  round('trunk',dark,.42,1.2,.89);round('gem',gold,1.35,1.35,1.5)
  item('gem',color,0,1.52,0,.76,1.6,.76,0,0,0,true)
  let o=b.mesh();if(u.kind==='mine')o.scale.y=.3;return o
 }
 if(u.kind==='wild'||u.kind==='boss'){
  item('rock','#673e33',0,1.15,0,2.5,2.4,3)
  item('rock','#a06f4d',0,1.62,1.23,1.95,1.71,1.6)
  for(let k of [-1,1]){
   item('tip',ivory,k*.94,2.27,1.36,.62,1.66,.62,-.4,0,-k*.55)
   item('rock','#543837',k,1,0,1.13,2.68,1.37)
   item('gem','#ffab4a',k*.38,1.83,1.95,.45,.26,.33,0,0,0,true)
  }
  let o=b.mesh();o.scale.setScalar(u.kind==='boss'?1.85:.79);return o
 }
 if(u.kind==='siege'){
  item('box',cloth,0,.7,0,1.56,1,2.3)
  item('rod',dark,0,1.34,.6,.94,2.35,.94,1.2)
  for(let s of [-1,1])item('drum',gold,s*.87,.58,0,1.44,.32,1.44,0,0,PI/2)
  return b.mesh()
 }
 // Jointed training armor with a closed visor.
 const big=u.kit||u.kind==='clone',ranged=u.range>4
 for(let k of [-1,1]){
  item('box',dark,k*.29,.46,0,.43,.93,.52,.13*k)
  item('box',trim,k*.29,.25,.08,.51,.37,.67)
  item('rock',trim,k*.71,1.66,.04,.74,.64,.85)
  item('rock',cloth,k*.74,1.78,.04,.73,.44,.82)
  item('trunk',dark,k*.79,1.23,.22,.38,.76,.49,-.62)
  item('rock',trim,k*.83,1.15,.49,.48,.54,.51)
 }
 item('box',cloth,0,1.21,-.51,1.37,1.83,.22,.32)
 item('trunk',cloth,0,1.07,0,1.37,1.12,.92)
 item('trunk',trim,0,1.02,0,1.44,.19,.99)
 item('rock',big?ivory:metal,0,1.5,0,1.44,.98,1.12)
 item('gem',color,0,1.51,.55,.49,.68,.37,0,0,0,true)
 item('rock',dark,0,2.22,0,1.08,1.17,1.05)
 item('trunk',big?gold:cloth,0,2.47,0,1.2,.64,1.19)
 item('drum',trim,0,2.25,0,1.25,.13,1.26)
 item('box',color,0,2.1,.48,.8,.12,.14,0,0,0,true)
 item('blade',cloth,0,2.83,-.08,.54,.82,1.05,-.46)
 if(big)for(let k of [-1,1])item('blade',gold,.54*k,2.64,-.06,.31,.95,.41,-.39,0,-.64*k)
 if(ranged){
  item('rod',gold,.92,1.38,.76,.14,2.87,.14,.32,0,-.18)
  item('gem',color,1.19,2.79,1.24,.6,1.27,.66,.32,0,-.18,true)
 }else{
  item('box',gold,.82,1.51,.64,.84,.18,.22,.34)
  item('blade',ivory,.88,2.14,.88,.46,1.4,.26,.34,0,-.12)
  item('drum',trim,-.82,1.19,.75,1.35,.17,1.35,1.57)
  item('drum',cloth,-.82,1.19,.84,1.08,.17,1.08,1.57)
 }
 const o=b.mesh();o.scale.setScalar(big?1.05:.63);return o
}
