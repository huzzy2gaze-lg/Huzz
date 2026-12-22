// on every phone size the first two views show the whole scheme, the main gate and Park Road (dev server: npx vite --port 5173)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0;
  await Promise.all([[390, 742], [390, 664], [360, 640], [430, 860]].map(async ([w, h]) => {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true })).newPage();
    await p.goto('http://localhost:5173/?demo#home'); await p.waitForFunction(() => window.__X && window.__X.loaded && window.__X.ground.marks.length > 8, null, { timeout: 60000 });
    for (const sel of ['.xhero', '.xnumbers']) {
      await p.evaluate((s) => { const e = document.querySelector(s); scrollTo(0, s === '.xhero' ? 0 : e.offsetTop); }, sel); await p.waitForTimeout(1200);
      const r = await p.evaluate(() => { const X = window.__X; X.camera.position.set(...X.cam.pos); X.camera.lookAt(...X.cam.look); X.camera.updateMatrixWorld(); X.camera.updateProjectionMatrix();
        const pts = [...X.ground.edge.geometry.attributes.position.array], v = X.camera.position.clone(); let a = 1e9, z = -1e9;
        for (let i = 0; i < pts.length; i += 3) { v.set(pts[i], pts[i + 1], pts[i + 2]).project(X.camera); a = Math.min(a, v.x); z = Math.max(z, v.x); }
        const park = X.ground.marks.find((m) => m.kind === 'park').sp.position.clone().project(X.camera);
        return [(a + 1) / 2, (z + 1) / 2, (park.x + 1) / 2].map((n) => +(n * innerWidth).toFixed()); });
      const ok = r[0] >= 0 && r[1] <= w && r[2] >= 0 && r[2] < w - 70; if (!ok) bad++;
      console.log(`${w}x${h} ${sel} scheme ${r[0]}-${r[1]} Park Road at ${r[2]} ${ok ? 'ok' : 'CUT'}`);
      if (h !== 640) { await p.waitForTimeout(5000); await p.screenshot({ path: `/tmp/pv-${h}-${sel.slice(2)}.png` }); }
    }
  }));
  await b.close(); if (bad) process.exit(1);
})();
