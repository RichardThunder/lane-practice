import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,bases} from '../src/game.js'
import {skills,distance,pt} from '../src/data.js'
import {cast} from '../src/spells.js'
test('Each of 50 mechanics accepts the appropriate input and stays finite',()=>{
 assert.equal(new Set(skills.map(s=>s.id)).size,50)
 for(const s of skills){
  let g=new Match(),a=g.me,b=g.teams[1][0]
  Object.assign(b,pt(a.x+4,a.z));g.vision()
  a.kit[0]=s
  assert.equal(cast(g,a,0,b),s.aim!=='passive',s.id)
  for(let i=0;i<100;i++)g.step(.05)
  assert(g.units.every(u=>Number.isFinite(u.hp+u.x+u.z+u.mp)),s.id)
 }
})
test('Both teams recall to their own core',()=>{
 let g=new Match()
 for(let t of [0,1]){
  let a=g.teams[t][0];a.recall=.02;g.player(a,.1);assert(distance(a,bases[t])<5)
 }
})
test('Shop discounts components, consumes them and never credits failed buys',()=>{
 let g=new Match(),u=g.me;u.gold=1150
 assert(g.buy(u,3));assert(g.buy(u,8));assert.equal(u.gold,0)
 assert(!g.buy(u,4));assert.equal(u.bag[2].id,8);assert.equal(u.bag[3],null)
})
test('Core is protected until a lane is breached',()=>{
 let g=new Match(),a=g.me,v=g.buildings.find(b=>b.team===1&&b.kind==='base')
 assert.equal(g.hurt(a,v,9999),0)
 for(let b of g.buildings.filter(b=>b.team===1&&b.lane===1).reverse())g.hurt(a,b,9999)
 g.hurt(a,v,9999);assert.equal(g.winner,0)
})
test('Bots can finish an entire match',()=>{
 let g=new Match();g.me.auto=true
 for(let i=0;i<15*900&&g.winner===null;i++){g.step(1/15);g.events.length=0}
 assert.notEqual(g.winner,null)
 console.log('match',Math.ceil(g.t),g.score,g.winner)
})
