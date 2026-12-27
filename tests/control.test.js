import {test} from 'node:test'
import assert from 'node:assert/strict'
import {pt,distance} from '../src/data.js'
import {Match} from '../src/game.js'
import {cast} from '../src/spells.js'
import {formation} from '../src/control.js'

function setup(){
 const g=new Match({practice:true,kit:['summon','clone','guard','storm']})
 const u=g.me
 cast(g,u,0,u);cast(g,u,1,u)
 return {g,u,ctrl:g.control,pets:g.control.pets()}
}
test('Only owned, living, mobile companions can join the selection',()=>{
 const {g,u,ctrl,pets}=setup()
 assert.equal(pets.length,3)
 const enemies=g.teams[1][0]
 const tower=g.place(u,u,'totem',50)
 const hostile=g.add('summon',1,u,{owner:enemies})
 assert.equal(ctrl.pick(tower),false)
 assert.equal(ctrl.pick(hostile),false)
 assert.equal(ctrl.pick(enemies),false)
 ctrl.pick([pets[0],enemies,pets[0],tower,u])
 assert.deepEqual(ctrl.selected.map(v=>v.id),[u.id,pets[0].id])
 ctrl.pick(pets[1],true);ctrl.pick(pets[0],true)
 assert.deepEqual(ctrl.selected.map(v=>v.id),[u.id,pets[1].id])
 ctrl.pick('next');assert.equal(ctrl.selected[0],pets[0])
 ctrl.pick('next');assert.equal(ctrl.selected[0],pets[1])
})
test('An independently directed companion can scout and queue orders without breaking player recall',()=>{
 const {g,u,ctrl,pets:[a,b]}=setup()
 g.back()
 ctrl.pick(a)
 const origin=pt(a.x,a.z)
 g.command(pt(a.x-6,a.z),null)
 g.command(pt(a.x-7,a.z+3),null,'move',true)
 assert.equal(ctrl.queue(a).length,1)
 assert.equal(g.queue.length,0)
 assert.equal(u.recall,3)
 assert(!b.manual)
 ctrl.pick('main')
 for(let i=0;i<60;i++)g.think(a,1/30)
 assert(distance(a,origin)>6)
 assert.equal(ctrl.queue(a).length,0)
 assert.equal(u.recall,3)
 assert.equal(a.order,null)
 ctrl.rally();assert(!a.manual);assert(a.returning)
 const before=distance(a,u)
 for(let i=0;i<45;i++)g.think(a,1/30)
 assert(distance(a,u)<before)
 assert.equal(a.returning,false)
})
test('Group moves keep formation and issue independent orders for every selected unit',()=>{
 const {g,u,ctrl,pets}=setup(),p=pt(-15,11)
 ctrl.pick('all');g.command(p,null)
 const plans=[u,...pets].map(v=>v.order.p)
 for(let i=0;i<plans.length;i++)for(let j=i+1;j<plans.length;j++)assert(distance(plans[i],plans[j])>1.5)
 assert.deepEqual(formation([u],p),[p])
 g.command(pt(-14,16),null,'attack',true)
 for(const v of [u,...pets])assert.equal(ctrl.queue(v).length,1)
 ctrl.pick('pets')
 g.command(u,null,'hold')
 assert(pets.every(v=>v.order.mode==='hold'&&!ctrl.queue(v).length))
 assert.equal(u.order.mode,'move');assert.equal(g.queue.length,1)
})
test('Steering and focus fire apply to the selected units, not the whole team',()=>{
 const {g,u,ctrl,pets}=setup(),target=g.teams[1][0]
 ctrl.pick('pets')
 g.steer(pt(-1,0));assert(pets.every(v=>v.order.mode==='steer'))
 ctrl.pick('next');assert(pets.every(v=>!v.order))
 ctrl.pick('pets')
 Object.assign(target,pt(u.x+2,u.z+2))
 g.vision();assert(g.strike())
 assert(pets.every(v=>v.order.target===target))
 assert.equal(u.order,null)
 target.visible[0]=false
 g.think(pets[0],1/30)
 assert.equal(pets[0].order,null)
})
test('Control survives the owner dying, returns after expiry, and grants no command to a dead unit',()=>{
 const {g,u,ctrl,pets}=setup()
 for(const pet of pets)pet.life=.02
 ctrl.pick('pets')
 g.step(.05)
 assert.equal(ctrl.selected[0],u)
 assert.equal(ctrl.pets().length,0)
 assert.equal(ctrl.pick(pets[0]),false)
 u.cd[0]=0;cast(g,u,0,u)
 const [a]=ctrl.pets()
 g.hurt(g.teams[1][0],u,20000,'pure')
 g.step(.05)
 assert.equal(ctrl.selected[0],a)
 g.command(pt(12,13),null)
 assert.equal(a.order.mode,'move')
 g.revive(u);ctrl.pick('main')
 assert.equal(ctrl.selected[0],u)
})
test('Damage and last hits by summons are credited to the owner',()=>{
 const {g,u,pets:[a]}=setup(),creep=g.units.find(v=>v.team===1&&v.creep)
 const hp=creep.hp
 g.hitTarget(a,creep,10000,1)
 assert.equal(u.damage,hp);assert.equal(u.last,1)
})
