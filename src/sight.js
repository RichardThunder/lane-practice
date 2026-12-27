import {rocks} from './data.js'
export const detector=u=>u.kind==='tower'||u.kind==='ward'||u.kind==='base'
export const visionRange=(u,night)=>detector(u)?16:u.kit?(night?13:22):11
// Test a finite sight line against the circular rock footprints.
export function clearLine(a,x,z){
 const dx=x-a.x,dz=z-a.z,len=dx*dx+dz*dz
 if(len<.0001)return true
 for(let h of rocks){
  const hx=h.x-a.x,hz=h.z-a.z,t=(hx*dx+hz*dz)/len
  if(t<0)continue
  const k=Math.min(1,t)
  if((k*dx-hx)**2+(k*dz-hz)**2<(h.r-.1)**2)return false
 }
 return true
}
export function visibleFrom(u,v,night,stealth=false){
 let r=visionRange(u,night),x=v.x-u.x,z=v.z-u.z
 if(x*x+z*z>r*r)return false
 return detector(u)||!stealth&&clearLine(u,v.x,v.z)
}
export class Fog{
 constructor(){
  this.off=document.createElement('canvas')
  this.off.width=this.off.height=184
  this.ctx=this.off.getContext('2d')
  this.mask=this.ctx.createImageData(184,184)
  this.level=new Float32Array(184*184)
 }
 update(g){
  let frame=Math.floor(g.t*5)
  if(frame===this.frame&&this.game===g)return
  this.frame=frame;this.game=g
  const level=this.level;level.fill(0)
  for(let u of g.units){
   if(u.team||!u.hp||u.kind==='mine')continue
   let r=visionRange(u,g.night),eye=detector(u)
   for(let x=Math.floor(u.x-r);x<=u.x+r;x++)for(let z=Math.floor(u.z-r);z<=u.z+r;z++){
    let i=(z+92)*184+x+92
    if(level[i]===1)continue
    let delta=(x-u.x)**2+(z-u.z)**2
    if(delta>=r*r||!eye&&!clearLine(u,x,z))continue
    level[i]=Math.max(level[i],Math.min(1,(r-Math.sqrt(delta))*.45))
   }
  }
  for(let j=0;j<level.length;j++){
   let i=j*4
   this.mask.data[i]=6;this.mask.data[i+1]=17;this.mask.data[i+2]=35;this.mask.data[i+3]=(1-level[j])*(g.night?178:137)
  }
  this.ctx.putImageData(this.mask,0,0)
 }
}
