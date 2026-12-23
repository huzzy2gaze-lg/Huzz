// Makes public/og-image.jpg, the picture that WhatsApp, Facebook and X show for a link to the site.
// It is the first screen of the home page: the title stands behind the real hills.   node tools/og-image.cjs
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), W = path.join(__dirname, '..');
const b64 = (f, t) => `data:${t};base64,` + fs.readFileSync(path.join(W, f)).toString('base64');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  const at = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:62% 50%';
  await p.setContent(`<style>@font-face{font-family:G;src:url(${b64('src/fonts/gloock.woff2', 'font/woff2')})}@font-face{font-family:I;src:url(${b64('src/fonts/instrument-sans.woff2', 'font/woff2')});font-weight:400 700}
    body{margin:0;width:1200px;height:630px;position:relative;overflow:hidden;background:#06252A}img{${at}}h1{position:absolute;left:56px;top:58px;margin:0;font:400 90px/1 G;letter-spacing:-.02em;color:#06252A}
    .s{position:absolute;inset:0;background:radial-gradient(76% 86% at 4% 100%,rgba(6,37,42,.94) 20%,rgba(6,37,42,.72) 45%,rgba(6,37,42,.3) 68%,transparent 88%)}.t{position:absolute;left:56px;bottom:46px;color:#fff;font:500 27px/1.35 I}.t b{display:flex;align-items:center;gap:16px;font:400 40px/1 G;margin-bottom:18px}.t b svg{width:60px;height:60px}</style>
    <img src="${b64('public/land/shot-hero-w.webp', 'image/webp')}"><h1>Your plot in<br>DHA Margalla Orchard.</h1><img src="${b64('public/land/ridge-w.webp', 'image/webp')}"><div class="s"></div><div class="t"><b>${fs.readFileSync(path.join(W, 'public/emblem.svg'), 'utf8').replace(/<\?xml.*?\?>/, '')}WH Ventures</b>1 Kanal, 14 Marla and 10 Marla plots<br>on Park Road, Islamabad</div>`);
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(W, 'public/og-image.jpg'), type: 'jpeg', quality: 86 }); await b.close(); console.log(fs.statSync(path.join(W, 'public/og-image.jpg')).size >> 10, 'KB');
})();
