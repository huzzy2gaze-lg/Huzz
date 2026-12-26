// Static pages. At build time this plugin uses the same facts as the site (src/content.js) to make:
//   - the home page inside index.html (the same HTML as in the browser, src/home-view.js): it shows before any script
//     runs, and search engines and AI tools, which often run no JavaScript, read the same page as people
//   - structured data (JSON-LD) in index.html: the company, the website, the scheme, the questions
//   - /block-a, /block-b, /block-c, /buying-guide, /privacy: light pages with real facts, pictures and the ways to contact us.
//     Steps, dates and their drawings are the same as on the home page (src/home-view.js, the "pages-" parts of src/home.css).
//     Their only script is tools/pages/page.js; without it nothing is missing
//   - /404.html (a real "not found"), /llms.txt (a short guide for AI tools) and /sitemap.xml
// Only facts that are already on the site. No outlook figures, no reviews, no ratings.
import { SITE_DEFAULTS, BLOCKS, MILESTONES, FAQ, HOME_FAQ, answerText, answerHTML, SOURCES, DISTANCES, PLOT_SIZES, WHO, STEPS } from "../src/content.js";
import { homeHTML, defaultModel, foot, nb, callBar, stepList, timeline, shot, fine, AROUND } from "../src/home-view.js";
import { stepArt } from "../src/home-art.js";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
const short = (f) => createHash("sha1").update(readFileSync(f)).digest("hex").slice(0, 8);
const og = (n) => `/${n}.jpg?v=${short(`public/${n}.jpg`)}`; // the share pictures (tools/og-image.cjs). The home page has the same address in vite.config.js

const PAGES_BLOCKS = ["A", "B", "C"];
const LEGAL = "WH Ventures (Private) Limited";
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const cr = (v) => v.toFixed(2);
const digits = (v) => String(v).replace(/[^0-9]/g, "");
const tel = (v = SITE_DEFAULTS.phone) => "tel:+" + digits(v);
const wa = (msg, v = SITE_DEFAULTS.whatsapp) => `https://wa.me/${digits(v)}?text=${encodeURIComponent("Hello WH Ventures, " + msg)}`;
const month = (d) => new Date(d).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const ask = (b) => (BLOCKS[b].price ? (BLOCKS[b].price[0] === BLOCKS[b].price[1] ? `${cr(BLOCKS[b].price[0])} crore` : `${cr(BLOCKS[b].price[0])}–${cr(BLOCKS[b].price[1])} crore`) : "");
const mid = (b) => `${cr((BLOCKS[b].price[0] + BLOCKS[b].price[1]) / 2)} crore`;   // the middle asking price: the large number on the page of the block
const tens = (n) => (Math.round(n / 10) * 10).toLocaleString("en-US");
const KANAL = PAGES_BLOCKS.filter((b) => BLOCKS[b].price).flatMap((b) => BLOCKS[b].price);
const KANAL_RANGE = `${cr(Math.min(...KANAL))}–${cr(Math.max(...KANAL))} crore`;
const possession = MILESTONES.find((m) => /possession/i.test(m[1]));

export const TITLE = "DHA Margalla Orchard Plots: 1 Kanal, 14 & 10 Marla | WH Ventures";
export const DESCRIPTION = "Plots in DHA Margalla Orchard, Islamabad, an FGEHA scheme developed by DHA Islamabad. 1 Kanal, 14 and 10 Marla. Block A possession target July 2027.";
const SCHEME = "The scheme belongs to FGEHA, the Federal Government Employees Housing Authority. DHA Islamabad develops it, under the agreement of September 2025.";
const INTRO = `DHA Margalla Orchard is a housing scheme of FGEHA (the Federal Government Employees Housing Authority) on Main Park Road, Chak Shahzad, Islamabad, opposite COMSATS University. DHA Islamabad carries out the development under the agreement of September 2025. ${LEGAL} is a private property company, not DHA or FGEHA. It helps buyers choose, buy and transfer plots in the scheme.`;

// ---------------------------------------------------------------- structured data
// questions and answers for search engines: only those that a visitor sees on the same page
const questions = (id, list) => ({ "@type": "FAQPage", "@id": id, mainEntity: list.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: answerText(a) } })) });
function jsonLd(site) {
  const org = {
    "@type": "RealEstateAgent", "@id": site + "/#company", name: "WH Ventures", legalName: LEGAL, url: site + "/",
    logo: site + "/icon-512.png", image: site + og("og-image"), telephone: SITE_DEFAULTS.phone, email: SITE_DEFAULTS.email,
    address: { "@type": "PostalAddress", addressLocality: "Islamabad", addressCountry: "PK" },
    areaServed: { "@type": "City", name: "Islamabad" },
    knowsAbout: ["DHA Margalla Orchard", "FGEHA plots", "Plot transfer in Islamabad"],
  };
  const scheme = {
    "@type": "Place", "@id": site + "/#scheme", name: "DHA Margalla Orchard",
    description: "A housing scheme of FGEHA, developed by DHA Islamabad, with 1 Kanal, 14 Marla and 10 Marla residential plots in 8 blocks (A to H).",
    address: { "@type": "PostalAddress", streetAddress: "Main Park Road, Chak Shahzad", addressLocality: "Islamabad", addressCountry: "PK" },
    containedInPlace: { "@type": "City", name: "Islamabad" },
  };
  const web = { "@type": "WebSite", "@id": site + "/#website", name: "WH Ventures", url: site + "/", publisher: { "@id": site + "/#company" }, inLanguage: "en" };
  const faq = questions(site + "/#faq", HOME_FAQ);
  return `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": [org, web, scheme, faq] })}</script>`;
}

