import {slots,lanes,keys} from './data.js'
import {parsePack} from './pack.js'

export const vacant=()=>Array(10).fill(null)
export function positionInfo(index,lane){
 const i=index%5, swap=slots.indexOf(lane)
 const style=i===0?swap:i===swap?0:i
 return {style,lane:slots[style]}
}
export function assign(draft,seat,index){
 const copy=draft.slice()
 const old=index==null?-1:copy.indexOf(index)
 if(old!==-1)copy[old]=draft[seat]
 copy[seat]=index
 return copy
}
export function fillEmpty(draft,count,random=Math.random){
 const pool=Array.from({length:count},(_,i)=>i).filter(i=>!draft.includes(i))
 return draft.map(k=>k!==null||!pool.length?k:pool.splice(Math.floor(random()*pool.length),1)[0])
}
export function matches(entry,q){
 return [entry.name,...entry.kit.flatMap(s=>[s.id,s.name])].join(' ').toLowerCase().includes(q.trim().toLowerCase())
}
export function validateLineup(lineup,count){
 if(lineup===undefined)return vacant()
 if(!Array.isArray(lineup)||lineup.length!==10)throw Error('阵容需要恰好十个位置')
 const assigned=lineup.filter(i=>i!==null)
 if(new Set(assigned).size!==assigned.length||assigned.some(i=>!Number.isInteger(i)||i<0||i>=count))throw Error('阵容中的记录编号重复或超出范围')
 return lineup.slice()
}
export async function readLineup(files){
 let draft=vacant()
 const list=await parsePack(files,(json,n)=>{draft=validateLineup(json.lineup,n)})
 return {list,draft}
}
export function exportPack(list,draft){
 const units=list.map(({name,yaw,file,stats,kit,growth,attributes})=>({
  name,model:file?.name,yaw,stats,growth,attributes,
  skills:kit.map(({id,name,mp,cd,power,range,radius,levels,charges,castPoint,hpCost})=>({id,name,charges,castPoint,hpCost,mp,cd:cd||undefined,power,range:range||undefined,radius:radius||undefined,levels}))
 }))
 return {units,lineup:draft.slice()}
}
// All actors are prepared before the running scene or match can be changed.
export async function prepareLineup(list,draft,create,dispose,isCurrent,progress){
 const lineup=validateLineup(draft,list.length).map(k=>k===null?null:list[k])
 const actors=vacant()
 const total=lineup.filter(e=>e?.file).length
 let done=0
 try{
  for(const [i,entry] of lineup.entries()){
   if(!entry?.file)continue
   progress(++done,total,entry.name)
   try{actors[i]=await create(entry)}
   catch(e){throw Error(entry.name+' · '+e.message)}
   if(!isCurrent())throw Error('已取消载入')
  }
  return {lineup,actors}
 }catch(e){
  actors.filter(Boolean).forEach(dispose)
  throw e
 }
}
export function drawLineup({list,draft,seat,lane,query},button){
 const squad=(side)=>{
  const cells=draft.slice(side*5,side*5+5).map((k,i)=>{
   const idx=side*5+i,unit=list[k]
   const route=lanes[positionInfo(idx,lane).lane]
   return '<button data-do="seat-'+idx+'" aria-pressed="'+(idx===seat)+'" class="member '+(idx===seat?'active':'')+'"><span>'+(!idx?'玩家':('0'+(i+1)))+' · '+route+'</span><b>'+(unit?.name||'默认训练单位')+'</b></button>'
  })
  return '<div class="squad '+(side?'opponent':'')+'"><strong>'+(side?'敌方':'我方')+'</strong>'+cells.join('')+'</div>'
 }
 const entry=list[draft[seat]]
 const selected=entry?'<b>'+entry.name+'</b><div class="spells">'+entry.kit.map((s,i)=>'<span><kbd>'+keys[i]+'</kbd> '+s.name+'</span>').join('')+'</div>':'<b>默认训练单位</b>'
 return '<div class="draft"><div class="row source"><label class="primary">选择本地文件<input id="files" type="file" multiple accept=".glb,.json" hidden></label>'+button('template','下载示例')+(list.length?button('export','保存阵容'):'')+'<span>仅在本页读取，刷新后清空</span></div>'+
 squad(0)+squad(1)+'<div class="row selection">'+selected+button('tune','编辑属性与技能',true)+'</div>'+
 '<div class="row draftbuttons">'+button('unit-reset','清空此位')+button('fill','随机补齐空位')+button('clearall','全部重置')+'<span>'+(draft.filter(i=>i!==null).length)+'/10</span></div>'+
 '<div class="row searchbox"><input id="query" placeholder="搜索单位名称、技能名或机制 ID" autocomplete="off" maxlength="54"><span id="found"></span></div>'+
 '<div class="candidates" id="candidates"></div><div class="begin"><small>先选位置，再点下方记录。选择已上阵的记录可交换位置。</small>'+button('loadmodel','使用此阵容开局',true)+'</div></div>'
}
export function drawCatalog({list,draft,query,seat}){
 const entries=[]
 list.forEach((unit,i)=>{
  if(!matches(unit,query))return
  const index=draft.indexOf(i)
  let tag=index===-1?(unit.file?'GLB':'参数'):(index<5?'我方':'敌方')+' 0'+(index%5+1)
  entries.push('<button data-do="unit-'+i+'" class="candidate '+(index===seat?'equipped':'')+'"><div><b>'+unit.name+'</b><small>'+tag+'</small></div><span>'+unit.kit.map(s=>s.name).join(' · ')+'</span></button>')
 })
 const empty=list.length?'没有匹配的记录':'选择 GLB 2.0 模型、JSON 参数表，或同时选择两者。模型需内嵌贴图，每个文件上限 80 MB。'
 return {count:entries.length,html:entries.join('')||'<p>'+empty+'</p>'}
}
