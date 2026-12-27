import {companion,dragSelection,updateSquad} from './control.js'
import {Sound,soundMenu} from './sound.js'
import {installTouch,usingTouch,touchGuide} from './touch.js'
import {Match,expTo,label,recipe,validRank} from './game.js'
import {beginTraining,commitTraining,trainingForm,changeMechanism,setField,trainingPreview,currentSheet} from './training.js'
import {cast,cost,power,cooldown,skillAt,available} from './spells.js'
import {skills,keys,items,pt,pos,lanes,clamp,distance,fmt,lookup} from './data.js'
import {View} from './view.js'
import {icon} from './icons.js'
import {vacant,assign,fillEmpty,readLineup,exportPack,prepareLineup,drawLineup,drawCatalog} from './lineup.js'
import {actorFrom,disposeActor} from './actor.js'
const roster={list:[],draft:vacant(),seat:0,query:''}
let loadId=0,loading=false
function saveJSON(json,name){
 const a=document.createElement('a')
 a.download=name;a.href=URL.createObjectURL(new Blob([JSON.stringify(json,null,2)],{type:'application/json'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function filterRoster(){
 const result=drawCatalog(roster)
 $('candidates').innerHTML=result.html
 $('found').textContent=result.count+' / '+roster.list.length
}
async function loadLocal(list){
 const id=++loadId
 try{
  const next=await readLineup(list)
  if(loadId!==id||paused!=='models')return
  Object.assign(roster,next,{seat:0,query:''})
  modal('models')
 }catch(e){if(id===loadId)notice('无法导入 · '+e.message.slice(0,160))}
}
async function applyModel(){
 if(loading)return
 const id=++loadId
 loading=true
 const current=()=>id===loadId&&paused==='models'
 dlg.querySelectorAll('.draft button, .draft input').forEach(el=>el.disabled=true)
 try{
  const {lineup,actors}=await prepareLineup(roster.list,roster.draft,actorFrom,disposeActor,current,(k,n,name)=>notice('正在载入 '+k+' / '+n+' · '+name))
  if(!current()){actors.forEach(disposeActor);return}
  const nextKit=lineup[0]?[...lineup[0].kit]:['pierce','spin','guard','storm'].map(lookup)
  const next=new Match({...opts,lineup,kit:nextKit})
  view.reset();view.actors?.forEach(disposeActor);view.actors=actors
  opts.lineup=lineup;kit=nextKit
  restart(next)
 }catch(e){if(current())notice('未更换阵容 · '+e.message.slice(0,160))}
 finally{
  loading=false
  if(current())dlg.querySelectorAll('.draft button, .draft input').forEach(el=>el.disabled=false)
 }
}

const $=id=>document.getElementById(id)
let g=new Match(),view,started=false,paused='',aim=-1,mode='move',kitIndex=0,kit=[...g.me.kit],opts={...g.opts},cursor=pt(innerWidth/2,innerHeight/2),hover=null,buttons=new Set(),toastTime=0
const dlg=$('modal')
let touch=null,edit=null,clearDrag=null
const rotation=$('rotate')
const portrait=()=>innerHeight>=innerWidth&&(usingTouch||innerWidth<=600)
function orient(){
 if(portrait()){
  if(!rotation.open){
   sound.quiet();buttons.clear();aim=-1;mode='move';touch?.reset();hideTip()
   $('rotateStatus').textContent=started?'对局已暂停，转回横屏后继续':'关闭屏幕方向锁定后旋转设备'
   rotation.showModal()
  }
 }else if(rotation.open){
  rotation.close();last=performance.now()
 }
}
document.documentElement.classList.toggle('touch',usingTouch)
const slotName=['指向地点','指向方向','自身施放','单位目标','被动生效']
const aimName=s=>slotName[['ground','line','self','unit','passive'].indexOf(s.aim)]
const art=i=>'<i class="art" style="background-position:'+((i%4)*100/3)+'% '+(Math.floor(i/4)*100/3)+'%"></i>'
const dom=(id,html)=>{if($(id).innerHTML!==html)$(id).innerHTML=html}
const menuButton=(op,text,on=false)=>'<button class="pick '+(on?'chosen':'')+'" data-do="'+op+'">'+text+'</button>'
const fill=(id,num,max)=>{$(id).style.width=clamp(num/max*100,0,100)+'%';dom(id+'Num',Math.ceil(num)+' / '+Math.round(max))}
const sound=new Sound()
function enable(){sound.unlock()}
function notice(s){
 if(dlg.open){let m=$('message');if(m)m.textContent=s;return}
 $('toast').textContent=s;$('toast').style.display='block';toastTime=performance.now()+2200
}
const statuses={stun:'眩晕',root:'定身',silence:'沉默',slow:'减速',mark:'破甲',taunt:'嘲讽',disarm:'缴械',poison:'中毒',speed:'加速',haste:'攻速',shield:'护盾',veil:'隐身',immune:'法术免疫',reflect:'反伤',rage:'强攻',focus:'强化'}
function hud(){
 let u=g.me
 updateSquad(g)
 if(touch){
  $('trainingHint').hidden=started||aim!==-1
  $('abort').hidden=aim<0
  $('hud').classList.toggle('aiming',aim>=0)
 }
 const castStatus=u.channel?u.channel.name+' · '+u.channel.left.toFixed(1)+' 秒':u.approach?'靠近目标 · '+u.kit[u.approach.i].name:u.recall?(u.destination?'传送':'回城')+' · '+u.recall.toFixed(1)+' 秒':''
 dom('casting',castStatus)
 $('casting').style.setProperty('--complete',100*(u.channel?1-u.channel.left/u.channel.duration:u.recall?1-u.recall/3:0)+'%')
 dom('version','v'+VERSION);dom('sound',icon(sound.enabled?'sound':'mute'))
 dom('lock',icon('lock'));$('lock').style.color=view.follow?'#f6d28d':'#8193a1'
 dom('time',fmt(g.t));dom('sun',icon(g.night?'moon':'sun'))
 dom('aScore',''+g.score[0]);dom('bScore',''+g.score[1])
 for(let t of [0,1])dom(t?'red':'blue',g.teams[t].map(b=>'<em class="'+(b.hp?'':'off')+'"></em>').join(''))
 dom('kda',icon('swords')+u.kills+' / '+u.deaths+' / '+u.assists)
 dom('tp',g.tp?Math.ceil(g.tp)+'s':aim===10?'瞄准中':'传送')
 dom('fort',g.fortifyCD?Math.ceil(g.fortifyCD)+'s':'加固')
 $('mini').classList.toggle('target',aim===10)
 dom('effects',(u.lifeToken?'<span>复活印记</span>':'')+Object.entries(u.fx).map(([id,f])=>'<span class="'+(f.src?'bad':'')+'">'+(statuses[id]||id)+' '+(id==='shield'?Math.round(f.value)+' · ':'')+f.time.toFixed(1)+'s</span>').join(''))
 dom('level',''+u.level);$('level').title='经验 '+u.xp+' / '+expTo(u)
 $('info').querySelector('.medal').style.background='radial-gradient(#315978,#0e1e2f 67%,transparent 68%),conic-gradient(#7bdfff '+(u.xp/expTo(u)*100)+'%,#2e3b49 0)'
 dom('stats','<span title="攻击">'+icon('swords')+Math.round(u.atk)+'</span><span title="护甲">'+icon('shield')+(u.armor+(u.aura||0)).toFixed(1)+'</span><span title="移速">'+icon('wing')+u.speed.toFixed(1)+'</span>')
 dom('task',g.practice?'自由练习 · '+(g.free?'无消耗':'正常冷却'):g.buildings.some(b=>b.team===1&&b.lane===u.lane&&b.kind==='tower'&&b.hp)?'推进兵线，摧毁敌方核心':'击破敌方兵营，进攻核心')
 dom('tips',!started?'<kbd>右键</kbd> 移动 / 攻击　 <kbd>Q W E R</kbd> 施法':g.practice?'<kbd>F</kbd> 切换无冷却　 <kbd>Esc</kbd> 设置':'正补 '+u.last+'　反补 '+u.denies+'　·　下波兵线 '+Math.ceil(g.wave*19-g.t)+' 秒')
 fill('hp',u.hp,u.max);fill('mp',u.mp,u.mpMax);dom('coin',''+Math.floor(u.gold))
 let sig=u.kit.map(s=>s.id).join()+u.ranks.join()+u.points+u.bag.map(a=>a?.id).join()
 if($('powers').dataset.sig!==sig){
  $('powers').dataset.sig=sig
  dom('skills',u.kit.map((s,i)=>'<button class="skill" id="s'+i+'" data-do="cast-'+i+'" data-skill="'+s.id+'">'+art(s.icon)+(s.charges>1?'<span class="stock"></span>':'')+'<span class="cd"></span><kbd>'+keys[i]+'</kbd><small>'+Math.round(cost(s,u.ranks[i]))+'</small><span class="levelbar">'+Array.from({length:i===3?3:4},(_,j)=>'<i class="'+(u.ranks[i]>j?'on':'')+'"></i>').join('')+'</span>'+(validRank(u,i)?'<span class="up" data-do="rank-'+i+'">+</span>':'')+'</button>').join(''))
  dom('bag',u.bag.map((a,i)=>'<button id="b'+i+'" class="slot" data-do="use-'+i+'" '+(a?'data-item="'+a.id+'"':'')+'>'+(a?art(items[a.id].icon):'')+'<span class="cd"></span><kbd>'+(i+1)+'</kbd></button>').join(''))
 }
 for(let i=0;i<10;i++){
  let el=$(i<4?'s'+i:'b'+(i-4)),cd=i<4?u.cd[i]:u.bag[i-4]?.cd||0
  if(i<4&&u.kit[i].charges>1){
   const left=available(u,i),stock=el.querySelector('.stock')
   stock.textContent=left+' / '+u.kit[i].charges
   stock.classList.toggle('empty',left===0)
   stock.style.setProperty('--next',(100*(1-clamp(cd/cooldown(u.kit[i],u.ranks[i]),0,1)))+'%')
   if(left>0)cd=0
  }
  el.classList.toggle('aim',i===aim)
  let cover=el.querySelector('.cd');cover.style.display=cd>0?'block':'none';cover.textContent=cd>0?Math.ceil(cd):''
 }
 $('dead').style.display=!u.hp&&!paused?'block':'none'
 if(!u.hp)dom('dead','<b>复活倒计时　'+Math.ceil(u.dead)+' 秒</b><div class="row"><button class="primary" data-do="buyback" '+(u.buyback||u.gold<180+u.level*40?'disabled':'')+'>买活 · '+(u.buyback>0?Math.ceil(u.buyback)+' 秒':180+u.level*40+' 金')+'</button></div>')
}
function tip(el,e){
 if(usingTouch)return
 let s=el?.dataset.skill?(el.classList.contains('skill')?g.me.kit.find(a=>a.id===el.dataset.skill):lookup(el.dataset.skill)):null,item=items[el?.dataset.item]
 if(!s&&!item){$('tip').style.display='none';return}
 const index=g.me.kit.indexOf(s)
 let r=g.me.ranks[index]||1
 if(index>=0)s=skillAt(g.me,index)
 $('tip').innerHTML=s?'<b>'+s.name+'　'+aimName(s)+'</b><p>'+s.desc+'</p><small>'+(s.power?'基础值 '+power(s,r)+'　':'')+(s.range?'距离 '+s.range+'　':'')+(s.radius?'半径 '+s.radius:'')+'</small><br><small>法力 '+cost(s,r)+'　冷却 '+cooldown(s,r).toFixed(1)+' 秒</small>':'<b>'+item.name+'　'+item.cost+' 金</b><p>'+item.desc+'</p>'+(item.recipe.length?'<small>可合成 · '+item.recipe.map(k=>items[k].name).join(' + ')+'</small>':'')
 const box=$('tip')
 if(dlg.open)dlg.append(box);else document.body.append(box)
 Object.assign(box.style,{display:'block',top:Math.max(5,e.clientY-box.offsetHeight-15)+'px',left:Math.min(e.clientX+10,innerWidth-box.offsetWidth-8)+'px'})
}
function hideTip(){$('tip').style.display='none';document.body.append($('tip'))}
function close(){
 if(paused==='sounds')sound.quiet()
 loadId++
 if(g.winner!==null)return
 hideTip();dlg.close();paused='';buttons.clear();hud()
}
function restart(next){
 hideTip();dlg.close();paused='';started=false;aim=-1;mode='move';toastTime=0
 g=next??new Match({...opts,kit});g.free=g.practice;hover=null;acc=0
 view.reset();$('powers').dataset.sig='';hud()
}
function modal(name){
 clearDrag?.();sound.quiet();touch?.reset()
 hideTip();buttons.clear();aim=-1;paused=name
 let u=g.me,title='',body='',scroll=dlg.scrollTop
 if(name==='pause'){
  title='对局设置'
  body='<div class="row">'+menuButton('close','继续对局',true)+menuButton('guide','操作指南')+menuButton('sheet','当前属性')+menuButton('kit','技能配置')+menuButton('models','对战阵容')+menuButton('board','对局战绩')+menuButton('sounds','音效试听')+menuButton('full','全屏切换')+(g.practice?menuButton('free',g.free?'无消耗 · 开':'无消耗 · 关',g.free):'')+'</div><div class="row">游戏速度　'+[.5,1,1.5,2].map(n=>menuButton('speed-'+n,n+' ×',g.opts.speed===n)).join('')+'</div><hr><p>下列设置在开始新对局后生效</p><div class="row">对局模式　'+['5v5 人机对战','自由练习'].map((n,i)=>menuButton('practice-'+i,n,opts.practice===!!i)).join('')+'</div><div class="row">起始分路　'+lanes.map((n,i)=>menuButton('lane-'+i,n,opts.lane===i)).join('')+'</div><div class="row">电脑难度　'+['入门','标准','挑战'].map((n,i)=>menuButton('difficulty-'+i,n,opts.difficulty===i)).join('')+'</div><button class="primary" data-do="restart">开始新对局</button>'
 }else if(name==='sounds'){
  title='战场音效'
  body=soundMenu(sound,menuButton,art)
 }else if(name==='tune'){
  title='训练配置　·　'+(edit.seat<5?'我方':'敌方')+' 0'+(edit.seat%5+1)
  body=trainingForm(edit,menuButton,art)
 }else if(name==='sheet'){
  title=label(u)+'　·　'+u.level+' 级'
  body=currentSheet(u,menuButton,art)
 }else if(name==='models'){
  title='对战阵容'
  body=drawLineup({...roster,lane:opts.lane},menuButton)
 }else if(name==='guide'){
  title='操作指南'
  body=usingTouch?touchGuide+menuButton('close','返回战场',true):'<p><b class="title">胜利条件</b>　带领兵线依次攻下同一路的三座塔和兵营，再摧毁敌方核心。兵营失守后，对方该路兵线将会强化。蓝方从左下向右上推进。</p><p><b class="title">移动与攻击</b>　右键或轻点地面移动，点击目标追击。按 A 后点地面沿途攻击，S 停止，Shift 可追加最多 12 条指令，B 回城。T 后点击战场或小地图上的我方建筑，3 秒后传送，受伤会中断。G 为己方建筑提供 5 秒无敌。普攻出手之前移动或按 S 可取消攻击，出手后弹道继续飞行。攻击半血以下的己方小兵可反补。安全区会快速恢复生命和法力。</p><p><b class="title">技能与装备</b>　鼠标指向战场，Q W E R 快速施法。也可点图标再点目标。单位目标超出射程时会自动靠近，丢失视野后停止追击。引导期间移动或施放另一技能会中断。升级点击 + 或 Ctrl 加技能键。P 购物，数字 1 至 6 使用物品。配件会自动抵扣价格。守卫可侦测隐身。</p><p><b class="title">视野与地图</b>　滚轮缩放，方向键自由看图，空格跟随。小地图左键看图，右键移动。昼夜影响视野，山岩阻挡视线。河道符文可拾取，击败北侧巨兽获得一次原地复活。</p><p><b class="title">单位控制</b>　携带「召集」或「镜像」后可左键点选或拖框选择，Shift 可加选。Z 选择本体，X 轮换随从，Shift + X 选中全部随从，C 全选，V 召回并恢复跟随。右键移动、集火，Shift 追加指令，S 原地停止。技能、回城和物品由本体使用。</p><p><b class="title">对局</b>　Esc 暂停设置，Tab 查看战绩。自由练习中 F 切换无消耗。在「对战阵容」中可为双方十个位置载入本地配置。仅本机与电脑对战。</p>'+menuButton('close','返回战场',true)
 }else if(name==='shop'){
  title='战场商店　·　'+Math.floor(u.gold)+' 金'
  body='<p>点击物品直接购买。下方价格已扣除背包中可用的合成配件。</p><div class="cells">'+items.map(a=>'<button class="cell" data-item="'+a.id+'" data-do="buy-'+a.id+'">'+art(a.icon)+'<strong>'+a.name+'<small>'+recipe(u,a).price+' 金</small>'+(usingTouch?'<small>'+a.desc+'</small>':'')+'</strong></button>').join('')+'</div><p>点击下方已有装备可按原价的 60% 出售</p><div class="row">'+u.bag.map((a,i)=>a?'<button class="pick" data-item="'+a.id+'" data-do="sell-'+i+'">'+art(items[a.id].icon)+'+'+Math.floor(items[a.id].cost*.6)+'</button>':'').join('')+'</div>'
 }else if(name==='kit'){
  title='技能配置　·　'+skills.length+' 种机制'
  body='<p>先选择快捷键，再选择对应技能。选择已装备的技能可交换位置。</p>'+menuButton('models','配置对战阵容')+'<div class="row">'+kit.map((s,i)=>menuButton('choose-'+i,art(s.icon)+keys[i]+' '+s.name,kitIndex===i)).join('')+'</div><div class="row">'+menuButton('apply',started&&!g.practice?'以此配置重新开局':'应用并返回',true)+'<span id="selDesc">'+kit[kitIndex].desc+'</span></div><div class="cells">'+skills.map(s=>'<button data-do="pick-'+s.id+'" data-skill="'+s.id+'" class="cell '+(kit.some(a=>a.id===s.id)?'chosen':'')+'">'+art(s.icon)+'<strong>'+s.name+'<small>'+aimName(s)+'</small></strong></button>').join('')+'</div>'
 }else{
  title=name==='result'?(g.winner?'对局失败':'对局胜利')+'　·　'+fmt(g.t):'对局战绩'
  body='<table><tr><th>单位</th><th>分路</th><th>等级</th><th>击杀 / 死亡 / 助攻</th><th>正补 / 反补</th><th>伤害</th><th>金币</th></tr>'+g.bots.map(v=>'<tr><td style="color:'+(v.player?'#ffda8c':v.team?'#ff8878':'#69dcff')+'">'+(v.team?'敌方':'我方')+' · 0'+v.num+(v.name?'　'+v.name:'')+'</td><td>'+lanes[v.lane]+'</td><td>'+v.level+'</td><td>'+v.kills+' / '+v.deaths+' / '+v.assists+'</td><td>'+v.last+' / '+v.denies+'</td><td>'+Math.round(v.damage)+'</td><td>'+Math.floor(v.gold)+'</td></tr>').join('')+'</table><div class="row">'+(g.winner!==null?menuButton('restart','再来一局',true):menuButton('close','继续对局',true))+'</div>'
 }
 dlg.innerHTML='<h2>'+title+(name==='result'?'':'<button data-do="close" aria-label="关闭">×</button>')+'</h2>'+body+'<div class="title" id="message"></div>'
 dlg.classList.toggle('lineup',name==='models')
 dlg.classList.toggle('editor',name==='tune')
 if(name==='models'){
  $('query').value=roster.query
  filterRoster()
 }
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=(name==='kit'||name==='shop')?scroll:0
}
function action(cmd){
 let [op,param]=cmd.split('-'),n=Number(param),u=g.me
 switch(op){
 case 'select':{
  if(!g.control.pets().length)break
  if(param==='auto')g.control.rally()
  else if(!g.control.pick(param))break
  view.follow=true;aim=-1;mode='move';break
 }
 case 'stop':g.command(u,null,'hold');aim=-1;break
 case 'abort':aim=-1;toastTime=0;break
 case 'free':g.free=!g.free;modal('pause');break
 case 'sounds':modal('sounds');break
 case 'sound':sound.toggle();if(paused==='sounds')modal('sounds');break
 case 'playcue':{
  if(!sound.enabled){notice('请先开启音效');break}
  if(!sound.volume){notice('请先调高音量');break}
  sound.quiet()
  sound.play(param,1,0,true,true)
  dlg.querySelectorAll('.audition').forEach(el=>el.classList.toggle('playing',el.dataset.do===cmd))
  break
 }
 case 'lock':view.follow=!view.follow;break
 case 'full':if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.().catch(()=>{});break
 case 'selfedit':case 'tune':
  if(op==='selfedit')roster.seat=0
  if(roster.draft[roster.seat]==null&&roster.list.length>=200){notice('已满 200 条，请先为此位置分配一条记录');break}
  edit=beginTraining(roster,opts.lane,kit);modal('tune');break
 case 'keep':case 'playedit':{
  if(!checkFields())break
  try{
   Object.assign(roster,commitTraining(roster,edit))
   modal('models')
   if(op==='playedit')applyModel()
  }catch(e){notice(e.message)}
  break
 }
 case 'tab':if(checkFields()){edit.tab=param;modal('tune')}break
 case 'sheet':case 'models':case 'pause':case 'board':case 'kit':case 'shop':case 'guide':modal(op);break
 case 'seat':roster.seat=n;modal('models');break
 case 'unit':{
  const scroll=$('candidates').scrollTop
  roster.draft=assign(roster.draft,roster.seat,param==='reset'?null:n)
  modal('models');$('candidates').scrollTop=scroll
  break
 }
 case 'fill':roster.draft=fillEmpty(roster.draft,roster.list.length);modal('models');break
 case 'clearall':roster.draft=vacant();modal('models');break
 case 'export':saveJSON(exportPack(roster.list,roster.draft),'lineup.json');break
 case 'loadmodel':applyModel();break
 case 'template':{
  const json={units:[{name:'训练模型',model:'unit.glb',yaw:0,stats:{hp:1120,mana:520,attack:89,speed:5.9,range:8.4,armor:6,period:1.07,attackPoint:0.23,projectileSpeed:21},growth:{hp:84,mana:36,attack:6,armor:.47},skills:[{id:'pierce',name:'穿透射击',mp:42,cd:4,power:150,range:16,levels:[{power:150},{power:180},{power:215},{power:252}]},'spin','guard','storm']}],lineup:[0,...Array(9).fill(null)],mechanisms:skills}
  saveJSON(json,'units.json');break
 }
 case 'close':close();break
 case 'pick':{let k=lookup(param),i=kit.findIndex(a=>a.id===param);if(i>=0)k=kit[i];if(i>=0)kit[i]=kit[kitIndex];kit[kitIndex]=k;modal('kit');break}
 case 'apply':if(started&&!g.practice){restart();break}g.cancelAction(u);u.kit=[...kit];u.cd.fill(0);u.spent.fill(0);$('powers').dataset.sig='';close();break
 case 'choose':kitIndex=n;modal('kit');break
 case 'buy':if(g.buy(u,n))modal('shop');break
 case 'sell':g.sell(n);modal('shop');break
 case 'buyback':g.buyBack();break
 case 'speed':opts.speed=g.opts.speed=n;modal('pause');break
 case 'practice':opts.practice=!!n;modal('pause');break
 case 'lane':case 'difficulty':opts[op]=n;modal('pause');break
 case 'restart':restart();break
 case 'rank':g.rank(u,n);break
 case 'tp':if(!g.tp&&u.hp){aim=aim===10?-1:10;if(aim===10)notice('点击己方建筑传送 · 可用小地图选取')}else notice('暂时无法传送');break
 case 'fort':if(g.fortify())started=true;else notice('建筑加固冷却中');break
 case 'back':aim=-1;started=true;g.back();break
 case 'use':if(u.bag[n]?.id===11){aim=n+4;notice('点击目标位置')}else if(g.use(u,n,u))started=true;break
 case 'cast':{let s=u.kit[n];if(s.aim==='self'||s.aim==='passive'){if(cast(g,u,n,u))started=true}else{aim=n;notice(s.name+' · '+aimName(s)+'，点击释放')}break}
 }
 hud()
}
function select(e){
 const p=view.world(e.clientX,e.clientY)
 let best=null,score=1.5
 for(let v of g.units){
  if(!v.hp||!g.sees(0,v)||v===g.me&&g.control.selected.includes(v))continue
  const height=v.building?4.6:v.kit?2.7:1.45
  const delta=Math.hypot(v.x-p.x,Math.max(0,p.z-v.z,v.z-p.z-height))/(v.r+.32)
  const priority=delta+(v.team===0?.28:0)+(v.kit?0:.12)
  if(delta<=1.1&&priority<score){best=v;score=priority}
 }
 return best
}
function pointSkill(s,p,unit){
 return s?.aim==='unit'&&unit&&unit.team!==0?unit:p
}
let overField=false
function checkFields(){
 const bad=dlg.querySelector('input:invalid')
 if(bad){bad.reportValidity();bad.focus();return false}
 return true
}
function events(){
 dlg.addEventListener('input',e=>{
  const el=e.target,k=el.dataset.field
  if(el.id==='volume'){sound.setVolume(+el.value/100);$('volText').textContent=el.value+'%';return}
  if(!k||k==='skill'||!el.validity.valid)return
  setField(edit,k,el.value)
  if(edit.tab==='stats'){
   $('previewLv').textContent=edit.level
   $('trainPreview').innerHTML=trainingPreview(edit)
  }
 })
 dlg.addEventListener('change',e=>{
  if(e.target.dataset.field==='skill'){changeMechanism(edit,e.target.value);modal('tune')}
 })
 rotation.addEventListener('cancel',e=>e.preventDefault())
 orient()
 for(const type of ['keydown','click','pointerdown','wheel']){
  document.addEventListener(type,e=>{
   if(rotation.open||portrait()){e.preventDefault();e.stopImmediatePropagation()}
  },true)
 }
 document.addEventListener('input',e=>{if(e.target.id==='query'){roster.query=e.target.value;filterRoster()}})
 document.addEventListener('change',e=>{if(e.target.id==='files')loadLocal(e.target.files)})
 document.addEventListener('contextmenu',e=>e.preventDefault())
 dlg.addEventListener('cancel',e=>{e.preventDefault();close()})
 dlg.addEventListener('click',e=>{if(e.target===dlg){let b=dlg.getBoundingClientRect();if(e.clientX<b.x||e.clientY<b.y||e.clientX>b.right||e.clientY>b.bottom)close()}})
 window.addEventListener('resize',()=>{touch?.reset();orient();view.resize()})
 window.addEventListener('blur',()=>{buttons.clear();touch?.reset();if(started&&!paused&&!rotation.open)modal('pause')})
 document.addEventListener('click',e=>{let el=e.target.closest('[data-do]');if(el){if(touch&&el.classList.contains('skill'))return;enable();if(!/^(playcue|sound|cast)/.test(el.dataset.do))sound.play('tick',.18);action(el.dataset.do);el.blur()}})
 document.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'){overField=false;hover=null;return}
  cursor=pt(e.clientX,e.clientY)
  overField=e.target===$('scene')
  hover=overField&&!paused?select(e):null
  tip(e.target.closest('[data-skill],[data-item]'),e)
 })
 function field(e){
  if(paused)return
  enable();let p=view.world(e.clientX,e.clientY),u=g.me
  if(aim>=0){
   if(e.button!==2){
    let v=select(e)
    if(aim===10){if(g.teleport(v?.building?v:p)){started=true;view.follow=true}}
    else if(aim<4?cast(g,u,aim,pointSkill(u.kit[aim],p,v)):g.use(u,aim-4,p))started=true
   }
   aim=-1
  }else {
   const v=select(e)
   if(e.button===0&&mode==='move'&&(v===u||companion(g,v))){
    if(g.control.pick(v,e.shiftKey))view.follow=true
   }else{
    started=true;g.command(p,v,mode,e.shiftKey);mode='move';sound.play('move',.22)
   }
  }
  $('toast').style.display='none'
  hud()
 }
 if(usingTouch){
  touch=installTouch({
   view,game:()=>g,enable,field,action,notice,blocked:()=>!!paused||rotation.open||portrait(),
   start:()=>{started=true},
   setAim:i=>{aim=i;hud()},getAim:()=>aim,
   fire:(i,p)=>{if(cast(g,g.me,i,p))started=true}
  })
 }else clearDrag=dragSelection($('scene'),()=>g,view,field,()=>!paused&&aim<0&&mode==='move'&&!portrait(),()=>{view.follow=true;hud()})
 $('scene').addEventListener('wheel',e=>{view.zoom=clamp(view.zoom*Math.exp(-e.deltaY*.001),.72,1.65);view.project()})
 if(!usingTouch)$('mini').addEventListener('pointerdown',e=>{
  let r=$('mini').getBoundingClientRect(),p=pt((e.clientX-r.left)/r.width*160-80,(e.clientY-r.top)/r.height*160-80)
  if(aim===10){if(e.button!==2&&g.teleport(p)){started=true;view.follow=true}aim=-1}
  else if(e.button===2){started=true;g.command(p,null,'move',e.shiftKey)}
  else{view.follow=false;view.at=p}
 })
 window.addEventListener('keyup',e=>buttons.delete(e.key))
 window.addEventListener('keydown',e=>{
  let k=e.key.toUpperCase()
  if(['INPUT','SELECT'].includes(e.target?.tagName)&&k!=='ESCAPE')return
  if((!paused&&['TAB',' '].includes(k))||k==='ESCAPE')e.preventDefault()
  if(e.repeat||e.metaKey||e.altKey)return
  enable()
  if(paused){if(k==='ESCAPE'||k==='P'&&paused==='shop'||k==='TAB'&&paused==='board')close();return}
  let u=g.me,i=keys.indexOf(k),p=view.world(cursor.x,cursor.z)
  if(['Z','X','C','V'].includes(k)&&!e.ctrlKey){
   action('select-'+({Z:'main',X:e.shiftKey?'pets':'next',C:'all',V:'auto'})[k]);return
  }
  if(k==='ESCAPE'){if(aim>=0||mode==='attack'){aim=-1;mode='move';toastTime=0}else modal('pause');return}
  if(i!==-1){
   e.preventDefault()
   if(e.ctrlKey)g.rank(u,i)
   else{aim=-1;if(cast(g,u,i,pointSkill(u.kit[i],p,hover)))started=true}
  }else if(/^[1-6]$/.test(k)){if(g.use(u,+k-1,p))started=true}
  else if(k==='A'){mode='attack';notice('点击地面沿途攻击')}
  else if(k==='S'){g.command(u,null,'hold');aim=-1}
  else if(k==='T')action('tp')
  else if(k==='G')action('fort')
  else if(k==='B')action('back')
  else if(k===' ')view.follow=true
  else if(k==='P')modal('shop')
  else if(k==='TAB')modal('board')
  else if(k==='F'&&g.practice)g.free=!g.free
  else buttons.add(e.key)
 })
}
let last=0,acc=0,ui=0
function tick(now){
 let dt=Math.min(.08,(now-last)/1000);last=now
 if(rotation.open||portrait()){
  requestAnimationFrame(tick);return
 }
 if(!paused){
  let x=+buttons.has('ArrowRight')-buttons.has('ArrowLeft'),z=+buttons.has('ArrowDown')-buttons.has('ArrowUp')
  if(x||z){view.follow=false;view.at=pt(clamp(view.at.x+x*dt*30,-78,78),clamp(view.at.z+z*dt*30,-78,78))}
  if(started){
   acc+=dt*g.opts.speed
   while(acc>=1/30){g.step(1/30);acc-=1/30}
   if(g.winner!==null)modal('result')
  }
  if(overField)hover=select({clientX:cursor.x,clientY:cursor.z})
  const preview=touch?.preview()
  view.draw(g,dt,now/1000,preview?.kind?preview:hover,aim===10?{id:'tp'}:aim>=4?lookup('blink'):skillAt(g.me,aim),preview??view.world(cursor.x,cursor.z))
 }
 for(let e of g.events){
  if(e.type==='note')notice(e.str)
  else if(e.type==='sound'){if(!paused)sound.event(e,view)}
  else if(distance(e.a,view.at)<55&&(e.type==='marker'||g.visibleAt(e.a)))view.fx.push({...e,left:e.t})
 }
 g.events.length=0
 if(now>toastTime)$('toast').style.display='none'
 if(now>ui){hud();ui=now+100}
 requestAnimationFrame(tick)
}
try{
 document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))
 view=new View(usingTouch);events();hud();tick(performance.now())
 $('loading').remove()
}catch(e){$('loading').textContent='无法启动 3D 战场，请启用 WebGL 2 和浏览器硬件加速后刷新。';throw e}