// ---------------------------------------------------------------- light pages: the same look as the home page
// (colours, type, header and footer as in src/home.css; the picture of a block is the still of the live 3D with its outline on it)
const OUTLINE = JSON.parse(readFileSync("tools/block-outlines.json"));
const HOME_CSS = readFileSync("src/home.css", "utf8"), ARROW = HOME_CSS.match(/\.tag\.way::after\{[^}]*?(url\("[^"]+"\))/)[1], shared = (n) => { const m = HOME_CSS.match(new RegExp(`/\\* pages-${n}> \\*/([\\s\\S]*?)/\\* <pages-${n} \\*/`)); if (!m) throw new Error(`src/home.css: the part "pages-${n}" is missing`); return m[1].replace(/\/\*[\s\S]*?\*\//g, "").replace(/\n\s*/g, ""); };
const CSS = (font) => `@font-face{font-family:Gloock;src:url(/${font.gloock}) format("woff2");font-display:swap}
@font-face{font-family:"Instrument Sans";src:url(/${font.sans}) format("woff2");font-display:swap;font-weight:400 700}
@font-face{font-family:"Gloock R";src:local("Georgia"),local("Times New Roman");size-adjust:101%;ascent-override:98%;descent-override:30%;line-gap-override:0%}
@font-face{font-family:"Instrument R";src:local("Arial"),local("Helvetica Neue"),local("Roboto");size-adjust:99%;ascent-override:97%;descent-override:25%;line-gap-override:0%}
:root{--abyss:#06252A;--teal:#0B3A40;--mist:#EAF1EE;--gold:#D2A746;--gold-hi:#F0C96A;--rose:#B04761;--rose-hi:#C2546F;--sage:#A9C4C4;--slate:#41605F;--gold-ink:#7A5F22;--line:#C3D3D0;--out:cubic-bezier(.23,1,.32,1);--enter:cubic-bezier(.16,1,.3,1);--sheet:cubic-bezier(.32,.72,0,1);
--disp:Gloock,"Gloock R",Georgia,serif;--body:"Instrument Sans","Instrument R",system-ui,-apple-system,"Segoe UI",sans-serif;--m:max(clamp(20px,4.6vw,88px),(100vw - 1760px)/2)}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}body{margin:0;background:var(--mist);color:var(--abyss);font:400 18px/1.6 var(--body);font-variant-numeric:tabular-nums lining-nums;-webkit-font-smoothing:antialiased}
h1,h2,h3,p,ul,ol,dl,dd{margin:0;padding:0}a{color:inherit;text-underline-offset:4px;text-decoration-thickness:1.5px}:focus-visible{outline:3px solid var(--gold-ink);outline-offset:3px;border-radius:6px}.dark :focus-visible{outline-color:var(--gold-hi)}
.skip{position:absolute;left:12px;top:-60px;z-index:9;background:#fff;padding:12px 18px;border-radius:8px}.skip:focus{top:12px}
.dark{background:var(--abyss);color:#fff}
.hd{display:flex;align-items:center;gap:clamp(18px,2.4vw,38px);height:80px;padding:0 var(--m)}
.brand{display:flex;align-items:center;gap:11px;min-height:44px;margin-right:auto;font:400 27px/1 var(--disp);word-spacing:.07em;text-decoration:none;white-space:nowrap}.brand img{width:44px;height:42px;display:block}
.hd nav{display:flex;gap:clamp(16px,2vw,32px)}.hd nav a{display:inline-flex;align-items:center;min-height:44px;font-weight:600;font-size:17px;text-decoration:none;white-space:nowrap;border-bottom:1.5px solid transparent;border-top:1.5px solid transparent}.hd nav a[aria-current]{border-bottom-color:var(--gold)}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:50px;padding:0 24px;border:1.5px solid transparent;border-radius:8px;font:600 17px/1.15 var(--body);text-decoration:none;white-space:nowrap;transition:background-color .16s ease,transform .12s ease}.btn:active{transform:scale(.975)}
.btn.rose{background:var(--rose);color:#fff}.btn.line{border-color:currentColor}.hd .btn{min-height:46px;padding:0 20px}
.top{--h:max(320px,min(50vh,40vw));position:relative}.pic{position:relative;height:var(--h);overflow:hidden;background:#1b3036}.fit{position:absolute;left:50%;top:50%;width:max(100%,calc(var(--h)*2.45));aspect-ratio:2592/1080;transform:translate(-50%,-47%)}.fit img,.fit svg{position:absolute;inset:0;width:100%;height:100%;display:block}
.fit use{stroke:#F2A0B2;stroke-width:3.5px}.fit use.u{stroke:rgba(6,37,42,.5);stroke-width:9px}.fit .p{display:none}
.pic.real img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 46%;display:block}
.btn.lookair{flex:none;gap:11px;padding:0 21px 0 17px;background:var(--abyss);color:#fff;border-color:rgba(234,241,238,.8);cursor:pointer;transition:background-color .16s ease,transform .12s ease}.noair .lookair{display:none}
.pic::after{content:"";position:absolute;inset:auto 0 0;height:27%;background:linear-gradient(rgba(6,37,42,0),rgba(6,37,42,.42) 52%,rgba(6,37,42,.8) 80%,#06252A)}
.lead{padding:clamp(34px,5.4vh,60px) var(--m) clamp(40px,7vh,76px)}.pic + .lead{padding-top:14px}
h1{font:400 clamp(44px,6.1vw,100px)/1 var(--disp);letter-spacing:-.018em;word-spacing:.07em;text-wrap:balance}.lead > p{max-width:44em;margin-top:18px;font-size:clamp(18px,1.4vw,21px);line-height:1.5;color:#D8E4E2;text-wrap:balance}
.facts{display:grid;grid-template-columns:repeat(var(--n),auto);justify-content:space-between;gap:28px 40px;margin-top:clamp(32px,5vh,52px);padding-top:26px;border-top:1px solid rgba(169,196,196,.34)}.facts dt{color:var(--sage);font-size:16px;line-height:1.4;max-width:17em}.facts dt a{display:block;color:#E3ECEA;text-decoration-color:rgba(234,241,238,.45)}.facts dd{font:400 clamp(30px,2.9vw,46px)/1.05 var(--disp);color:var(--gold-hi);margin-bottom:8px}.facts div{display:flex;flex-direction:column-reverse;justify-content:flex-end}
.lead .fine{font-size:16px;color:var(--sage)}.saying{display:flex;align-items:center;justify-content:space-between;gap:20px 40px;margin-top:18px}.saying p:first-child{max-width:44em;font-size:clamp(18px,1.4vw,21px);line-height:1.5;color:#D8E4E2;text-wrap:balance}.saying .fine{margin-top:4px}.blk .facts{margin-top:clamp(20px,3.1vh,40px);padding-top:22px}.blk .facts div:first-child dt{max-width:21em}
.toc{display:flex;flex-wrap:wrap;gap:4px 28px;margin-top:26px}.toc a{display:inline-flex;align-items:center;min-height:44px;font-weight:600}
.pair{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:clamp(32px,5vw,88px);align-items:center;padding:clamp(56px,10vh,108px) var(--m) 0}
.pair h2{font:400 clamp(34px,3.7vw,58px)/1.05 var(--disp);letter-spacing:-.012em;word-spacing:.05em;text-wrap:balance}.pair p{margin-top:16px;max-width:30em}.pair .fine{font-size:16px;color:var(--slate)}
.map{position:relative;display:block;aspect-ratio:1;border-radius:10px;overflow:hidden;background:#3B4229;color:#fff;text-decoration:none}.map img{position:absolute;inset:0;width:100%;height:100%;display:block;transition:transform .7s var(--out)}
.map span{position:absolute;left:18px;bottom:18px;display:flex;align-items:center;min-height:50px;padding:0 22px;border-radius:8px;background:var(--abyss);font-weight:600;font-size:17px;transition:transform .12s ease}.map:active span{transform:scale(.975)}
.tab{width:100%;border-collapse:collapse;margin-top:24px}.tab :is(th,td){text-align:left;white-space:nowrap;padding:11px 12px 11px 0;border-top:1px solid var(--line);font-weight:400}.tab thead th{border:0;padding-top:0;font-size:16px;color:var(--slate)}.tab tbody th{font-weight:600}.tab :is(th,td):last-child{text-align:right;padding-right:0}
.body{display:grid;grid-template-columns:minmax(0,4fr) minmax(0,8fr);gap:clamp(44px,8vh,88px) clamp(32px,5vw,88px);padding:clamp(56px,10vh,108px) var(--m)}
@media (min-width:901px){.body h2{position:sticky;top:36px;align-self:start}}
.rows > div{display:flex;justify-content:space-between;gap:20px;padding:11px 0;border-top:1px solid var(--line)}.rows dd{font-weight:600;text-align:right}.body .cap{font-weight:600;color:var(--gold-ink);margin:26px 0 8px}
.who > div{display:grid;grid-template-columns:11em 1fr;gap:4px 20px;padding:18px 0;border-top:1px solid var(--line)}.who dt{font:400 25px/1.15 var(--disp)}.who dt span{display:block;font:600 17px/1.4 var(--body);color:var(--gold-ink);margin-top:4px}.body .plain{font-weight:600;margin-top:22px;max-width:32em}
.more{padding:clamp(56px,10vh,108px) var(--m) clamp(44px,8vh,84px)}.more .head{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:4px 40px}.more h2{font:400 clamp(34px,3.7vw,58px)/1.05 var(--disp);letter-spacing:-.012em}.more .fine{margin-top:16px;font-size:16px;color:var(--slate)}
.others{display:grid;grid-template-columns:1fr 1fr;gap:clamp(14px,1.6vw,28px);margin-top:clamp(18px,3vh,32px)}.others a{position:relative;display:block;aspect-ratio:1.6;border-radius:10px;overflow:hidden;background:#3B4229;color:#fff;text-decoration:none}.others img{position:absolute;inset:0;width:100%;height:100%;display:block;transition:transform .7s var(--out)}.others a::after{content:"";position:absolute;inset:44% 0 0;background:linear-gradient(rgba(6,37,42,0),rgba(6,37,42,.34) 30%,rgba(6,37,42,.78) 62%,rgba(6,37,42,.92))}
.others div{position:absolute;z-index:1;left:clamp(18px,2vw,32px);right:clamp(18px,2vw,32px);bottom:clamp(14px,1.5vw,24px)}.others p{display:flex;align-items:baseline;justify-content:space-between;gap:16px}.others p + p{margin-top:5px}.others span{text-wrap:balance}.others b{font:400 clamp(30px,3.2vw,54px)/1 var(--disp);letter-spacing:-.01em}.others strong{font:400 clamp(24px,2.3vw,38px)/1 var(--disp);color:var(--gold-hi)}.others span{font-size:17px;line-height:1.4;color:#E3ECEA}.others :is(strong,span:last-child){flex:none}
.photos{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:44px 0 0}.photos .ph{position:relative;aspect-ratio:16/9;border-radius:8px;overflow:hidden}.photos img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.photos .ph-lamps img{object-position:62% 50%}.photos figcaption{grid-column:1/-1;font-size:16px;color:var(--slate)}
.cbar{display:none}
.body h2{font:400 clamp(30px,2.7vw,42px)/1.1 var(--disp);letter-spacing:-.01em;text-wrap:balance}.body section{display:contents}.body section > div{max-width:46em}.body p + p{margin-top:14px}.body .fine{font-size:16px;color:var(--slate)}
.way{padding:0 var(--m) clamp(64px,11vh,120px)}.way > div{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:10px 40px;border-top:1px solid var(--line);padding-top:clamp(40px,7vh,72px)}.way h2{font:400 clamp(30px,2.7vw,42px)/1.1 var(--disp);letter-spacing:-.01em;text-wrap:balance}
.st6{list-style:none;counter-reset:s;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));margin-top:clamp(14px,3vh,30px)}.st6 li{counter-increment:s;display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:13px;align-items:baseline;align-content:start}.st6 .art{grid-column:1/-1;width:calc(100% - 10px);max-width:250px}.st6 li::before{content:counter(s);grid-row:2;font:400 clamp(30px,2.6vw,42px)/1 var(--disp);color:var(--gold-ink);padding-top:16px;border-top:2px solid var(--gold-ink)}.st6 b{grid-row:2;align-self:stretch;margin-left:-13px;padding:20px 14px 0 13px;border-top:2px solid var(--gold-ink);font:400 clamp(20px,1.5vw,25px)/1.16 var(--disp);text-wrap:balance}.st6 .play::before{animation:none}
@media (max-width:1100px){.st6{grid-template-columns:repeat(3,minmax(0,1fr));row-gap:28px}}@media (max-width:640px){.st6{grid-template-columns:1fr 1fr;row-gap:22px}.st6 b{font-size:21px;padding-top:17px}}
.st5,.tl{list-style:none}${shared("motion")}${shared("dates")}.tl{margin-top:4px;--aw:184px}
${shared("steps")}.qa dt{display:block;font-weight:600;font-size:19px;line-height:1.35}
.dates{list-style:none}.dates li{display:grid;grid-template-columns:11em 1fr;gap:20px;padding:16px 0;border-top:1px solid var(--line)}.dates > li > span{color:var(--gold-ink);font-weight:600}
.qa dt{padding-top:18px;border-top:1px solid var(--line)}.qa dd{margin:6px 0 20px}.qa dd > * + *{margin-top:8px}
.body ul.dots{padding-left:1.2em}.body ul.dots li + li{margin-top:8px}
.doc{max-width:48em;padding:0 var(--m) clamp(56px,10vh,108px);margin:0 auto;box-sizing:content-box}.doc h2{font:400 30px/1.15 var(--disp);margin:44px 0 12px}.doc p + p{margin-top:12px}.doc ul{padding-left:1.2em;margin:10px 0 12px}.doc li + li{margin-top:7px}.doc .date{color:var(--slate);margin:26px 0}.doc .box{border-top:2px solid var(--gold);border-bottom:1px solid var(--line);padding:20px 0}
.talk{position:relative;overflow:hidden;padding:clamp(96px,17vh,176px) var(--m) clamp(84px,14vh,150px)}.talk > *{position:relative;max-width:760px}.talk picture{position:absolute;inset:0;max-width:none}.talk img{width:100%;height:100%;display:block;object-fit:cover;object-position:50% 62%}.talk picture::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(6,37,42,.95) 20%,rgba(6,37,42,.88) 34%,rgba(6,37,42,.62) 48%,rgba(6,37,42,.24) 62%,rgba(6,37,42,0) 76%),linear-gradient(0deg,#06252A,rgba(6,37,42,0) 26%)}
.talk .line{background:rgba(6,37,42,.5)}.talk h2{font:400 clamp(38px,4.45vw,68px)/1.04 var(--disp);letter-spacing:-.012em;word-spacing:.05em;text-wrap:balance}.talk p{margin-top:16px;text-wrap:balance;font-size:clamp(18px,1.4vw,21px);line-height:1.5;color:#D8E4E2;max-width:34em}.row{display:flex;flex-wrap:wrap;gap:12px;margin-top:24px}
.spot{position:relative;overflow:hidden;margin-top:clamp(56px,10vh,108px);min-height:max(680px,min(84vh,52vw));display:grid;align-items:center;padding:clamp(56px,8vh,96px) var(--m)}.spotsay{position:relative;max-width:clamp(440px,33vw,600px)}.spotsay h2{font:400 clamp(34px,3.7vw,58px)/1.05 var(--disp);letter-spacing:-.012em;word-spacing:.05em;text-wrap:balance}.spotsay .cap{color:var(--gold-hi);font-weight:600;margin:26px 0 8px}.spotsay .rows > div{border-color:rgba(169,196,196,.34)}.spotsay .fine{margin-top:18px;font-size:16px;line-height:1.5;color:var(--sage)}
.land{position:absolute;inset:0;overflow:hidden;container-type:size}.land i{position:absolute;inset:0;background:linear-gradient(90deg,rgba(6,37,42,.95) 23%,rgba(6,37,42,.88) 30.7%,rgba(6,37,42,.704) 38.3%,rgba(6,37,42,.475) 46%,rgba(6,37,42,.246) 53.7%,rgba(6,37,42,.07) 61.3%,rgba(6,37,42,0) 69%)}.fitw{position:absolute;left:50%;top:50%;width:max(100vw,1632px,min(201.6vh,124.8vw));width:max(100cqw,240cqh);aspect-ratio:2592/1080;transform:translate(-50%,-50%)}.fitw img,.fitw svg{position:absolute;inset:0;width:100%;height:100%;display:block}
.fitw path{fill:none;stroke-linejoin:round;stroke-linecap:round}.fitw .u{stroke:rgba(6,37,42,.5);stroke-width:7px}.fitw .o{stroke:#F2A0B2;stroke-width:2.8px}.fitw .ru{stroke:rgba(6,37,42,.62);stroke-width:9px}.fitw .ro{stroke:var(--gold-hi);stroke-width:4.5px}.spot :is(.p){display:none}
.nm{position:absolute;color:#fff;font:600 15px/1 var(--body);white-space:nowrap}.nm b{position:absolute;left:-8px;bottom:var(--up);font-weight:600;background:rgba(6,37,42,.9);padding:8px 11px 7px;border-radius:5px}.nm.mid b{left:0;transform:translateX(-50%)}.nm::before{content:"";position:absolute;left:-.75px;bottom:0;width:1.5px;height:var(--up);background:var(--mist)}.nm::after{content:"";position:absolute;left:-3.5px;top:-3.5px;width:7px;height:7px;border-radius:50%;background:#fff}.nm.dn b{bottom:auto;top:var(--up);left:auto;right:-14px}.nm.dn::before{bottom:auto;top:0}.nm.dn.far b{right:auto;left:-38px}.nm.rt b{left:var(--up);bottom:-14px}.nm.rt::before{left:0;bottom:-.75px;width:var(--up);height:1.5px}.nm.farend::before{display:none}.nm.farend::after{left:-13px;top:-13px;width:26px;height:26px;border-radius:0;transform:rotate(var(--turn));background:${ARROW}}.nm.farend b{left:auto;right:min(-18px,calc(31.1vw - 142px));bottom:13px}.nm.farend.w b{right:-18px}.nm.farend i{position:static;font-style:normal;background:none}.nm.blk b{font:400 24px/1 var(--disp);padding:6px 11px 5px;background:var(--rose)}.nm.blk::before{background:var(--rose-hi)}.fit .nm{--up:22px}
.spot.play :is(.ru,.ro){stroke-dasharray:1;animation:a-road 1.5s var(--move,cubic-bezier(.77,0,.175,1)) .25s both}.spot.play .nm{animation:a-name .5s var(--out) var(--nd,.1s) both}.spot.play .nm:nth-child(n+3){--nd:1.1s}.spot.play .blk{--nd:1.35s!important}.spot.play .farend{--nd:1.6s!important}.spot.wait :is(.ru,.ro,.nm){animation-play-state:paused!important}@keyframes a-road{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}@keyframes a-name{from{opacity:0}}
@media (min-width:761px) and (max-width:900px){.nm.w.blk{--up:38px!important}}
@media (max-width:1439px){.nm.farend i{display:none}}@media (max-width:345px){.nm .to{display:none}.nm.farend b{right:-18px}}
@media (max-width:1200px){.nm.com{display:none}.nm.w.rt b{left:auto;right:var(--up)}.nm.w.rt::before{left:auto;right:0}.spot{display:block;min-height:0;padding:0 var(--m) clamp(44px,7vh,72px)}.land{position:relative;margin:0 calc(-1*var(--m));height:56vw}.land i{background:linear-gradient(0deg,#06252A,rgba(6,37,42,0) 24%)}.fitw{left:auto;right:0;top:50%;width:150vw;width:150cqw;transform:translate(0,-50%)}.spotsay{max-width:640px;margin-top:8px}}
@media (min-width:761px) and (max-width:1180px){.talk picture::after{background:linear-gradient(90deg,rgba(6,37,42,.95) 36%,rgba(6,37,42,.88) 52%,rgba(6,37,42,.64) 66%,rgba(6,37,42,.24) 80%,rgba(6,37,42,0) 94%),linear-gradient(0deg,#06252A,rgba(6,37,42,0) 26%)}}
@media (max-width:760px){.land{height:126vw}.fitw{left:0;right:auto;top:-17vw;width:100vw;width:100cqw;aspect-ratio:1080/2481;transform:none}.spot .w{display:none}.spot .p{display:block}.spotsay h2{font-size:32px}.talk{padding:84vw var(--m) clamp(52px,8vh,84px)}.talk picture{height:116vw;overflow:hidden}.talk img{position:absolute;left:0;top:-42vw;height:auto}.talk picture::after{background:linear-gradient(0deg,#06252A 3%,rgba(6,37,42,.8) 22%,rgba(6,37,42,.2) 40%,rgba(6,37,42,0) 56%)}}
footer{padding:clamp(44px,7vh,72px) var(--m) 40px;color:#D8E4E2}.ftname{font:400 32px/1 var(--disp);word-spacing:.07em;color:#fff}footer nav{display:flex;flex-wrap:wrap;gap:0 30px;margin:20px 0 20px}footer nav a{display:inline-flex;align-items:center;min-height:44px;font-weight:600;color:#fff;text-decoration:none}footer p{font-size:15px;line-height:1.55;color:var(--sage);max-width:62em}footer p + p{margin-top:12px}footer .ftnot{font-size:18px;line-height:1.5;color:#fff;max-width:36em}footer p a{white-space:nowrap}
@media (hover:hover){.map:hover img,.others a:hover img{transform:scale(1.03)}.others a:hover b{text-decoration:underline;text-decoration-thickness:1.5px;text-underline-offset:5px}.btn.rose:hover{background:var(--rose-hi)}.btn.line:hover{background:rgba(255,255,255,.12)}.btn.lookair:hover{background:var(--teal)}.hd nav a:hover{border-bottom-color:currentColor}footer nav a:hover{text-decoration:underline}}
@media (max-width:1080px){.hd nav a:not(.k){display:none}}
@media (max-width:900px){.pair{grid-template-columns:minmax(0,1fr);gap:0}.pair .say{display:contents}.pair .map{order:1;margin-top:26px}.pair .tab{order:2}.pair .tab ~ *{order:3}.body{grid-template-columns:minmax(0,1fr);gap:18px}.body section > div{margin-bottom:38px}.facts{grid-template-columns:1fr 1fr;justify-content:stretch}}
@media (max-width:640px){body{font-size:17px}.hd{height:66px;gap:18px}.brand{font-size:22px;gap:9px}.brand img{width:36px;height:34px}.hd nav a{font-size:16px}.hd .btn{display:none}.dates li,.who > div{grid-template-columns:1fr;gap:2px}.row .btn{width:100%}.talk .row{display:grid;grid-template-columns:1fr 1fr}.talk .row .btn:nth-child(3n+1){grid-column:1/-1}.talk .n{display:none}.pair .map{margin:26px calc(-1*var(--m)) 0;border-radius:0}.tab .yd{display:none}.others{grid-template-columns:1fr;gap:26px}.others a{aspect-ratio:auto;border-radius:0;overflow:visible;background:none;color:var(--abyss)}.others picture{display:block;position:relative;aspect-ratio:1.6;border-radius:10px;overflow:hidden;background:#3B4229}.others a::after{content:none}.others div{position:static;margin-top:12px}.others strong{color:var(--gold-ink)}.others span{color:var(--slate)}
.tl{--aw:138px}${shared("steps-small")}
.cbar{position:fixed;left:0;right:0;bottom:0;z-index:35;display:grid;grid-template-columns:auto auto 1fr;gap:8px;align-items:center;padding:8px 12px calc(8px + env(safe-area-inset-bottom,0px));background:var(--abyss);color:#fff;border-top:1px solid rgba(234,241,238,.18);transition:transform .32s var(--sheet);view-transition-name:bar}.cbar.away{transform:translateY(110%);visibility:hidden;transition:transform .32s var(--sheet),visibility 0s .32s}
.cb{display:grid;justify-items:center;align-content:center;gap:3px;min-width:78px;height:50px;text-decoration:none;font:600 14px/1 var(--body)}.cbar .btn{padding:0 10px}.has-bar footer{padding-bottom:calc(100px + env(safe-area-inset-bottom,0px))}.btn.lookair{position:absolute;z-index:1;right:var(--m);top:calc(var(--h) - 58px);min-height:46px;padding:0 16px 0 13px;gap:9px;font-size:16px}.blk h1{font-size:clamp(25px,8.1vw,48px);line-height:1.06}.blk h1 span{font-size:1.36em;line-height:1}.fit .nm b{font-size:21px;padding:5px 9px 4px}.lead.blk{display:flex;flex-direction:column}.blk .saying{order:1;margin-top:26px}.blk .facts{margin-top:16px;padding-top:0;border:0;gap:22px 24px}.blk .facts :is(div:first-child,div:last-child){grid-column:1/-1}.blk .facts dt{max-width:none}.blk .facts dd{margin-bottom:5px}.blk .facts div:first-child dd{font-size:46px;line-height:1}}
@media (max-width:385px){.hd{gap:14px}.hd nav{gap:12px}.brand{font-size:20px;gap:7px}}
@media (max-width:350px){.hd nav a:last-child{display:none}.tl{--aw:100px}.facts{gap:26px 20px}.facts dd{font-size:26px}}
@media (max-aspect-ratio:19/20){.top{--h:max(min(300px,78vw),46vh,56vw)}.fit{top:-16vw;width:100%;aspect-ratio:1080/2481;transform:translateX(-50%)}.fit .p{display:block}.fit .w{display:none}h1 span{display:block}}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
@media (prefers-reduced-motion:no-preference){@view-transition{navigation:auto}::view-transition-old(root),::view-transition-new(root){animation-duration:.3s}html{scroll-behavior:smooth}}`;

// "Home > Block A" for search results (BreadcrumbList). Not on the 404 page.
function crumbs(site, path, title) {
  if (path === "/404") return "";
  const name = title.split(" | ")[0].split(":")[0].replace(/, DHA Margalla Orchard$/, "");
  const list = [{ "@type": "ListItem", position: 1, name: "WH Ventures", item: site + "/" }, { "@type": "ListItem", position: 2, name, item: site + path }];
  return `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: list })}</script>`;
}

const LINKS = [["/#prices", "Prices", "k"], ["/block-a", "Block A"], ["/block-b", "Block B"], ["/block-c", "Block C"], ["/buying-guide", "Buying guide"], ["/#plan", "Find a plot", "k"]];
const land = () => (globalThis.__LAND_V__ ? "?v=" + globalThis.__LAND_V__ : ""); // the same address as on the home page, so the picture loads once
// a still of the live 3D, wide or tall as on the home page. With a block: its outline from tools/block-outlines.json
const PIN = { Aw: [56.9, 69.8], Bw: [66, 69.2], Cw: [67.9, 67.8], Ap: [45.3, 26], Bp: [62.2, 26.8], Cp: [61.2, 26.9] };   // the point of the name in the picture, in %: the place in each block that is farthest from the border at all sizes of the window (tests/flow-pages.cjs)
function picture(name, alt, b) {
  const tag = (set, w, h) => `<span class="nm blk mid ${set}" style="left:${PIN[b + set][0]}%;top:${PIN[b + set][1]}%" aria-hidden="true"><b>Block ${b}</b></span>`;
  const line = (set, w, h) => `<svg class="${set}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><defs><path id="o${set}" fill="none" stroke-linejoin="round" vector-effect="non-scaling-stroke" d="${OUTLINE[`${b}-${set}`]}"/></defs><use href="#o${set}" class="u"/><use href="#o${set}"/></svg>`;
  return `<div class="pic"><div class="fit"><picture><source media="(max-aspect-ratio: 19/20)" srcset="/land/shot-${name}-p.webp${land()}">${fine("/land/shot-" + name, land())}<img src="/land/shot-${name}-w.webp${land()}" alt="${esc(alt)}" width="2592" height="1080" fetchpriority="high"></picture>${b ? line("w", 2592, 1080) + line("p", 1080, 2481) + tag("w", 2592, 1080) + tag("p", 1080, 2481) : ""}</div></div>`;
}
// where the block is: Park Road from the lake to the main gate, and the block with its outline. Lines and places come from tools/block-outlines.json, so they fit the picture
function spot(b) {
  const lines = (set, w, h) => `<svg class="${set}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path class="u" vector-effect="non-scaling-stroke" d="${OUTLINE[`${b}@where-${set}`]}"/><path class="o" vector-effect="non-scaling-stroke" d="${OUTLINE[`${b}@where-${set}`]}"/><path class="ru" pathLength="1" vector-effect="non-scaling-stroke" d="${OUTLINE[`road-${set}`]}"/><path class="ro" pathLength="1" vector-effect="non-scaling-stroke" d="${OUTLINE[`road-${set}`]}"/></svg>`;
  const name = (set, t, [x, y], c = "", up = 34) => `<span class="nm ${set} ${c}" style="left:${x}%;top:${y}%;--up:${up}px"><b>${t}</b></span>`, N = (set) => OUTLINE[`names-${set}`], end = (set) => { const [x, y, a] = OUTLINE[`road-end-${set}`]; return `<span class="nm ${set} farend" style="left:${x}%;top:${y}%;--turn:${a}rad"><b><span class="to">To the </span>Red Zone${set === "w" ? "<i>, 10 km</i>" : ""}</b></span>`; }; // the far end of the road: an arrow, as on the home page
  const names = (set, more) => name(set, "Margalla Hills", N(set)["Margalla Hills"], "mid", 26) + name(set, "Rawal Lake", N(set)["Rawal Lake"], "mid", 26) + more + name(set, `Block ${b}`, SPOT[b + set] || OUTLINE[`${b}@spot-${set}`], "blk", set === "p" ? 40 : 58);
  return `<section class="spot dark"><div class="land"><div class="fitw"><picture><source media="(max-width: 760px)" srcset="/land/shot-where-p.webp${land()}"><img src="/land/shot-where-w.webp${land()}" width="2592" height="1080" loading="lazy" decoding="async" alt="DHA Margalla Orchard from the air: Park Road comes from Rawal Lake to the main gate. Block ${b} has a rose border"></picture>${lines("w", 2592, 1080)}${lines("p", 1080, 2481)}</div><i></i><div class="fitw" aria-hidden="true">${names("w", name("w", "COMSATS", N("w").COMSATS, "com", 60) + name("w", "Main gate", N("w")["Main gate"], "dn", 16) + name("w", "Park Road", SPOT.roadw, "rt", 22) + end("w"))}${names("p", name("p", "Main gate", N("p")["Main gate"], "dn far", 44) + name("p", "Park Road", SPOT.roadp, "rt", 16) + end("p"))}</div></div>
<div class="spotsay"><h2>On Park Road, opposite COMSATS University</h2><p class="cap">By road from the main gate</p><dl class="rows">${DISTANCES.map(([t, d]) => `<div><dt>${esc(t)}</dt><dd>${esc(d)}</dd></div>`).join("")}</dl><p class="fine">Measured on OpenStreetMap roads. To the airport: over the main roads.</p></div></section>`;
}
const SPOT = { roadw: [56.75, 49.1], roadp: [47.4, 34.6], Ap: [43, 50.7] }; // names that stand better at another point of the same road or block. No name lies on the yellow road: "dn" hangs under its point, "rt" stands at the right of it
const PIC_NOTE = "The picture shows the finished plan on the real land. Site work is in progress.";
const SCRIPT = `assets/page-${short("tools/pages/page.js")}.js`;
const FOOT = foot(defaultModel(Date.now())).replace(/<button[^>]*data-mapopen[^>]*>(.*?)<\/button>/, '<a href="/#plan">$1</a>');

// about: what the visitor writes to us about (WhatsApp). book: the address of the form; #book-a already knows the block
function page(site, path, title, description, { pic = "", lead, kind = "", body, about = "plots in DHA Margalla Orchard", book = "/#book", bar = true, share = "og-image", ld }, font) {
  const chat = wa(`I want to know about ${about}.`), calls = callBar(defaultModel(Date.now())).replace(/href="https:\/\/wa\.me[^"]*"/, `href="${chat}"`).replace('href="#book"', `href="${book}"`);
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}">
<link rel="canonical" href="${site}${path}"><link rel="icon" href="/favicon-64.png" type="image/png">
<meta property="og:type" content="website"><meta property="og:site_name" content="WH Ventures"><meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${site}${path}"><meta property="og:image" content="${site}${og(share)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#06252A"><link rel="preload" href="/${font.gloock}" as="font" type="font/woff2" crossorigin><link rel="preload" href="/${font.sans}" as="font" type="font/woff2" crossorigin>${crumbs(site, path, title)}${ld ? `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", ...ld })}</script>` : ""}<style>${CSS(font)}</style><script src="/${SCRIPT}" defer></script></head>
<body${bar ? ' class="has-bar"' : ""}><a class="skip" href="#text">Skip to the text</a>
<header class="hd dark"><a class="brand" href="/"><img src="/emblem.svg" alt="" width="44" height="42"><span>WH Ventures</span></a><nav aria-label="Main">${LINKS.map(([h, l, k]) => `<a href="${h}"${k ? ` class="${k}"` : ""}${h === path ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</nav><a class="btn rose" href="${book}">Book a call</a></header>
<main id="text"><div class="dark top">${pic}<div class="lead${kind}">${nb(lead)}</div></div>
${nb(body)}
<section class="talk dark"><picture aria-hidden="true"><source media="(max-width: 760px)" srcset="/land/shot-night-p.webp${land()}"><img src="/land/shot-night-w.webp${land()}" width="2592" height="1080" loading="lazy" decoding="async" alt=""></picture><h2>Talk to our team</h2><div><p>We answer your questions, help you choose a plot and go with you to the transfer. We work from ${esc(SITE_DEFAULTS.hours)}.</p>
<div class="row"><a class="btn rose" href="${book}">Book a call</a><a class="btn line" href="${tel()}">Call<span class="n">&nbsp;${esc(SITE_DEFAULTS.phone)}</span></a><a class="btn line" href="${chat}">WhatsApp</a>${SITE_DEFAULTS.meet_link ? `<a class="btn line" href="${esc(SITE_DEFAULTS.meet_link)}" target="_blank" rel="noopener">Book a video call</a>` : ""}</div></div></section></main>
<footer class="dark">${FOOT}</footer>${bar ? `<div class="cbar" role="region" aria-label="Call or book">${calls}</div>` : ""}
</body></html>
`;
}
const anchor = (id, h, html) => `<section><h2 id="${id}">${h}</h2><div>${html}</div></section>`;
// the plots of a block by size, counted on FGEHA's plan (public/plotdata.json). A corner plot with its own size is an "other size"
const PLOTS = JSON.parse(readFileSync("public/plotdata.json")).plots, KEY = { "1 Kanal": "1K", "14 Marla": "14M", "10 Marla": "10M" };
function sizeTable(b) {
  const own = PLOTS.filter((p) => p[0] === b), rows = PLOT_SIZES.map(([n, w, d, yd]) => [n, `${w} × ${d}`, yd, own.filter((p) => p[2] === KEY[n]).length]).filter((r) => r[3] > 4), rest = own.length - rows.reduce((a, r) => a + r[3], 0);
  return `<table class="tab"><thead><tr><th scope="col">Size</th><th scope="col">Feet</th><th scope="col" class="yd">Square yards</th><th scope="col">Plots</th></tr></thead><tbody>${rows.map(([n, f, yd, c]) => `<tr><th scope="row">${n}</th><td>${f}</td><td class="yd">${yd}</td><td>about ${tens(c)}</td></tr>`).join("")}${rest > 4 ? `<tr><th scope="row">Other sizes</th><td></td><td class="yd"></td><td>about ${tens(rest)}</td></tr>` : ""}</tbody></table>`;
}
const above = (b, set) => `/blocks/block-${b.toLowerCase()}-${set}.webp?v=${globalThis.__BLOCKS_V__}`;   // the block from straight above (tools/plan/block-pics.cjs). The home page uses the same address (index.html)
const card = (b, set) => `/blocks/card-${b.toLowerCase()}-${set}.webp?v=${globalThis.__BLOCKS_V__}`;   // the block from the air with its border (tools/blender/cards.py)
const sizesOf = (b) => esc(BLOCKS[b].sizes.replace(" · ", " and "));
const ASKED = (() => { const d = [...new Set(PAGES_BLOCKS.map((b) => BLOCKS[b].asOf || "Oct 2026"))].map((s) => new Date(`1 ${s} UTC`)).sort((a, b) => a - b), last = month(d.pop()); return d.length ? d.map((x) => x.toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" })).join(", ") + " and " + last : last; })();   // the months of the prices of Blocks A, B and C
const when = (s) => (([m, y]) => month(new Date(`1 ${m} ${y} UTC`)))((s || "Oct 2026").split(" "));

function blockPage(site, b, font) {
  const x = BLOCKS[b], fact = (v, l) => `<div><dt>${l}</dt><dd>${v}</dd></div>`;
  const facts = [], [p0, p1] = x.price || [];
  const plus = ` <a href="/buying-guide#questions">Plus transfer fees, taxes and unpaid charges</a>`; // the same words as in the price card of the home page
  if (x.price) facts.push(p0 === p1 ? fact(ask(b), `asking price for 1 Kanal, ${when(x.asOf)}.${plus}`) : fact(mid(b), `asking price for 1 Kanal, middle of ${cr(p0)} to ${cr(p1)}, ${when(x.asOf)}.${plus}`));
  facts.push(fact(esc(x.sizes.replace(" · ", ", ")), x.sizes.includes("·") ? "plot sizes" : "plot size"), fact(`about ${tens(x.plots)}`, `plots in Block ${b}`));
  if (possession) facts.push(b === "A" ? fact(month(possession[0]), "FGEHA's target for possession of Block A") : fact("After Block A", `possession. FGEHA's target for Block A is ${month(possession[0])}`)); // the date is a fact of Block A only
  const low = b.toLowerCase(), pics = stepArt(), book = `/#book-${low}`, other = PLOT_SIZES.slice(1).map(([n]) => n).filter((n) => PLOTS.filter((p) => p[0] === b && p[2] === KEY[n]).length > 4).join(" or ");
  const others = PAGES_BLOCKS.filter((o) => o !== b).map((o) => `<a href="/block-${o.toLowerCase()}"><picture><source media="(max-width: 640px)" srcset="${card(o, "s")}"><img src="${card(o, "l")}" width="1280" height="800" loading="lazy" decoding="async" alt=""></picture><div><p><b>Block ${o}</b><strong>${mid(o)}</strong></p><p><span>About ${tens(BLOCKS[o].plots)} plots, ${sizesOf(o)}</span><span>for 1 Kanal</span></p></div></a>`).join("");
  const body = `<section class="pair"><div class="say"><h2>The plots of Block ${b}</h2><p>From straight above, on the approved layout plan. Open the plan and tap a plot to see its number and size.</p>${sizeTable(b)}<p class="fine">Counted on the official plan.${b === "C" ? "" : " Some corner plots have other sizes."}</p>${other ? `<p>The price on this page is for 1 Kanal. For ${other}, <a href="${wa(`what is today's price of a ${other} plot in Block ${b} of DHA Margalla Orchard?`)}" target="_blank" rel="noopener">ask us for today's price</a>.</p>` : ""}<p>${SCHEME}</p></div>
<a class="map" href="/#plan-${low}" data-ahead="${font.ahead}"><picture><source media="(max-width: 640px)" srcset="${above(b, "s")}"><img src="${above(b, "l")}" width="1400" height="1400" loading="lazy" decoding="async" alt=""></picture><span>Open Block ${b} on the plan</span></a></section>
${spot(b)}
<section class="more"><div class="head"><h2>Other blocks</h2><p><a href="/#prices">Compare the prices of Blocks A, B and C</a></p></div><div class="others">${others}</div><p class="fine">Asking prices, ${ASKED}.${others.includes("Block B") ? ` For Block B, the middle of ${BLOCKS.B.price.map(cr).join(" to ")}.` : ""} They change from plot to plot. Ask us for today's price of a plot, also in Blocks D to H.</p></section>
<section class="way"><div><h2>How to buy a plot in Block ${b}</h2><p>Six steps. We do them with you. <a href="/buying-guide#steps">Read the buying guide</a></p></div><ol class="st6">${STEPS.map(([t], i) => `<li>${pics[i]}<b>${t}</b></li>`).join("")}</ol></section>`;
  const desc = `Block ${b} of DHA Margalla Orchard, Islamabad: about ${tens(x.plots)} plots, ${x.sizes.replace(" · ", " and ")}.${x.price ? ` 1 Kanal asking price ${ask(b)} (${x.asOf || "Oct 2026"}).` : ""} Book a call.`;
  return page(site, `/block-${b.toLowerCase()}`, `Block ${b}, DHA Margalla Orchard: plots and prices | WH Ventures`, desc,
    { pic: picture(b, `Block ${b} of DHA Margalla Orchard from the air, with its border marked, and the Margalla Hills behind`, b), kind: " blk",
      lead: `<h1><span>Block ${b},</span> DHA\u00a0Margalla Orchard</h1><div class="saying"><div><p>${esc(x.lead || x.line)}</p><p class="fine">${PIC_NOTE}</p></div>${font.air ? `<button type="button" class="btn lookair" data-around="${b}" data-code="${font.air}">${AROUND}Look around from the air</button>` : ""}</div><dl class="facts" style="--n:${facts.length}">${facts.join("")}</dl>`, body, book, share: `og-${b.toLowerCase()}`, about: `plots in Block ${b} of DHA Margalla Orchard` }, font);
}

function guidePage(site, font) {
  const m = defaultModel(Date.now()), toc = [["steps", "The six steps"], ["who", "Who does what"], ["questions", "Questions buyers ask"], ["dates", "Dates"], ["check", "Check it yourself"]];
  const body = `<div class="body">${anchor("steps", "The six steps", stepList())}
${anchor("who", "Who does what", `<dl class="who">${WHO.map(([n, v, d]) => `<div><dt>${esc(n)}<span>${esc(v)}</span></dt><dd>${esc(d)}</dd></div>`).join("")}</dl><p class="plain">${LEGAL} is a private property company. We are not DHA or FGEHA.</p>`)}
${anchor("questions", "Questions buyers ask", `<dl class="qa">${FAQ.map(([q, a]) => `<dt>${esc(q)}</dt><dd>${answerHTML(a, wa)}</dd>`).join("")}</dl>`)}
${anchor("dates", "From development to possession", `${timeline(m)}<figure class="photos">${shot("asphalt", "(max-width:900px) 46vw, 40vw")}${shot("lamps", "(max-width:900px) 46vw, 40vw")}<figcaption>Our photos from the site, 17 November 2026. Dates in the future are FGEHA's targets.</figcaption></figure>`)}
${anchor("check", "Check it yourself", `<ul class="dates">${SOURCES.map(([t, w, u]) => `<li><span>${esc(t)}</span><div><a href="${u}" target="_blank" rel="noopener">${esc(w)}</a></div></li>`).join("")}</ul>`)}</div>`;
  const pic = `<div class="pic real"><img src="/site/gate-l.webp" srcset="/site/gate-s.webp 960w, /site/gate-l.webp 1600w" sizes="100vw" width="1600" height="1067" fetchpriority="high" alt="The main gate of Margalla Orchards with scaffolding around it, and a painted truck on the new road"></div>`;
  return page(site, "/buying-guide", "How to buy a plot in DHA Margalla Orchard: token, NDC, transfer | WH Ventures",
    "The steps to buy a plot in DHA Margalla Orchard, Islamabad: check of the papers, token (Bayana), NDC, transfer with biometrics, allotment letter.",
    { pic, lead: `<h1>How to buy a plot in DHA Margalla Orchard</h1><p>Six steps, from the first call to your allotment&nbsp;letter. What&nbsp;you&nbsp;need, and what to&nbsp;expect.</p><nav class="toc" aria-label="On this page">${toc.map(([h, t]) => `<a href="#${h}">${t}</a>`).join("")}</nav><p class="fine">Our photo of the main gate, 17 November 2026. The gate says "Margalla Orchards". It is the same&nbsp;scheme.</p>`, body, about: "how to buy a plot in DHA Margalla Orchard", ld: questions(site + "/buying-guide#faq", FAQ) }, font);
}

function privacyPage(site, font) {
  const text = readFileSync("tools/pages/privacy.html", "utf8"), h = text.match(/<h1>(.*?)<\/h1>/);
  return page(site, "/privacy", "Privacy policy · WH Ventures", "How WH Ventures (Private) Limited collects, uses and protects your personal data on www.whventures.com.pk.",
    { bar: false, lead: `<h1>${h[1]}</h1>`, body: `<div class="doc">${text.replace(h[0], "")}</div>` }, font);
}

function notFound(site, font) {
  return page(site, "/404", "Page not found | WH Ventures", "This page does not exist.", { pic: picture("hero", "DHA Margalla Orchard from the air, with the Margalla Hills behind"), body: "", bar: false,
    lead: `<h1>This page does not exist</h1><p>The address may be wrong, or the page has moved. Start again from the home page, or go to <a href="/block-a">Block A</a>, <a href="/block-b">Block B</a>, <a href="/block-c">Block C</a> or the <a href="/buying-guide">buying guide</a>.</p><div class="row"><a class="btn line" href="/">Open the home page</a><a class="btn line" href="/#plan">Find a plot</a></div>` }, font)
    .replace('<meta name="theme-color"', '<meta name="robots" content="noindex"><meta name="theme-color"')
    .replace(/<link rel="canonical"[^>]*>/, "");
}

function llms(site) {
  return `# WH Ventures

> ${LEGAL}, Islamabad, Pakistan, helps buyers choose, buy and transfer residential plots in DHA Margalla Orchard, Islamabad.

${INTRO}

Key facts:
- Plot sizes: ${FAQ.find((f) => /sizes/i.test(f[0]))[1]}
- The scheme: 4,781 residential plots, 8,432 kanals, 8 blocks (A to H), on the official FGEHA layout plan.
- ${possession ? `FGEHA's target for ${possession[1]}: ${month(possession[0])}.` : ""}
- 1 Kanal asking prices in October and November 2026: ${KANAL_RANGE} (market asking prices; they change from plot to plot).

## Pages
- [3D master plan of DHA Margalla Orchard](${site}/): every block and plot number on the official plan; book a call
${PAGES_BLOCKS.map((b) => `- [Block ${b}](${site}/block-${b.toLowerCase()}): ${BLOCKS[b].line}${BLOCKS[b].more ? " " + BLOCKS[b].more : ""}`).join("\n")}
- [Buying guide](${site}/buying-guide): check of the papers, token (Bayana), NDC, transfer, allotment letter; questions and answers
- [Privacy policy](${site}/privacy)

## Official sources
${SOURCES.map(([t, w, u]) => `- [${t}](${u}): ${w}`).join("\n")}

## Contact
- Phone and WhatsApp: ${SITE_DEFAULTS.phone} and ${SITE_DEFAULTS.phone2}
- E-mail: ${SITE_DEFAULTS.email}
- Office: ${SITE_DEFAULTS.address}
- Hours: ${SITE_DEFAULTS.hours}
`;
}

function sitemap(site, today) {
  const urls = ["/", ...PAGES_BLOCKS.map((b) => `/block-${b.toLowerCase()}`), "/buying-guide", "/privacy"];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${site}${u}</loc><lastmod>${today}</lastmod></url>`).join("\n")}
</urlset>
`;
}

export function staticPages(siteUrl) {
  const site = (siteUrl || "https://www.whventures.com.pk").replace(/\/$/, "");
  let out = "dist", real = false; // real: the build for the live website
  return {
    name: "static-pages",
    configResolved(c) { out = resolve(c.root, c.build.outDir); real = c.command === "build" && c.mode === "production"; },
    // the security header names the small script inside index.html by its hash: no other inline script may run
    closeBundle() {
      const h = resolve(out, "_headers"), page = resolve(out, "index.html"); if (!existsSync(h) || !existsSync(page)) return;
      const hashes = [...readFileSync(page, "utf8").matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash("sha256").update(m[1]).digest("base64")}'`);
      writeFileSync(h, readFileSync(h, "utf8").replace("'inline-hash'", hashes.join(" ")));
    },
    transformIndexHtml(html) {
      return html
        .replace(/<title>[^<]*<\/title>/, `<title>${esc(TITLE)}</title>`)
        .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(DESCRIPTION)}">`)
        .replace("BLOCKS_V", globalThis.__BLOCKS_V__)
        .replace("</head>", `${jsonLd(site)}\n</head>`)
        .replace('<div id="app"></div>', () => `<div id="app">${homeHTML(defaultModel(Date.now()))}</div>`);
    },
    generateBundle(_, bundle) {
      if (real) for (const n of ["plot", "dusk", "night"]) for (const k of ["w", "x", "p"]) if (!existsSync(`public/home/${n}-${k}.webp`)) this.error(`public/home/${n}-${k}.webp is missing: the part "Your plot today. Your home tomorrow." has no picture (tools/blender/home)`);
      if (real) for (const b of PAGES_BLOCKS) for (const n of ["s", 1, 2, 3, 4, "x1", "x2", "x3", "x4"]) if (!existsSync(`public/land/round-${b.toLowerCase()}-${n}.webp`)) this.error(`public/land/round-${b.toLowerCase()}-${n}.webp is missing: the view all around above Block ${b} has no picture (tools/blender/pictures.sh, to_web.py)`);
      const today = new Date().toISOString().slice(0, 10), file = (re) => Object.keys(bundle).find((f) => re.test(f)), font = { gloock: file(/gloock.*woff2$/), sans: file(/instrument-sans.*woff2$/) };
      const app = Object.values(bundle).find((c) => c.isEntry); font.ahead = app ? ["/" + app.fileName, ...[...((app.viteMetadata || {}).importedCss || [])].map((f) => "/" + f), "/plotdata.json"].join(" ") : ""; const air = Object.values(bundle).find((c) => c.type === "chunk" && /src\/around\.js$/.test(c.facadeModuleId || "")); if (!air) this.error("the code of the view all around (src/around.js) is missing"); font.air = "/" + air.fileName; // for the block pages: the files that the plan needs first
      const emit = (fileName, source) => this.emitFile({ type: "asset", fileName, source });
      for (const b of PAGES_BLOCKS) emit(`block-${b.toLowerCase()}.html`, blockPage(site, b, font));
      emit(SCRIPT, readFileSync("tools/pages/page.js", "utf8").replace(/^\/\/.*\n/gm, ""));
      emit("buying-guide.html", guidePage(site, font));
      emit("privacy.html", privacyPage(site, font));
      emit("404.html", notFound(site, font));
      emit("llms.txt", llms(site));
      emit("sitemap.xml", sitemap(site, today));
    },
  };
}
