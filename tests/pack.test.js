import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parsePack,validateGLB} from '../src/pack.js'
import {Match} from '../src/game.js'
import {glb} from './model.js'
const model=new File([glb()],'test.glb')
const json=units=>new File([JSON.stringify({units})],'units.json')
const data={name:'装载测试',model:model.name,stats:{hp:911,attack:80,range:2},skills:[{id:'pierce',mp:27,power:123},'haste','heal','clone']}
test('50 local records load lazily and keep configured stats and spells after purchase',async()=>{
 let list=await parsePack([model,json(Array.from({length:50},(_,i)=>({...data,name:'测试 '+i})))])
 assert.equal(list.length,50)
 const {stats,kit}=list[49],g=new Match({stats,kit})
 assert.equal(g.me.max,911);assert.equal(g.me.kit[0].mp,27);assert.equal(g.me.kit[0].power,123)
 g.buy(g.me,4);assert.equal(g.me.atk,102);assert.equal(g.me.max,911)
})
test('Invalid profiles are rejected and external image references cannot load',async()=>{
 validateGLB(await model.arrayBuffer())
 assert.throws(()=>validateGLB(glb('https://example.com/x.png').buffer))
 for(let extra of [{stats:{hp:-1}},{model:'missing.glb'},{name:'<b>X</b>'},{skills:['ice','ice','heal','guard']},{skills:['x','y','z','w']}]){
  await assert.rejects(parsePack([model,json([{...data,...extra}])]))
 }
})
