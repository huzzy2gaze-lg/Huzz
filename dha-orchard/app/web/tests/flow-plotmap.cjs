// The official numbered plan on the website: open it, open a block, read the numbers, tap a plot, find a plot, go back.
//   node tests/flow-plotmap.cjs [port]      (a test build on "vite preview", default port 4173)
const { chromium } = require('playwright');
const URL0 = `http://localhost:${process.argv[2] || 4173}/?demo`;
let bad = 0; const ok = (v, t, x = '') => { console.log(v ? '  ok  ' : '  BAD ', t, x); if (!v) bad++; };
(async () => {
  const b = await chromium.launch();
  await Promise.all([['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }], ['laptop', { viewport: { width: 1440, height: 900 } }]].map(async ([name, o]) => {
    const p = await (await b.newContext({ ...o, serviceWorkers: 'block' })).newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.addInitScript(() => { delete window.WebGL2RenderingContext; });
    let kb = 0; const lost = []; p.on('response', async (r) => { if (!/plan-land/.test(r.url())) return; if (r.status() !== 200 || !/webp/.test(r.headers()['content-type'] || '')) lost.push(r.url().split('/').pop()); else kb += (await r.body().catch(() => '')).length / 1024; });
    const land = () => p.evaluate(() => { const g = document.querySelector('.xmaplayer .ground'), l = [...g.querySelectorAll('.tile')], z = Math.max(...l.map((e) => +e.style.zIndex)), v = l.filter((e) => +e.style.zIndex >= z - 1).map((e) => e.getBoundingClientRect()); let free = 0, n = 0; for (let x = 4; x < innerWidth; x += 24) for (let y = 70; y < innerHeight; y += 24) { n++; if (!v.some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)) free++; } return { base: !!g.querySelector('img:not(.tile)'), level: z, bare: Math.round((100 * free) / n), off: l.filter((e) => !e.classList.contains('on')).length }; });
    const svg = '.xmaplayer .planmap svg[role=img]', tap = (x, y) => (o.hasTouch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
    // the middle of one shape that is free on the screen (no button or card over it)
    const free = (sel) => p.evaluate((sel) => { for (const q of document.querySelectorAll(sel)) { const r = q.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; if (x > 30 && x < innerWidth - 30 && y > 120 && y < innerHeight * 0.6 && document.elementFromPoint(x, y) === q) return [x, y, q.dataset.p || q.dataset.block || '']; } return null; }, sel);
    await p.goto(URL0 + '#plan', { waitUntil: 'load' }); await p.waitForSelector('.xmaplayer.in ' + '.planmap svg', { timeout: 60000 }); await p.waitForTimeout(700);
    ok(await p.$eval(svg, (s) => s.classList.contains('far')), `${name}: the whole plan opens`);
    const blk = await free('.xmaplayer .bcard.hit'); ok(blk, `${name}: a block can be tapped`); if (blk) { await tap(blk[0], blk[1]); await p.waitForTimeout(1600); }
    if (name === 'phone') { // an upright window: the whole block first, with its border and its name and free of the buttons. The next tap goes to the numbers of that place
      const all = await p.evaluate(() => { const s = document.querySelector('.xmaplayer .sheet:not(.old)'), q = s.querySelector('.ring path:not(.under)'), M = q.getScreenCTM(), L = q.getTotalLength(), me = s.querySelector('.bl.me'), hid = []; for (let i = 0; i < 160; i++) { const t = q.getPointAtLength((L * i) / 160).matrixTransform(M), e = document.elementFromPoint(t.x, t.y); if (!e || !e.closest('.planmap')) hid.push([Math.round(t.x), Math.round(t.y)]); } const r = me && me.querySelector('.btag').getBoundingClientRect(); return { hid: hid.length, name: me && me.querySelector('.btext').textContent, help: document.querySelector('.xblocks p').textContent, at: r && [r.left + r.width / 2, r.top + r.height / 2] }; });
      ok(!all.hid && /^Block [A-H]$/.test(all.name) && /plot numbers/.test(all.help), 'phone: a tap on a block shows all of it, with its border and its name', JSON.stringify(all)); if (all.at) { await tap(...all.at); await p.waitForTimeout(1500); }
    }
    ok(!(await p.$eval(svg, (s) => s.classList.contains('far'))), `${name}: the plot numbers show`);
    const plot = await free('.xmaplayer polygon.p[data-p]:not(.unread)'); ok(plot, `${name}: a plot can be tapped`); await tap(plot[0], plot[1]);
    await p.waitForSelector('.plotcard h3', { timeout: 8000 }); ok((await p.textContent('.plotcard h3')).includes(plot[2]), `${name}: the card shows the tapped plot`, plot[2]);
    await p.waitForTimeout(700); if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/pm-${name}.png` });
    let g = await land(); ok(g.base && g.level >= 2 && g.bare === 0 && g.off === 0, `${name}: the green land lies sharp under the plots, no bare place`, JSON.stringify(g));
    await p.click('[data-show=paper]'); await p.waitForSelector('.xmaplayer[data-look=paper] .print img', { timeout: 8000 }); ok(await p.waitForFunction(() => +getComputedStyle(document.querySelector('.xmaplayer .ground')).opacity === 0, null, { timeout: 4000 }).then(() => true, () => false), `${name}: "Official plan" shows FGEHA's drawing of the same place`);
    await p.click('[data-show=land]'); await p.waitForSelector('.xmaplayer[data-look=land]', { timeout: 8000 }).catch(() => 0); await p.waitForTimeout(700); g = await land(); ok(g.bare === 0, `${name}: "Land" brings the green land back`, JSON.stringify(g));
    await p.click('.plotcard .x'); await p.selectOption('#qb', 'C'); await p.fill('#q', '25'); await p.click('#searchForm button'); await p.waitForFunction(() => /C-25/.test((document.querySelector('.plotcard h3') || {}).textContent || ''), null, { timeout: 15000 }).then(() => ok(true, `${name}: the search finds plot C-25`), () => ok(false, `${name}: the search finds plot C-25`));
    await p.waitForTimeout(900); g = await land(); ok(g.level === 3 && g.bare === 0 && g.off === 0, `${name}: there the land is in its sharpest level`, JSON.stringify(g));
    for (const k of 'ABC') { // the letters of the other blocks stand free of the buttons and bars
      await p.evaluate((k) => document.querySelector(`[data-goblock="${k}"]`).click(), k); await p.waitForTimeout(1500); const under = await p.evaluate(() => { const R = (e) => e.getBoundingClientRect(), box = ['.looks', '.bysize', '.mini', '.zoom', '.xblocks', '.xbar'].map((q) => document.querySelector('.xmaplayer ' + q)).filter((e) => e && e.offsetWidth).map(R); return [...document.querySelectorAll('.xmaplayer .sheet:not(.old) .bl:not(.me)')].filter((g) => { const r = R(g.querySelector('.bdot')); return r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight && box.some((q) => r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1); }).map((g) => g.dataset.bl); });
      ok(!under.length, `${name}: beside Block ${k} no letter of another block lies under a button`, under.join(' ')); }
    await p.click('.xmapback'); await p.waitForFunction(() => !document.querySelector('.xmaplayer'), null, { timeout: 8000 }); ok(true, `${name}: "Back" closes the plan`); ok(!lost.length, `${name}: every tile of the land is there, ${Math.round(kb)} KB for this visit`, lost.slice(0, 5).join(' ')); ok(!errs.length, `${name}: no script errors`, errs.join(' '));
  }));
  await b.close(); console.log(bad ? `${bad} BAD` : 'all ok'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAILED', e.message); process.exit(1); });
