import {names} from './attributes.js'
import {lookup,initial} from './data.js'
const cleanName=value=>typeof value==='string'&&/^[\p{L}\p{N} _·.-]{1,54}$/u.test(value)
export const bonusLimits={str:[0,60],agi:[0,60],int:[0,60],strGain:[0,6],agiGain:[0,6],intGain:[0,6]}
export const statLimits={hp:[100,10000],mana:[50,5000],speed:[1,12],range:[1.5,20],armor:[1,40],attack:[5,650],period:[.35,3],attackPoint:[0,1.5],projectileSpeed:[5,90]}
export const growthLimits={hp:[0,400],mana:[0,300],attack:[0,45],armor:[0,4]}
export const spellLimits={castPoint:[0,5],hpCost:[0,5000],mp:[0,1000],cd:[.2,180],range:[1,40],radius:[.1,15],power:[0,2000]}
export function numeric(source,limits){
 let data={}
 if(!source)return data
 for(let key of Object.keys(limits)){
  if(source[key]==null)continue
  let n=source[key],[min,max]=limits[key]
  if(!Number.isFinite(n)||n<min||n>max)throw Error(key+' 需要在 '+min+' 至 '+max+' 之间')
  data[key]=n
 }
 return data
}
export function training(source){
 if(source==null)return
 if(typeof source!=='object'||Array.isArray(source)||typeof (source.primary??'all')!=='string'||!Object.hasOwn(names,source.primary??'all'))throw Error('主属性需要选择力量、敏捷、智力或均衡')
 return {primary:source.primary??'all',...numeric(source,bonusLimits)}
}
export function ability(input){
 let skill=lookup(typeof input==='string'?input:input?.id)
 if(!skill)throw Error('请使用技能配置中已支持的机制 ID')
 if(typeof input==='string')return skill
 if(input.name!=null&&!cleanName(input.name))throw Error('技能名称包含不支持的字符')
 const values=numeric(input,spellLimits)
 if(skill.aim==='passive'){delete values.castPoint;delete values.hpCost}
 if(input.charges!=null){
  if(skill.aim==='passive'||!Number.isInteger(input.charges)||input.charges<1||input.charges>5)throw Error('主动技能可储存 1 至 5 次')
  values.charges=input.charges
 }
 if(skill.aim==='self'||skill.aim==='passive')delete values.range
 if(!skill.radius)delete values.radius
 if(['revive','evade','reflect'].includes(skill.id)&&values.power>50)throw Error('此类百分比技能基础值不能超过 50')
 let levels
 if(input.levels!=null){
  if(!Array.isArray(input.levels)||input.levels.length<1||input.levels.length>4)throw Error('levels 应包含 1 至 4 级技能参数')
  levels=input.levels.map(t=>{
   if(!t||typeof t!=='object'||Array.isArray(t))throw Error('技能等级参数格式有误')
   const n=numeric(t,spellLimits)
   if(skill.aim==='passive'){delete n.castPoint;delete n.hpCost}
   if(!skill.range)delete n.range
   if(!skill.radius)delete n.radius
   if(['revive','evade','reflect'].includes(skill.id)&&n.power>95)throw Error('百分比技能的等级值不能超过 95')
   return n
  })
 }
 return {...skill,...values,name:input.name||skill.name,levels}
}
export async function parsePack(list,withMetadata){
 let files=Array.from(list),manifest=files.filter(f=>f.name.toLowerCase().endsWith('.json'))
 if(manifest.length>1)throw Error('请仅选一份 JSON 参数表')
 if(manifest[0]?.size>1024*1024)throw Error('参数表须小于 1 MB')
 let models=files.filter(f=>f.name.toLowerCase().endsWith('.glb'))
 if(new Set(models.map(m=>m.name)).size!==models.length)throw Error('模型文件名重复，无法对应参数')
 const json=manifest.length?JSON.parse(await manifest[0].text()):null
 let data=manifest.length?json?.units:models.map((file,i)=>({name:cleanName(file.name.slice(0,-4))?file.name.slice(0,-4):'训练模型 '+(i+1),model:file.name}))
 if(!Array.isArray(data)||!data.length||data.length>200)throw Error('units 应含有 1 至 200 条记录')
 let catalog=data.map((entry,i)=>{
  if(!entry||!cleanName(entry.name))throw Error('第 '+(i+1)+' 个单位名称无效')
  let file=models.find(m=>m.name===entry.model)
  if(entry.model!=null&&!file)throw Error(entry.name+' 缺少配套模型')
  if(file?.size>80*1024*1024)throw Error('每个 GLB 模型须小于 80 MB')
  if(entry.skills!=null&&!Array.isArray(entry.skills))throw Error(entry.name+' 的 skills 应为数组')
  let kit=(entry.skills||initial).map(ability)
  if(kit.length!==4||new Set(kit.map(s=>s.id)).size!==4)throw Error('每个单位需要 4 种不同的技能机制')
  return {file,name:entry.name,attributes:training(entry.attributes),stats:numeric(entry.stats,statLimits),growth:numeric(entry.growth,growthLimits),kit,yaw:numeric(entry,{yaw:[-360,360]}).yaw||0}
 })
 withMetadata?.(json||{},catalog.length)
 return catalog
}
export function validateGLB(buffer){
 const view=new DataView(buffer)
 if(view.byteLength<24||view.getUint32(0,true)!==0x46546c67||view.getUint32(4,true)!==2||view.getUint32(8,true)!==buffer.byteLength||view.getUint32(16,true)!==0x4e4f534a)throw Error('文件不是完整的 GLB 2.0 模型')
 let len=view.getUint32(12,true)
 if(len>buffer.byteLength-20||len>8*1024*1024)throw Error('模型结构过大或无效')
 const gltf=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,len)))
 for(let r of [...(gltf.buffers||[]),...(gltf.images||[])])if(r.uri&&!/^data:(image\/(png|jpeg|webp)|application\/octet-stream);base64,/.test(r.uri))throw Error('仅支持内嵌贴图和数据的 GLB')
 if(!gltf.meshes?.length)throw Error('找不到可显示的网格')
 if((gltf.nodes?.length||0)>10000||(gltf.accessors||[]).some(a=>a.count>3000000))throw Error('模型过大，请降低网格精度')
}
