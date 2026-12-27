// Additional training points are optional. Existing profiles keep their original base values.
export const names={str:'力量',agi:'敏捷',int:'智力',all:'均衡'}
export const defaultsFor=range=>({
 hp:range<4?1345:1120,mana:520,attack:range<4?109:89,armor:range<4?9:6,
 range,speed:5.9,period:1.07,attackPoint:range>4?.23:.29,projectileSpeed:21
})
export const growthBase={hp:84,mana:36,attack:6,armor:.47}
export const bonusBase={primary:'all',str:0,agi:0,int:0,strGain:0,agiGain:0,intGain:0}
export function derive(stats,growth,attributes,level,range){
 const lv=level-6,s={...defaultsFor(range),...stats},growths={...growthBase,...growth}
 const a={...bonusBase,...attributes}
 const points=Object.fromEntries(['str','agi','int'].map(k=>[k,a[k]+lv*a[k+'Gain']]))
 const {str,agi,int}=points,damage=a.primary==='all'?(str+agi+int)*.42:points[a.primary]
 return {max:s.hp+lv*growths.hp+18*str,mpMax:s.mana+lv*growths.mana+12*int,
  speed:s.speed,range:s.range,period:s.period,atk:s.attack+lv*growths.attack+damage,
  armor:s.armor+lv*growths.armor+.15*agi,ap:int*.0025,as:agi*.008,vamp:0,
  regen:5+str*.08,manaRegen:5.8+int*.07,pointsByType:points,primary:a.primary}
}
