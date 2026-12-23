// The official numbered plan on the website: open it, open a block, read the numbers, tap a plot, find a plot, go back.
//   node tests/flow-plotmap.cjs [port]      (a test build on "vite preview", default port 4173)
const { chromium } = require('playwright');
const URL0 = `http://localhost:${process.argv[2] || 4173}/?demo`;
let bad = 0; const ok = (v, t, x = '') => { console.log(v ? '  ok  ' : '  BAD ', t, x); if (!v) bad++; };
(async () => {
  const b = await chromium.launch();
  await Promise.all([['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }], ['laptop', { viewport: { width: 1440, height: 900 } }]].map(async ([name, o]) => {
    const p = await (await b.newContext({ ...o, serviceWorkers: 'block' })).newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.addInitScript(() => { delete window.WebGL2RenderingContext; });
    const svg = '.xmaplayer .planmap svg[role=img]', tap = (x, y) => (o.hasTouch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
    // the middle of one shape that is free on the screen (no button or card over it)
    const free = (sel) => p.evaluate((sel) => { for (const q of document.querySelectorAll(sel)) { const r = q.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; if (x > 30 && x < innerWidth - 30 && y > 120 && y < innerHeight * 0.6 && document.elementFromPoint(x, y) === q) return [x, y, q.dataset.p || q.dataset.block || '']; } return null; }, sel);
    await p.goto(URL0 + '#plan', { waitUntil: 'load' }); await p.waitForSelector('.xmaplayer.in ' + '.planmap svg', { timeout: 60000 }); await p.waitForTimeout(700);
    ok(await p.$eval(svg, (s) => s.classList.contains('far')), `${name}: the whole plan opens`);
    const blk = await free('.xmaplayer .bcard.hit'); ok(blk, `${name}: a block can be tapped`); if (blk) { await tap(blk[0], blk[1]); await p.waitForTimeout(1600); }
    for (let i = 0; i < 4 && await p.$eval(svg, (s) => s.classList.contains('far')); i++) { await p.click('.xmaplayer [data-z="in"]'); await p.waitForTimeout(600); }
    ok(!(await p.$eval(svg, (s) => s.classList.contains('far'))), `${name}: the plot numbers show`);
    const plot = await free('.xmaplayer polygon.p[data-p]:not(.unread)'); ok(plot, `${name}: a plot can be tapped`); await tap(plot[0], plot[1]);
    await p.waitForSelector('.plotcard h3', { timeout: 8000 }); ok((await p.textContent('.plotcard h3')).includes(plot[2]), `${name}: the card shows the tapped plot`, plot[2]);
    await p.waitForTimeout(700); if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/pm-${name}.png` });
    await p.click('.plotcard .x'); await p.selectOption('#qb', 'C'); await p.fill('#q', '25'); await p.click('#searchForm button'); await p.waitForFunction(() => /C-25/.test((document.querySelector('.plotcard h3') || {}).textContent || ''), null, { timeout: 15000 }).then(() => ok(true, `${name}: the search finds plot C-25`), () => ok(false, `${name}: the search finds plot C-25`));
    await p.click('.xmapback'); await p.waitForFunction(() => !document.querySelector('.xmaplayer'), null, { timeout: 8000 }); ok(true, `${name}: "Back" closes the plan`); ok(!errs.length, `${name}: no script errors`, errs.join(' '));
  }));
  await b.close(); console.log(bad ? `${bad} BAD` : 'all ok'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAILED', e.message); process.exit(1); });
