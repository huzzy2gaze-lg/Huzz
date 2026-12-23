// The home page: every way through it, on a laptop, a phone, small screens, with reduced motion and without WebGL.
//   node tests/flow-home.cjs [desk|phone|sizes|calm|book] [port]     (a test build on "vite preview", default port 4173; no name = all, one after the other)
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
      for (const e of document.querySelectorAll('.hm a,.hm button,.hm input,.hm select,.hm summary')) { const b = e.getBoundingClientRect(); if (b.width && b.height && b.height < 32 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('p') && !e.classList.contains('hp') && e.type !== 'checkbox') small.add((e.textContent || e.id).trim().slice(0, 24) + ' ' + Math.round(b.height)); } return { wide, screens: +(H / innerHeight).toFixed(1), small: [...small] };
    });
    ok(r.wide <= 0, `${w}x${h}: no sideways scroll`, `${r.screens} screens`); if (m) ok(!r.small.length, `${w}x${h}: nothing to tap is too low`, r.small.join(', ')); await done(p, `${w}x${h}`);
  }
  if (part === 'calm' || part === 'all') {
    console.log('reduced motion'); const p = await open(1440, 900, { reducedMotion: 'reduce' }); const r = await p.evaluate(async () => { const H = document.documentElement.scrollHeight; for (let y = 0; y < H; y += innerHeight * 0.7) { scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 90)); } return { play: [...document.querySelectorAll('video')].filter((v) => !v.paused).length, hidden: [...document.querySelectorAll('.light h2,.light h3,.light p')].filter((e) => getComputedStyle(e).opacity < 0.5).length }; });
    ok(r.play === 0, 'no film starts by itself'); ok(r.hidden === 0, 'no text stays hidden'); await done(p, 'reduced motion');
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
  console.log(bad ? `${bad} BAD` : 'all ok'); await b.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
