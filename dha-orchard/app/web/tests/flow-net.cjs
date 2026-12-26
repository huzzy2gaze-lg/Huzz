// The live build on a bad network: the booking, the plan, the view from the air and the marks of an ad.
//   node tests/flow-net.cjs [folder of the build]     (default: dist, after "npm run build")
// This is the real live version, with the real server address in it. So this file answers EVERY request itself: nothing goes to the internet, no booking reaches the server.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const DIR = path.resolve(process.argv[2] || path.join(__dirname, '../dist')), SITE = 'https://www.example.test'; let bad = 0;
const ok = (c, t, more = '') => { console.log(c ? '  ok  ' : '  BAD ', t, more); if (!c) bad++; };
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp', jpg: 'image/jpeg', svg: 'image/svg+xml', woff2: 'font/woff2', mp4: 'video/mp4', webmanifest: 'application/json', bin: 'application/octet-stream' };
(async () => {
  const b = await chromium.launch(), phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block' };
  // fail: files that do not arrive. calls: what the page sends to the booking function. answer: what the server says
  const open = async (at, { fail = null, gl = false, wide = false, answer = { status: 200, body: '{"ok":true}' } } = {}) => {
    const c = await b.newContext(wide ? { viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' } : phone), n = { fail, answer, calls: [], other: [] };
    await c.route('**/*', async (r) => {
      const u = new URL(r.request().url()), m = r.request().method();
      if (n.fail && n.fail.test(u.pathname)) return r.abort('internetdisconnected');
      if (u.origin === SITE) {
        let f = path.join(DIR, decodeURIComponent(u.pathname)); if (u.pathname === '/') f = path.join(DIR, 'index.html'); else if (!path.extname(f)) f += '.html';
        if (!f.startsWith(DIR) || !fs.existsSync(f)) return r.fulfill({ status: 404, contentType: 'text/html', body: '' });
        return r.fulfill({ status: 200, contentType: TYPE[path.extname(f).slice(1)] || 'application/octet-stream', body: fs.readFileSync(f) });
      }
      const head = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
      if (/\/rpc\/book_call$/.test(u.pathname)) {
        if (m === 'OPTIONS') return r.fulfill({ status: 200, headers: head });
        n.calls.push({ body: r.request().postDataJSON(), key: r.request().headers().apikey }); if (n.answer === 'lost') return r.abort('internetdisconnected');
        return r.fulfill({ status: n.answer.status, headers: head, contentType: 'application/json', body: n.answer.body });
      }
      n.other.push(u.hostname); return r.fulfill({ status: m === 'OPTIONS' ? 200 : 503, headers: head, contentType: 'application/json', body: '{}' });
    });
    const p = await c.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); if (!gl) await p.addInitScript(() => { delete window.WebGL2RenderingContext; });
    await p.goto(SITE + at, { waitUntil: 'load' }); await p.waitForTimeout(700); return [p, n];
  };
  const fill = async (p) => { await p.waitForSelector('#bk_name'); await p.fill('#bk_name', 'Test Visitor'); await p.fill('#bk_phone', '0300 1234567'); };
  const send = async (p, wait, ms = 15000) => { const t = Date.now(); await p.tap('#bookForm button[type=submit]'); await p.waitForSelector(wait, { timeout: ms }).catch(() => {}); return Date.now() - t; };
  const close = async (p, t) => { ok(!p.errs.length, t + ': no script errors', JSON.stringify([...new Set(p.errs)])); await p.context().close(); };

  console.log('the booking');
  { const [p, n] = await open('/#book'); await fill(p); await send(p, '.sent h3');
    ok(/Thank you, Test/.test(await p.textContent('.sent h3').catch(() => '')) && n.calls.length === 1, 'a normal network: the call is booked with one request', n.calls.length + ' requests'); await close(p, 'normal'); }
  { const [p, n] = await open('/#book', { fail: /assets\/supabase-/ }); await fill(p); const ms = await send(p, '.sent h3');
    const c = n.calls[0] || { body: {} }; ok(/Thank you, Test/.test(await p.textContent('.sent h3').catch(() => '')) && n.calls.length === 1 && ms < 5000, 'the connection file is lost: the call is booked all the same', `${ms} ms, ${n.calls.length} requests`);
    ok(c.body.p_name === 'Test Visitor' && c.body.p_phone === '0300 1234567' && (c.key || '').length > 20, 'with the name, the number and the public key', JSON.stringify(c.body).slice(0, 150)); await close(p, 'lost file'); }
  { const [p, n] = await open('/#book', { fail: /assets\/supabase-/, answer: { status: 400, body: '{"message":"Too many requests for this number today."}' } }); await fill(p); await send(p, '.oops');
    ok(/Too many requests for this number today/.test(await p.textContent('.oops').catch(() => '')), 'the answer of the server is on the form'); n.answer = 'lost'; await send(p, '.oops:has-text("did not arrive")');
    ok(/did not arrive/.test(await p.textContent('.oops').catch(() => '')) && await p.locator('.oops a[href*="wa.me"]').count() === 1, 'no network: the page says so and offers WhatsApp'); n.answer = { status: 200, body: '{"ok":true}' }; await send(p, '.sent h3');
    ok(/Thank you, Test/.test(await p.textContent('.sent h3').catch(() => '')) && n.calls.length === 3, 'and the next try books the call'); await close(p, 'tries'); }

  console.log('the plan');
  { const [p, n] = await open('/#numbers', { fail: /plotdata\.json/ }); const find = async () => { await p.fill('#hf_n', '120'); await p.evaluate(() => document.querySelector('#hf_n').closest('form').requestSubmit()); await p.waitForTimeout(200); return (await p.textContent('#hf_err')).trim(); };
    ok(/is loading/.test(await find()), 'the plan is not there yet: "loading"'); await p.waitForFunction(() => window.__orchard && __orchard.S.bootErr, null, { timeout: 20000 }); const t = await find(); ok(/did not load/.test(t) && /connection/.test(t), 'after four failures the finder says what is wrong', t);
    n.fail = null; await p.evaluate(() => dispatchEvent(new Event('online'))); const back = await p.waitForFunction(() => __orchard.G.geo && !__orchard.S.bootErr, null, { timeout: 8000 }).then(() => true, () => false); ok(back, 'the network is back: the plan loads by itself');
    await find(); ok(await p.waitForSelector('.xmaplayer.in svg', { timeout: 20000 }).then(() => true, () => false), 'and the finder opens the plot, without a new load of the page'); await close(p, 'plan'); }

  { const [p, n] = await open('/', { fail: /plotdata\.json/ }); await p.tap('.heroend [data-mapopen]'); ok(/is loading/.test(await p.textContent('#toast')), '"See the plan" before the plan is there: "loading"'); await p.waitForTimeout(500); await p.evaluate(() => { const a = [...document.querySelectorAll('a[href="#book"]')].find((q) => q.offsetParent); a.click(); }); await p.waitForTimeout(1500);
    await fill(p); n.fail = null; await p.evaluate(() => dispatchEvent(new Event('online'))); await p.waitForFunction(() => __orchard.G.geo, null, { timeout: 15000 }); await p.waitForTimeout(700); ok(await p.evaluate(() => !document.querySelector('.xmaplayer') && document.activeElement.id === 'bk_phone'), 'the visitor went on to the form: a late plan does not open over it'); await close(p, 'late plan'); }
  { const [p, n] = await open('/', { fail: /plotdata\.json/ }); await p.tap('.heroend [data-mapopen]'); await p.waitForFunction(() => /did not load/.test(document.querySelector('#toast').textContent), null, { timeout: 20000 }).then(() => ok(true, 'the plan does not come at all: the page says so by itself'), () => ok(false, 'the plan does not come at all: the page says so by itself')); await close(p, 'no plan'); }

  console.log('addresses');
  { const [p, n] = await open('/#plan-b?utm_source=facebook&utm_campaign=z'); ok(await p.waitForSelector('.xmaplayer.in svg', { timeout: 20000 }).then(() => true, () => false) && await p.inputValue('.xmaplayer #qb') === 'B', 'a mark after the address (#plan-b?utm_source=...): the plan of Block B opens'); await p.goBack().catch(() => {}); await close(p, 'mark after the address'); }
  { const [p] = await open('/#plan-B-310'); ok(/B-310/.test(await p.waitForSelector('.plotcard h3', { timeout: 20000 }).then((e) => e.textContent(), () => '')), 'capital letters (#plan-B-310): the plot opens'); await close(p, 'capital letters'); }
  for (const h of ['plan-b%', 'x=1&y', '!/nothing']) { const [p] = await open('/#' + h); const s = await p.evaluate(() => ({ app: document.documentElement.classList.contains('app'), head: !!document.querySelector('.hm .heroend') && document.querySelector('.hm .heroend').getBoundingClientRect().height > 0, y: scrollY })); await p.waitForFunction(() => __orchard.G.geo && !__orchard.S.booting, null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(300);
    ok(!s.app && s.head && s.y === 0 && await p.evaluate(() => !__orchard.S.booting && !!document.querySelector('.hm .heroend')), `an unknown address (#${h}) shows the home page at once, and it works`, JSON.stringify(s)); await close(p, '#' + h); }
  { const [p] = await open('/#plan-b-310'); await p.waitForSelector('.plotcard h3', { timeout: 20000 }); await p.waitForTimeout(900); await p.evaluate(() => document.querySelector('.plotcard [data-act="askPlot"]').click()); await p.waitForTimeout(1200); ok(await p.evaluate(() => location.hash === '#book' && !document.querySelector('.xmaplayer') && /B-310/.test((document.querySelector('.about') || {}).textContent || '')), 'a link to a plot (from WhatsApp), then "Book a call" on its card: the form knows the plot');
    await p.goBack(); ok(/B-310/.test(await p.waitForSelector('.plotcard h3', { timeout: 9000 }).then((e) => e.textContent(), () => '')), 'Back opens the plan at this plot again'); await close(p, 'plan link and back'); }
  { const [p] = await open('/#plan-b-310', { wide: true }); await p.waitForSelector('.plotcard h3', { timeout: 20000 }); await p.waitForTimeout(900); await p.keyboard.press('Escape'); await p.waitForTimeout(300); await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.querySelector('.xmaplayer'), null, { timeout: 9000 }); await p.waitForTimeout(1500); ok((await p.evaluate(() => scrollY)) === 0, 'a laptop: after the plan of a link is closed the first screen stands still', await p.evaluate(() => scrollY)); await close(p, 'plan link closed'); }
  { const [p, n] = await open('/#plan-b', { fail: /plotdata\.json/ }); await p.waitForTimeout(9400); await p.evaluate(() => { const a = [...document.querySelectorAll('a[href="#book"]')].find((q) => q.offsetParent); a.click(); }); await p.waitForTimeout(900); n.fail = null; await p.evaluate(() => dispatchEvent(new Event('online'))); await p.waitForFunction(() => __orchard.G.geo, null, { timeout: 15000 }); await p.waitForTimeout(700);
    ok(await p.evaluate(() => !document.querySelector('.xmaplayer') && !document.documentElement.classList.contains('toplan')), 'a link to the plan, a very slow network, and the visitor goes to the form: the plan does not come later'); await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(600); await p.tap('.heroend [data-mapopen]'); await p.waitForSelector('.xmaplayer.in', { timeout: 15000 }); await p.waitForTimeout(900);
    const x = await p.evaluate(() => document.querySelector('.xmaplayer .xbar').getBoundingClientRect().top); ok(x >= 0, 'and "See the plan" opens it with its bar and the Back button', 'bar at ' + x + ' px'); await close(p, 'late link'); }
  { const [p] = await open('/#prices'); const y = await p.evaluate(() => { scrollBy({ top: 1500, behavior: 'instant' }); return scrollY; }); await p.waitForTimeout(400); await p.goto(SITE + '/block-c'); await p.waitForTimeout(400); await p.goBack(); await p.waitForTimeout(1500); const z = await p.evaluate(() => scrollY); ok(Math.abs(z - y) < 30, 'Back from a block page: the home page stands at the same place', `${y} / ${z}`);
    await p.reload(); await p.waitForTimeout(1500); const r = await p.evaluate(() => scrollY); ok(Math.abs(r - y) < 30, 'and after a new load too', `${y} / ${r}`); await close(p, 'same place'); }

  console.log('the view from the air');
  { const [p] = await open('/#prices', { fail: /assets\/around-/, gl: true }); await p.waitForSelector('[data-around]', { state: 'attached' }); await p.evaluate(() => { const e = [...document.querySelectorAll('[data-around]')].find((q) => q.offsetParent) || document.querySelector('[data-around]'); e.click(); }); await p.waitForTimeout(600);
    ok(await p.evaluate(() => !document.querySelector('#toast').hidden && /did not load/.test(document.querySelector('#toast').textContent)), 'its file is lost: the page says so', await p.textContent('#toast')); await p.context().close(); }

  console.log('the marks of an ad');
  { const [p, n] = await open('/block-a?utm_source=facebook&utm_campaign=x1'); await Promise.all([p.waitForURL('**/block-b'), p.evaluate(() => document.querySelector('a[href$="/block-b"]').click())]); await Promise.all([p.waitForURL('**/#book*'), p.evaluate(() => document.querySelector('a[href*="#book"]').click())]);
    await fill(p); await send(p, '.sent h3'); ok(n.calls.length === 1 && /utm_source=facebook&utm_campaign=x1/.test(n.calls[0].body.p_source), 'they stay over two light pages until the booking', n.calls[0] && n.calls[0].body.p_source); await close(p, 'ad'); }
  { const [p, n] = await open('/#book'); await fill(p); await send(p, '.sent h3'); ok(n.calls[0].body.p_source === 'direct', 'without an ad: direct', n.calls[0].body.p_source);
    ok(n.other.every((h) => /supabase\.co$/.test(h)), 'the page talks to no other server', [...new Set(n.other)].join(' ')); await close(p, 'direct'); }

  console.log(bad ? `${bad} BAD` : 'all ok'); await b.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
