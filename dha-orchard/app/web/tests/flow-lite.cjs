// The light version of the living first screen (src/land-lite.js): for a device without the live 3D land, and only its clouds while the live land is on its way.
//   node tests/flow-lite.cjs [port] [still|wait|lost|slow]      (a test build on "vite preview", default port 4173; about 2 minutes for all)
//   still: no WebGL 2 (phone, laptop): clouds, evening, night, the button, a scroll, the plan, a turned phone, less motion, data saver   wait: the pictures of the live light come late
//   lost: the graphics card stops the live land   slow: a visitor on a computer without a graphics card (only here: not with ?test)
const { chromium } = require('playwright');
const args = process.argv.slice(2), PORT = args.find((v) => /^\d+$/.test(v)) || 4173, U = `http://localhost:${PORT}`, only = args.find((v) => /^[a-z]+$/.test(v)), GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
let bad = 0; const ok = (v, t, x = '') => { console.log(v ? '  ok  ' : '  BAD ', t, x); if (!v) bad++; }, has = (k) => !only || only === k;
const see = (p) => p.evaluate(() => { const o = (s) => { const e = document.querySelector('.stage .lite ' + s); return e && getComputedStyle(e).visibility === 'visible' ? +getComputedStyle(e).opacity : 0; }, box = document.querySelector('.stage .lite'), c = document.querySelector('.stage .lite .cloud'), l = window.__lite;
  return { box: !!box, on: !!box && box.classList.contains('on'), at: c ? c.getBoundingClientRect().x : null, cloud: o('.cloud'), low: o('.low'), dusk: o('.dusk'), late: o('.late'), early: o('.early'), full: l && l.full, time: l && l.time, says: l && l.says, set: l && l.set, loaded: l ? l.loaded.length : 0,
    tone: document.querySelector('.hdr').dataset.tone, ink: getComputedStyle(document.querySelector('.mega')).color, night: document.querySelector('.hm').classList.contains('nightsky'), button: document.querySelector('[data-daynight]').classList.contains('in'), word: document.querySelector('[data-daynight]').getAttribute('aria-label'), hills: getComputedStyle(document.querySelector('.ridge')).opacity }; });
