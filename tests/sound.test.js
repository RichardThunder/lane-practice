import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/game.js'
import {cast} from '../src/spells.js'
import {skills,lookup,pt} from '../src/data.js'
import {designs,readBank,mix} from '../src/foley.js'
import {attackSounds} from '../src/sound.js'

const heard=(g)=>g.events.filter(e=>e.type==='sound').map(e=>e.key)
function setup(){
 const g=new Match(),u=g.me,v=g.teams[1][0]
 Object.assign(v,pt(u.x+4,u.z))
 g.vision();g.events=[]
 return {g,u,v}
}
test('All skill and attack cues render non-silent, distinct audio below clipping with a clean tail',()=>{
 const bank=readBank(readFileSync('assets/foley.pcm')),fingerprints=new Set()
 for(const key of [...skills.map(s=>s.id),...Object.keys(attackSounds),'tick','move','discharge','thunder']){
  assert(designs[key],key)
  const a=mix(key,bank),energy=a.reduce((sum,v)=>sum+v*v,0)/a.length
  assert(energy>.0005&&energy<.08,key)
  assert(a.every(v=>Number.isFinite(v)&&Math.abs(v)<.9),key)
  assert(Math.abs(a.at(-1))<.01,key)
  const signature=a.length+' '+energy.toFixed(7)
  assert(!fingerprints.has(signature),key)
  fingerprints.add(signature)
 }
})
test('42 active effects play once on success and never on a failed cast',()=>{
 const active=skills.filter(s=>s.aim!=='passive')
 assert.equal(active.length,42)
 for(const skill of active){
  const {g,u,v}=setup()
  u.kit[0]=skill
  u.cd[0]=1
  assert.equal(cast(g,u,0,v),false)
  assert.deepEqual(heard(g),[])
  u.cd[0]=0
  assert(cast(g,u,0,v))
  assert.equal(heard(g).filter(k=>k===skill.id).length,1,skill.id)
 }
})
test('Cancelled windup, disjointed missile, normal melee and structure impact sound at the right phases',()=>{
 const {g,u,v}=setup()
 g.attack(u,v,0);g.cancelAction(u)
 assert.deepEqual(heard(g),[])
 g.attack(u,v,0);g.finishAttack(u,.5)
 assert.deepEqual(heard(g),['ranged'])
 v.disjoint=1;g.moveMissiles(.9)
 assert.deepEqual(heard(g),['ranged'])
 u.wait=0;u.range=3.8
 g.attack(u,v,0);g.finishAttack(u,.5)
 assert.deepEqual(heard(g),['ranged','melee','impact'])
 const tower=g.buildings.find(t=>t.team===1&&t.kind==='tower'&&!g.locked(t))
 g.hitTarget(u,tower,100,4)
 assert.equal(heard(g).at(-1),'stone')
 g.hitTarget(tower,u,100,1)
 assert.equal(heard(g).at(-1),'impact')
})
test('Passive cues follow actual proc, heal, shared aura, recovery and life-saving events',()=>{
 const {g,u,v}=setup()
 u.kit=['crit','cleave','leech','bash'].map(lookup);u.hp-=200
 const creep=g.units.find(t=>t.creep&&t.team===1)
 Object.assign(creep,pt(v.x+1,v.z))
 g.hitTarget(u,v,60,3)
 for(const skill of ['crit','cleave','leech'])assert(heard(g).includes(skill),skill)
 assert(!heard(g).includes('bash'))
 g.hitTarget(u,v,40,4);assert(heard(g).includes('bash'))
 v.kit[0]=lookup('evade');g.random=()=>0
 const before=v.hp
 g.hitTarget(u,v,50,6)
 assert.equal(before,v.hp);assert.equal(heard(g).at(-1),'evade')
 u.kit=['aura','regen','revive','blink'].map(lookup)
 g.t=2;Object.assign(g.teams[0][1],pt(u.x,u.z+2));g.vision()
 assert(heard(g).includes('aura'))
 g.step(.03);assert(heard(g).includes('regen'))
 g.hurt(v,u,u.max*2,'pure')
 assert(heard(g).includes('revive'))
})
test('Interruption prevents the beam release and hidden opponents are inaudible',()=>{
 const {g,u,v}=setup();u.kit[0]=lookup('beam')
 cast(g,u,0,v);g.cancelAction(u)
 assert.deepEqual(heard(g),['beam'])
 u.cd[0]=0;cast(g,u,0,v);g.think(u,.5)
 assert(heard(g).includes('discharge'))
 v.visible[0]=false;g.cue('taunt',v)
 assert(!heard(g).includes('taunt'))
})
