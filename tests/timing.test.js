import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/game.js'
import {pt,distance} from '../src/data.js'
import {buff,cast} from '../src/spells.js'

function duel(distance=6){
 const g=new Match({kit:['focus','drain','beam','stun'],stats:{range:8,attackPoint:.25,period:1,projectileSpeed:10}})
 const a=g.me,b=g.teams[1][0]
 Object.assign(a,pt(0,0))
 Object.assign(b,pt(distance,0))
 g.vision()
 return {g,a,b}
}
test('Cancel before release wastes no attack, cancellation after release does not remove the missile',()=>{
 const {g,a,b}=duel()
 g.attack(a,b,.1)
 g.think(a,.2)
 assert(a.windup);assert.equal(g.missiles.length,0)
 g.command(a,null,'hold')
 assert(!a.windup);assert.equal(a.wait,0);assert.equal(a.hits,0)
 g.attack(a,b,.05);g.think(a,.25)
 assert.equal(a.hits,1);assert.equal(g.missiles.length,1);assert.equal(a.wait,.75)
 g.command(pt(-3,0),null)
 assert.equal(b.hp,b.max)
 g.moveMissiles(.2);assert.equal(b.hp,b.max)
 g.moveMissiles(.4);assert(b.hp<b.max)
})
test('Attack speed scales both phases, disarm interrupts windup and focus stuns on impact',()=>{
 const {g,a,b}=duel()
 a.as=1
 cast(g,a,0,a);g.attack(a,b,.05)
 assert.equal(a.windup.duration,.125)
 buff(a,'disarm',2);g.think(a,.14)
 assert(a.fx.focus);assert(!a.windup);assert(!b.fx.stun)
 delete a.fx.disarm;g.attack(a,b,.05);g.think(a,.125)
 assert(!a.fx.focus);assert(!b.fx.stun);assert.equal(a.wait,.375)
 g.moveMissiles(1)
 assert(b.fx.stun)
})
test('Blink disjoints incoming attacks while a projectile fired afterwards still connects',()=>{
 const {g,a,b}=duel()
 b.kit[0]={...a.kit[0],id:'blink',aim:'ground',range:10}
 g.attack(a,b,.1);g.think(a,.25)
 assert(cast(g,b,0,pt(5,0)))
 g.moveMissiles(.15)
 assert.equal(g.missiles.length,0)
 assert.equal(b.hp,b.max)
 a.wait=0;g.attack(a,b,.1);g.think(a,.25);g.moveMissiles(1)
 assert(b.hp<b.max)
})
test('Beam requires a full uninterrupted channel, point-blank enemies take damage only on release',()=>{
 const {g,a,b}=duel()
 cast(g,a,2,b);g.think(a,.4)
 assert.equal(b.hp,b.max)
 buff(a,'silence',2);g.think(a,.1)
 assert.equal(b.hp,b.max);assert(!a.channel)
 delete a.fx.silence;a.cd[2]=0
 cast(g,a,2,b);g.think(a,.44)
 assert(!a.channel);assert(b.hp<b.max)
})
test('Drain heals in ticks, not up front, and breaks on distance, movement or loss of vision',()=>{
 for(const cause of ['range','walk','fog']){
  const {g,a,b}=duel()
  a.hp-=500;const start=a.hp
  assert(cast(g,a,1,b));g.think(a,.49);assert.equal(a.hp,start)
  g.think(a,.01);const first=a.hp;assert(first>start)
  if(cause==='range')b.x=30
  if(cause==='walk')g.command(pt(-5,0),null)
  if(cause==='fog')b.visible[0]=false
  g.think(a,.6)
  assert.equal(a.hp,first);assert(!a.channel)
 }
})
test('Out-of-range targeted spell walks toward the selected unit without prematurely spending mana or retargeting',()=>{
 const {g,a,b}=duel(14)
 const adjacent=g.teams[1][1];Object.assign(adjacent,pt(11,0));g.vision()
 const mana=a.mp
 assert(cast(g,a,3,b));assert.equal(a.approach.target,b)
 assert.equal(a.mp,mana);assert.equal(a.cd[3],0)
 for(let i=0;i<25&&a.approach;i++)g.think(a,.05)
 assert(!a.approach);assert(distance(a,b)<=b.r+a.kit[3].range)
 assert(a.mp<mana);assert(a.cd[3]>0);assert(b.fx.stun);assert.equal(adjacent.hp,adjacent.max)
})
test('All three barracks must fall before every lane gets elite waves',()=>{
 const g=new Match()
 const barracks=g.buildings.filter(b=>b.kind==='barracks'&&b.team===1)
 barracks[0].hp=barracks[1].hp=0
 g.spawn()
 assert(!g.units.some(v=>v.elite))
 barracks[2].hp=0;g.wave=3;g.spawn()
 for(let lane=0;lane<3;lane++){
  const army=g.units.filter(v=>v.lane===lane&&v.elite)
  assert.equal(army.length,6);assert(army.every(v=>v.team===0));assert(army.some(v=>v.kind==='siege'))
 }
})
