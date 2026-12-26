// The plan data (plotdata.json) and the land come from the network in any order. The lines, the marker, the light on a block and a tap must fit the land in both cases.
// On 26 December 2026 the live site had the lines 2.1 times too large in 1 of 8 page loads: the land kept the dummy size of the plan when it started first.
//   node tests/flow-late.cjs [port]      (a test build on "vite preview", default port 4173; about 40 seconds)
const { chromium } = require('playwright');
const URL0 = `http://localhost:${process.argv.slice(2).find((v) => /^\d+$/.test(v)) || 4173}/?demo&test`; let bad = 0; const ok = (v, t, x = '') => { console.log(v ? '  ok  ' : '  BAD ', t, x); if (!v) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [name, w, h, mob] of [['phone', 390, 664, true], ['laptop', 1280, 800, false]]) for (const late of ['plan', 'land']) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, deviceScaleFactor: 1, serviceWorkers: 'block' })).newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
    let open; const wait = new Promise((f) => { open = f; }), first = []; p.on('response', (r) => { const m = /plotdata\.json|\/land(-s)?\.bin/.exec(r.url()); if (m) first.push(m[0]); });
    await p.route(late === 'plan' ? /plotdata\.json/ : /\/land(-s)?\.bin/, async (r) => { await wait; r.continue().catch(() => {}); });
    await p.goto(URL0, { waitUntil: 'load' });
    await p.waitForFunction((late) => (late === 'plan' ? window.__land : window.__orchard && __orchard.G.geo), late, { timeout: 60000 }); await p.waitForTimeout(600); open();
    await p.waitForFunction(() => window.__land && window.__orchard && __orchard.G.geo, null, { timeout: 60000 });
    const see = () => p.evaluate(() => { // the middle of each block: once as a point of the land, once as a point of the plan
      const L = window.__land, m = L.sheet(0), U = 4367 / 2096.1, geo = __orchard.G.geo; let worst = 0, wrong = [], n = 0;
      for (const k in geo.blocks) { const [x, y] = geo.blocks[k].label, at = (Y) => L.project([(x * U - 2183.5) / 436.7, Y, (y * U - 1787.5) / 436.7]), t = at(0), g = at(null), z = m[2] * x + m[5] * y + m[8]; worst = Math.max(worst, Math.hypot((m[0] * x + m[3] * y + m[6]) / z - t.x, (m[1] * x + m[4] * y + m[7]) / z - t.y)); if (g.x > 4 && g.x < innerWidth - 4 && g.y > 4 && g.y < innerHeight - 4) { n++; if (L.blockAt(g.x, g.y) !== k) wrong.push(k + ':' + L.blockAt(g.x, g.y)); } }
      return { worst: +worst.toFixed(2), n, wrong }; });
    let r; for (let i = 0; i < 20; i++) { r = await see(); if (r.worst < 1 && r.n > 3 && !r.wrong.length) break; await p.waitForTimeout(400); } // the lines come in a quiet moment
    const t = `${name}, the ${late} comes last`; ok(first[late === 'plan' ? 0 : 1] !== 'plotdata.json' && new Set(first).size > 1, `${t}: the order is right`, first.join(' ')); ok(r.worst < 1, `${t}: the plan lies on the land`, r.worst + ' px'); ok(r.n > 3 && !r.wrong.length, `${t}: a point of a block is in this block`, JSON.stringify([r.n, r.wrong])); ok(!errs.length, `${t}: no errors`, errs.join(' | ')); await p.context().close();
  }
  await b.close(); console.log(bad ? `${bad} BAD` : 'all ok'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('BAD', e.message); process.exit(1); });
