// The still picture of the first screen (public/land/shot-hero-<p|w|x>.webp) is the first moment of the living light. This tool takes it.
//   node tools/land/first.cjs <p|w|x> <out.png>      (a dev server must run: BASE=http://localhost:5173)      then: shot-hero-<v>.webp and tools/blender/ridge.py
// The living picture fades in over the still one. So the tool waits until it is there completely (living = 1): a picture taken earlier is
// a mix of the old and the new land, two towns on top of each other. tests/land/light.cjs looks for this. The driving cars are not in it (nocars):
// a car that stands still in the first picture jumps when the live land comes.
const { chromium } = require('playwright'), fs = require('fs');
const SIZE = { p: [900, 2068], w: [2592, 1080], x: [3456, 1440] };
(async () => {
  const [, , v, out] = process.argv, [width, height] = SIZE[v], set = v === 'p' ? 'p' : 'w';
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width, height } })).newPage();
  p.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 400)));
  await p.goto(`${process.env.BASE || 'http://localhost:5173'}/tests/land/page.html?set=${set}&p=0&step=0.05&nocars${v === 'x' ? '&fine=1' : ''}`); await p.waitForFunction('window.ready || window.failed', null, { timeout: 120000 });
  await p.evaluate(async (set) => { for (let i = 0; ; i++) try { await settle(['hero-' + set, 'base-core', 'base-near']); break; } catch (e) { if (i > 6) throw e; } }, set);
  await p.evaluate(() => land.live(true)); await p.waitForFunction(() => land.stats().loaded.filter((n) => n.startsWith('light-')).length === 5 && land.stats().living === 1, null, { timeout: 400000, polling: 200 });
  const d = await p.evaluate(() => new Promise((ok) => { land.light(0); window.grab = () => { window.grab = null; const e = document.getElementById('c'), k = document.createElement('canvas'); k.width = e.width; k.height = e.height; k.getContext('2d').drawImage(e, 0, 0); ok(k.toDataURL('image/png')); }; land.redraw(); }));
  fs.writeFileSync(out, Buffer.from(d.split(',')[1], 'base64')); console.log(v, JSON.stringify(await p.evaluate(() => { const s = land.stats(); return { light: s.light, living: s.living, frames: s.frames }; }))); await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 400)); process.exit(1); });
