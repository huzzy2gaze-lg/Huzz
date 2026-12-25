// Makes the pictures that WhatsApp, Facebook and X show for a link: public/og-image.jpg (home page, guide) and public/og-<a|b|c>.jpg (block pages).
// Run it again when the land pictures change: node tools/og-image.cjs      (needs Playwright; no server)
// The home one is the first screen: the whole title stands on the real hills. A block picture has the rose outline of the pages (tools/block-outlines.json).
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), W = path.join(__dirname, '..'), OUT = process.env.OUT || path.join(W, 'public');
const b64 = (f, t) => `data:${t};base64,` + fs.readFileSync(path.join(W, f)).toString('base64'), pic = (n) => b64(`public/land/${n}.webp`, 'image/webp'), LINE = JSON.parse(fs.readFileSync(path.join(W, 'tools/block-outlines.json'), 'utf8'));
const EMBLEM = fs.readFileSync(path.join(W, 'public/emblem.svg'), 'utf8').replace(/<\?xml.*?\?>/, ''), brand = `<b>${EMBLEM}WH Ventures</b>`;
// where the 2592 x 1080 picture lies in the frame of 1200 x 630: its width, left and top
const frame = (w, x, y) => `position:absolute;width:${w}px;height:${(w * 1080) / 2592}px;left:${x}px;top:${y}px`;
const SIZES = { A: '1 Kanal and 14 Marla plots', B: '1 Kanal plots', C: '1 Kanal plots' }, AT = { A: [1700, -236, -56], B: [1660, -214, -48], C: [1620, -186, -42] };      // the block stands right of the words
const home = () => { const at = frame(1700, -226, 0); return `<img style="${at}" src="${pic('shot-hero-w')}"><img style="${at}" src="${pic('ridge-w')}"><div class="top"></div><h1>Your plot in<br>DHA Margalla Orchard.</h1><div class="s"></div><div class="t">${brand}1 Kanal, 14 Marla and 10 Marla plots<br>on Park Road, Islamabad</div>`; };
const block = (b) => { const at = frame(...AT[b]), d = LINE[`${b}-w`]; return `<img style="${at}" src="${pic(`shot-${b}-w`)}"><svg class="ln" style="${at}" viewBox="0 0 2592 1080"><path d="${d}" class="u"/><path d="${d}"/></svg><div class="s"></div><div class="t">${brand}<h2>Block ${b}</h2>DHA Margalla Orchard, Islamabad<br>${SIZES[b]}</div>`; };
const css = `@font-face{font-family:G;src:url(${b64('src/fonts/gloock.woff2', 'font/woff2')})}@font-face{font-family:I;src:url(${b64('src/fonts/instrument-sans.woff2', 'font/woff2')});font-weight:400 700}
  body{margin:0;width:1200px;height:630px;position:relative;overflow:hidden;background:#06252A}h1{position:absolute;left:56px;top:40px;margin:0;font:400 92px/1 G;letter-spacing:-.02em;color:#06252A}
  .top{position:absolute;inset:0 0 auto;height:260px;background:linear-gradient(rgba(234,241,238,.34),transparent)}.s{position:absolute;inset:0;background:radial-gradient(76% 92% at 2% 100%,rgba(6,37,42,.95) 22%,rgba(6,37,42,.74) 46%,rgba(6,37,42,.3) 70%,transparent 90%)}
  svg.ln path{fill:none;stroke:#F2A0B2;stroke-width:3.6;stroke-linejoin:round;vector-effect:non-scaling-stroke}svg.ln path.u{stroke:rgba(6,37,42,.5);stroke-width:8}
  .t{position:absolute;left:56px;bottom:44px;color:#fff;font:500 30px/1.35 I}.t b{display:flex;align-items:center;gap:16px;font:400 40px/1 G;margin-bottom:18px}.t b svg{width:60px;height:60px}.t h2{font:400 128px/.95 G;letter-spacing:-.02em;margin:0 0 16px}`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  for (const [name, html] of [['og-image', home()], ...['A', 'B', 'C'].map((k) => [`og-${k.toLowerCase()}`, block(k)])]) {
    await p.setContent(`<style>${css}</style>${html}`); await p.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())])); await p.waitForTimeout(200);
    const f = path.join(OUT, name + '.jpg'); await p.screenshot({ path: f, type: 'jpeg', quality: 84 }); console.log(name, fs.statSync(f).size >> 10, 'KB');
  }
  await b.close();
})();
