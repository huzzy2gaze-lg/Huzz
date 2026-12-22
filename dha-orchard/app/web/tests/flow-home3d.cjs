// the home page: the price card moves the camera, and on a phone "Book a call" shows the name and the number at once
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 })).newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:4173/?demo&fresh#home'); await p.waitForSelector('.xhero.in', { timeout: 40000 });
  await p.$eval('#x-prices', (e) => e.scrollIntoView()); await p.waitForTimeout(600);
  await p.tap('[data-pick="C"]'); await p.waitForTimeout(300);
  console.log('picked C:', await p.evaluate(() => [document.body.dataset.xactive, document.querySelector('.xpd .goldbtn').textContent, document.querySelector('[data-pick="C"]').getAttribute('aria-pressed')].join(' | ')));
  await p.tap('.callbar a[href="#book"]'); await p.waitForTimeout(2500);
  console.log('form on screen:', await p.evaluate(() => ['bk_name', 'bk_phone'].every((i) => { const r = document.getElementById(i).getBoundingClientRect(); return r.top > 60 && r.bottom < document.querySelector('.callbar').getBoundingClientRect().top; })));
  await p.fill('#bk_name', 'Test Buyer'); await p.fill('#bk_phone', '0300 1234567'); await p.tap('.bkmore summary'); await p.tap('[data-bookans="goal:invest"]');
  console.log('after a chip: open', await p.$eval('.bkmore', (e) => e.open), '| name kept', await p.$eval('#bk_name', (e) => e.value));
  await p.tap('#bookForm > button[type=submit]'); await p.waitForSelector('.sent h3', { timeout: 15000 });
  console.log('sent:', await p.textContent('.sent h3'), '| ERRORS', errs); await b.close();
})();
