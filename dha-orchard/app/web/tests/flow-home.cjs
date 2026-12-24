// The home page: every way through it, on a laptop, a phone, small screens, with reduced motion and without WebGL.
//   node tests/flow-home.cjs [desk|phone|sizes|plan|calm|book|weak] [port]     (a test build on "vite preview", default port 4173; no name = all, one after the other)
// "gl" after the port keeps the live 3D on (slow without a graphics card); without it the page shows its still pictures.
const { chromium } = require('playwright');
const [, , part = 'all', port = '4173', gl] = process.argv; const URL = `http://localhost:${port}/?demo`; let bad = 0;
const ok = (c, t, more = '') => { console.log(c ? '  ok  ' : '  BAD ', t, more); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: gl ? ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] : [] });
  const open = async (w, h, o = {}) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', ...o }), p = await c.newPage(); p.errs = [];
    p.on('pageerror', (e) => p.errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') p.errs.push(m.text().slice(0, 160)); });
    if (!gl) await p.addInitScript(() => { delete window.WebGL2RenderingContext; });
    await p.goto(URL + (o.hash || ''), { waitUntil: 'load' }); await p.waitForSelector('.hm .heroend', { state: 'attached' }); await p.waitForTimeout(900); return p;
  };
  const done = async (p, t) => { ok(!p.errs.length, t + ': no script errors', JSON.stringify([...new Set(p.errs)])); await p.context().close(); };
  const box = (p, s) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right, vh: innerHeight, vw: innerWidth }; }, s);
  const sel = (p, k) => p.waitForFunction((k) => { const e = document.querySelector('.tabs3 [aria-selected="true"]'), v = document.querySelector('.pan.on'); return e.textContent.trim().replace(/\u00a0/g, ' ') === 'Block ' + k && v && getComputedStyle(v).visibility === 'visible'; }, k, { timeout: 6000, polling: 100 }).then(() => true, () => false);
  const inView = (r) => !!r && r.t >= -1 && r.b <= r.vh + 1;
  const phone = { isMobile: true, hasTouch: true, deviceScaleFactor: 2 };

  if (part === 'desk' || part === 'all') {
    console.log('laptop 1440x900'); const p = await open(1440, 900);
    ok(inView(await box(p, '.heroend .rose')), 'the first screen shows the button "Book a call"');
    await p.click('.heroend [data-mapopen]'); await p.waitForSelector('.xmaplayer svg', { timeout: 20000 }); await p.waitForTimeout(700); ok(true, 'the plan opens');
    await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.querySelector('.xmaplayer'), null, { timeout: 8000 }); await p.waitForTimeout(200);
    ok(await p.evaluate(() => /See the plan/.test(document.activeElement.textContent)), 'Escape closes it and the focus goes back');
    await p.evaluate(() => document.querySelector('#numbers').scrollIntoView({ block: 'end', behavior: 'instant' })); await p.waitForTimeout(500);
    await p.fill('#hf_n', '99999'); await p.click('#homeFind button'); await p.waitForTimeout(200); ok(/has no plot 99999/.test(await p.textContent('#hf_err')), 'a wrong plot number gives a clear message');
    await p.fill('#hf_n', '120'); await p.click('#homeFind button'); await p.waitForSelector('.plotcard', { timeout: 15000 }); ok(/A-120/.test(await p.textContent('.plotcard')), 'plot A-120 opens with its card');
    await p.click('.plotcard .rose'); await p.waitForTimeout(1500); ok(await p.evaluate(() => !document.querySelector('.xmaplayer') && /A-120/.test((document.querySelector('.about') || {}).textContent || '')), 'the call is about this plot');
    await p.evaluate(() => { location.hash = '#prices'; }); await p.waitForTimeout(1500);
    for (const k of ['B', 'C', 'A']) { await p.click(`.tabs3 button:has-text("Block ${k}")`); ok(await sel(p, k), `price card of Block ${k}`, await p.textContent('.pan.on .fig b')); }
    await p.focus('.tabs3 [aria-selected="true"]'); await p.keyboard.press('ArrowRight'); ok(await sel(p, 'B'), 'the arrow keys change the block');
    for (const id of ['site', 'where', 'numbers', 'dates', 'steps', 'questions', 'book']) { await p.evaluate((id) => { location.hash = '#' + id; }, id); await p.waitForTimeout(700); const r = await box(p, id === 'numbers' ? '#homeFind' : '#' + id); ok(r && r.t < r.vh * 0.9 && r.b > 0, 'link #' + id); }
    await p.evaluate(() => { location.hash = '#questions'; }); await p.waitForTimeout(600); const n = await p.locator('.faq2 details').count(); await p.click('.faq2 details:nth-of-type(2) summary'); ok(await p.evaluate(() => document.querySelector('.faq2 details:nth-of-type(2)').open), 'a question opens', n + ' questions');
    await done(p, 'laptop');
  }
  if (part === 'phone' || part === 'all') {
    console.log('phone 390x844'); const p = await open(390, 844, phone);
    await p.tap('.cbar .rose'); await p.waitForTimeout(1500);
    for (const s of ['#bk_name', '#bk_phone', '#bookForm button[type=submit]']) ok(inView(await box(p, s)), 'after one tap the form is on the screen: ' + s);
    await p.evaluate(() => { location.hash = '#prices'; }); await p.waitForTimeout(1300); ok(/Block\s[ABC]/.test(await p.textContent('.cbar .rose')), 'the bar names the block', await p.textContent('.cbar .rose'));
    await p.tap('.cbar .rose'); await p.waitForTimeout(1500); ok(/Block\s[ABC]/.test(await p.textContent('.about')), 'and the form too', await p.textContent('.about'));
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(500); await p.tap('.heroend [data-mapopen]'); await p.waitForSelector('.xmaplayer svg', { timeout: 20000 }); await p.waitForTimeout(600); await p.fill('#q', '120'); await p.tap('#searchForm button'); await p.waitForSelector('.plotcard', { timeout: 15000 }); await p.waitForTimeout(700);
    ok(inView(await box(p, '.plotcard .rose')), 'a plot card stands whole on the screen'); await p.tap('.xmapback'); await p.waitForFunction(() => !document.querySelector('.xmaplayer'), null, { timeout: 8000 }); ok(true, 'the back button closes the plan');
    await done(p, 'phone');
  }
  if (part === 'sizes' || part === 'all') for (const [w, h, m] of [[360, 640, 1], [375, 667, 1], [430, 932, 1], [844, 390, 1], [768, 1024, 1], [1024, 768, 0], [1366, 768, 0], [1920, 1080, 0], [2560, 1300, 0]]) {
    const p = await open(w, h, m ? phone : {}); const r = await p.evaluate(async () => {
      const H = document.documentElement.scrollHeight; let wide = 0, small = new Set(); for (let y = 0; y < H; y += innerHeight * 0.8) { scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 70)); wide = Math.max(wide, document.documentElement.scrollWidth - innerWidth); }
      for (const e of document.querySelectorAll('.hm a,.hm button,.hm input,.hm select,.hm summary')) { const b = e.getBoundingClientRect(); if (b.width && b.height && b.height < 32 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('p') && !e.classList.contains('hp') && e.type !== 'checkbox') small.add((e.textContent || e.id).trim().slice(0, 24) + ' ' + Math.round(b.height)); } const b = (s) => document.querySelector(s).getBoundingClientRect(), hit = (p, q) => p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom, P = b('.bothpic'), T = ['.lt.e', '.lt.km', '.lt.o'].map(b), W = ['.bothsay h2', '.bothsay .lead'].map(b), bad = []; // the picture with both schemes
      T.forEach((t, i) => { if (t.left < 0 || t.right > innerWidth || t.top < P.top || t.bottom > P.bottom) bad.push('tag ' + i + ' outside'); [...T.slice(i + 1), ...W].forEach((u, j) => { if (hit(t, u)) bad.push(`tag ${i} on ${i + 1 + j}`); }); });
      const L = [...document.querySelectorAll('.bothpic svg')].filter((e) => getComputedStyle(e).display !== 'none'), im = document.querySelector('.bothpic img'); if (L.length !== 1 || Math.abs(L[0].viewBox.baseVal.height / 1000 - im.naturalHeight / im.naturalWidth) > 0.002) bad.push('the lines belong to another picture');
      return { wide, screens: +(H / innerHeight).toFixed(1), small: [...small], bad };
    });
    ok(!r.bad.length, `${w}x${h}: both prices stand free on the land`, r.bad.join(', ')); ok(r.wide <= 0, `${w}x${h}: no sideways scroll`, `${r.screens} screens`); if (m) ok(!r.small.length, `${w}x${h}: nothing to tap is too low`, r.small.join(', ')); await done(p, `${w}x${h}`);
  }
  if (part === 'plan' || part === 'all') { // "Find a plot": every way to a plot, and out again
    console.log('find a plot, 390x844'); const p = await open(390, 844, { ...phone, hash: '#plan-b-310' }), card = () => p.evaluate(() => { const c = document.querySelector('.plotcard:not(.bye)'); return c ? c.innerText.replace(/\s+/g, ' ') : ''; });
    const card2 = (id) => p.waitForFunction((id) => { const c = document.querySelector('.plotcard:not(.bye) h3'); return c && c.textContent.includes(id) && document.body.classList.contains('mapopen'); }, id, { timeout: 20000 }).then(() => p.waitForTimeout(700)).then(() => true, () => false);
    const seen = (id) => p.evaluate((id) => { const e = document.querySelector(`.xmaplayer .p.sel[data-p="${id}"]`); if (!e) return null; const r = e.getBoundingClientRect(), c = document.querySelector('.plotcard:not(.bye)').getBoundingClientRect(), bar = document.querySelector('.xbar').getBoundingClientRect(), n = [...document.querySelectorAll('.xmaplayer .sheet .pn')].filter((t) => { const q = t.getBoundingClientRect(); return q.width && q.left > 0 && q.right < innerWidth && q.top > bar.bottom && q.bottom < c.top; }).length; return { dx: Math.round(r.left + r.width / 2 - innerWidth / 2), dy: Math.round(r.top + r.height / 2 - (bar.bottom + c.top) / 2), w: Math.round(r.width), n }; }, id);
    const right = (q) => !!q && Math.abs(q.dx) < 5 && Math.abs(q.dy) < 14 && q.w > 26 && q.n > 14, gone = () => p.waitForFunction(() => !document.querySelector('.xmaplayer') && !/map/.test(document.body.className), null, { timeout: 8000 }).then(() => true, () => false);
    const form = async (b, n) => { await p.evaluate(() => { const r = document.querySelector('#homeFind').getBoundingClientRect(); scrollTo({ top: scrollY + r.top - 300, behavior: 'instant' }); }); await p.waitForTimeout(600); await p.selectOption('#hf_b', b); await p.fill('#hf_n', String(n)); await p.tap('#homeFind button'); return p.evaluate(() => scrollY); };
    ok(await card2('B-310') && /Plot B-310 1 Kanal, 50 × 90 ft/.test(await card()), 'the link #plan-b-310 opens the plan at this plot', (await card()).slice(0, 60)); let q = await seen('B-310'); ok(right(q), 'the plot is red, in the middle above its card, and its neighbours have numbers', JSON.stringify(q));
    await p.tap('.plotcard .x'); await p.waitForTimeout(400); await p.tap('[data-goblock="D"]'); await p.waitForTimeout(1600); ok(await p.evaluate(() => document.querySelector('#q').value === '' && document.querySelector('#qb').value === 'D' && document.querySelector('[data-goblock="D"]').getAttribute('aria-pressed') === 'true'), 'a letter goes to its block and clears the old number');
    await p.selectOption('#qb', 'H'); await p.fill('#q', '900'); await p.tap('#searchForm button'); await p.waitForTimeout(300); ok(/Block H has no plot 900/.test(await p.textContent('.xerr')), 'a wrong number gives a clear message');
    await p.selectOption('#qb', 'G'); await p.fill('#q', '20'); await p.tap('#searchForm button'); ok(await card2('G-20'), 'the search in the plan goes to a plot in another block'); q = await seen('G-20'); ok(right(q), 'this plot is in the middle too', JSON.stringify(q)); await p.tap('.xmapback'); ok(await gone(), '"Back" closes the plan');
    let y = await form('C', 120); ok(await card2('C-120'), 'the form on the page opens plot C-120'); q = await seen('C-120'); ok(right(q), 'and it is in the middle', JSON.stringify(q)); await p.evaluate(() => history.back()); ok(await gone() && Math.abs((await p.evaluate(() => scrollY)) - y) < 3, 'the Back button of the phone closes it, at the same place of the page');
    for (const ms of [60, 250, 500, 900]) { y = await form('B', 310); await p.waitForTimeout(ms); await p.evaluate(() => history.back()); ok(await gone() && Math.abs((await p.evaluate(() => scrollY)) - y) < 3, `back in the middle of the way in, after ${ms} ms`); }
    y = await form('B', 310); await p.waitForTimeout(350); await p.evaluate(() => { document.querySelector('#q').value = '20'; document.querySelector('#searchForm').requestSubmit(); }); ok(await card2('B-20'), 'a new search in the middle of the way in'); q = await seen('B-20'); ok(right(q), 'ends at the new plot', JSON.stringify(q));
    await done(p, 'find a plot');
  }
  if (part === 'calm' || part === 'all') {
    console.log('reduced motion'); const p = await open(1440, 900, { reducedMotion: 'reduce' }); const r = await p.evaluate(async () => { const H = document.documentElement.scrollHeight; for (let y = 0; y < H; y += innerHeight * 0.7) { scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 90)); } return { play: [...document.querySelectorAll('video')].filter((v) => !v.paused).length, hidden: [...document.querySelectorAll('.light h2,.light h3,.light p')].filter((e) => getComputedStyle(e).opacity < 0.5).length }; });
    ok(r.play === 0, 'no film starts by itself'); ok(r.hidden === 0, 'no text stays hidden'); await done(p, 'reduced motion');
    // the names on the still pictures: scrolled in steps from Park Road to the whole plan and to the prices, on a laptop and a phone
    for (const [w, h, o, t] of [[1440, 900, {}, 'laptop'], [390, 844, phone, 'phone']]) {
      const n = await open(w, h, o), c = await n.evaluate(() => document.querySelectorAll('.a-where .col')[1].getBoundingClientRect().top + scrollY), up = o.isMobile ? 0.62 : 0;
      const names = (list) => n.waitForFunction((l) => [...document.querySelectorAll('.tags .tag.on')].map((e) => e.textContent.replace(/\u00a0/g, ' ')).sort().join() === l, list, { timeout: 6000, polling: 100 }).then(() => true, () => false), go = (y) => n.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
      for (const k of [-1.4, -0.9, -0.5, -0.1, 0.05]) { await go(c + (k - up) * h); await n.waitForTimeout(250); } ok(await names('A,B,C,D,E,F,G,H'), t + ' without 3D: the eight blocks have their letters');
      const pr = await n.evaluate(() => document.querySelector('.a-prices').getBoundingClientRect().top + scrollY); for (const k of [-0.4, -0.1, 0.1]) { await go(pr + k * h); await n.waitForTimeout(250); } ok(await names('Block A'), t + ' without 3D: then only Block A has its name'); await done(n, t + ' without 3D');
    }
  }
  if (part === 'book' || part === 'all') {
    console.log('booking (demo database)'); const p = await open(390, 844, { ...phone, hash: '&fresh#book' }); await p.waitForFunction(() => window.__orchard && __orchard.S.api, null, { timeout: 90000 });
    await p.tap('#bookForm button[type=submit]'); await p.waitForTimeout(500); ok(!(await p.locator('.sent').count()), 'an empty form is not sent');
    await p.fill('#bk_name', 'Test Visitor'); await p.fill('#bk_phone', '0300 1234567'); await p.tap('#bookForm button[type=submit]'); await p.waitForSelector('.sent h3', { timeout: 20000 }); ok(/Thank you, Test/.test(await p.textContent('.sent h3')), 'the call is booked', await p.textContent('.sent h3'));
    ok(await p.locator('.sent a[href*="wa.me"]').count() === 1, 'the thank-you card offers WhatsApp'); await done(p, 'booking');
    const q = await open(390, 844, { ...phone, hash: '#book' }); await q.waitForFunction(() => window.__orchard && __orchard.S.api, null, { timeout: 90000 }); await q.evaluate(() => { __orchard.S.api.rpc = () => Promise.reject(new TypeError('Failed to fetch')); });
    await q.fill('#bk_name', 'Test Visitor'); await q.fill('#bk_phone', '0300 1234567'); await q.tap('#bookForm button[type=submit]'); await q.waitForSelector('.oops a', { timeout: 20000 });
    const help = decodeURIComponent(await q.getAttribute('.oops a', 'href')); ok(/wa\.me\/92/.test(help) && /Test Visitor/.test(help) && /0300 1234567/.test(help), 'no connection: the same details go to WhatsApp', help.slice(0, 140).replace(/\n/g, ' | '));
    ok(await q.inputValue('#bk_name') === 'Test Visitor' && await q.isEnabled('#bookForm button[type=submit]'), 'no connection: the form keeps the details and can be sent again'); await q.screenshot({ path: __dirname + '/home-oops.png' });
  }
  if (part === 'weak' || part === 'all') {
    console.log('the Back button, a weak network, and plots without a number');
    const opened = (p) => p.waitForSelector('.xmaplayer.in svg', { timeout: 20000 }), closed = (p) => p.waitForFunction(() => !document.querySelector('.xmaplayer') && !document.body.classList.contains('mapmode'), null, { timeout: 8000 });
    { // the Back button of a phone closes the plan and stays on the page
      const p = await open(390, 844, phone); await p.waitForFunction(() => __orchard.G.geo); await p.evaluate(() => { location.hash = '#prices'; }); await p.waitForTimeout(1200); const y = await p.evaluate(() => scrollY);
      await p.evaluate(() => document.querySelector('.pan.on [data-mapopen]').click()); await opened(p); await p.waitForTimeout(700); await p.goBack(); await closed(p); await p.waitForTimeout(400);
      ok(await p.evaluate((y) => !!document.querySelector('.hm .heroend') && location.hash === '#prices' && Math.abs(scrollY - y) < 4, y), 'the Back button closes the plan, the page stays at the same place');
      const n = await p.evaluate(() => history.length); await p.evaluate(() => document.querySelector('.pan.on [data-mapopen]').click()); await opened(p); await p.waitForTimeout(700); await p.tap('.xmapback'); await closed(p); await p.waitForTimeout(400);
      ok(await p.evaluate(([y, n]) => location.hash === '#prices' && Math.abs(scrollY - y) < 4 && history.length <= n + 1, [y, n]), 'the button "Back" in the plan does the same');
      await p.evaluate(() => document.querySelector('.pan.on [data-mapopen]').click()); await opened(p); await p.waitForTimeout(900); const c = await p.evaluate(() => { const { G } = __orchard, id = Object.keys(G.geo.plots).find((k) => k.startsWith('A-') && G.geo.plots[k].num == null); return id; });
      await p.evaluate((id) => { const { S, G } = __orchard, q = G.geo.plots[id]; document.querySelector('.xmaplayer .planmap').__map.animateTo([q.cx - 40, q.cy - 60, 80, 120], 1); }, c); await p.waitForTimeout(700); const at = await p.evaluate((id) => { const r = document.querySelector(`.xmaplayer [data-p="${id}"]`).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, c); await p.touchscreen.tap(at[0], at[1]);
      await p.waitForSelector('.plotcard h3', { timeout: 6000 }).catch(() => {}); ok(/^A plot in Block A$/.test(await p.textContent('.plotcard h3').catch(() => '')), 'a plot without a clear number has no false number', c);
      await p.waitForTimeout(900); await p.tap('.plotcard .rose'); await closed(p); await p.waitForTimeout(1200); ok(await p.evaluate(() => location.hash === '#book' && (document.querySelector('.about') || {}).textContent.trim().replace(/\u00a0/g, ' ') === 'About Block A'), 'a call from its card names only the block');
      await p.goBack(); await p.waitForTimeout(700); ok(await p.evaluate((y) => location.hash === '#prices' && Math.abs(scrollY - y) < 30, y), 'Back from the form goes to the place before, not to the top', await p.evaluate(() => location.hash + ' ' + scrollY) + ' / ' + y); await done(p, 'Back button');
    }
    { // the plan is slow, and then it does not come at all: the page and the booking work
      const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', ...phone }), p = await c.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); await p.addInitScript(() => { delete window.WebGL2RenderingContext; });
      let hold; const wait = new Promise((r) => (hold = r)); await p.route('**/plotdata.json', async (r) => { await wait; await r.continue(); }); await p.goto(URL + '&fresh'); await p.waitForSelector('.hm .heroend', { state: 'attached' }); await p.waitForTimeout(800);
      await p.tap('.heroend [data-mapopen]'); await p.waitForTimeout(300); ok(/plan is loading/i.test(await p.textContent('#toast')), 'the plan is not there yet: a clear message'); hold(); await opened(p); ok(true, 'and it opens as soon as it is there'); await done(p, 'slow plan');
      const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', ...phone }), q = await c2.newPage(); q.errs = []; q.on('pageerror', (e) => q.errs.push(e.message)); await q.addInitScript(() => { delete window.WebGL2RenderingContext; });
      await q.route('**/plotdata.json', (r) => r.abort()); await q.goto(URL + '&fresh#book'); await q.waitForFunction(() => window.__orchard && __orchard.S.api, null, { timeout: 60000 });
      await q.fill('#bk_name', 'Test Visitor'); await q.fill('#bk_phone', '0300 1234567'); await q.tap('#bookForm button[type=submit]'); await q.waitForSelector('.sent h3', { timeout: 20000 }).catch(() => {}); ok(/Thank you, Test/.test(await q.textContent('.sent h3').catch(() => '')), 'the plan does not load: a call can still be booked');
      await q.waitForFunction(() => __orchard.S.bootErr, null, { timeout: 20000 }); await q.waitForTimeout(300); ok(await q.evaluate(() => !!document.querySelector('.hm .heroend')), 'the home page stays'); await q.evaluate(() => document.querySelector('.heroend [data-mapopen]').click()); await q.waitForTimeout(300); ok(/did not load/.test(await q.textContent('#toast')), '"See the plan" says what is wrong'); await done(q, 'no plan');
    }
    { // the form is on the screen before the script
      const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', ...phone }), p = await c.newPage(); let to = ''; await p.route('**/assets/*.js', (r) => new Promise((f) => setTimeout(() => f(r.abort().catch(() => {})), 9000))); await p.route('https://wa.me/**', (r) => { to = decodeURIComponent(r.request().url()); r.abort(); });
      await p.goto(URL + '#book', { waitUntil: 'commit' }); await p.waitForSelector('#bk_name', { state: 'attached' }); await p.evaluate(() => { document.querySelector('#bk_name').value = 'Test Visitor'; document.querySelector('#bk_phone').value = '0300 1234567'; document.querySelector('#bookForm').requestSubmit(); }); await p.waitForTimeout(800);
      ok(/wa\.me\/92/.test(to) && /Test Visitor/.test(to) && /0300 1234567/.test(to), 'before the script is there, the form opens WhatsApp with the details', to.slice(0, 160)); await c.close();
    }
  }
  console.log(bad ? `${bad} BAD` : 'all ok'); await b.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
