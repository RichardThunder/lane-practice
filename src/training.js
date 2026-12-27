import {skills,defaults,lookup,keys,lanes} from './data.js'
import {assign,positionInfo} from './lineup.js'
import {numeric,statLimits,growthLimits,bonusLimits,spellLimits,training,ability} from './pack.js'
import {derive,bonusBase,growthBase,defaultsFor,names} from './attributes.js'
import {cost,power,cooldown,skillAt,available,passive} from './spells.js'

const fields={...names,strGain:'力量成长',agiGain:'敏捷成长',intGain:'智力成长',
 hp:'生命',mana:'法力',attack:'攻击',armor:'护甲',period:'攻击间隔',speed:'移动速度',
 attackPoint:'攻击前摇',projectileSpeed:'弹道速度',range:'射程',mp:'法力消耗',power:'基础值',cd:'冷却秒数',radius:'半径',charges:'充能上限',castPoint:'前摇秒数',hpCost:'生命消耗'}
const fmt=x=>Number(x.toFixed(2))
const percent=x=>fmt(x*100)+'%'
const pair=(label,value)=>'<div><span>'+label+'</span><b>'+value+'</b></div>'
const opt=(id,name,value)=>'<option value="'+id+'" '+(value===id?'selected':'')+'>'+name+'</option>'
const points=['str','agi','int']
export function beginTraining(roster,lane,kit){
 const seat=roster.seat,index=roster.draft[seat],unit=roster.list[index]
 const slot=positionInfo(seat,lane),range=unit?.stats?.range??([1,3].includes(slot.style)?2.4:8.4)
 const chosen=unit?.kit??(seat===0?kit:defaults[slot.style].map(lookup))
 return {seat,index,slot,tab:'stats',level:6,unit:{
  ...unit,name:unit?.name??('训练单位 '+(roster.list.length+1)),yaw:unit?.yaw??0,
  stats:{...defaultsFor(range),...unit?.stats},growth:{...growthBase,...unit?.growth},
  attributes:{...bonusBase,...unit?.attributes},kit:structuredClone(chosen)
 }}
}
function parsedSkill(s){
 return ability({id:s.id,name:s.name,mp:s.mp,power:s.power,cd:s.cd||undefined,
  range:s.range||undefined,radius:s.radius||undefined,charges:s.charges,castPoint:s.castPoint,hpCost:s.hpCost,levels:s.levels})
}
export function commitTraining(roster,session){
 const {index,seat,unit}=session
 const at=index??roster.list.length
 if(at>=200)throw Error('已满 200 条，请选择已有记录再编辑')
 const record={...unit,stats:numeric(unit.stats,statLimits),growth:numeric(unit.growth,growthLimits),
  attributes:training(unit.attributes),kit:unit.kit.map(parsedSkill)}
 const list=roster.list.slice();list[at]=record
 return {...roster,list,seat,draft:assign(roster.draft,seat,at),query:''}
}
export function changeMechanism(session,id){
 const {kit}=session.unit,i=Number(session.tab),at=kit.findIndex(s=>s.id===id)
 const skill=lookup(id)
 if(!skill||at===i)return
 if(at===-1)kit[i]=structuredClone(skill)
 else [kit[at],kit[i]]=[kit[i],kit[at]]
}
export function setField(session,path,value){
 const {unit}=session,[section,key]=path.split('.')
 if(section==='level'){session.level=Number(value);return}
 if(section==='charges'){unit.kit[Number(session.tab)].charges=Number(value);return}
 if(section==='rank'){
  const skill=unit.kit[Number(session.tab)],i=Number(key)
  skill.levels??=[]
  while(skill.levels.length<=i)skill.levels.push({})
  skill.levels[i][path.split('.')[2]]=Number(value)
 }else unit[section][key]=key==='primary'?value:Number(value)
}
function input(path,k,value,bounds,label=fields[k]){
 const [lo,hi]=bounds
 return '<label><span>'+label+'</span><input type="number" required inputmode="decimal" min="'+lo+'" max="'+hi+'" step="'+(k==='charges'?1:'any')+'" data-field="'+path+'" value="'+value+'"></label>'
}
export function trainingPreview({unit,level}){
 const v=derive(unit.stats,unit.growth,unit.attributes,level,unit.stats.range)
 return '<div class="trainSummary">'+pair('生命',fmt(v.max))+pair('法力',fmt(v.mpMax))+pair('攻击',fmt(v.atk))+pair('护甲',fmt(v.armor))+pair('攻击间隔',fmt(v.period/(1+v.as))+' s')+pair('技能增幅',percent(v.ap))+'</div>'
}
function statsPage(session){
 const {unit,level}=session,a=unit.attributes
 const group=(name,limits)=>Object.keys(limits).map(k=>input(name+'.'+k,k,unit[name][k],limits[k],(name==='growth'?'每级':'')+fields[k])).join('')
 return '<div class="sample"><label>预览等级 <output id="previewLv">'+level+'</output><input type="range" min="6" max="20" data-field="level" value="'+level+'"></label><div id="trainPreview">'+trainingPreview(session)+'</div></div>'+
 '<div class="trainGrid"><label><span>主属性</span><select data-field="attributes.primary">'+Object.entries(names).map(([id,name])=>opt(id,name,a.primary)).join('')+'</select></label>'+
 points.flatMap(k=>[k,k+'Gain']).map(k=>input('attributes.'+k,k,a[k],bonusLimits[k])).join('')+'</div>'+
 '<p>额外属性从 6 级开始计算。力量提高生命与恢复，敏捷提高护甲与攻速，智力提高法力、回蓝与技能增幅。每点主属性增加 1 点攻击，均衡按三项总和的 42% 计入。</p>'+
 '<details><summary>基础面板与每级成长</summary><div class="trainGrid">'+group('stats',statLimits)+group('growth',growthLimits)+'</div></details>'
}
function abilityPage(session){
 const i=Number(session.tab),s=session.unit.kit[i],active=s.aim!=='passive'
 const params=[...(s.power?['power']:[]),...(active?['mp']:[]),...(s.cd?['cd']:[]),...(s.range?['range']:[]),...(s.radius?['radius']:[])]
 const rows=Array.from({length:i===3?3:4},(_,r)=>{
  const values={power:power(s,r+1),cd:cooldown(s,r+1),mp:cost(s,r+1),range:s.levels?.[r]?.range??s.range,radius:s.levels?.[r]?.radius??s.radius}
  return '<div class="rankRow"><strong>'+ (r+1)+' 级</strong>'+params.map(k=>{
   const limits=[...spellLimits[k]]
   if(k==='power'&&['evade','revive','reflect'].includes(s.id))limits[1]=95
   return input('rank.'+r+'.'+k,k,Number(values[k].toFixed(4)),limits,k==='range'?'施法距离':fields[k])
  }).join('')+'</div>'
 }).join('')
 const timing=active?'<details class="timing"><summary>施法前摇与生命消耗</summary>'+Array.from({length:i===3?3:4},(_,r)=>'<div class="rankRow"><strong>'+(r+1)+' 级</strong>'+['castPoint','hpCost'].map(k=>input('rank.'+r+'.'+k,k,s.levels?.[r]?.[k]??s[k]??0,spellLimits[k])).join('')+'</div>').join('')+'<p>前摇完成后扣费并进入冷却。被打断不会消耗资源。生命不足时无法施放。</p></details>':''
 return '<div class="mechanism"><label><span>技能机制</span><select data-field="skill">'+skills.map(t=>opt(t.id,t.name+(t.aim==='passive'?' · 被动':''),s.id)).join('')+'</select></label>'+
 (active?input('charges','charges',s.charges??1,[1,5]):'')+'<p>'+s.desc+'</p></div>'+timing+rows+
 '<p>选中其他位置已有的技能会交换顺序。'+(active?'多次充能共用一个计时器，每次冷却恢复一层。':'被动技能自动生效。')+'</p>'
}
export function trainingForm(session,button,art){
 const {unit,tab}=session
 return '<div class="training"><div class="trainNav">'+button('tab-stats','属性成长',tab==='stats')+
  unit.kit.map((s,i)=>button('tab-'+i,art(s.icon)+keys[i]+' '+s.name,tab===String(i))).join('')+'</div>'+
  (tab==='stats'?statsPage(session):abilityPage(session))+
  '<div class="trainSave"><small>'+unit.name+'　·　'+lanes[session.slot.lane]+'</small>'+button('models','放弃更改')+button('keep','保存到阵容')+button('playedit','保存并开局',true)+'</div></div>'
}
export function currentSheet(u,button,art){
 const speed=1+u.as+(u.fx.haste?.value||0)
 return '<div class="trainSummary live">'+pair('主属性',names[u.primary])+points.map(k=>pair(names[k],fmt(u.pointsByType[k]))).join('')+pair('攻击',fmt(u.atk+(u.fx.rage?.value||0)))+pair('有效护甲',fmt(u.armor+(u.aura||0)-(u.fx.mark?10:0)))+pair('生命',Math.ceil(u.hp)+' / '+fmt(u.max))+pair('法力',Math.ceil(u.mp)+' / '+fmt(u.mpMax))+pair('基础回血',fmt(u.regen+passive(u,'regen'))+'/s')+pair('基础回蓝',fmt(u.manaRegen)+'/s')+pair('攻击间隔',fmt(u.period/speed)+' s')+pair('技能增幅',percent(u.ap))+'</div>'+
 '<div class="liveSpells">'+u.kit.map((_,i)=>{
  const s=skillAt(u,i),r=u.ranks[i],stock=s.charges>1?'　剩余 '+available(u,i)+' / '+s.charges:''
  return '<div>'+art(s.icon)+'<div><b>'+keys[i]+'　'+s.name+'　'+r+' 级'+stock+'</b><p>'+s.desc+'</p><small>'+
  [s.castPoint?'前摇 '+s.castPoint+' 秒':'',s.hpCost?'生命消耗 '+s.hpCost:'',s.power?'基础值 '+power(s,r):'',s.cd?'冷却 '+fmt(cooldown(s,r))+' 秒':'',s.mp||cost(s,r)?'消耗 '+cost(s,r):'',s.range?'距离 '+s.range:'',s.radius?'半径 '+s.radius:''].filter(Boolean).join('　')+'</small></div></div>'
 }).join('')+'</div><div class="row">'+button('selfedit','编辑训练单位')+button('close','继续对局',true)+'</div>'
}
