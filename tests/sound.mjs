import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {skills} from '../src/data.js'
import {attackSounds} from '../src/sound.js'
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true})
const errors=[]
mkdirSync('.artifacts',{recursive:true})
try{
 const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390}})
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
 // Inspect the buffers submitted to the actual Web Audio engine, including mute behavior.
 await p.addInitScript(()=>{
  const start=AudioBufferSourceNode.prototype.start
  window.testBuffers=[]
  AudioBufferSourceNode.prototype.start=function(...args){
   const a=this.buffer.getChannelData(0)
   window.testBuffers.push(a.length+' '+a.reduce((sum,n)=>sum+n*n,0).toFixed(6))
   return start.apply(this,args)
  }
 })
 await p.goto(process.env.GAME_URL||pathToFileURL(resolve('dist/index.html')).href,{timeout:60000})
 await p.waitForSelector('#loading',{state:'detached'})
 await p.tap('[data-do=pause]')
 await p.tap('[data-do=sounds]')
 await p.screenshot({path:'.artifacts/listen.jpg',quality:91})
 const ids=[...Object.keys(attackSounds),...skills.map(s=>s.id)]
 assert.equal(await p.locator('.audition').count(),ids.length)
 await p.evaluate(()=>window.testBuffers.length=0)
 for(const id of ids)await p.tap('[data-do=playcue-'+id+']')
 const buffers=await p.evaluate(()=>window.testBuffers)
 assert.equal(buffers.length,55);assert.equal(new Set(buffers).size,55)
 await p.tap('#modal [data-do=sound]')
 await p.tap('[data-do=playcue-pierce]')
 assert.equal(await p.evaluate(()=>window.testBuffers.length),55)
 await p.tap('#modal [data-do=sound]')
 await p.tap('#modal h2 button')
 await p.tap('#s2')
 await p.waitForFunction(sig=>window.testBuffers.slice(55).includes(sig),buffers[ids.indexOf('guard')])
 assert.deepEqual(errors,[])
 console.log('55 distinct Web Audio previews, mute and in-game cast passed',await p.locator('#version').textContent())
}finally{await browser.close()}
