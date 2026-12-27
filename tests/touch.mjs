import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true})
const errors=[]
const portrait={width:390,height:844}, landscape={width:844,height:390}
mkdirSync('.artifacts',{recursive:true})
try{
 const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:portrait,deviceScaleFactor:2})
 const client=await p.context().newCDPSession(p)
 p.setDefaultTimeout(5500)
 p.setDefaultNavigationTimeout(60000)
 p.on('pageerror',e=>{errors.push(e);console.error(e.stack)})
 const send=(type,...touchPoints)=>client.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints})
 const read=sel=>p.locator(sel).textContent()
 const xy=async(sel,id)=>{
  const b=await p.locator(sel).boundingBox()
  assert(b,sel)
  return {id,x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)}
 }
 const shot=name=>p.screenshot({path:'.artifacts/'+name+'.jpg',quality:88,scale:'css'})
 const doubleTap=async sel=>{
  const point=await xy(sel,1)
  await p.evaluate(()=>{
   window.ends=[]
   const record=e=>{
    window.ends.push(e.defaultPrevented)
    if(window.ends.length===2)document.removeEventListener('touchend',record)
   }
   document.addEventListener('touchend',record)
  })
  // Keep the physical tap interval fixed even on software-rendered CI machines.
  const now=Date.now()/1000
  for(const timestamp of [now,now+.16]){
   await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point],timestamp})
   await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[],timestamp:timestamp+.06})
  }
  assert.deepEqual(await p.evaluate(()=>window.ends),[false,true],sel+' should cancel browser zoom on the second tap')
  assert.equal(await p.evaluate(()=>visualViewport.scale),1)
 }
 const pause='[data-do="pause"]'
 await p.goto(process.env.GAME_URL||pathToFileURL(resolve('dist/index.html')).href,{waitUntil:'load'})
 await p.waitForSelector('#loading',{state:'detached'})
 await p.waitForSelector('#rotate[open]')
 await doubleTap('#rotateTitle')
 await p.keyboard.press('Escape')
 await p.keyboard.press('q')
 await p.touchscreen.tap(180,355)
 await p.waitForTimeout(1100)
 assert(await p.isVisible('#rotate'))
 assert.equal(await read('#time'),'00:00')
 await shot('portrait-lock')
 for(const [width,height] of [[568,320],[667,375],[932,430],[844,390]]){
  await p.setViewportSize({width,height})
  await p.waitForSelector('#rotate',{state:'hidden'})
  const checks=await p.evaluate(()=>{
   const keys=['#s0','#s1','#s2','#s3','#stick','#strike','#stop','#buy','#mini','#lock','#tp','#fort','#b0','#b5','[data-do=pause]','[data-do=back]']
   return keys.filter(key=>{
    const el=document.querySelector(key),b=el.getBoundingClientRect()
    return b.x<0||b.y<0||b.right>innerWidth||b.bottom>innerHeight||!el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))
   })
  })
  assert.deepEqual(checks,[],'inaccessible controls at '+width+' '+checks)
 }
 await shot('landscape')
 assert.deepEqual(await p.evaluate(()=>['#hud','#lock svg','#b0 .art','#scene','#stick i','#strike svg','#tp','#s0 .art']
  .filter(sel=>getComputedStyle(document.querySelector(sel)).touchAction!=='none')),[])
 await doubleTap('#tp')
 assert.equal(await read('#tp'),'传送','both taps toggle teleport targeting')
 await doubleTap('#s3')
 assert(!await p.isVisible('#abort'),'a second skill tap cancels targeting')
 await doubleTap('#lock')
 const left=await xy('#stick',1),right=await xy('#s0',2)
 await send('Start',left)
 left.x+=38
 await send('Move',left)
 await send('Start',left,right)
 await send('Move',left,{...right,x:right.x+56,y:right.y-58})
 await p.waitForSelector('#stick.pressed')
 await p.waitForSelector('#s0.aim')
 await shot('dual-touch')
 await send('End',{...right,x:right.x+56,y:right.y-58})
 await p.waitForFunction(()=>!!document.querySelector('#s0 .cd').textContent)
 await send('End')
 assert(!(await p.isVisible('#stick.pressed')))
 await p.waitForFunction(()=>document.querySelector('#time').textContent!=='00:00')
 await p.setViewportSize(portrait)
 await p.waitForSelector('#rotate[open]')
 const time=await read('#time'),mana=await read('#mpNum')
 await p.keyboard.press('e')
 await p.keyboard.press('Escape')
 await p.touchscreen.tap(195,420)
 await p.waitForTimeout(1200)
 assert.equal(await read('#time'),time)
 assert.equal(await read('#mpNum'),mana)
 await p.setViewportSize(landscape)
 await p.waitForFunction(t=>document.querySelector('#time').textContent!==t,time)
 const ult=await xy('#s3',4)
 await send('Start',ult)
 await send('Move',{...ult,x:ult.x-65})
 await send('Move',ult)
 await send('End')
 assert.equal(await read('#s3 .cd'),'')
 assert(!(await p.isVisible('#abort')))
 await p.tap('#s3')
 await p.waitForSelector('#s3.aim')
 await p.tap('#abort')
 await p.waitForSelector('#s3.aim',{state:'hidden'})
 await p.tap('#s2')
 await p.waitForFunction(()=>!!document.querySelector('#s2 .cd').textContent)
 await p.tap('#stop')
 await p.tap('#strike')
 const one={id:1,x:375,y:205},two={id:2,x:475,y:205}
 await send('Start',one,two)
 await send('Move',{...one,x:345},{...two,x:505})
 await send('End')
 await p.tap('#mini')
 await p.tap('#lock')
 await p.tap('#buy')
 await p.waitForSelector('#modal[open]')
 await shot('touch-shop')
 const coins=Number(await read('#coin'))
 await doubleTap('[data-do=buy-0]')
 assert.equal(Number(await read('#coin')),coins-180,'two purchases, no missing or duplicate click')
 const swipe=await xy('[data-do=buy-8]',1)
 await send('Start',swipe)
 for(const dy of [16,38,70,110])await send('Move',{...swipe,y:swipe.y-dy})
 await send('End')
 await p.waitForFunction(()=>document.querySelector('#modal').scrollTop>0)
 assert.equal(Number(await read('#coin')),coins-180,'scrolling should not buy an item')
 await p.evaluate(()=>document.querySelector('#modal').scrollTop=0)
 await p.tap('[data-do=buy-3]')
 await p.tap('h2 [data-do=close]')
 await p.tap(pause)
 await p.setViewportSize(portrait)
 await p.waitForSelector('#rotate[open]')
 await p.keyboard.press('Escape')
 assert(await p.isVisible('#rotate'))
 await p.setViewportSize(landscape)
 await p.waitForSelector('#rotate',{state:'hidden'})
 assert(await p.isVisible('#modal[open]'))
 await p.tap('[data-do=practice-1]')
 await p.tap('[data-do=restart]')
 await p.tap(pause)
 await p.tap('[data-do=free]')
 assert.match(await read('[data-do=free]'),/关/)
 await p.tap('h2 [data-do=close]')
 await doubleTap('#scene')
 await p.waitForFunction(()=>document.querySelector('#time').textContent!=='00:00')
 assert.equal(errors.length,0)
 console.log('Landscape lock, simultaneous controls, casting, touch menus passed',await read('#version'))
}finally{await browser.close()}
