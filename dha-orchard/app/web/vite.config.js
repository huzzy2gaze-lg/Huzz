import { defineConfig, loadEnv } from "vite";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { staticPages, TITLE } from "./tools/static-pages.js";

// Link previews (WhatsApp, Facebook) need the full address of the image, so it is added only when
// VITE_SITE_URL is set, for example VITE_SITE_URL=https://www.whventures.com.pk in .env.production.
function ogImage(site) {
  return {
    name: "og-image",
    transformIndexHtml(html) {
      if (!site) return html;
      const u = site.replace(/\/$/, "");
      return html.replace("</head>", `<meta property="og:url" content="${u}/">\n<meta property="og:image" content="${u}/og-image.jpg?v=${fileVersion("public/og-image.jpg")}">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<link rel="canonical" href="${u}/">\n</head>`);
    },
  };
}

// one version number for all the files of a folder: it changes when any of them changes
const version = (n, ...dirs) => { const h = createHash("sha1"); for (const d of dirs) if (existsSync(d)) for (const f of readdirSync(d).sort()) h.update(f).update(readFileSync(d + f)); return h.digest("hex").slice(0, n); };
const fileVersion = (f) => createHash("sha1").update(readFileSync(f)).digest("hex").slice(0, 8); // WhatsApp and Facebook keep the old share picture until its address changes
globalThis.__BLOCKS_V__ = version(8, "public/blocks/"); // the pictures of the blocks from above (tools/static-pages.js, index.html)
const LAND_V = (globalThis.__LAND_V__ = version(10, "public/land/", "public/home/", "public/art/")); // the live land and the still pictures. The HTML of the home page (src/home-view.js) also needs it at build time

globalThis.__FILM_V__ = version(8, "public/site/"); // the film and the photos from the site

// "npm run build" makes the real web app (dist/).
// "npm run build:artifact" makes the claude.ai test page (dist-artifact/): one script, no service worker.
export default defineConfig(({ mode }) => {
  const artifact = mode === "artifact";
  const env = loadEnv(mode, process.cwd(), "VITE_");
  return {
    // the static pages for search engines and AI tools (not on the claude.ai test page)
    plugins: artifact ? [ogImage(env.VITE_SITE_URL)] : [ogImage(env.VITE_SITE_URL), staticPages(env.VITE_SITE_URL)],
    define: { __SITE_TITLE__: JSON.stringify(TITLE), __LAND_V__: JSON.stringify(LAND_V), __FILM_V__: JSON.stringify(globalThis.__FILM_V__), __PLAN_V__: JSON.stringify(version(8, "public/plan/", "public/plan-land/")) },
    base: "./",
    publicDir: artifact ? false : "public",
    server: { fs: { allow: [".."] } },
    optimizeDeps: { exclude: ["@electric-sql/pglite"] },
    build: {
      target: "es2022",
      cssTarget: ["chrome107", "safari16", "firefox115"], // the nested rules of src/team.css become plain rules
      chunkSizeWarningLimit: 1500,
      outDir: artifact ? "dist-artifact" : "dist",
      modulePreload: !artifact,
      rollupOptions: artifact ? { output: { codeSplitting: false } } : {},
    },
  };
});
