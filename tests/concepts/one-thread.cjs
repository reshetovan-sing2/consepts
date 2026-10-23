const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, firefox, webkit } = require('playwright');

const file = path.resolve(__dirname, '../../concepts/odna-nit.html');
const out = process.env.CONCEPT_CHECK_OUTPUT_DIR || path.resolve(__dirname, '../../../checks');
fs.mkdirSync(out, { recursive: true });

async function run() {
  assert.ok(fs.existsSync(file), 'Самостоятельный HTML-концепт должен существовать');
  const html = fs.readFileSync(file, 'utf8');
  assert.match(html, /<!doctype html>/i);
  assert.match(html, /<html lang="ru"/);
  assert.match(html, /name="robots" content="noindex/);
  assert.doesNotMatch(html, /prefers-reduced-motion|localStorage|sessionStorage|indexedDB|sendBeacon|\bfetch\s*\(|XMLHttpRequest|<!--|\/\*/);
  assert.doesNotMatch(html, /(?:src|href)=["'](?:https?:|\/\/|mailto:|tel:)/);
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || chromium.executablePath(), args: ['--no-sandbox'] });
  try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  const requests = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => requests.push(r.url()));
  await page.goto('file://' + file);
  assert.equal(await page.locator('h1').textContent(), 'Когда на всё уже не хватает сил');
  assert.equal(await page.locator('[data-thread].is-selected').count(), 0);
  for (const value of ['work', 'home', 'relations', 'care', 'expectations']) {
    await page.locator(`input[name="thread"][value="${value}"]`).check();
    assert.equal(await page.locator('input[name="thread"]:checked').count(), 1);
    assert.equal(await page.locator('.knot [data-thread].is-selected').count(), 1);
    assert.equal(await page.locator('.knot [data-thread].is-selected').getAttribute('data-thread'), value);
    assert.equal(await page.locator('.hero-art [data-thread].is-selected').count(), 1);
    assert.equal(await page.locator('.knot [data-thread]').count(), 5);
    for (const p of await page.locator('.knot [data-thread]').all()) {
      assert.notEqual(await p.evaluate(e => getComputedStyle(e).display), 'none');
      assert.ok(Number(await p.evaluate(e => getComputedStyle(e).opacity)) > 0);
    }
  }
  const words = '<img src=x onerror=alert(1)> ' + 'Очень много дел и обязательств. '.repeat(12);
  await page.locator('#own-words').fill(words);
  await page.waitForFunction(value => document.querySelector('#personal-topic').textContent === value, words);
  assert.equal(await page.locator('#personal-topic').textContent(), words);
  assert.equal(await page.locator('#personal-topic img').count(), 0);
  assert.equal(await page.locator('#own-words').inputValue(), words);
  await page.screenshot({ path: path.join(out, 'desktop-interaction.png'), fullPage: true });
  await page.getByRole('button', { name: 'Сбросить выбор и текст' }).click();
  assert.equal(await page.locator('input[name="thread"]:checked').count(), 0);
  assert.equal(await page.locator('[data-thread].is-selected').count(), 0);
  assert.equal(await page.locator('#own-words').inputValue(), '');
  await page.locator('input[name="thread"][value="work"]').focus();
  await page.keyboard.press('Space');
  assert.equal(await page.locator('input[name="thread"]:checked').inputValue(), 'work');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('input[name="thread"]:checked').inputValue(), 'home');
  await page.locator('#own-words').fill('Быстрый ввод перед сбросом');
  await page.getByRole('button', { name: 'Сбросить выбор и текст' }).click();
  await page.waitForFunction(() => document.querySelector('#personal-topic').hidden && document.querySelector('#own-words').value === '');
  await page.locator('#own-words').fill('Тестовый личный ответ');
  await page.goto('about:blank');
  await page.goBack();
  assert.equal(await page.locator('#own-words').inputValue(), '');
  assert.equal(await page.locator('input[name="thread"]:checked').count(), 0);
  await page.locator('#own-words').fill('Тестовый личный ответ');
  await page.reload();
  assert.equal(await page.locator('#own-words').inputValue(), '');
  assert.equal(await page.locator('input[name="thread"]:checked').count(), 0);
  await page.getByRole('button', { name: 'Показать, как выглядит запись' }).click();
  assert.match(await page.locator('#booking-result').textContent(), /Ничего не отправлено/);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'booking-result');
  await page.getByRole('button', { name: 'Вернуться к выбору формата' }).click();
  assert.ok(await page.getByRole('button', { name: 'Показать, как выглядит запись' }).isVisible());
  assert.equal(await page.evaluate(() => document.activeElement.id), 'show-booking');
  await page.locator('summary').first().focus();
  await page.keyboard.press('Enter');
  assert.ok(await page.locator('details').first().evaluate(e => e.open));
  for (const [width, height] of [[320,844], [390,844], [844,390], [768,1000], [1440,1000], [1920,1080]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => scrollTo(0, 0));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `Нет горизонтального переполнения при ${width}px`);
    const cta = page.getByRole('link', { name: 'Выбрать одну нить' });
    assert.ok(await cta.isVisible());
    for (const el of await page.locator('button, input, textarea, summary').all()) {
      if (!(await el.isVisible())) continue;
      const b = await el.boundingBox();
      assert.ok(b.x >= -1 && b.x + b.width <= width + 1, `Действие внутри экрана ${width}px`);
    }
    await page.screenshot({ path: path.join(out, `${width}.png`), fullPage: true });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.notEqual(await page.locator('.thread-flow').first().evaluate(e => getComputedStyle(e).animationName), 'none');
  await page.locator('input[name="thread"][value="care"]').check();
  await page.locator('#own-words').fill('Я'.repeat(600));
  await page.waitForFunction(() => document.querySelector('#personal-topic').textContent.length === 600);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await page.evaluate(() => document.documentElement.style.fontSize = '200%');
  await page.screenshot({ path: path.join(out, 'zoom-200.png'), fullPage: true });
  console.log('Zoom layout:', await page.evaluate(() => ({ viewport: innerWidth, width: document.documentElement.scrollWidth, overflow: Array.from(document.querySelectorAll('body *')).map(e => ({ tag:e.tagName, cls:e.getAttribute('class'), text:e.textContent.slice(0,80), left:e.getBoundingClientRect().left, right:e.getBoundingClientRect().right })).filter(e => e.left < -1 || e.right > innerWidth+1) })));
  console.log('Text overflow:', await page.evaluate(() => {
    const result = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.textContent.trim() || node.parentElement.closest('script,style,noscript')) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const rects = Array.from(range.getClientRects()).filter(r => r.width && (r.right > innerWidth + 1 || r.left < -1));
      if (rects.length) result.push({ text: node.textContent.slice(0,80), parent: node.parentElement.outerHTML.slice(0,160), rects: rects.map(r => ({ left:r.left,right:r.right })) });
    }
    return result;
  }));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Увеличенный текст не создаёт горизонтальный скролл');
  await page.setViewportSize({ width: 320, height: 844 });
  await page.screenshot({ path: path.join(out, 'zoom-200-320.png'), fullPage: true });
  console.log('320px zoom:', await page.evaluate(() => ({ width:document.documentElement.scrollWidth, overflow:Array.from(document.querySelectorAll('body *')).map(e => ({tag:e.tagName,cls:e.getAttribute('class'),left:e.getBoundingClientRect().left,right:e.getBoundingClientRect().right})).filter(e=>e.left < -1 || e.right > innerWidth+1) })));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Увеличенный текст помещается и на 320px');
  assert.deepEqual(errors, []);
  assert.equal(await page.evaluate(() => localStorage.length), 0);
  assert.equal(await page.evaluate(() => sessionStorage.length), 0);
  assert.ok(requests.every(u => u.startsWith('file:') || u.startsWith('data:')), 'Внешних запросов нет');
  const nojs = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const staticPage = await nojs.newPage();
  await staticPage.goto('file://' + file);
  assert.ok(await staticPage.getByRole('heading', { name: 'Встречи, в которых есть место тебе' }).isVisible());
  assert.equal(await staticPage.locator('form').count(), 0, 'Без JS нет формы с возможностью отправки');
  for (const note of await staticPage.locator('noscript').all()) assert.ok(await note.isVisible());
  } finally {
    await browser.close();
  }
  for (const [name, engine] of [['firefox', firefox], ['webkit', webkit]]) {
    let b;
    try { b = await engine.launch({ headless: true }); }
    catch (e) { console.log(`${name}: недоступен (${e.message.split('\n')[0]})`); continue; }
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    await p.goto('file://' + file);
    await p.locator('input[name="thread"][value="home"]').check();
    assert.equal(await p.locator('.knot [data-thread].is-selected').count(), 1);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await b.close();
    console.log(`${name}: PASS`);
  }
  console.log('PASS: выбор 5 нитей, сохранение клубка, безопасный длинный текст, сброс, клавиатура, FAQ, независимая запись, перезагрузка, 5 ширин, увеличение текста, анимации, no-JS, отсутствие отправки и хранилищ');
}

run().catch(e => { console.error(e); process.exitCode = 1; });
