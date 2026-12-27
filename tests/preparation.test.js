import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/game.js'
import {ability} from '../src/pack.js'
import {cast,available} from '../src/spells.js'
import {pt} from '../src/data.js'

function setup(id='guard'){
 const g=new Match(),u=g.me,v=g.teams[1][0]
 Object.assign(v,pt(u.x+4,u.z))
 g.vision()
 u.kit[0]=ability({id,charges:2,levels:[{},{mp:25,hpCost:120,cd:8,castPoint:.5}]})
 return {g,u,v}
}
test('Costs, charge, effect, sound and cooldown all start at release',()=>{
 const {g,u}=setup()
 assert(cast(g,u,0,u))
 g.think(u,.49)
 assert(u.channel.preparing);assert.equal(u.hp,u.max);assert.equal(u.mp,u.mpMax)
 assert(!u.fx.shield);assert.equal(available(u,0),2);assert(!g.events.some(e=>e.key==='guard'))
 g.think(u,.01)
 assert.equal(u.hp,u.max-120);assert.equal(u.mp,u.mpMax-25);assert(u.fx.shield)
 assert.equal(available(u,0),1);assert.equal(u.cd[0],8)
 assert.equal(g.events.filter(e=>e.key==='guard').length,1)
})
test('Preparation can be interrupted without payment or retargeting',()=>{
 for(const cause of ['lost','stun','silence','move','range','immune','hp']){
  const {g,u,v}=setup('stun')
  assert(cast(g,u,0,v))
  if(cause==='lost')v.visible[0]=false
  if(cause==='range')v.x+=30
  if(cause==='move')g.command(pt(0,0))
  if(cause==='immune')v.fx.immune={time:1}
  if(cause==='stun'||cause==='silence')u.fx[cause]={time:1}
  if(cause==='hp')u.hp=120
  g.think(u,.55)
  assert(!u.approach&&!u.channel&&!v.fx.stun,cause)
  assert.equal(u.mp,u.mpMax);assert.equal(available(u,0),2)
 }
})
test('Delayed channel is a second phase, interrupting it does not refund payment',()=>{
 const {g,u,v}=setup('drain')
 cast(g,u,0,v);g.think(u,.5)
 assert(u.channel&&!u.channel.preparing)
 g.command(u,null,'hold')
 assert.equal(u.channel,null);assert.equal(u.mp,u.mpMax-25);assert.equal(u.hp,u.max-120)
})
test('Training free casts skip costs but retain the cast time',()=>{
 const {g,u}=setup()
 u.hp=120;assert(!cast(g,u,0,u));g.free=true
 assert(cast(g,u,0,u));assert(!u.fx.shield)
 g.think(u,.5);assert(u.fx.shield);assert.equal(u.hp,120);assert.equal(u.cd[0],0)
 assert.throws(()=>ability({id:'guard',castPoint:10}))
 assert.throws(()=>ability({id:'guard',levels:[{hpCost:-2}]}))
})
