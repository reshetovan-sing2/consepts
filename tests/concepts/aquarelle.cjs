const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium,firefox,webkit}=require('playwright');
const file=path.resolve(__dirname,'../../concepts/akvarel.html');
const out=process.env.CONCEPT_CHECK_OUTPUT_DIR||path.resolve(__dirname,'../../../checks/aquarelle');
fs.mkdirSync(out,{recursive:true});
const html=fs.readFileSync(file,'utf8');
assert.match(html,/<!doctype html>/i);
assert.match(html,/<html lang="ru"/);
assert.match(html,/name="robots" content="noindex/);
assert.doesNotMatch(html,/prefers-reduced-motion|localStorage|sessionStorage|indexedDB|sendBeacon|\bfetch\s*\(|XMLHttpRequest|<!--|\/\*|navigator.clipboard/);
assert.doesNotMatch(html,/(?:src|href)=["'](?:https?:|\/\/|mailto:|tel:|img\/)/);
async function run(engine,name){
 let browser;
 try{browser=await engine.launch({headless:true,args:name==='chromium'?['--no-sandbox']:[]});}catch(error){if(name==='webkit' && /missing dependencies|Host system|lib.*\.so/.test(error.message)){console.log('webkit: SKIP missing system libraries');return;}throw error;}
 try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 const errors=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
 await page.goto('file://'+file);
 assert.equal(await page.locator('h1').count(),1);
 const ids=await page.locator('[id]').evaluateAll(es=>es.map(e=>e.id));assert.equal(new Set(ids).size,ids.length);
 for(const id of await page.locator('a[href^="#"]').evaluateAll(es=>es.map(e=>e.hash.slice(1))))assert.ok(ids.includes(id),id);
 assert.equal(await page.locator('form').count(),0);
 for(let i=0;i<7;i++){
 await page.locator('[data-topic="'+i+'"]').click();
 assert.equal(await page.locator('#topic-'+i).getAttribute('aria-selected'),'true');
 assert.equal(await page.locator('#voices details').count(),4);
 }
 await page.locator('#topic-6').focus();await page.keyboard.press('Home');assert.equal(await page.locator('#topic-0').getAttribute('aria-selected'),'true');
 await page.locator('#event').fill('<img src=x onerror=alert(1)> Мы молчали за ужином.');
 await page.getByRole('button',{name:'Дальше'}).first().click();assert.equal(await page.evaluate(()=>document.activeElement.id),'feeling');
 await page.locator('#feeling').fill('Мне одиноко.');
 await page.getByRole('button',{name:'Дальше'}).click();
 await page.locator('#request').fill('Давай поужинаем без телефонов.');
 await page.locator('#finish-practice').click();
 assert.match(await page.locator('#letter').inputValue(),/Мы молчали/);
 assert.equal(await page.locator('#letter-sheet img').count(),0);
 await page.locator('#letter').fill('Мои собственные слова');
 await page.locator('#compose').click();assert.ok(await page.locator('#replace-confirm').isVisible());
 await page.locator('#keep-letter').click();assert.equal(await page.locator('#letter').inputValue(),'Мои собственные слова');
 await page.locator('#compose').click();await page.locator('#replace-letter').click();assert.match(await page.locator('#letter').inputValue(),/Давай поужинаем/);
 await page.locator('#ask-clear').click();await page.locator('#cancel-clear').click();assert.notEqual(await page.locator('#event').inputValue(),'');
 await page.locator('#ask-clear').click();await page.locator('#clear-practice').click();assert.equal(await page.locator('#event').inputValue(),'');
 await page.locator('#event').fill('Личное');await page.reload();assert.equal(await page.locator('#event').inputValue(),'');
 await page.locator('#event').fill('Личное');await page.goto('about:blank');await page.goBack();assert.equal(await page.locator('#event').inputValue(),'');
 await page.locator('[data-book-format="couple"]').click();assert.equal(await page.locator('input[name="meeting-format"]:checked').inputValue(),'couple');
 await page.locator('#show-booking').click();assert.match(await page.locator('#booking-summary').textContent(),/7 000/);assert.equal(await page.evaluate(()=>document.activeElement.id),'booking-output');
 await page.locator('#back-booking').click();assert.ok(await page.locator('#show-booking').isVisible());
 for(const [width,height] of [[320,844],[390,844],[768,1000],[844,390],[1440,1000],[1920,1080]]){
 await page.setViewportSize({width,height});await page.evaluate(()=>scrollTo(0,0));
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' overflow '+width);
 for(const el of await page.locator('button,textarea,summary,input').all()){
 if(!await el.isVisible())continue;const b=await el.boundingBox();assert.ok(b.x>=-1&&b.x+b.width<=width+1,`control ${width}: ${await el.getAttribute('id')}`);
 }
 if(name==='chromium')await page.screenshot({path:path.join(out,width+'.png'),fullPage:true});
 }
 await page.setViewportSize({width:390,height:844});
 await page.locator('.menu-toggle').click();assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'),'true');await page.keyboard.press('Escape');assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'),'false');
 await page.locator('#event').fill('Я'.repeat(1800));await page.locator('#finish-practice').evaluate(e=>e.click());
 assert.equal((await page.locator('#letter').inputValue()).length,1800);
 for(const width of [320,390]){
 await page.setViewportSize({width,height:844});await page.evaluate(()=>document.documentElement.style.fontSize='200%');
 if(!await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)) console.log('OVERFLOW',name,width,await page.locator('body *').evaluateAll(es=>es.map(e=>({tag:e.tagName,id:e.id,cls:e.getAttribute('class'),x:e.getBoundingClientRect().x,right:e.getBoundingClientRect().right})).filter(e=>e.x < -1 || e.right > innerWidth+1)));
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' text 200% '+width);
 }
 await page.evaluate(()=>document.documentElement.style.fontSize='');
 await page.emulateMedia({reducedMotion:'reduce'});assert.notEqual(await page.locator('.hero-art svg').evaluate(e=>getComputedStyle(e).animationName),'none');
 assert.deepEqual(errors,[]);assert.ok(requests.every(u=>u.startsWith('file:')||u.startsWith('data:')));
 assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
 const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:844}});
 const nojs=await context.newPage();await nojs.goto('file://'+file);
 assert.ok(await nojs.locator('#formats-title').isVisible());assert.ok(await nojs.locator('.without-js').isVisible());assert.equal(await nojs.locator('form').count(),0);
 if(name==='chromium'){
 await page.locator('#event').fill('Вчера мы молчали за ужином.');await page.locator('#finish-practice').evaluate(e=>e.click());
 await page.locator('#practice').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(out,'practice.png')});console.log('PREVIEW_PRACTICE '+(await page.screenshot({type:'jpeg',quality:55})).toString('base64'));
 await page.setViewportSize({width:1440,height:1000});
 for(const id of ['about','situations','practice','formats','booking']){await page.locator('#'+id).evaluate(e=>scrollTo({top:e.offsetTop-80,behavior:'instant'}));await page.waitForTimeout(250);console.log('PREVIEW_SECTION_'+id+' '+(await page.screenshot({type:'jpeg',quality:50})).toString('base64'));}
 await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await page.waitForTimeout(700);
 console.log('PREVIEW_DESKTOP '+(await page.screenshot({type:'jpeg',quality:55})).toString('base64'));
 await page.setViewportSize({width:390,height:844});await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(700);
 console.log('PREVIEW_MOBILE '+(await page.screenshot({type:'jpeg',quality:55})).toString('base64'));
 }
 console.log(name+': PASS scenarios, keyboard, draft edit/replace/reset, booking, privacy, reload/history, 6 viewports, text 200%, animation, no-JS');
 }finally{await browser.close();}
}
(async()=>{for(const [name,engine] of Object.entries({chromium,firefox,webkit}))await run(engine,name);})().catch(e=>{console.error(e);process.exitCode=1;});
