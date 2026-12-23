// The website with no database keys (the WhatsApp backup): no "Sign in", and "Book my call" opens WhatsApp with the details.
//   npx vite build --mode bare --outDir /tmp/dist-bare && npx vite preview --port 4176 --outDir /tmp/dist-bare
//   node tests/flow-public.cjs [port]
const { chromium } = require('playwright');
const URL0 = `http://localhost:${process.argv[2] || 4176}/`;
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }), page = await ctx.newPage(), errs = [];
  await ctx.route('https://wa.me/**', (r) => r.fulfill({ body: 'wa' })); await ctx.addInitScript(() => { delete window.WebGL2RenderingContext; }); page.on('pageerror', (e) => errs.push(e.message));
  const must = (v, t) => { if (!v) throw new Error(t); console.log('  ok  ', t); };
  await page.goto(URL0); await page.waitForSelector('.hm .hdr'); await page.waitForTimeout(1500);
  must(!(await page.locator('a[href="#signin"]').count()), 'no "Sign in"');
  must(/info@whventures\.com\.pk/.test(await page.textContent('.ways')) && /Islamabad, Pakistan/.test(await page.textContent('.ways')), 'e-mail and city are on the page');
  await page.goto(URL0 + '#book'); await page.waitForSelector('.formcard'); await page.click('.bkmore summary'); await page.click('[data-bookans="goal:invest"]');
  await page.fill('#bk_name', 'Usman Tariq'); await page.fill('#bk_phone', '0321 5556677');
  const popup = ctx.waitForEvent('page'); await page.click('#bookForm button[type=submit]'); const url = decodeURIComponent((await popup).url());
  must(/wa\.me\/923315223726/.test(url) && /Usman Tariq/.test(url) && /0321 5556677/.test(url) && /invest/i.test(url), 'WhatsApp opens with the details: ' + url.slice(28, 200).replace(/\n/g, ' | '));
  await page.waitForSelector('.sent h3'); must(/One more step/.test(await page.textContent('.sent h3')), 'the card says what to do next');
  await page.goto(URL0 + '#signin'); await page.waitForSelector('.hm h1, .hm h2'); console.log('  signin page:', (await page.textContent('.hm h1, .hm h2')).trim());
  await b.close(); must(!errs.length, 'no script errors ' + errs.join(' ')); console.log('all ok');
})().catch((e) => { console.log('FAILED', e.message); process.exit(1); });
