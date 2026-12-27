import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,expTo} from '../src/game.js'
import {ability,training} from '../src/pack.js'
import {vacant,exportPack,readLineup} from '../src/lineup.js'
import {beginTraining,commitTraining,changeMechanism,setField} from '../src/training.js'
import {skills,lookup} from '../src/data.js'
import {cast,available,skillAt,recover} from '../src/spells.js'
const kit=['guard','heal','pierce','storm'].map(lookup)
const empty=()=>({seat:0,draft:vacant(),list:[]})
test('Primary damage, bonus health, regeneration and skill power scale independently',()=>{
 const g=new Match({lineup:[{attributes:{str:11,strGain:2.5,agi:10,int:20,primary:'str'},kit}]})
 const u=g.me
 assert.equal(u.atk,100);assert.equal(u.max,1318);assert.equal(u.mpMax,760)
 assert.equal(u.armor,7.5);assert.equal(u.as,.08)
 assert.equal(u.ap,.05);assert.equal(u.manaRegen,7.2)
 g.gain(u,expTo(u));assert.equal(u.max,1447);assert.equal(u.atk,108.5)
 g.buy(u,4);assert.equal(u.atk,130.5);g.sell(2);assert.equal(u.atk,108.5)
 assert.equal(u.regen,6.08)
})
test('Charge cooldown is sequential, keeps partial progress and cannot overdraw',()=>{
 const g=new Match(),u=g.me
 u.kit[0]=ability({id:'guard',charges:3,levels:[{},{cd:3,mp:20,power:100}]})
 assert(cast(g,u,0,u));assert.equal(available(u,0),2)
 recover(u,0,1,false)
 assert(cast(g,u,0,u));assert(cast(g,u,0,u));assert.equal(u.cd[0],2)
 assert(!cast(g,u,0,u));assert.equal(u.mp,460)
 recover(u,0,5.1,false)
 assert.equal(available(u,0),2);assert(Math.abs(u.cd[0]-2.9)<1e-6)
 recover(u,0,0,true);assert.equal(available(u,0),3);assert.equal(u.cd[0],0)
})
test('Custom range, radius, cooldown and cost are applied to cast geometry and retained across export',async()=>{
 const session=beginTraining(empty(),1,kit)
 changeMechanism({...session,tab:'0'},'pierce')
 session.tab='0'
 for(const [key,v] of Object.entries({range:19,radius:2.5,cd:.4,mp:0}))setField(session,'rank.1.'+key,v)
 setField(session,'charges',2)
 const r=commitTraining(empty(),session)
 const pack=await readLineup([new File([JSON.stringify(exportPack(r.list,r.draft))],'test.json')])
 const g=new Match({lineup:pack.list}),a=g.me
 assert.equal(skillAt(a,0).range,19)
 assert(cast(g,a,0,g.teams[1][0]));assert.equal(a.mp,a.mpMax);assert.equal(a.cd[0],.4)
 assert.equal(g.missiles[0].remain,19);assert.equal(g.missiles[0].r,2.5)
 assert.equal(available(a,0),1)
})
test('All 50 mechanisms can be edited and applied independently across all ten seats',()=>{
 let roster=empty()
 for(let i=0;i<skills.length;i++){
  roster.seat=i%10
  const s=beginTraining(roster,1,kit)
  s.tab='0';changeMechanism(s,skills[i].id)
  setField(s,'attributes.str',i)
  roster=commitTraining(roster,s)
  const g=new Match({lineup:roster.draft.map(k=>roster.list[k])})
  const unit=g.bots[i%10]
  assert.equal(unit.kit[0].id,skills[i].id)
  assert.equal(unit.pointsByType.str,i)
 }
 assert.equal(roster.list.length,10)
})
test('Training form rejects out-of-bounds attributes, charge counts and radii',()=>{
 assert.throws(()=>training({strGain:999}))
 assert.throws(()=>training({primary:'hp'}))
 assert.throws(()=>ability({id:'crit',charges:3}))
 assert.throws(()=>ability({id:'stun',charges:1.5}))
 assert.throws(()=>ability({id:'storm',levels:[{radius:40}]}))
})
