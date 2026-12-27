import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/game.js'
import {pt} from '../src/data.js'

test('a joystick interrupts recall and its release leaves unrelated commands intact',()=>{
 const g=new Match(),u=g.me,x=u.x
 g.back()
 g.steer(pt(1,0))
 assert.equal(u.recall,0)
 g.player(u,.1)
 assert.ok(u.x>x)
 g.steer(null)
 assert.equal(u.order,null)
 g.steer(pt(1,0))
 g.command(u,null,'hold')
 g.steer(null)
 assert.equal(u.order.mode,'hold')
})
test('strike selects a visible opponent in range before a closer creep',()=>{
 const g=new Match(),u=g.me
 const bot=g.teams[1][0],creep=g.units.find(v=>v.team===1&&v.creep)
 Object.assign(bot,pt(u.x+6,u.z));bot.visible[0]=true
 Object.assign(creep,pt(u.x+1,u.z));creep.visible[0]=true
 assert.ok(g.strike())
 assert.equal(u.order.target.id,bot.id)
 bot.visible[0]=false
 assert.ok(g.strike())
 assert.equal(u.order.target.id,creep.id)
})
