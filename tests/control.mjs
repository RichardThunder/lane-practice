import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {mkdirSync} from 'node:fs'

const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true})
const errors=[]
mkdirSync('.artifacts',{recursive:true})
try{
 for(const touch of [false,true]){
  const p=await browser.newPage({isMobile:touch,hasTouch:touch,viewport:touch?{width:844,height:390}:{width:1440,height:900}})
  p.setDefaultTimeout(7000);p.setDefaultNavigationTimeout(60000)
  p.on('pageerror',e=>{errors.push(e);console.error(e.stack)})
  await p.goto(process.env.GAME_URL||pathToFileURL(resolve('dist/index.html')).href)
  await p.waitForSelector('#loading',{state:'detached'})
  const act=key=>p.locator('[data-do="'+key+'"]').filter({visible:true})[touch?'tap':'click']()
  const state=(key,value)=>p.waitForFunction(([k,v])=>document.querySelector('#squad').dataset[k]===v,[key,String(value)])
  const data=k=>p.locator('#squad').getAttribute('data-'+k)
  const snap=name=>p.screenshot({path:'.artifacts/'+name+'.jpg',quality:90})
  const press=k=>p.keyboard.press(k)
  await act('pause')
  await act('practice-1');await act('restart')
  if(touch)await act('pause')
  await act('kit');await act('pick-summon');await act('choose-1');await act('pick-clone')
  await act('apply')
  if(touch){await p.tap('#s0');await p.tap('#s1')}
  else{await press('q');await press('w')}
  await p.waitForSelector('#squad:not([hidden])')
  await state('count',1)
  const main=await data('unit')
  if(touch){
   await act('select-pets');await state('count',3)
   await act('select-next');await state('count',1)
   assert.notEqual(await data('unit'),main)
   await p.touchscreen.tap(263,230)
   await state('order','move')
   await p.tap('#stop');await state('order','hold')
   await act('select-all');await state('count',4)
   await snap('squad-touch')
   await p.setViewportSize({width:568,height:320})
   await p.waitForTimeout(300)
   await snap('squad-small')
   for(const sel of ['#squad button','#stick','#strike','#lock','#s3','#s0','#info']){
    assert(await p.locator(sel).evaluateAll(els=>els.every(el=>{
     const b=el.getBoundingClientRect()
     return el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))
    })),sel)
   }
   await act('select-auto');await state('group','main')
  }else{
   await press('x');await state('group','next')
   assert.notEqual(await data('unit'),main)
   await p.mouse.click(360,360,{button:'right'})
   await p.keyboard.down('Shift')
   await p.mouse.click(290,620,{button:'right'})
   await p.keyboard.up('Shift')
   await state('queued',1)
   await snap('squad-desktop')
   await press('Shift+x');await state('count',3)
   await press('c');await state('count',4)
   await press('s');await state('order','hold')
   await press('z');await state('group','main')
   await p.mouse.move(275,172);await p.mouse.down()
   await p.mouse.move(1120,667,{steps:6})
   await p.waitForSelector('#dragBox:not([hidden])')
   await snap('squad-box')
   await p.mouse.up();await state('count',4)
   await press('v');await state('group','main')
  }
  assert.equal(await data('unit'),main)
  console.log('Selection, independent orders and rally passed',touch?'touch':'desktop',await p.locator('#version').textContent())
  await p.close()
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
