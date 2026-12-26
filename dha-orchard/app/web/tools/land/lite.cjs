// The light version of the living first screen (src/land-lite.js) needs finished pictures of the evening, the night and the first sun. This tool takes them from the live land.
//   node tools/land/lite.cjs <p|w> <out folder> <name=second> [name=second …]      (a dev server must run: BASE=http://localhost:5173)
//   for the site: low=20.5 dusk=26.5 late=44 early=58.2      then tools/land/lite.py makes public/land/lite-<name>-<p|w>.webp
// The seconds are the moments of the day in src/land-life.js. The driving cars are not in the pictures (nocars).
const { chromium } = require('playwright'), fs = require('fs');
const SIZE = { p: [900, 2068], w: [2160, 900] };
(async () => {
  const [, , v, out, ...list] = process.argv, [width, height] = SIZE[v]; fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width, height } })).newPage();
  p.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 400)));
  await p.goto(`${process.env.BASE || 'http://localhost:5173'}/tests/land/page.html?set=${v}&p=0&step=0.05&nocars`); await p.waitForFunction('window.ready || window.failed', null, { timeout: 120000 });
  await p.evaluate(async (set) => { for (let i = 0; ; i++) try { await settle(['hero-' + set, 'base-core', 'base-near']); break; } catch (e) { if (i > 6) throw e; } }, v);
  await p.evaluate(() => land.live(true)); await p.waitForFunction(() => land.stats().loaded.filter((n) => n.startsWith('light-')).length === 5 && land.stats().living === 1, null, { timeout: 400000, polling: 200 });
  await p.evaluate(() => land.light(30)); await p.waitForFunction(() => land.stats().loaded.filter((n) => n.startsWith('light-')).length === 6, null, { timeout: 200000, polling: 200 }); // the picture of the first sun loads only in the evening
  await p.evaluate(([gap, end, top]) => land.heaven({ gap, end, top, disc: 0 }), [{ p: 204, w: 750 }[v] * (height / 1000), width, height / 10]); // the light of the sun and of the moon, without the sun and the moon themselves: they are elements of the page. 204, 750: the usual gap between two words of the headline
  for (const [name, t] of list.map((s) => s.split('='))) {
    const d = await p.evaluate((t) => new Promise((ok) => { land.light(t); window.grab = () => { window.grab = null; const e = document.getElementById('c'), k = document.createElement('canvas'); k.width = e.width; k.height = e.height; k.getContext('2d').drawImage(e, 0, 0); ok(k.toDataURL('image/png')); }; land.redraw(); }), +t);
    fs.writeFileSync(`${out}/${name}-${v}.png`, Buffer.from(d.split(',')[1], 'base64')); console.log(v, name, t);
  }
  await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 400)); process.exit(1); });
