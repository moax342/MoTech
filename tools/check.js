// Run with Node and Playwright. See README.md.
'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const serve = require('./serve');

async function check(browser, base) {
  const page = await browser.newPage({ reducedMotion: 'reduce', colorScheme: 'light' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.setDefaultTimeout(5000);
  await page.goto(base);
  const find = selector => page.locator(selector);
  const click = selector => find(selector).click();
  assert.equal(await find('.project').count(), 10);
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('a[href^="#"],use')]
    .map(el => el.getAttribute('href')).filter(id => !document.getElementById(id.slice(1)))), []);

  for (const lang of ['en', 'ar']) {
    if (lang === 'ar') {
      await click('#nav .theme-btn');
      await click('#nav .lang-btn');
      await page.reload();
      assert.equal(await find('html').getAttribute('dir'), 'rtl');
      assert.equal(await find('html').getAttribute('data-theme'), 'dark');
    }
    for (const width of [1440, 1024, 981, 768, 720, 390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(() => [...document.querySelectorAll('main *,header *')]
        .filter(el => {
          const box = el.getBoundingClientRect();
          return box.width && (box.left < -1 || box.right > innerWidth + 1);
        }).map(el => el.className.toString()).slice(0, 5));
      assert.deepEqual(overflow, [], lang + ' ' + width + ' overflow ' + overflow);
    }
  }
  await click('#burger');
  assert.equal(await find('#drawer a:first-child').evaluate(el => el === document.activeElement), true);
  await page.keyboard.press('Escape');
  assert.equal(await find('#burger').getAttribute('aria-expanded'), 'false');
  await click('#burger');
  await click('#drawer a[href="#projects"]');
  await click('[data-filter="mobile"]');
  assert.equal(await find('.project:visible').count(), 6);
  await find('#projectSearch').fill('Van Sales');
  assert.equal(await find('.project:visible').count(), 1);
  await page.reload();
  assert.equal(await find('.project:visible h3').innerText(), 'Van Sales EC');
  await click('#nav .lang-btn');
  await find('#projectSearch').fill('سكينة');
  assert.match(await find('.project:visible h3').innerText(), /Sakeena/);
  await find('#projectSearch').fill('missingword');
  assert.equal(await find('.project:visible').count(), 0);
  await click('.reset');
  assert.equal(await find('.project:visible').count(), 10);
  await click('[data-filter="security"]');
  await click('.stat[href*="automation-tools"]');
  assert.ok(await find('#automation-tools').isVisible());
  await find('#cf-name').fill('Jo');
  await find('#cf-email').fill('jo@example.org');
  await find('#cf-message').fill('Hello');
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
    configurable: true, value: { writeText: async text => { window.draftText = text; } }
  }));
  await click('.copy-message');
  await page.waitForFunction(() => document.querySelector('#copyStatus').textContent === 'Message copied.');
  assert.match(await page.evaluate(() => window.draftText), /jo@example.org/);
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await click('.copy-message');
  assert.match(await find('#copyStatus').innerText(), /Hello/);
  const download = page.waitForEvent('download');
  await click('.mobile-cv');
  assert.equal((await download).suggestedFilename(), 'Mohammed-Altoum-CV.pdf');
  await click('#nav .lang-btn');
  await page.goto(base + '404.html');
  assert.match(await find('h1').innerText(), /الصفحة/);
  const fallback = await browser.newPage({ javaScriptEnabled: false });
  await fallback.goto(base);
  assert.equal(await fallback.locator('.project:visible').count(), 10);
  assert.equal(await fallback.locator('#contactForm').isVisible(), false);
  assert.deepEqual(errors, []);
  console.log('Portfolio checks passed');
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const server = await serve();
  try {
    await check(browser, `http://127.0.0.1:${server.address().port}/`);
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
