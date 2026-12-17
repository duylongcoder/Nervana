import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {mkdirSync} from 'node:fs'
mkdirSync('test-output',{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({offline:true,viewport:{width:1360,height:900}})
 const errors=[]
 p.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url())})
 p.on('pageerror',err=>{console.error(err);errors.push(err.message)})
 p.on('console',msg=>{if(msg.type()==='error'){console.error(msg.text().slice(0,1600));errors.push(msg.text())}})
 const snap=async n=>{
  await p.screenshot({path:'test-output/hero-'+n+'.jpg',quality:96});console.log(n)
 }
 await p.goto(pathToFileURL('Nervana-Player.html').href)
 await p.evaluate(()=>document.fonts.ready)
 await p.locator('#notice').waitFor({state:'hidden',timeout:6000})
 await p.keyboard.press('Space')
 await snap('front')
 const settle=async()=>p.evaluate(()=>new Promise(resolve=>{let i=0;function run(){if(++i>3)resolve();else requestAnimationFrame(run)}run()}))
 const click=async id=>{await p.click('#'+id);await settle()}
 await click('head');await snap('head')
 await click('chest');await snap('chest')
 await click('reset')
 async function turn(dx,dy){
   await p.mouse.move(620,400);await p.mouse.down();await p.mouse.move(620+dx,400+dy);await p.mouse.up()
   await settle()
 }
 await turn(311,14);await snap('back')
 await turn(-160,49);await snap('side')
 await click('light');await snap('warm')
 await click('reset')
 await click('light');await snap('bright')
 await click('light')
 for(const state of ['run','attack','parry','crescent','portrait']){
  const selector='[data-state="'+state+'"]'
  await p.locator(selector).dispatchEvent("click")
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  await p.keyboard.press('Space')
  assert.equal(await p.getAttribute(selector,'aria-pressed'),'true')
  await snap(state)
 }
 await click('spin');assert.equal(await p.getAttribute('#spin','aria-pressed'),'true')
 await p.setViewportSize({width:1024,height:650})
 await click('reset');await snap('small')
 assert.deepEqual(errors,[])
 console.log('PASS player preview offline')
}finally{await browser.close()}