const until = async (p, f, ms = 15000) => { const end = Date.now() + ms; let s; do { s = await see(p); if (f(s)) return s; await p.waitForTimeout(100); } while (Date.now() < end); return s; };
const errors = (p) => { const l = []; p.on('pageerror', (e) => l.push(e.message.slice(0, 160))); return l; };
(async () => {
  if (has('still')) {
    const b = await chromium.launch();
    for (const [name, w, h, mob] of [['phone', 390, 844, true], ['laptop', 1280, 800, false]]) {
      const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, serviceWorkers: 'block' }), p = await c.newPage(), errs = errors(p); await p.addInitScript(() => { delete window.WebGL2RenderingContext; });
      await p.goto(`${U}/?demo&test&life`); let s = await until(p, (s) => s.cloud > 0.4); ok(s.full && s.on && s.cloud > 0.4, `${name}: the shade of the clouds is on the land`, s.cloud.toFixed(2));
      const a = s.at; await p.waitForTimeout(1500); s = await see(p); ok(s.at - a > 20, `${name}: it moves over the land`, Math.round(s.at - a) + ' px');
      ok(await p.evaluate(() => { const c = document.querySelector('.lite .cloud'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 200; return n / (d.length / 4); }).then((v) => v > 0.05 && v < 0.6), `${name}: there are clouds and free land`);
      s = await until(p, (s) => s.button, 20000); ok(s.button && s.loaded >= 4 && !s.night && s.hills === '1', `${name}: the pictures of the evening are there, the button shows, the hills stand before the headline`, s.loaded);
      await p.evaluate(() => __lite.go(20.6)); s = await until(p, (s) => s.low > 0.97); ok(s.low > 0.97 && !s.night && s.tone === 'ink', `${name}: the last sun`, s.low); await p.evaluate(() => __lite.go(28.4)); s = await until(p, (s) => s.night, 4000); ok(s.night && s.tone === 'light', `${name}: the night comes by itself, the menu and the headline turn light together`, s.time.toFixed(1));
      await p.waitForTimeout(400); s = await see(p); ok(s.ink === 'rgb(234, 241, 238)', `${name}: a light headline`, s.ink); await p.evaluate(() => __lite.go(40)); s = await until(p, (s) => s.late > 0.99 && s.cloud === 0); ok(s.late > 0.99 && s.cloud === 0 && s.loaded === 5, `${name}: night, no shade of clouds, now the picture of the first sun is there too`, s.loaded);
      await p.click('[data-daynight]'); s = await until(p, (s) => !s.night && s.late === 0 && s.early === 0, 9000); ok(!s.night && s.late === 0 && /night/.test(s.word), `${name}: the button brings the day`, s.word); await p.click('[data-daynight]'); s = await until(p, (s) => s.night && s.late > 0.99, 9000); ok(s.night && /day/.test(s.word), `${name}: the button brings the night`, s.word);
      await until(p, (s) => Math.abs(s.time - 46) < 0.01, 9000); await p.waitForTimeout(1500); s = await see(p); ok(s.night && Math.abs(s.time - 46) < 0.1, `${name}: this night stays`, s.time);
      await p.evaluate(() => document.querySelector('[data-mapopen="all"].btn.line').click()); await p.waitForFunction(() => document.body.classList.contains('mapopen'), null, { timeout: 20000 }); await p.waitForTimeout(1200); s = await see(p); ok(!s.on && s.time > 45, `${name}: the plan lies over it, the clock waits`, s.time);
      await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.body.classList.contains('mapmode'), null, { timeout: 20000 }); s = await until(p, (s) => s.on); ok(s.on && s.night, `${name}: back from the plan it is still night`);
      await p.evaluate(() => scrollTo({ top: innerHeight * 2.2, behavior: 'instant' })); s = await until(p, (s) => !s.on && !s.night && s.time === 0, 4000); ok(!s.on && !s.night && s.time === 0, `${name}: away from the first screen all of it goes`); await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); s = await until(p, (s) => s.on && s.cloud > 0.3); ok(s.on && !s.night && s.cloud > 0.3 && s.time < 6, `${name}: the next visit starts in the day`, s.time.toFixed(1));
      if (mob) { await p.setViewportSize({ width: h, height: w }); s = await until(p, (s) => s.set === 'w' && s.cloud > 0.3 && s.button, 20000); ok(s.set === 'w' && s.cloud > 0.3 && s.button, `${name}, turned: the wide pictures`, s.set); await p.evaluate(() => __lite.go(40)); s = await until(p, (s) => s.late > 0.99); ok(s.late > 0.99 && s.night, `${name}, turned: night`); }
      ok(!errs.length, `${name}: no errors`, errs.join(' | ')); await c.close();
    }
    for (const [t, o, init, url] of [['less motion', { reducedMotion: 'reduce' }, () => {}, '/?demo&test&life'], ['data saver', {}, () => Object.defineProperty(navigator, 'connection', { value: { saveData: true, addEventListener() {} } }), '/?demo&test&life'], ['a test', {}, () => {}, '/?demo&test']]) {
      const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', ...o }), p = await c.newPage(); await p.addInitScript(() => { delete window.WebGL2RenderingContext; }); await p.addInitScript(init); await p.goto(U + url); await p.waitForTimeout(4500); const s = await see(p); ok(!s.box && !s.night, `${t}: only the still picture`); await c.close();
    }
    await b.close();
  }
  if (has('wait') || has('lost') || has('slow')) {
    const b = await chromium.launch({ args: GL });
    if (has('wait')) {
      const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage(), errs = errors(p); let open; const gate = new Promise((f) => { open = f; }); await p.route(/land\/light-/, async (r) => { await gate; r.continue().catch(() => {}); });
      await p.goto(`${U}/?demo&test&life`); let s = await until(p, (s) => s.cloud > 0.4, 20000); await p.waitForFunction(() => document.querySelector('.stage.live'), null, { timeout: 60000 }); await p.waitForTimeout(700); s = await until(p, (s) => s.cloud > 0.4); ok(s.on && s.cloud > 0.4 && !s.full && !s.button && s.says === '', 'slow network: the clouds move while the light of the live land is on its way, no evening');
      open(); await p.waitForFunction(() => window.__land && __land.sky, null, { timeout: 60000 }); s = await until(p, (s) => !s.box, 5000); ok(!s.box, 'slow network: the light of the live land is there, the clouds of the light version go'); ok(!errs.length, 'slow network: no errors', errs.join(' | ')); await p.context().close();
    }
    if (has('lost')) {
      const p = await (await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' })).newPage(), errs = errors(p); await p.goto(`${U}/?demo&test&life`); await p.waitForFunction(() => window.__land && __land.sky, null, { timeout: 90000 });
      await p.evaluate(() => document.querySelector('.stage > canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()); let s = await until(p, (s) => s.full && s.cloud > 0.4, 20000); ok(s.full && s.on && s.cloud > 0.4, 'the graphics card stops: the light version goes on'); await p.waitForFunction(() => __lite.loaded.length >= 4, null, { timeout: 20000 }).catch(() => {}); await p.evaluate(() => __lite.go(40)); s = await until(p, (s) => s.late > 0.99); ok(s.late > 0.99 && s.night && s.ink === 'rgb(234, 241, 238)', 'the graphics card stops: the night comes too'); ok(!errs.length, 'the graphics card stops: no errors', errs.join(' | ')); await p.context().close();
    }
    if (has('slow')) { // no ?test: the land finds out itself that it is too slow here
      const p = await (await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, serviceWorkers: 'block' })).newPage(), errs = errors(p), t0 = Date.now(); await p.goto(`${U}/`); const s = await until(p, (s) => s.on && s.cloud > 0.4 && s.button, 90000);
      ok(s.on && s.cloud > 0.4 && s.button, 'a computer without a graphics card: the light version comes by itself', `after ${Math.round((Date.now() - t0) / 1000)} s, live land ${await p.evaluate(() => (document.querySelector('.stage.live') ? 'stays' : 'gone'))}`); const n = await until(p, (s) => s.night, 60000); ok(n.night, 'and the night comes by itself', `after ${Math.round((Date.now() - t0) / 1000)} s`); ok(!errs.length, 'without a graphics card: no errors', errs.join(' | ')); await p.context().close();
    }
    await b.close();
  }
  console.log(bad ? `${bad} BAD` : 'all ok'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('BAD', e.message); process.exit(1); });
