// the files of the 3D land: every address has the version, and an old height file (a phone's cache) never makes spikes
const { chromium, devices } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const old of [false, true]) {
    const p = await (await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1, serviceWorkers: 'block' })).newPage(); const urls = [];
    p.on('request', (r) => { if (/\/ground\//.test(r.url())) urls.push(r.url().split('/ground/')[1]); });
    if (old) await p.route(/ground\/height\.bin/, (r) => r.fulfill({ body: Buffer.alloc(88364, 77) })); // the size of the first version
    await p.goto('http://localhost:4173/?demo#home'); await p.waitForSelector('.xhero.in', { timeout: 40000 }); await p.waitForTimeout(3000);
    await p.screenshot({ path: `/tmp/ground-${old ? 'old' : 'ok'}.png` });
    console.log(old ? 'old height file: flat plan loads instead:' : 'all files versioned:', old ? await p.evaluate(() => performance.getEntriesByType('resource').some((r) => r.name.includes('plan-site.webp'))) : urls.length > 5 && urls.every((u) => /\?v=[0-9a-f]{10}$/.test(u)));
  }
  await b.close();
})();
