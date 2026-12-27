export const keys=['Q','W','E','R']
export const lanes=['上路','中路','下路']
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const pt=(x,z)=>({x,z})
export const pos=u=>pt(u.x,u.z)
export const towards=(a,b,d)=>{let k=d/(distance(a,b)||1);return pt(a.x+(b.x-a.x)*k,a.z+(b.z-a.z)*k)}
export const mix=(a,b,k)=>pt(a.x+(b.x-a.x)*k,a.z+(b.z-a.z)*k)
export const bounded=p=>pt(clamp(p.x,-78,78),clamp(p.z,-78,78))
export const blue=pt(-68,68), red=pt(68,-68)
export const paths=[
 [blue,pt(-68,-49),pt(-66,-59),pt(-59,-66),pt(-49,-68),red],
 [blue,pt(-35,21),pt(35,-21),red],
 [blue,pt(49,68),pt(59,66),pt(66,59),pt(68,49),red]
]
export const river=z=>.78*z+Math.sin(z*.12)*1.6
export const closest=(p,a,b)=>mix(a,b,clamp(((p.x-a.x)*(b.x-a.x)+(p.z-a.z)*(b.z-a.z))/distance(a,b)**2,0,1))
export function laneDistance(p){
 let d=1000
 for(let path of paths)for(let i=1;i<path.length;i++)d=Math.min(d,distance(p,closest(p,path[i-1],path[i])))
 return d
}
export function along(path,s){
 for(let i=1;i<path.length;i++){
   let d=distance(path[i-1],path[i])
   if(s<=d)return mix(path[i-1],path[i],s/d)
   s-=d
 }
 return pos(path.at(-1))
}
export const towers=[[27,73,114],[21,49,80.6],[27,73,114]]
export const camps=[[-35,-9],[-12,-36],[24,-49],[-48,22],[35,9],[12,36],[-24,49],[48,-22],[river(-22),-22]].map(a=>pt(...a))
export const shrines=[-12,12,34,-34].map(z=>pt(river(z),z))
export const rocks=[[-27,-22],[-40,5],[-52,-27],[-39,-48],[-10,-52],[7,-27],[22,-35],[43,-50],[-14,-10],[-51,43],[-27,44],[-44,58],[-54,-9],[-15,27]].flatMap(([x,z],i)=>[1,-1].map(s=>({x:x*s,z:z*s,r:3.2+i%3}))).filter(r=>laneDistance(r)>r.r+5&&camps.every(c=>distance(c,r)>r.r+5))
export const icons=['#65d9ff','#ff993a','#3affae','#bc8bff','#78ddff','#ff6541','#9dff44','#ffd357']
const skill=(id,name,icon,aim,mp,cd,range,radius,power,desc)=>({id,name,icon,aim,mp,cd,range,radius,power,desc})
export const skills=[
 skill('pierce','穿透射击',0,'line',42,4,16,1.2,150,'沿直线穿透所有敌军，造成魔法伤害'),
 skill('spin','回旋斩',1,'self',55,7,0,5.8,185,'挥击周围敌军，造成物理伤害并减速 2 秒'),
 skill('guard','护盾',2,'self',55,12,0,0,245,'获得护盾和移速提升，持续 5 秒'),
 skill('storm','雷暴',3,'ground',105,22,15,5.4,340,'0.65 秒后雷击范围内敌军，眩晕 1.5 秒'),
 skill('ice','霜冻',4,'ground',60,8,14,4.3,120,'范围减速 3 秒'),
 skill('jump','跃击',5,'ground',58,9,11,3.5,135,'跃向落点，震晕附近敌军 1 秒'),
 skill('heal','群体治疗',6,'self',66,12,0,8,165,'恢复周围友军生命'),
 skill('haste','急行',7,'self',30,12,0,0,55,'提升移速与攻速 6 秒，数值为加速百分比'),
 skill('chain','连锁电弧',3,'unit',55,7,12,7,128,'在最多 5 个敌人间弹跳'),
 skill('pull','牵引',0,'line',50,9,16,1.2,85,'把首个命中的敌军拉到身前，眩晕 0.8 秒'),
 skill('blink','闪现',4,'ground',42,8,12,0,0,'瞬移到目标点，越过地形并躲开在途的追踪普攻'),
 skill('burn','灼烧',5,'ground',75,13,15,5,74,'点燃地面，每秒造成伤害，持续 5 秒'),
 skill('drain','汲取',6,'unit',48,8,10,0,176,'持续引导 2 秒，分四次吸取生命。失去视野或距离超过射程 1.3 倍时中断'),
 skill('silence','沉默',3,'ground',64,12,12,5,90,'范围禁用主动技能 3 秒'),
 skill('root','缠绕',6,'unit',52,9,12,0,100,'定身 2.5 秒'),
 skill('veil','隐身',4,'self',58,16,0,0,0,'潜行并加速 6 秒，攻击或施法解除，可被守卫与塔侦测'),
 skill('execute','处决',1,'unit',92,19,7,0,180,'追加目标已损生命 28% 的纯粹伤害，击杀重置冷却'),
 skill('taunt','嘲讽',5,'self',48,11,0,5,90,'迫使周围敌人攻击自己 2 秒'),
 skill('purge','净化',7,'self',32,10,0,0,95,'清除减速、定身、缴械与持续伤害，并恢复生命'),
 skill('immune','法术免疫',7,'self',90,24,0,0,0,'免疫魔法伤害与负面状态 4 秒，并驱散减益'),
 skill('knock','击退波',1,'self',50,8,0,6,122,'向外推开周围敌人'),
 skill('split','散射',0,'line',52,6,14,1,86,'朝扇形区域射出 5 枚弹丸，各自命中首个目标'),
 skill('poison','中毒',6,'unit',55,9,13,0,52,'每秒造成伤害并减速，持续 5 秒'),
 skill('stun','重击',1,'unit',56,10,10,0,142,'造成伤害并眩晕 1.6 秒'),
 skill('disarm','缴械',2,'ground',55,11,14,4.5,82,'使目标区域敌军 3 秒内无法普通攻击'),
 skill('vortex','聚拢',3,'ground',105,21,14,6,210,'把敌军拖向中心并定身 1.5 秒'),
 skill('swap','换位',3,'unit',70,16,14,0,80,'与一名敌人交换位置'),
 skill('mana','法力燃烧',4,'unit',30,8,11,0,135,'削减法力并造成等量魔法伤害'),
 skill('beam','聚能射线',7,'line',92,16,23,2,290,'引导 0.44 秒，结束时贯穿直线区域，可被控制或移动指令打断'),
 skill('ward','侦察',2,'ground',26,20,11,0,0,'布置隐形侦察守卫，持续 70 秒'),
 skill('mine','地雷',5,'ground',58,9,10,3.4,190,'布置感应地雷，触发后爆炸，存在 45 秒'),
 skill('summon','召集',6,'self',85,23,0,0,355,'召集 2 个可指挥的近战单位，持续 25 秒，数值为生命'),
 skill('clone','镜像',4,'self',87,24,0,0,510,'制造可指挥的分身，继承 65% 攻击，持续 16 秒'),
 skill('reflect','反伤',1,'self',48,14,0,0,40,'5 秒内以纯粹伤害反弹所受伤害的相应百分比'),
 skill('reckless','狂战',5,'self',40,13,0,0,50,'消耗当前生命的 12%，增加攻击与吸血 6 秒'),
 skill('restore','回溯',2,'self',85,24,0,0,0,'回到 3 秒前的位置和生命状态'),
 skill('healzone','疗愈阵',6,'ground',82,15,13,5.4,74,'每秒治疗区域友军，持续 5 秒'),
 skill('totem','炮台',0,'ground',74,17,10,0,68,'部署持续 15 秒的自动炮台，数值为攻击'),
 skill('rush','突刺',0,'line',49,7,10,1.8,120,'沿直线突进，伤害路径敌人'),
 skill('nova','冰环',4,'self',77,14,0,6.2,170,'冻结周围敌人 1.4 秒'),
 skill('focus','强化射击',0,'self',36,10,0,0,185,'接下来 6 秒内的下一次普攻造成额外伤害并眩晕'),
 skill('mark','破甲标记',5,'unit',36,9,14,0,75,'物理伤害，削减 10 点护甲 6 秒并获得目标视野'),
 skill('aura','防护光环',2,'passive',0,0,0,8,4,'被动提高周围友军护甲'),
 skill('regen','再生',6,'passive',0,0,0,0,9,'被动增加每秒生命恢复量'),
 skill('crit','暴击',1,'passive',0,0,0,0,65,'每第三次普攻追加一定百分比伤害'),
 skill('leech','吸血',5,'passive',0,0,0,0,20,'普攻非建筑目标时按百分比吸血'),
 skill('cleave','分裂攻击',1,'passive',0,0,0,3.8,45,'普攻对目标附近敌军造成一定比例溅射'),
 skill('bash','震慑',7,'passive',0,0,0,0,75,'每第四次普攻追加魔法伤害和 0.8 秒眩晕'),
 skill('evade','闪避',4,'passive',0,0,0,0,18,'被动获得闪避普通攻击的概率'),
 skill('revive','复苏',7,'passive',0,90,0,0,40,'受到致命伤害后原地恢复一定百分比生命')
]
export const lookup=id=>skills.find(s=>s.id===id)
export const initial=['pierce','spin','guard','storm']
export const defaults=[
 initial,['jump','taunt','aura','nova'],['ice','chain','heal','vortex'],['rush','leech','stun','execute'],['split','crit','haste','summon']
]
export const roles=['中路','前排','支援','突进','远程']
export const slots=[1,0,2,0,2]
export const items=[
 ['生命药剂',12,90,'恢复 260 生命',{},'hp'],
 ['法力药剂',13,65,'恢复 180 法力',{},'mp'],
 ['侦察守卫',14,70,'在身边布置 90 秒真视',{},'ward'],
 ['行军靴',8,360,'移速 +0.8',{speed:.8}],
 ['精钢剑',9,450,'攻击 +22',{atk:22}],
 ['重甲',10,480,'护甲 +6，生命 +180',{armor:6,hp:180}],
 ['秘法石',11,480,'法力 +180，技能威力 +15%',{mp:180,ap:.15}],
 ['吸血匕首',15,780,'攻击 +24，吸血 +16%',{atk:24,vamp:.16}],
 ['疾行靴',8,1150,'移速 +1.6，攻速 +26%',{speed:1.6,as:.26},null,[3]],
 ['灼日大剑',9,1670,'攻击 +68，主动强化普攻',{atk:68},'focus',[4,4]],
 ['棱镜铠甲',10,1580,'护甲 +13，生命 +490，主动反伤',{armor:13,hp:490},'reflect',[5]],
 ['冥光坠饰',11,1560,'技能威力 +39%，法力 +360，主动闪现',{ap:.39,mp:360},'blink',[6]],
 ['血色双刃',15,1960,'攻击 +52，吸血 +30%，攻速 +30%',{atk:52,vamp:.30,as:.30},null,[7,4]],
 ['秘银护符',2,1950,'生命 +350，攻速 +25%，主动免疫',{hp:350,as:.25},'immune',[5]],
 ['翠玉法杖',6,1350,'技能威力 +22%，主动群疗',{ap:.22},'heal',[6]],
 ['踏风战靴',8,1610,'移速 +1.6，护甲 +6，主动隐身',{speed:1.6,armor:6},'veil',[3,5]]
].map(([name,icon,cost,desc,stats,active,recipe=[]],id)=>({name,icon,cost,desc,stats,active,recipe,id}))
export const fmt=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':')
