// The light version of the living first screen (src/land-lite.js): for a device without the live 3D land, and only its clouds while the live land is on its way.
//   node tests/flow-lite.cjs [port] [still|sky|low|wait|lost|slow]      (a test build on "vite preview", default port 4173; about 2 minutes for all)
//   still: no WebGL 2 (phone, laptop): clouds, evening, night, the button, a scroll, the plan, a turned phone, less motion, data saver   wait: the pictures of the live light come late
//   sky: the sun and the moon on many screens: the sun goes down between two words of the headline, the moon never lies behind a word
//   low: a small phone on its side: the first words stand close under the hills, and they need a dark ground in the day too
//   lost: the graphics card stops the live land   slow: a visitor on a computer without a graphics card (only here: not with ?test)
const { chromium } = require('playwright');
const args = process.argv.slice(2), PORT = args.find((v) => /^\d+$/.test(v)) || 4173, U = `http://localhost:${PORT}`, only = args.find((v) => /^[a-z]+$/.test(v)), GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
let bad = 0; const ok = (v, t, x = '') => { console.log(v ? '  ok  ' : '  BAD ', t, x); if (!v) bad++; }, has = (k) => !only || only === k;
const see = (p) => p.evaluate(() => { const o = (s) => { const e = document.querySelector('.stage .lite ' + s); return e && getComputedStyle(e).visibility === 'visible' ? +getComputedStyle(e).opacity : 0; }, box = document.querySelector('.stage .lite'), c = document.querySelector('.stage .lite .cloud'), l = window.__lite;
  return { box: !!box, on: !!box && box.classList.contains('on'), at: c ? c.getBoundingClientRect().x : null, cloud: o('.cloud'), low: o('.low'), red: o('.red'), dusk: o('.dusk'), late: o('.late'), early: o('.early'), full: l && l.full, time: l && l.time, says: l && l.says, weak: !!l && l.weak, set: l && l.set, loaded: l ? l.loaded.length : 0,
    tone: document.querySelector('.hdr').dataset.tone, ink: getComputedStyle(document.querySelector('.mega')).color, night: document.querySelector('.hm').classList.contains('nightsky'), button: document.querySelector('[data-daynight]').classList.contains('in'), word: document.querySelector('[data-daynight]').getAttribute('aria-label'), hills: getComputedStyle(document.querySelector('.ridge')).opacity, orbs: [...document.querySelectorAll('.heaven>div')].reduce((n, e) => Math.max(n, getComputedStyle(e).visibility === 'visible' ? +getComputedStyle(e).opacity : 0), 0) }; });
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
      s = await until(p, (s) => s.button, 20000); ok(s.button && s.loaded >= 5 && !s.night && s.hills === '1', `${name}: the pictures of the evening are there, the button shows, the hills stand before the headline`, s.loaded);
      await p.evaluate(() => __lite.go(20.6)); s = await until(p, (s) => s.low > 0.97); ok(s.low > 0.97 && !s.night && s.tone === 'ink', `${name}: the last sun`, s.low); await p.evaluate(() => __lite.go(27.4)); s = await until(p, (s) => s.night, 4000); ok(s.night && s.tone === 'light', `${name}: the night comes by itself, the menu and the headline turn light together`, s.time.toFixed(1));
      await p.waitForTimeout(400); s = await see(p); ok(s.ink === 'rgb(234, 241, 238)', `${name}: a light headline`, s.ink); await p.evaluate(() => __lite.go(40)); s = await until(p, (s) => s.late > 0.99 && s.cloud === 0); ok(s.late > 0.99 && s.cloud === 0 && s.loaded === 6, `${name}: night, no shade of clouds, now the picture of the first sun is there too`, s.loaded);
      await p.click('[data-daynight]'); s = await until(p, (s) => !s.night && s.late === 0 && s.early === 0, 9000); await p.waitForTimeout(400); s = await see(p); ok(!s.night && s.late === 0 && s.orbs === 0 && /night/.test(s.word), `${name}: the button brings the day, without the sun and the moon of the night`, s.word); await p.click('[data-daynight]'); s = await until(p, (s) => s.night && s.late > 0.99, 9000); ok(s.night && /day/.test(s.word), `${name}: the button brings the night`, s.word);
      await until(p, (s) => Math.abs(s.time - 46) < 0.01, 9000); await p.waitForTimeout(1500); s = await see(p); ok(s.night && Math.abs(s.time - 46) < 0.1, `${name}: this night stays`, s.time);
      await p.evaluate(() => document.querySelector('[data-mapopen="all"].btn.line').click()); await p.waitForFunction(() => document.body.classList.contains('mapopen'), null, { timeout: 20000 }); await p.waitForTimeout(1200); s = await see(p); ok(!s.on && s.time > 45, `${name}: the plan lies over it, the clock waits`, s.time);
      await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.body.classList.contains('mapmode'), null, { timeout: 20000 }); s = await until(p, (s) => s.on); ok(s.on && s.night, `${name}: back from the plan it is still night`);
      await p.evaluate(() => scrollTo({ top: innerHeight * 2.2, behavior: 'instant' })); s = await until(p, (s) => !s.on && !s.night && s.time === 0, 4000); ok(!s.on && !s.night && s.time === 0, `${name}: away from the first screen all of it goes`); await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); s = await until(p, (s) => s.on && s.cloud > 0.3); ok(s.on && !s.night && s.cloud > 0.3 && s.time < 6 && s.orbs === 0, `${name}: the next visit starts in the day, no sun and no moon stays behind`, s.time.toFixed(1));
      if (mob) { await p.setViewportSize({ width: h, height: w }); s = await until(p, (s) => s.set === 'w' && s.cloud > 0.3 && s.button, 20000); ok(s.set === 'w' && s.cloud > 0.3 && s.button, `${name}, turned: the wide pictures`, s.set); await p.evaluate(() => __lite.go(40)); s = await until(p, (s) => s.late > 0.99); ok(s.late > 0.99 && s.night, `${name}, turned: night`); }
      ok(!errs.length, `${name}: no errors`, errs.join(' | ')); await c.close();
    }
    for (const [t, o, init, url] of [['less motion', { reducedMotion: 'reduce' }, () => {}, '/?demo&test&life'], ['data saver', {}, () => Object.defineProperty(navigator, 'connection', { value: { saveData: true, addEventListener() {} } }), '/?demo&test&life'], ['a test', {}, () => {}, '/?demo&test']]) {
      const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', ...o }), p = await c.newPage(); await p.addInitScript(() => { delete window.WebGL2RenderingContext; }); await p.addInitScript(init); await p.goto(U + url); await p.waitForTimeout(4500); const s = await see(p); ok(!s.box && !s.night, `${t}: only the still picture`); await c.close();
    }
    await b.close();
  }
  if (has('sky')) { // both versions take the places from src/land-sky.js. Here the sun and the moon are elements of the page, so their places are easy to measure
    const b = await chromium.launch();
    for (const [w, h, mob] of [[390, 844, 1], [390, 660, 1], [360, 640, 1], [320, 568, 1], [430, 932, 1], [844, 390, 1], [820, 1180, 1], [1024, 1366, 1], [1180, 820, 1], [1000, 1000, 0], [1280, 720, 0], [1440, 900, 0], [1920, 1080, 0], [2560, 1080, 0]]) {
      const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: !!mob, hasTouch: !!mob, serviceWorkers: 'block' }), p = await c.newPage(), errs = errors(p); await p.addInitScript(() => { delete window.WebGL2RenderingContext; }); await p.goto(`${U}/?demo&test&life`);
      await p.waitForFunction(() => window.__lite && __lite.full && __lite.loaded.includes('cloud') && document.fonts.check('40px Gloock'), null, { timeout: 30000 }); await p.evaluate(() => __lite.go(15)); await p.waitForFunction(() => __lite.loaded.length === 6, null, { timeout: 30000 });
      const r = await p.evaluate(async () => {
        const st = document.createElement('style'), h1 = document.querySelector('.mega'), menu = document.querySelector('.hdr .brand img').getBoundingClientRect().bottom; st.textContent = '.heaven>div,.hm .mega{transition:none!important}'; document.head.append(st); await new Promise((f) => setTimeout(f, 300));
        const words = () => { const list = []; for (const t = document.createTreeWalker(h1, 4); t.nextNode(); ) for (const m of t.currentNode.data.matchAll(/\S+/g)) { const g = document.createRange(); g.setStart(t.currentNode, m.index); g.setEnd(t.currentNode, m.index + m[0].length); const q = g.getClientRects()[0]; if (q && q.width) list.push({ t: m[0], l: q.left, r: q.right, a: q.top + q.height * 0.18, b: q.bottom - q.height * 0.18 }); } return list; };
        const at = (n) => { const e = document.querySelector('.heaven .' + n), q = e.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2, r: q.width / 2, on: getComputedStyle(e).visibility === 'visible' ? +e.style.opacity : 0 }; };
        const on = (m, list) => list.filter((q) => m.x + m.r > q.l && m.x - m.r < q.r && m.y + m.r > q.a && m.y - m.r < q.b).map((q) => q.t);
        __lite.go(0); const day = h1.getBoundingClientRect().top, hit = []; let moon = null, first = null; for (let t = 30.2; t < 59.4; t += 0.3) { __lite.go(t); const m = at('moon'); if (m.on < 0.02) continue; first = first || m; moon = m; hit.push(...on(m, words())); }
        __lite.go(15.4); const high = at('sun'); __lite.go(19.7); const sun = at('sun'), list = words(), top = Math.min(...list.map((q) => q.a)), low = Math.max(...list.map((q) => q.b)), line = list.filter((q) => q.b > low - 4), hidden = on(sun, list); __lite.go(26.2); const gone = at('sun').on; __lite.go(65.9); const back = h1.getBoundingClientRect().top;
        return { hit, moon, first, high, sun, hidden, gone, top, menu, moved: Math.abs(back - day), gap: line.some((q, i) => i && Math.abs(sun.x - (line[i - 1].r + q.l) / 2) < 4) };
      });
      ok(!r.hit.length && r.moon && r.moon.x + r.moon.r < w - 3 && r.moon.y - r.moon.r > 0 && r.moon.y < r.first.y - 3 * r.moon.r, `${w} x ${h}: the moon comes up in the free sky`, r.hit.slice(0, 3).join(' ') || `${Math.round(r.first.x)}, ${Math.round(r.first.y)} to ${Math.round(r.moon.x)}, ${Math.round(r.moon.y)}`);
      ok(r.gap && r.high.on > 0.9 && r.sun.y > r.high.y + 2 * r.sun.r && !r.hidden.length && r.gone === 0, `${w} x ${h}: the sun touches the hills, and no word covers it`, r.hidden.join(' ') || `${Math.round(r.high.x)}, ${Math.round(r.high.y)} to ${Math.round(r.sun.x)}, ${Math.round(r.sun.y)}, radius ${Math.round(r.sun.r)}`);
      ok(r.top > r.menu + 5 && r.moved < 1, `${w} x ${h}: the headline makes room for it, stays under the menu, and is back at its place in the morning`, `${Math.round(r.top - r.menu)} px under the menu`); if (errs.length) ok(false, `${w} x ${h}: errors`, errs.join(' | ')); await c.close();
    }
    await b.close();
  }
  if (has('low')) {
    const b = await chromium.launch();
    for (const [w, h] of [[667, 375], [640, 360], [568, 320]]) {
      const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }), p = await c.newPage(); await p.addInitScript(() => { delete window.WebGL2RenderingContext; });
      await p.goto(`${U}/?demo&test&life`); await p.waitForFunction(() => window.__lite && __lite.loaded.includes('cloud'), null, { timeout: 30000 }); await p.evaluate(() => __lite.go(2)); await p.addStyleTag({ content: '.heroend *{color:transparent!important}' }); await p.waitForTimeout(900);
      const clip = await p.evaluate(() => { const g = document.createRange(); g.selectNodeContents(document.querySelector('.heroend .lead')); const r = g.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }), shot = (await p.screenshot({ clip })).toString('base64');
      const light = await p.evaluate(async (d) => { // how bright is the ground of the words? (95 of 100 dots are darker)
        const i = new Image(); i.src = 'data:image/png;base64,' + d; await i.decode(); const k = document.createElement('canvas'); k.width = i.width; k.height = i.height; const g = k.getContext('2d'); g.drawImage(i, 0, 0);
        const a = g.getImageData(0, 0, k.width, k.height).data, l = [], f = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4); for (let n = 0; n < a.length; n += 4) l.push(0.2126 * f(a[n]) + 0.7152 * f(a[n + 1]) + 0.0722 * f(a[n + 2])); l.sort((x, y) => x - y); return l[Math.floor(l.length * 0.95)];
      }, shot), k = 1.05 / (light + 0.05); ok(k > 4.5, `${w} x ${h}: the first words are easy to read in the day`, `${k.toFixed(1)} : 1`); await c.close();
    }
    await b.close();
  }
  if (has('wait') || has('lost') || has('slow')) {
    const b = await chromium.launch({ args: GL });
    if (has('wait')) for (let n = 1; ; n++) { // this computer has no graphics card. While the live land starts, it can be so slow that the light version switches its clouds off (weak). That is right, but then there is nothing to see here: once more
      const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage(), errs = errors(p); let open; const gate = new Promise((f) => { open = f; }); await p.route(/land\/light-/, async (r) => { await gate; r.continue().catch(() => {}); });
      await p.goto(`${U}/?demo&test&life`); let s = await until(p, (s) => s.cloud > 0.4, 20000); await p.waitForFunction(() => document.querySelector('.stage.live'), null, { timeout: 60000 }); await p.waitForTimeout(700); s = await until(p, (s) => s.cloud > 0.4 || s.weak); if (s.weak && n < 6) { open(); await p.context().close(); continue; } ok(s.on && s.cloud > 0.4 && !s.full && !s.button && s.says === '', 'slow network: the clouds move while the light of the live land is on its way, no evening', `on ${s.on}, clouds ${s.cloud}, whole light version ${s.full}, button ${s.button}, says "${s.says}", live land ${await p.evaluate(() => (window.__land ? `at home ${__land.home}, tired ${__land.tired}` : 'not there'))}`);
      open(); await p.waitForFunction(() => window.__land && __land.sky, null, { timeout: 60000 }); s = await until(p, (s) => !s.box, 5000); ok(!s.box, 'slow network: the light of the live land is there, the clouds of the light version go'); ok(!errs.length, 'slow network: no errors', errs.join(' | ')); await p.context().close(); break;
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
