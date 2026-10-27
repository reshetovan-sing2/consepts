const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium, firefox, webkit} = require('playwright');
const file = path.resolve(__dirname, '../../concepts/scrapbooking.html');
const out = process.env.SCRAPBOOKING_CHECK_OUTPUT_DIR || path.resolve(__dirname, '../../checks/scrapbooking');
fs.mkdirSync(out, {recursive:true});
const html = fs.readFileSync(file, 'utf8');
assert.match(html, /<!doctype html>/i);
assert.match(html, /<html lang="ru">/);
assert.match(html, /name="robots" content="noindex/);
assert.doesNotMatch(html, /prefers-reduced-motion|localStorage|sessionStorage|indexedDB|sendBeacon|\bfetch\s*\(|XMLHttpRequest|navigator\.clipboard|<!--|\/\*/);
assert.doesNotMatch(html, /(?:src|href)=["'](?:https?:|\/\/|mailto:|tel:)/);
assert.doesNotMatch(html, /<form\b/);
new Function(html.match(/<script>([\s\S]*?)<\/script>/)[1]);
async function fits(page) {
  const fits = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
  if (!fits) {
    console.log('Overflow:', JSON.stringify(await page.evaluate(() => ({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,elements:[...document.querySelectorAll('body *')].filter(element=>{const rect=element.getBoundingClientRect();return rect.width && rect.right>innerWidth+1}).map(element=>({tag:element.tagName,id:element.id,class:typeof element.className === 'string' ? element.className : '',right:Math.round(element.getBoundingClientRect().right),text:element.textContent.slice(0,65)})).slice(0,25)}))));
    await page.screenshot({path:path.join(out,'overflow-'+page.viewportSize().width+'.png'),fullPage:true});
  }
  assert.equal(fits, true, 'Нет горизонтального переполнения');
}
async function scenario(engine, engineName) {
  const browser = await engine.launch({headless:true,args:engine === chromium ? ['--no-sandbox'] : []});
  try {
    const page = await browser.newPage({viewport:{width:1440,height:1000}});
    const errors=[], requests=[];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => requests.push(request.url()));
    await page.goto('file://' + file);
    assert.equal(await page.locator('h1').count(), 1);
    assert.equal(await page.locator('[id]').evaluateAll(nodes => new Set(nodes.map(node=>node.id)).size === nodes.length), true);
    for (const image of await page.locator('img').all()) {
      if (await image.getAttribute('loading') === 'lazy') await image.locator('..').scrollIntoViewIfNeeded();
      await image.evaluate(element=>element.decode());
    }
    await page.locator('.site-header').scrollIntoViewIfNeeded();
    assert.equal(await page.locator('img').evaluateAll(images => images.every(image=>image.complete && image.naturalWidth > 0)), true);
    assert.equal(await page.locator('a').evaluateAll(links => links.every(link => link.hash && document.getElementById(link.hash.slice(1)))), true);
    await page.screenshot({path:path.join(out, engineName+'-desktop-hero.png')});
    for(let index=0;index<3;index++) {
      await page.locator('[data-hero-topic="'+index+'"]').click();
      assert.equal(await page.locator('#topic-'+index).getAttribute('aria-selected'), 'true');
    }
    for(let index=0;index<3;index++) {
      await page.locator('#topic-'+index).click();
      assert.equal(await page.locator('[role=tab][aria-selected=true]').count(), 1);
      assert.equal(await page.locator('#topic-panel').getAttribute('aria-labelledby'), 'topic-'+index);
      assert.ok((await page.locator('#topic-question').innerText()).endsWith('?'));
    }
    await page.locator('#topic-0').focus();
    await page.keyboard.press('End');
    assert.equal(await page.locator('#topic-2').getAttribute('aria-selected'), 'true');
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowLeft');
    assert.equal(await page.locator('#topic-2').getAttribute('aria-selected'), 'true');
    await page.keyboard.press('ArrowDown');
    assert.equal(await page.locator('#topic-0').getAttribute('aria-selected'), 'true');
    await page.locator('#own-topic').fill('Моя заметка: <img src=x onerror=alert(1)>');
    await page.locator('#topic-1').click();
    assert.match(await page.locator('#own-topic').inputValue(), /^Моя заметка/);
    assert.equal(await page.locator('.own-topic img').count(), 0);
    await page.locator('#ask-clear').click();
    await page.locator('#cancel-clear').click();
    assert.notEqual(await page.locator('#own-topic').inputValue(), '');
    await page.locator('#ask-clear').click();
    await page.locator('#clear-topic').click();
    assert.equal(await page.locator('#own-topic').inputValue(), '');
    await page.locator('#own-topic').fill('Своя тема отдельно от заявки');
    await page.locator('.session-main [data-book]').click();
    assert.equal(await page.locator('#booking-format').inputValue(), 'session');
    assert.equal(await page.locator('#booking-note').inputValue(), '');
    assert.equal(await page.evaluate(()=>getComputedStyle(document.body).overflow), 'visible');
    assert.equal(await page.evaluate(()=>document.activeElement.closest('dialog')?.id), 'booking-dialog');
    const payload='<img src=x onerror=alert(1)>';
    await page.locator('#booking-name').fill(payload);
    await page.locator('#booking-note').fill('Условный пример');
    await page.locator('#booking-time').selectOption({label:'Вечером'});
    await page.locator('#prepare-message').click();
    assert.equal(await page.locator('#message-preview img').count(), 0);
    assert.match(await page.locator('#message-preview').innerText(), /3 500 ₽/);
    assert.ok((await page.locator('#message-preview').innerText()).includes(payload));
    await page.locator('#edit-message').click();
    assert.equal(await page.locator('#booking-name').inputValue(), payload);
    await page.keyboard.press('Escape');
    await page.locator('#booking-dialog').waitFor({state:'hidden'});
    assert.equal(await page.locator('#booking-name').inputValue(), '');
    assert.equal(await page.locator('#booking-note').inputValue(), '');
    assert.equal(await page.locator('#message-preview').innerText(), '');
    assert.equal(await page.locator('.session-main [data-book]').evaluate(element=>element===document.activeElement), true);
    await page.locator('.hero-actions [data-book]').click();
    assert.equal(await page.locator('#booking-format').inputValue(), 'intro');
    await page.locator('#prepare-message').click();
    assert.match(await page.locator('#message-preview').innerText(), /Знакомство/);
    await page.locator('#booking-result [data-close]').click();
    await page.locator('#booking-dialog').waitFor({state:'hidden'});
    await page.locator('[data-privacy]').click();
    assert.equal(await page.locator('#privacy-dialog').isVisible(), true);
    await page.keyboard.press('Escape');
    await page.locator('#privacy-dialog').waitFor({state:'hidden'});
    await page.locator('.faq summary').first().click();
    assert.equal(await page.locator('.faq details').first().getAttribute('open'), '');
    await page.reload();
    assert.equal(await page.locator('#own-topic').inputValue(), '');
    await page.locator('#own-topic').fill('Условная заметка для проверки');
    await page.locator('#topic-panel').evaluate(element=>Promise.all(element.getAnimations().map(animation=>animation.finished)));
    await page.locator('#topics-title').scrollIntoViewIfNeeded();
    await page.screenshot({path:path.join(out, engineName+'-desktop-topics.png')});
    await page.locator('#about-title').scrollIntoViewIfNeeded();
    await page.screenshot({path:path.join(out, engineName+'-desktop-about.png')});
    await page.screenshot({path:path.join(out, engineName+'-desktop-full.png'),fullPage:true});
    for(const width of [320,360,390,768,1024,1440,1920]) {
      await page.setViewportSize({width,height:900});
      await fits(page);
      assert.equal(await page.locator('.process-step p').evaluateAll(nodes=>nodes.every(element=>element.getBoundingClientRect().width>=200)), true, 'Этапы работы читаются в широкой колонке');
      await page.locator('.hero-actions [data-book]').click();
      await fits(page);
      await page.keyboard.press('Escape');
      await page.locator('#booking-dialog').waitFor({state:'hidden'});
    }
    await page.setViewportSize({width:390,height:844});
    await page.locator('.menu-toggle').click();
    assert.equal(await page.locator('#mobile-nav').isVisible(), true);
    await page.locator('#mobile-nav a').first().click();
    assert.equal(await page.locator('#mobile-nav').isVisible(), false);
    await page.locator('.menu-toggle').click();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'), 'false');
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.screenshot({path:path.join(out, engineName+'-mobile-hero.png')});
    await page.screenshot({path:path.join(out, engineName+'-mobile-full.png'),fullPage:true});
    await page.locator('#own-topic').fill('Длинный текст '.repeat(76));
    await fits(page);
    await page.locator('.hero-actions [data-book]').click();
    await page.locator('#booking-name').fill('Ю'.repeat(80));
    await page.locator('#booking-note').fill('С'.repeat(500));
    await page.locator('#prepare-message').click();
    await fits(page);
    await page.screenshot({path:path.join(out, engineName+'-mobile-booking.png')});
    for(let index=0;index<10;index++) {
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(()=>document.activeElement.closest('dialog')?.id), 'booking-dialog');
    }
    await page.keyboard.press('Escape');
    await page.emulateMedia({reducedMotion:'reduce'});
    assert.notEqual(await page.locator('.words-sheet').evaluate(element=>getComputedStyle(element).animationName), 'none');
    assert.deepEqual(errors, []);
    assert.equal(requests.filter(url=>!url.startsWith('file:')&&!url.startsWith('data:')).length, 0);
    const nojs = await browser.newPage({javaScriptEnabled:false,viewport:{width:390,height:844}});
    await nojs.goto('file://' + file);
    assert.equal(await nojs.locator('.without-js').isVisible(), true);
    assert.equal(await nojs.locator('#sessions-title').isVisible(), true);
    await fits(nojs);
    await nojs.close();
    console.log(engineName+': темы, клавиатура, сохранность заметки, очистка, демонстрационная запись, безопасность, отсутствие запросов и адаптив проверены.');
  } finally { await browser.close(); }
}
(async()=>{await scenario(chromium,'chromium');await scenario(firefox,'firefox');await scenario(webkit,'webkit')})().catch(error=>{console.error(error);process.exitCode=1});
