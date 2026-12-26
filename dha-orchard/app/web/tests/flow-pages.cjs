// The light pages: Blocks A, B and C, the buying guide, privacy and "page not found".
// Words, pictures, links, the drawings, the bar on phones, "Book a call" with the block already chosen, no script, less motion.
//   node tests/flow-pages.cjs [port]     (a test build on "vite preview", default port 4173)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const URL0 = `http://localhost:${process.argv[2] || 4173}`, W = path.join(__dirname, '..');
const must = (v, t) => { if (!v) throw new Error(t); console.log('  ok  ', t); };
const PLOTS = JSON.parse(fs.readFileSync(path.join(W, 'public/plotdata.json'))).plots;
const PAGES = ['/block-a', '/block-b', '/block-c', '/buying-guide', '/privacy', '/404'];
(async () => {
  const b = await chromium.launch(), errs = [];
  const open = async (w, h, { gl, ...more } = {}) => { // gl: the page finds 3D (then it has the button "Look around from the air")
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 600, hasTouch: w < 600, serviceWorkers: 'block', ...more });
    await ctx.route('https://wa.me/**', (r) => r.fulfill({ body: 'wa' })); if (!gl) await ctx.addInitScript(() => { delete window.WebGL2RenderingContext; });
    const page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(page.url() + ' ' + e.message)); page.on('response', (r) => { if (r.status() > 399 && r.url().startsWith(URL0)) errs.push(r.status() + ' ' + r.url()); });
    page.at = (p) => page.goto(URL0 + p + '.html', { waitUntil: 'load' }); page.done = () => ctx.close(); return page;
  };
  const through = async (page) => { const h = await page.evaluate(() => document.documentElement.scrollHeight); for (let y = 0; y < h; y += 500) { await page.evaluate((v) => scrollTo({ top: v, behavior: 'instant' }), y); await page.waitForTimeout(60); } };

  // every page, narrow to wide
  for (const [w, h] of [[360, 740], [390, 844], [768, 1024], [1440, 900], [1920, 1080]]) {
    const page = await open(w, h);
    for (const p of PAGES) {
      await page.at(p); await through(page); await page.waitForTimeout(150); await page.waitForFunction(() => { const A = [...document.images], there = new Set(A.filter((i) => i.complete && i.naturalWidth).map((i) => i.currentSrc)); return A.every((i) => there.has(i.currentSrc || i.src)); }, null, { timeout: 6000 }).catch(() => {}); // a busy computer; a missing file still stops the test
      const r = await page.evaluate(() => ({
        wide: document.documentElement.scrollWidth - innerWidth, h1: document.querySelectorAll('h1').length, bar: !!document.querySelector('.cbar') && getComputedStyle(document.querySelector('.cbar')).display !== 'none',
        pics: ((all, there) => all.filter((i) => !there.has(i.currentSrc || i.src)).map((i) => i.currentSrc || i.src))([...document.images], new Set([...document.images].filter((i) => i.complete && i.naturalWidth).map((i) => i.currentSrc))), // a part of a 3D object that still waits for its turn is fine when its file is there
        cut: [...document.querySelectorAll('h1,h2,h3,b,p,dt,dd,td,th,a,span')].filter((e) => e.children.length === 0 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.textContent.slice(0, 40)),
        small: [...document.querySelectorAll('.cbar a,.row .btn,.toc a,.map span,.others a,header a')].filter((e) => e.offsetParent && e.getBoundingClientRect().height < 40).map((e) => e.textContent.slice(0, 30)) }));
      const bar = w < 761 && !['/privacy', '/404'].includes(p);
      if (r.wide > 0 || r.h1 !== 1 || r.pics.length || r.cut.length || r.small.length || r.bar !== bar) throw new Error(`${p} at ${w}: ${JSON.stringify(r)}`);
    }
    console.log('  ok  ', w + ' px: ' + PAGES.join(' ') + ', no sideways scroll, every picture is there, no cut word'); await page.done();
  }

  // the numbers of the blocks come from the plan
  const page = await open(390, 844);
  for (const k of 'ABC') {
    await page.at('/block-' + k.toLowerCase()); const t = (await page.textContent('.tab')).replace(/\s+/g, ' '), own = PLOTS.filter((p) => p[0] === k), one = Math.round(own.filter((p) => p[2] === '1K').length / 10) * 10;
    must(t.includes(`about ${one}`) && (await page.textContent('.facts')).includes((Math.round(own.length / 10) * 10).toLocaleString('en-US')), `Block ${k}: ${t}`);
    must(decodeURIComponent(await page.getAttribute('.cbar a[href*="wa.me"]', 'href')).includes(`Block ${k}`), `Block ${k}: the WhatsApp message names the block`);
  }

  // the picture of the place: the names stand apart from each other and from the words, inside the picture; the road and the border of the block are drawn on it
  for (const [w, h] of [[1920, 1080], [1440, 900], [1280, 720], [1202, 800], [1024, 768], [820, 1180], [390, 844], [360, 740]]) {
    const p = await open(w, h, { reducedMotion: 'reduce' }), bad = [];
    for (const k of 'abc') {
      await p.at('/block-' + k); bad.push(...(await p.evaluate(() => {
        const R = (e) => e.getBoundingClientRect(), L = R(document.querySelector('.land')), names = [...document.querySelectorAll('.land .nm b')].filter((e) => e.offsetParent), out = [], hit = (a, b, m = 1) => a.left < b.right - m && b.left < a.right - m && a.top < b.bottom - m && b.top < a.bottom - m;
        const words = [...document.querySelectorAll('.spotsay > *')].map(R); if (names.length < 5) out.push('names ' + names.length); if (!names.some((e) => e.closest('.farend') && /Red Zone/.test(e.textContent))) out.push('the far end of the road has no name');
        names.forEach((e, i) => { const r = R(e), d = R(e.parentElement); if (r.left < 4 || r.right > innerWidth - 4 || r.top < L.top + 4 || d.top > L.bottom - 8) out.push(e.textContent + ' is cut'); if (words.some((q) => hit(r, q))) out.push(e.textContent + ' lies on the words'); for (const f of names.slice(i + 1)) if (hit(r, R(f))) out.push(e.textContent + ' lies on ' + f.textContent); });
        const lines = [...document.querySelectorAll('.land svg')].filter((e) => getComputedStyle(e).display !== 'none'); if (lines.length !== 1 || lines[0].querySelectorAll('path').length !== 4) out.push('lines'); return out;
      })).map((t) => k + ': ' + t));
    }
    must(!bad.length, `the picture of the place at ${w}x${h}: ${bad.join(', ') || 'every name is free'}`); await p.done();
  }

  // the first screen of a block page: the name stands in its block and not on the line, the button lies on nothing, the price is there without a scroll
  for (const [w, h] of [[2560, 1440], [1920, 1080], [1440, 900], [1366, 768], [1280, 720], [1024, 768], [820, 1180], [768, 1024], [430, 932], [390, 844], [390, 664], [360, 640], [320, 568]]) {
    const p = await open(w, h, { gl: true, reducedMotion: 'reduce' }), bad = [];
    for (const k of 'abc') {
      await p.at('/block-' + k); bad.push(...(await p.evaluate(() => {
        const R = (e) => e.getBoundingClientRect(), out = [], on = (r, x, y, m) => x > r.left - m && x < r.right + m && y > r.top - m && y < r.bottom + m, foot = document.querySelector('.cbar') && document.querySelector('.cbar').offsetHeight ? R(document.querySelector('.cbar')).top : innerHeight;
        const names = [...document.querySelectorAll('.fit .nm')].filter((e) => e.offsetParent), lines = [...document.querySelectorAll('.fit svg')].filter((e) => getComputedStyle(e).display !== 'none'); if (names.length !== 1 || lines.length !== 1) return [`${names.length} names, ${lines.length} drawings`];
        const name = R(names[0].querySelector('b')), pin = R(names[0]), road = R(document.querySelector('.lookair')), path = lines[0].querySelector('path'), M = path.getScreenCTM(), L = path.getTotalLength(), P = Array.from({ length: 600 }, (_, i) => { const q = path.getPointAtLength((L * i) / 600).matrixTransform(M); return [q.x, q.y]; });
        if (P.some(([x, y]) => on(name, x, y, 2))) out.push('the name lies on the line'); if (road.height && P.some(([x, y]) => on(road, x, y, 2))) out.push('the button lies on the line'); if (!road.height) out.push('no button'); if (on(road, name.left, name.bottom, 4) || on(road, name.right, name.bottom, 4)) out.push('the name lies on the button');
        const q = new DOMPoint(pin.left, pin.top).matrixTransform(M.inverse()); if (!path.isPointInFill(q)) out.push('the point is not in the block'); if (name.top < R(document.querySelector('header')).bottom || name.left < 4 || name.right > innerWidth - 4) out.push('the name is cut');
        for (const [n, e] of [['the headline', document.querySelector('h1')], ['the price', document.querySelector('.facts dd')], ['the button', document.querySelector('.lookair')]]) if (R(e).bottom > foot) out.push(`${n} ends ${Math.round(R(e).bottom - foot)} px below the screen`); return out;
      })).map((t) => k + ': ' + t));
    }
    must(!bad.length, `the first screen of a block page at ${w}x${h}: ${bad.join(', ') || 'name, line, button and price are all right'}`); await p.done();
  }

  // links: a page that is there, or a place on the home page
  const PLACE = /^\/(#(home|site|where|numbers|prices|dates|steps|checks|questions|book(-[a-h])?|plan(-[a-h])?))?$/, seen = new Set();
  for (const p of PAGES) { await page.at(p); for (const h of await page.$$eval('a[href]', (l) => l.map((a) => a.getAttribute('href')))) seen.add(h.startsWith('#') ? p + h : h); }
  for (const h of seen) {
    if (/^(https:|tel:|mailto:)/.test(h) || PLACE.test(h)) continue;
    const [to, id] = h.split('#'); must(PAGES.includes(to), 'link ' + h);
    if (id) { await page.at(to); must(await page.locator('#' + id).count(), 'the place ' + h + ' is there'); }
  }

  // the drawings wait, play once, and stay; the bar goes away where the same buttons stand on the page
  await page.at('/buying-guide'); const n = await page.locator('.wait').count(); must(n >= 9, n + ' drawings wait for the visitor');
  await through(page); await page.waitForTimeout(2600); must(!(await page.locator('.wait').count()) && await page.evaluate(() => !document.getAnimations().some((a) => a.playState === 'running' && a.effect.getComputedTiming().iterations === Infinity)), 'every drawing has played, nothing moves for ever');
  await page.evaluate(() => scrollTo({ top: 900, behavior: 'instant' })); await page.waitForTimeout(500); const bar = () => page.evaluate(() => getComputedStyle(document.querySelector('.cbar')).visibility); must((await bar()) === 'visible', 'the bar is there');
  await page.locator('.talk .row').scrollIntoViewIfNeeded(); await page.waitForTimeout(700); must((await bar()) === 'hidden', 'the bar goes away at "Talk to our team"');

  // the picture that WhatsApp and Facebook show for a link: each block has its own, 1200 x 630, under 300 KB (WhatsApp shows no larger one)
  for (const [p, want] of [['/block-a', 'og-a'], ['/block-b', 'og-b'], ['/block-c', 'og-c'], ['/buying-guide', 'og-image']]) {
    await page.at(p); const u = await page.getAttribute('meta[property="og:image"]', 'content'), r = await page.request.get(URL0 + new URL(u).pathname), buf = await r.body(), size = await page.evaluate(async (src) => { const i = new Image(); i.src = src; await i.decode(); return i.naturalWidth + 'x' + i.naturalHeight; }, new URL(u).pathname);
    must(u.startsWith('https://') && u.includes(`/${want}.jpg?v=`) && r.ok() && size === '1200x630' && buf.length < 300e3, `${p}: share picture ${want}.jpg, ${size}, ${Math.round(buf.length / 1024)} KB`);
  }

  // each block page gives the facts of its own block: the date of Block A is a fact of Block A only
  for (const [l, big, no] of [['a', /July 2027/, /After/], ['b', /After Block A/, /2027/], ['c', /After Block A/, /2027/]]) { await page.at('/block-' + l); const f = await page.evaluate(() => [...document.querySelectorAll('.facts dd')].map((e) => e.textContent.replace(/\s+/g, ' ')).join(' | ')); must(big.test(f) && !no.test(f), 'Block ' + l.toUpperCase() + ': ' + f); }

  // from a block page to the form: the block is chosen. And to the plan
  await page.at('/block-b'); await page.click('.cbar .btn'); await page.waitForSelector('.formcard'); await page.waitForTimeout(1800);
  must(page.url().endsWith('/#book-b') && !(await page.evaluate(() => document.documentElement.classList.contains('app'))), 'the bar opens the form of the home page');
  must(await page.evaluate(() => { const r = document.querySelector('.formcard').getBoundingClientRect(); return r.top < innerHeight * .8 && r.bottom > 0; }), 'the form is on the screen');
  must(/About Block B/.test(await page.textContent('.formcard .about')), 'the form says "About Block B"');
  await page.fill('#bk_name', 'Test Buyer'); await page.fill('#bk_phone', '0321 5556677'); await page.click('#bookForm button[type=submit]'); await page.waitForSelector('.sent h3'); must(/about Block B/.test(await page.textContent('.sent')), 'the booking is sent, about Block B');
  await page.goBack(); await page.waitForSelector('.pair'); must(/block-b/.test(page.url()), 'Back leads to the page of Block B');
  const plan = () => page.waitForFunction(() => document.querySelector('.xmaplayer.solid') && !document.documentElement.classList.contains('toplan'), null, { timeout: 20000 });
  await page.click('.map'); await page.waitForFunction(() => document.documentElement.classList.contains('toplan')); must(await page.evaluate(() => getComputedStyle(document.getElementById('pre')).backgroundImage.includes('/blocks/block-b-s.webp') && getComputedStyle(document.getElementById('app')).visibility === 'hidden'), 'the picture of Block B fills the screen while the plan loads');
  await plan(); must(/#plan-b$/.test(page.url()) && await page.evaluate(() => document.querySelector('#qb').value === 'B' && /^B-/.test(document.elementFromPoint(innerWidth / 2, innerHeight / 2).dataset.p || 'B-')), 'the plan is open at Block B');
  await page.click('.xmapback'); await page.waitForFunction(() => !document.querySelector('.xmaplayer')); must(await page.evaluate(() => getComputedStyle(document.querySelector('.hm h1')).visibility === 'visible' && !location.hash), 'the arrow leads to the home page');
  await page.goto('about:blank'); await page.goto(URL0 + '/#plan-f-120'); await plan(); await page.waitForSelector('.plotcard h3, .plotcard h2'); must(/F-120/.test(await page.textContent('.plotcard')), 'a link to plot F-120 opens the plan at this plot, with its card');
  await page.goto('about:blank'); await page.route('**/plotdata.json', (r) => r.abort()); await page.goto(URL0 + '/#plan-c'); await page.waitForFunction(() => !document.documentElement.classList.contains('toplan'), null, { timeout: 25000 }); must(await page.locator('.hm h1').isVisible(), 'the plan does not load: the home page shows'); await page.unroute('**/plotdata.json');
  await page.done();

  // less motion; no script
  const calm = await open(390, 844, { reducedMotion: 'reduce' }); await calm.at('/buying-guide'); must(!(await calm.locator('.wait, .play').count()), 'less motion: the last pictures stand'); await calm.done();
  const plain = await open(390, 844, { javaScriptEnabled: false }); await plain.at('/block-a'); must((await plain.locator('.st6 .art').count()) === 6 && await plain.locator('.cbar .btn').isVisible(), 'without a script: the drawings and the bar are there'); await plain.done();
  await b.close(); must(!errs.length, 'no errors ' + errs.join(' ')); console.log('all ok');
})().catch((e) => { console.log('FAILED', e.message); process.exit(1); });
