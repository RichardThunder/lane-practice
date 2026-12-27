import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,expTo} from '../src/game.js'
import {assign,vacant,fillEmpty,exportPack,prepareLineup,readLineup,validateLineup,matches} from '../src/lineup.js'
import {skills} from '../src/data.js'
import {cast,cost,cooldown,power} from '../src/spells.js'
const json=obj=>new File([JSON.stringify(obj)],'lineup.json')
const rows=Array.from({length:50},(_,i)=>({
 name:'测试 '+i,stats:{hp:1000+i,period:1+i/100},growth:{hp:i+20,attack:0},
 skills:[{id:'guard',name:'测试技能 '+i,levels:[{mp:14},{power:100+i,mp:i,cd:6+i/10}]},'pierce','ice','storm']
}))
test('50 distinct configuration records occupy all 10 seats over five simulations',async()=>{
 const {list}=await readLineup([json({units:rows})])
 for(let batch=0;batch<5;batch++){
  let draft=Array.from({length:10},(_,i)=>batch*10+i)
  const {lineup}=await prepareLineup(list,draft,()=>assert.fail('no GLB'),()=>{},()=>true)
  const g=new Match({lineup,lane:batch%3})
  for(let [i,u] of g.bots.entries()){
   const k=i+batch*10
   assert.equal(u.name,rows[k].name)
   assert.equal(u.max,1000+k)
   assert.equal(u.period,1+k/100)
   assert.equal(u.seat,i)
   assert.equal(u.team,Math.floor(i/5))
   assert.equal(u.kit[0].name,'测试技能 '+k)
   let mp=u.mp
   assert(cast(g,u,0,u))
   assert.equal(u.fx.shield.value,100+k)
   assert.equal(mp-u.mp,k)
   assert.equal(u.cd[0],6+k/10)
   const before=u.atk
   g.gain(u,expTo(u))
   assert.equal(u.max,1020+2*k)
   assert.equal(u.atk,before)
  }
  for(let n=0;n<160;n++)g.step(1/30)
  assert(g.bots.every(v=>Number.isFinite(v.hp+v.mp+v.x+v.z)))
  assert(g.bots.some(v=>v.auto&&v.cd.slice(1).some(Boolean)))
 }
})
test('Slot replacement swaps existing records, random fill never duplicates a record',()=>{
 let d=assign(vacant(),0,10)
 d=assign(d,9,11);d=assign(d,9,10)
 assert.equal(d[0],11);assert.equal(d[9],10)
 let filled=fillEmpty(d,13,()=>.6)
 assert.equal(new Set(filled).size,10)
 assert.equal(filled[0],11);assert.equal(filled[9],10)
 assert.equal(fillEmpty(vacant(),3).filter(i=>i===null).length,7)
 assert.throws(()=>validateLineup(Array(10).fill(0),50))
 assert.throws(()=>validateLineup([null],1))
})
test('Round trip preserves all supported skills, overrides and lineup without image data',async()=>{
 const units=skills.map((s,i)=>({name:'行 '+i,skills:[0,1,2,3].map(k=>skills[(i+k)%skills.length].id)}))
 units.push(rows.at(-1))
 const {list}=await readLineup([json({units})]),seats=assign(vacant(),7,50)
 let restored=await readLineup([json(exportPack(list,seats))])
 assert.deepEqual(restored.draft,seats)
 assert.deepEqual(exportPack(restored.list,restored.draft),exportPack(list,seats))
 assert(matches(restored.list[50],'技能 49'))
 let skill=restored.list[50].kit[0]
 assert.equal(power(skill,2),149);assert.equal(cost(skill,2),49);assert.equal(cooldown(skill,2),10.9)
})
test('Loading failures and stale requests dispose only newly prepared models',async()=>{
 const entries=[{file:{},name:'测试一'},{file:{},name:'测试二'}]
 const draft=[0,1,...Array(8).fill(null)]
 let disposed=[],first={}
 await assert.rejects(prepareLineup(entries,draft,e=>{
  if(e===entries[1])throw Error('incomplete mesh')
  return first
 },v=>disposed.push(v),()=>true,()=>{}),/测试二/)
 assert.deepEqual(disposed,[first])
 disposed=[]
 await assert.rejects(prepareLineup(entries,draft,()=>first,v=>disposed.push(v),()=>false,()=>{}),/取消/)
 assert.deepEqual(disposed,[first])
})
