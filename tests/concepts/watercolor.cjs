const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, firefox, webkit } = require('playwright');
const file = path.resolve(__dirname, '../../concepts/watercolor.html');
const out = process.env.WATERCOLOR_CHECK_OUTPUT_DIR || path.resolve(__dirname, '../../checks/watercolor');
fs.mkdirSync(out, {recursive:true});
const html = fs.readFileSync(file, 'utf8');
assert.match(html, /<!doctype html>/i);
assert.match(html, /<html lang="ru">/);
assert.match(html, /name="robots" content="noindex/);
assert.doesNotMatch(html, /prefers-reduced-motion|localStorage|sessionStorage|indexedDB|sendBeacon|\bfetch\s*\(|XMLHttpRequest|navigator\.clipboard|<!--|\/\*/);
assert.doesNotMatch(html, /(?:src|href)=["'](?:https?:|\/\/|mailto:|tel:)/);
assert.doesNotMatch(html, /<form\b/);
const url = 'file://' + file;
async function overflow(page) {
  const fits=await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
  if(!fits) { console.log('Overflow:',await page.evaluate(()=>({width:innerWidth,elements:Array.from(document.querySelectorAll('body *')).filter(e=>{const r=e.getBoundingClientRect();return r.width && (r.right>innerWidth+1 || r.left < -1)}).map(e=>({tag:e.tagName,cls:e.className,width:e.getBoundingClientRect().width,text:e.textContent.slice(0,60)}))}))); await page.screenshot({path:path.join(out,'overflow-failure.png'),fullPage:true}); }
  assert.ok(fits, 'Нет горизонтального переполнения');
}
async function launch(engine) {
  return engine.launch({headless:true,args:engine === chromium ? ['--no-sandbox'] : []});
}
async function run() {
  const browser = await launch(chromium);
  try {
    const page = await browser.newPage({viewport:{width:1440,height:1000}});
    const errors=[], requests=[];
    page.on('pageerror', e=>errors.push(e.message));
    page.on('request', r=>requests.push(r.url()));
    await page.goto(url);
    assert.equal(await page.locator('h1').count(),1);
    assert.equal(await page.locator('img').evaluateAll(images=>images.every(i=>i.complete && i.naturalWidth > 0)),true);
    assert.equal(await page.locator('[data-needs-js][hidden]').count(),0);
    assert.equal(await page.locator('a').evaluateAll(links=>links.every(a=>a.getAttribute('href').startsWith('#') && document.getElementById(a.getAttribute('href').slice(1)))),true);
    assert.equal(await page.locator('[id]').evaluateAll(nodes=>new Set(nodes.map(n=>n.id)).size === nodes.length),true);
    await page.screenshot({path:path.join(out,'desktop-hero.png')});
    await page.screenshot({path:path.join(out,'desktop-full.png'),fullPage:true});
    for(let i=0;i<7;i++) {
      await page.locator('#topic-'+i).click();
      assert.equal(await page.locator('.situation-tab[aria-selected=true]').count(),1);
      assert.equal(await page.locator('.comparison-row').count(),4);
      assert.equal(await page.locator('.comparison-alternative:visible').count(),0);
      await page.locator('#show-rephrases').click();
      assert.equal(await page.locator('.comparison-alternative:visible').count(),4);
      assert.equal(await page.locator('#hide-rephrases').getAttribute('aria-expanded'),'true');
      await page.locator('#hide-rephrases').click();
      assert.equal(await page.locator('.comparison-alternative:visible').count(),0);
    }
    await page.locator('#topic-0').focus();
    await page.keyboard.press('End');
    assert.equal(await page.locator('#topic-6').getAttribute('aria-selected'),'true');
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.locator('#topic-1').getAttribute('aria-selected'),'true');
    await page.locator('#writing-tab-0').click();
    await page.locator('#writing-tab-0').focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.locator('#writing-tab-1').getAttribute('aria-selected'),'true');
    await page.locator('#writing-tab-0').click();
    const personal='<img src=x onerror=alert(1)> Вчера мы почти не говорили.';
    await page.locator('#event').fill(personal);
    await page.locator('#writing-panel-0 [data-go-step="1"]').click();
    await page.locator('#feeling').fill('Мне было одиноко.');
    await page.locator('[data-go-step="2"]').click();
    await page.locator('#request').fill('Можем поужинать без телефонов?');
    await page.locator('#finish-practice').click();
    assert.equal(await page.locator('#letter').inputValue(),personal+'\n\nМне было одиноко.\n\nМожем поужинать без телефонов?');
    assert.equal(await page.locator('#letter-sheet img').count(),0);
    await page.locator('#letter').fill('Моя собственная редакция');
    await page.locator('#writing-tab-0').click();
    await page.locator('#event').fill('Изменённое событие');
    await page.locator('#compose').click();
    assert.equal(await page.locator('#replace-confirm').isVisible(),true);
    await page.locator('#keep-letter').click();
    assert.equal(await page.locator('#letter').inputValue(),'Моя собственная редакция');
    await page.locator('#compose').click();
    await page.locator('#replace-letter').click();
    assert.match(await page.locator('#letter').inputValue(),/^Изменённое событие/);
    await page.screenshot({path:path.join(out,'desktop-practice.png'),fullPage:true});
    await page.locator('#ask-clear').click();
    await page.locator('#cancel-clear').click();
    assert.notEqual(await page.locator('#letter').inputValue(),'');
    await page.locator('#ask-clear').click();
    await page.locator('#clear-practice').click();
    assert.equal(await page.locator('#letter').inputValue(),'');
    assert.equal(await page.locator('#event').inputValue(),'');
    assert.equal(await page.locator('#feeling').inputValue(),'');
    assert.equal(await page.locator('#request').inputValue(),'');
    await page.locator('#writing-tab-2').click();
    await page.locator('#finish-practice').click();
    assert.match(await page.locator('#letter-status').textContent(),/хотя бы одну/);
    assert.equal(await page.locator('#event').evaluate(e=>e===document.activeElement),true);
    await page.locator('[data-book-format="couple"]').click();
    assert.equal(await page.locator('input[name="meeting-format"]:checked').inputValue(),'couple');
    await page.locator('#preferred-time').selectOption({label:'Будни, вечер'});
    await page.locator('#demo-booking').focus();
    await page.keyboard.press('Enter');
    assert.match(await page.locator('#contact-result').textContent(),/встречу для пары: 80 минут, 7 000 ₽/);
    assert.match(await page.locator('#contact-result').textContent(),/Будни, вечер/);
    assert.equal(await page.locator('#contact-output').evaluate(e=>e===document.activeElement),true);
    await page.locator('#back-booking').click();
    assert.equal(await page.locator('input[value="couple"]').evaluate(e=>e===document.activeElement),true);
    await page.locator('input[value="individual"]').focus();
    await page.keyboard.press('Space');
    await page.locator('#demo-booking').click();
    assert.match(await page.locator('#contact-result').textContent(),/индивидуальную встречу: 50 минут/);
    await page.locator('.gentle-faq summary').first().focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('.gentle-faq details').first().getAttribute('open'),'');
    await page.locator('#writing-tab-0').click();
    await page.locator('#event').fill('Личный ответ для очистки');
    await page.goto('about:blank'); await page.goBack();
    assert.equal(await page.locator('#event').inputValue(),'');
    await page.locator('#event').fill('Повторный ввод');
    await page.reload();
    assert.equal(await page.locator('#event').inputValue(),'');
    assert.equal(await page.locator('input[name="meeting-format"]:checked').inputValue(),'individual');
    assert.equal(await page.evaluate(()=>localStorage.length + sessionStorage.length),0);
    for (const width of [320,390,768,844,1024,1440,1920]) {
      await page.setViewportSize({width,height:width===844 ? 390 : 1000});
      await overflow(page);
      await page.locator('#writing-tab-0').click();
      await page.locator('#event').fill('ОченьДлинноеСловоБезПробелов'.repeat(60).slice(0,1800));
      await page.locator('#writing-tab-2').click(); await page.locator('#finish-practice').click();
      await overflow(page);
      await page.locator('#topic-6').click(); await page.locator('#show-rephrases').click();
      await overflow(page);
      await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
      await page.screenshot({path:path.join(out,'width-'+width+'.png'),fullPage:true});
    }
    await page.setViewportSize({width:390,height:844});
    await page.locator('.menu-toggle').click();
    assert.equal(await page.locator('#mobile-nav').isVisible(),true);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#mobile-nav').isVisible(),false);
    assert.equal(await page.locator('.menu-toggle').evaluate(e=>e===document.activeElement),true);
    await page.evaluate(() => { const sizes=Array.from(document.querySelectorAll('body *')).map(e=>[e,parseFloat(getComputedStyle(e).fontSize)]); sizes.forEach(([e,size])=>e.style.fontSize=(size*2)+'px'); });
    await overflow(page);
    await page.screenshot({path:path.join(out,'mobile-large-text.png'),fullPage:true});
    await page.setViewportSize({width:320,height:844}); await overflow(page);
    await page.screenshot({path:path.join(out,'mobile-large-text-320.png'),fullPage:true});
    await page.emulateMedia({reducedMotion:'reduce'});
    assert.notEqual(await page.locator('.hero-art img').evaluate(e=>getComputedStyle(e).animationName),'none');
    assert.deepEqual(errors,[]);
    assert.deepEqual(requests.filter(u=>!u.startsWith('file:')&&!u.startsWith('data:')),[]);
    const nojs=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:844}});
    const plain=await nojs.newPage(); await plain.goto(url);
    assert.equal(await plain.locator('[data-needs-js]:visible').count(),0);
    assert.equal(await plain.locator('.menu-toggle').isVisible(),false);
    assert.equal(await plain.locator('#formats').isVisible(),true);
    assert.equal(await plain.locator('noscript').last().isVisible(),true);
    await overflow(plain);
    await plain.screenshot({path:path.join(out,'mobile-no-js.png'),fullPage:true});
    await nojs.close();
    console.log('Chromium: interactions, keyboard, privacy, seven widths, long text, 200% text, no-JS, images and network passed');
  } finally {await browser.close();}
  for(const [name,engine] of [['Firefox',firefox],['WebKit',webkit]]) {
    let b;
    try{b=await launch(engine);}catch(e){console.log(name+': unavailable: '+e.message.split('\n')[0]);continue;}
    try{
      const p=await b.newPage({viewport:{width:390,height:844}}); await p.goto(url);
      await p.locator('#event').fill('Один эпизод');
      await p.locator('#writing-tab-2').click(); await p.locator('#finish-practice').click();
      assert.equal(await p.locator('#letter').inputValue(),'Один эпизод'); await overflow(p);
      await p.locator('#demo-booking').click(); assert.equal(await p.locator('#contact-output').isVisible(),true);
      console.log(name+': draft, booking and mobile layout passed');
    }finally{await b.close();}
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
