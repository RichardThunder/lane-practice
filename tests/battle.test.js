import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/game.js'
import {cast,buff} from '../src/spells.js'
import {distance,pt,rocks} from '../src/data.js'
import {visibleFrom} from '../src/sight.js'

test('Sight changes at night, respects cover, and true sight reveals hidden units',()=>{
 const a={x:0,z:0,kit:[]},v=pt(19,0)
 assert(visibleFrom(a,v,false))
 assert(!visibleFrom(a,v,true))
 assert(!visibleFrom(a,pt(5,0),false,true))
 let h=rocks[0],viewer={x:h.x-6,z:h.z,kit:[]},target=pt(h.x+6,h.z)
 assert(!visibleFrom(viewer,target,false))
 assert(visibleFrom({...viewer,kind:'ward'},target,true,true))
})
test('Moving to a friendly tower takes three seconds. An enemy hit cancels it',()=>{
 const g=new Match(),u=g.me,b=g.buildings.find(v=>v.kind==='tower')
 assert(!g.teleport(g.teams[1][0]))
 assert(g.teleport(b))
 g.player(u,2.95);assert(distance(u,b)>10)
 g.hurt(g.teams[1][0],u,10);assert.equal(u.recall,0);assert(!g.teleport(b))
 g.tp=0;assert(g.teleport(b));g.player(u,3.05)
 assert(distance(u,b)<4);assert.equal(u.recall,0)
})
test('Fortification prevents damage, expires and cannot be spammed',()=>{
 const g=new Match(),b=g.buildings.find(v=>v.kind==='tower'&&v.tier===2)
 assert(g.fortify());assert(!g.fortify())
 assert.equal(g.hurt(g.teams[1][0],b,150),0)
 for(let i=0;i<154;i++)g.step(1/30)
 assert(g.hurt(g.teams[1][0],b,150)>0)
})
test('Shift commands retain order and stop replaces the queue',()=>{
 const g=new Match(),u=g.me
 g.command(pt(0,0));g.command(pt(3,-2),null,'move',true)
 assert.equal(g.queue.length,1);assert.equal(u.order.p.x,0)
 Object.assign(u,pt(0,0));g.player(u,.1);g.player(u,.1)
 assert.equal(u.order.p.x,3)
 g.command(pt(1,1),null,'move',true);g.command(u,null,'hold')
 assert.equal(g.queue.length,0);assert.equal(u.order.mode,'hold')
})
test('A shield absorbs damage, silence blocks active spells, casts respect cooldown',()=>{
 const g=new Match(),u=g.me,b=g.teams[1][0]
 buff(u,'silence',3);assert(!cast(g,u,2,u));delete u.fx.silence
 assert(cast(g,u,2,u));assert(!cast(g,u,2,u));assert.equal(g.hurt(b,u,100),0)
 assert.equal(u.hp,u.max)
 assert(g.hurt(b,u,400)>0)
})
test('Piercing missiles hit each target only once and grant last-hit gold',()=>{
 const g=new Match(),u=g.me
 const soldiers=g.units.filter(v=>v.creep&&v.team)
 for(let [i,v] of soldiers.slice(0,2).entries()){Object.assign(v,pt(u.x+2+i*3,u.z));v.hp=100}
 let gold=u.gold
 assert(cast(g,u,0,pt(u.x+10,u.z)))
 for(let k=0;k<20;k++)g.moveMissiles(.04)
 assert.equal(u.last,2);assert.equal(u.gold,gold+92)
})
test('Only creeps below half health can be denied. Denies grant no gold',()=>{
 const g=new Match(),a=g.me,v=g.units.find(v=>!v.team&&v.creep),gold=a.gold
 g.command(v,v);assert(!a.order.target)
 v.hp=14;g.command(v,v);assert.equal(a.order.target,v)
 g.hitTarget(a,v,140,1);assert.equal(a.denies,1);assert.equal(a.gold,gold)
})
test('Kills, assists, buyback and revival stay consistent',()=>{
 const g=new Match(),enemy=g.teams[1][0]
 g.hurt(g.teams[0][1],enemy,100);g.hurt(g.me,enemy,9999)
 assert.equal(g.teams[0][1].assists,1);assert.equal(g.me.kills,1)
 g.hurt(g.teams[1][1],g.me,9999);assert.equal(g.me.hp,0);g.buyBack()
 assert.equal(g.me.hp,g.me.max);assert(g.me.buyback>0)
})
