import {glb} from './model.js'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true})
const errors=[]
mkdirSync('.artifacts',{recursive:true})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 page.on('pageerror',e=>{console.error(e.stack);errors.push(e)})
 page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,180))})
 const start=Date.now()
 await page.goto(process.env.GAME_URL||pathToFileURL(resolve('dist/index.html')).href,{waitUntil:'load'})
 await page.waitForSelector('#loading',{state:'detached',timeout:8000})
 console.log('Loaded',Date.now()-start,'ms',await page.locator('#version').innerText())
 const shot=async(name)=>{await page.waitForTimeout(275);await page.screenshot({path:'.artifacts/'+name+'.jpg',quality:89})}
 await shot('first')
 await page.mouse.move(890,327)
 await page.keyboard.press('q')
 await page.waitForTimeout(680)
 await page.keyboard.press('r')
 await shot('combat')
 await page.mouse.click(641,431,{button:'right'})
 await page.waitForTimeout(800)
 await page.keyboard.press('p')
 await shot('shop')
 await page.click('[data-do=buy-3]')
 assert.equal(await page.locator('#coin').textContent(),String(Number((await page.locator('h2').innerText()).match(/\d+/)[0])))
 await page.keyboard.press('Escape')
 await page.click('[data-do=kit]')
 await page.click('[data-do=pick-chain]')
 await page.click('[data-do=apply]')
 assert.equal(await page.locator('#s0').getAttribute('data-skill'),'chain')
 await page.keyboard.press('Escape')
 await page.click('[data-do=practice-1]')
 await page.click('[data-do=restart]')
 await page.keyboard.press('Escape')
 await page.click('[data-do=models]')
 const cfg={units:[{model:'unit.glb',name:'导入测试',stats:{hp:1555,attack:123},skills:['jump','leech','haste','summon']}]}
 await page.setInputFiles('#files',[{name:'unit.glb',mimeType:'model/gltf-binary',buffer:glb()},{name:'units.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(cfg))}])
 await page.click('[data-do=unit-0]')
 await page.click('[data-do=loadmodel]')
 await page.waitForSelector('dialog',{state:'hidden',timeout:4000})
 await shot('import')
 assert.match(await page.locator('#hpNum').innerText(),/1555/)
 assert.equal(await page.locator('#s0').getAttribute('data-skill'),'jump')
 await page.keyboard.press('Escape')
 await page.click('[data-do=models]')
 await page.click('[data-do=unit-reset]')
 await page.click('[data-do=loadmodel]')
 await page.setViewportSize({width:1280,height:720})
 await shot('small')
 await page.setViewportSize({width:844,height:390})
 await shot('mobile')
 assert.equal(errors.length,0)
 console.log('Browser checks passed')
}finally{await browser.close()}
