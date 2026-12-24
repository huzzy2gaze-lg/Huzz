// Static pages. At build time this plugin uses the same facts as the site (src/content.js) to make:
//   - the home page inside index.html (the same HTML as in the browser, src/home-view.js): it shows before any script
//     runs, and search engines and AI tools, which often run no JavaScript, read the same page as people
//   - structured data (JSON-LD) in index.html: the company, the website, the scheme, the questions
//   - /block-a, /block-b, /block-c, /buying-guide, /privacy: plain pages with real facts and the ways to contact us
//   - /404.html (a real "not found"), /llms.txt (a short guide for AI tools) and /sitemap.xml
// Only facts that are already on the site. No outlook figures, no reviews, no ratings.
import { SITE_DEFAULTS, BLOCKS, MILESTONES, FAQ, STEPS, SOURCES } from "../src/content.js";
import { homeHTML, defaultModel, foot, nb } from "../src/home-view.js";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
const OG = "/og-image.jpg?v=" + createHash("sha1").update(readFileSync("public/og-image.jpg")).digest("hex").slice(0, 8); // the same address as in vite.config.js

const PAGES_BLOCKS = ["A", "B", "C"];
const LEGAL = "WH Ventures (Private) Limited";
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const cr = (v) => v.toFixed(2);
const digits = (v) => String(v).replace(/[^0-9]/g, "");
const tel = (v = SITE_DEFAULTS.phone) => "tel:+" + digits(v);
const wa = (msg, v = SITE_DEFAULTS.whatsapp) => `https://wa.me/${digits(v)}?text=${encodeURIComponent("Hello WH Ventures, " + msg)}`;
const month = (d) => new Date(d).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const ask = (b) => (BLOCKS[b].price ? (BLOCKS[b].price[0] === BLOCKS[b].price[1] ? `${cr(BLOCKS[b].price[0])} crore` : `${cr(BLOCKS[b].price[0])}–${cr(BLOCKS[b].price[1])} crore`) : "");
const tens = (n) => (Math.round(n / 10) * 10).toLocaleString("en-US");
const KANAL = PAGES_BLOCKS.filter((b) => BLOCKS[b].price).flatMap((b) => BLOCKS[b].price);
const KANAL_RANGE = `${cr(Math.min(...KANAL))}–${cr(Math.max(...KANAL))} crore`;
const possession = MILESTONES.find((m) => /possession/i.test(m[1]));

export const TITLE = "DHA Margalla Orchard Plots: 1 Kanal, 14 & 10 Marla | WH Ventures";
export const DESCRIPTION = "Plots in DHA Margalla Orchard, Islamabad, an FGEHA scheme developed by DHA Islamabad. 1 Kanal, 14 and 10 Marla. Block A possession target July 2027.";
const INTRO = `DHA Margalla Orchard is a housing scheme of FGEHA (the Federal Government Employees Housing Authority) on Main Park Road, Chak Shahzad, Islamabad, opposite COMSATS University. DHA Islamabad carries out the development under the agreement of September 2025. ${LEGAL} helps buyers choose, buy and transfer plots in the scheme.`;

// ---------------------------------------------------------------- structured data
function jsonLd(site) {
  const org = {
    "@type": "RealEstateAgent", "@id": site + "/#company", name: "WH Ventures", legalName: LEGAL, url: site + "/",
    logo: site + "/icon-512.png", image: site + OG, telephone: SITE_DEFAULTS.phone, email: SITE_DEFAULTS.email,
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
  const faq = { "@type": "FAQPage", "@id": site + "/#faq", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) };
  return `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": [org, web, scheme, faq] })}</script>`;
}

// ---------------------------------------------------------------- plain pages: the same look as the home page, no script
// (colours, type, header and footer as in src/home.css; the picture of a block is the still of the live 3D with its outline on it)
const OUTLINE = JSON.parse(readFileSync("tools/block-outlines.json"));
const CSS = (font) => `@font-face{font-family:Gloock;src:url(/${font.gloock}) format("woff2");font-display:swap}
@font-face{font-family:"Instrument Sans";src:url(/${font.sans}) format("woff2");font-display:swap;font-weight:400 700}
@font-face{font-family:"Gloock R";src:local("Georgia"),local("Times New Roman");size-adjust:101%;ascent-override:98%;descent-override:30%;line-gap-override:0%}
@font-face{font-family:"Instrument R";src:local("Arial"),local("Helvetica Neue"),local("Roboto");size-adjust:99%;ascent-override:97%;descent-override:25%;line-gap-override:0%}
:root{--abyss:#06252A;--teal:#0B3A40;--mist:#EAF1EE;--gold:#D2A746;--gold-hi:#F0C96A;--rose:#B04761;--rose-hi:#C2546F;--sage:#A9C4C4;--slate:#41605F;--gold-ink:#7A5F22;--line:#C3D3D0;
--disp:Gloock,"Gloock R",Georgia,serif;--body:"Instrument Sans","Instrument R",system-ui,-apple-system,"Segoe UI",sans-serif;--m:max(clamp(20px,4.6vw,88px),(100vw - 1760px)/2)}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}body{margin:0;background:var(--mist);color:var(--abyss);font:400 18px/1.6 var(--body);font-variant-numeric:tabular-nums lining-nums;-webkit-font-smoothing:antialiased}
h1,h2,h3,p,ul,ol,dl,dd{margin:0;padding:0}a{color:inherit;text-underline-offset:4px;text-decoration-thickness:1.5px}:focus-visible{outline:3px solid var(--gold-ink);outline-offset:3px;border-radius:6px}.dark :focus-visible{outline-color:var(--gold-hi)}
.skip{position:absolute;left:12px;top:-60px;z-index:9;background:#fff;padding:12px 18px;border-radius:8px}.skip:focus{top:12px}
.dark{background:var(--abyss);color:#fff}
.hd{display:flex;align-items:center;gap:clamp(18px,2.4vw,38px);height:80px;padding:0 var(--m)}
.brand{display:flex;align-items:center;gap:11px;margin-right:auto;font:400 27px/1 var(--disp);text-decoration:none;white-space:nowrap}.brand img{width:44px;height:42px;display:block}
.hd nav{display:flex;gap:clamp(16px,2vw,32px)}.hd nav a{display:inline-flex;align-items:center;min-height:44px;font-weight:600;font-size:17px;text-decoration:none;white-space:nowrap;border-bottom:1.5px solid transparent;border-top:1.5px solid transparent}.hd nav a[aria-current]{border-bottom-color:var(--gold)}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:50px;padding:0 24px;border:1.5px solid transparent;border-radius:8px;font:600 17px/1.15 var(--body);text-decoration:none;white-space:nowrap;transition:background-color .16s ease,transform .12s ease}.btn:active{transform:scale(.975)}
.btn.rose{background:var(--rose);color:#fff}.btn.line{border-color:currentColor}.hd .btn{min-height:46px;padding:0 20px}
.pic{--h:max(320px,min(50vh,40vw));position:relative;height:var(--h);overflow:hidden;background:#1b3036}.fit{position:absolute;left:50%;top:50%;width:max(100%,calc(var(--h)*2.45));aspect-ratio:2592/1080;transform:translate(-50%,-47%)}.fit img,.fit svg{position:absolute;inset:0;width:100%;height:100%;display:block}
.fit use{stroke:#F2A0B2;stroke-width:3.5px}.fit use.u{stroke:rgba(6,37,42,.5);stroke-width:9px}.fit .p{display:none}
.pic::after{content:"";position:absolute;inset:auto 0 0;height:27%;background:linear-gradient(rgba(6,37,42,0),rgba(6,37,42,.42) 52%,rgba(6,37,42,.8) 80%,#06252A)}
.lead{padding:clamp(34px,5.4vh,60px) var(--m) clamp(40px,7vh,76px)}.pic + .lead{padding-top:14px}
h1{font:400 clamp(44px,6.1vw,100px)/1 var(--disp);letter-spacing:-.018em;text-wrap:balance}.lead > p{max-width:44em;margin-top:18px;font-size:clamp(18px,1.4vw,21px);line-height:1.5;color:#D8E4E2;text-wrap:balance}
.facts{display:grid;grid-template-columns:repeat(var(--n),auto);justify-content:space-between;gap:28px 40px;margin-top:clamp(32px,5vh,52px);padding-top:26px;border-top:1px solid rgba(169,196,196,.34)}.facts dt{color:var(--sage);font-size:16px;line-height:1.4;max-width:17em}.facts dd{font:400 clamp(30px,2.9vw,46px)/1.05 var(--disp);color:var(--gold-hi);margin-bottom:8px}.facts div{display:flex;flex-direction:column-reverse;justify-content:flex-end}
.body{display:grid;grid-template-columns:minmax(0,4fr) minmax(0,8fr);gap:clamp(44px,8vh,88px) clamp(32px,5vw,88px);padding:clamp(56px,10vh,108px) var(--m)}
.body h2{font:400 clamp(30px,2.7vw,42px)/1.1 var(--disp);letter-spacing:-.01em;text-wrap:balance}.body section{display:contents}.body section > div{max-width:46em}.body p + p{margin-top:14px}.body .fine{font-size:16px;color:var(--slate)}
.steps{list-style:none;counter-reset:s}.steps li{counter-increment:s;display:grid;grid-template-columns:56px 1fr;padding:18px 0;border-top:1px solid var(--line)}.steps li::before{content:counter(s);font:400 32px/1 var(--disp);color:var(--gold-ink)}.steps b,.dates b,.qa dt{display:block;font-weight:600;font-size:19px;line-height:1.35}
.dates{list-style:none}.dates li{display:grid;grid-template-columns:11em 1fr;gap:20px;padding:16px 0;border-top:1px solid var(--line)}.dates > li > span{color:var(--gold-ink);font-weight:600}
.qa dt{padding-top:18px;border-top:1px solid var(--line)}.qa dd{margin:6px 0 20px}
.body ul.dots{padding-left:1.2em}.body ul.dots li + li{margin-top:8px}
.doc{max-width:48em;padding:0 var(--m) clamp(56px,10vh,108px);margin:0 auto;box-sizing:content-box}.doc h2{font:400 30px/1.15 var(--disp);margin:44px 0 12px}.doc p + p{margin-top:12px}.doc ul{padding-left:1.2em;margin:10px 0 12px}.doc li + li{margin-top:7px}.doc .date{color:var(--slate);margin:26px 0}.doc .box{border-top:2px solid var(--gold);border-bottom:1px solid var(--line);padding:20px 0}
.talk{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:28px clamp(32px,5vw,88px);align-items:end;padding:clamp(56px,9vh,96px) var(--m);background:var(--teal)}.talk h2{font:400 clamp(38px,4.45vw,68px)/1.04 var(--disp);letter-spacing:-.012em;text-wrap:balance}.talk p{text-wrap:balance;font-size:clamp(18px,1.4vw,21px);line-height:1.5;color:#D8E4E2;max-width:34em}.row{display:flex;flex-wrap:wrap;gap:12px;margin-top:24px}
footer{padding:clamp(44px,7vh,72px) var(--m) 40px;color:#D8E4E2}.ftname{font:400 32px/1 var(--disp);color:#fff}footer nav{display:flex;flex-wrap:wrap;gap:0 30px;margin:20px 0 20px}footer nav a{display:inline-flex;align-items:center;min-height:44px;font-weight:600;color:#fff;text-decoration:none}footer p{font-size:15px;line-height:1.55;color:var(--sage);max-width:62em}footer p + p{margin-top:12px}footer p a{white-space:nowrap}
@media (hover:hover){.btn.rose:hover{background:var(--rose-hi)}.btn.line:hover{background:rgba(255,255,255,.12)}.hd nav a:hover{border-bottom-color:currentColor}footer nav a:hover{text-decoration:underline}}
@media (max-width:1080px){.hd nav a:not(.k){display:none}}
@media (max-width:900px){.body{grid-template-columns:minmax(0,1fr);gap:18px}.body section > div{margin-bottom:38px}.talk{grid-template-columns:minmax(0,1fr)}.facts{grid-template-columns:1fr 1fr;justify-content:stretch}}
@media (max-width:640px){body{font-size:17px}.hd{height:66px;gap:18px}.brand{font-size:22px;gap:9px}.brand img{width:36px;height:34px}.hd nav a{font-size:16px}.hd .btn{display:none}.dates li{grid-template-columns:1fr;gap:2px}.steps li{grid-template-columns:44px 1fr}.row .btn{width:100%}}
@media (max-aspect-ratio:19/20){.pic{--h:max(300px,46vh)}.fit{top:0;width:100%;aspect-ratio:1080/2481;transform:translateX(-50%)}.fit .p{display:block}.fit .w{display:none}h1 span{display:block}}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}`;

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
function picture(name, alt, b) {
  const line = (set, w, h) => `<svg class="${set}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><defs><path id="o${set}" fill="none" stroke-linejoin="round" vector-effect="non-scaling-stroke" d="${OUTLINE[`${b}-${set}`]}"/></defs><use href="#o${set}" class="u"/><use href="#o${set}"/></svg>`;
  return `<div class="pic"><div class="fit"><picture><source media="(max-aspect-ratio: 19/20)" srcset="/land/shot-${name}-p.webp${land()}"><img src="/land/shot-${name}-w.webp${land()}" alt="${esc(alt)}" width="2592" height="1080" fetchpriority="high"></picture>${b ? line("w", 2592, 1080) + line("p", 1080, 2481) : ""}</div></div>`;
}
const PIC_NOTE = "The picture shows the finished plan on the real land. Site work is in progress.";
const FOOT = foot(defaultModel(Date.now())).replace(/<button[^>]*data-mapopen[^>]*>(.*?)<\/button>/, '<a href="/#plan">$1</a>');

function page(site, path, title, description, { pic = "", lead, body }, font) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}">
<link rel="canonical" href="${site}${path}"><link rel="icon" href="/favicon-64.png" type="image/png">
<meta property="og:type" content="website"><meta property="og:site_name" content="WH Ventures"><meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${site}${path}"><meta property="og:image" content="${site}${OG}"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#06252A"><link rel="preload" href="/${font.gloock}" as="font" type="font/woff2" crossorigin><link rel="preload" href="/${font.sans}" as="font" type="font/woff2" crossorigin>${crumbs(site, path, title)}<style>${CSS(font)}</style></head>
<body><a class="skip" href="#text">Skip to the text</a>
<header class="hd dark"><a class="brand" href="/"><img src="/emblem.svg" alt="" width="44" height="42"><span>WH Ventures</span></a><nav aria-label="Pages">${LINKS.map(([h, l, k]) => `<a href="${h}"${k ? ` class="${k}"` : ""}${h === path ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</nav><a class="btn rose" href="/#book">Book a call</a></header>
<main id="text"><div class="dark">${pic}<div class="lead">${nb(lead)}</div></div>
${nb(body)}
<section class="talk dark"><h2>Talk to our team</h2><div><p>We answer your questions, help you choose a plot and go with you to the transfer.</p>
<div class="row"><a class="btn rose" href="/#book">Book a call</a><a class="btn line" href="${tel()}">Call ${esc(SITE_DEFAULTS.phone)}</a><a class="btn line" href="${wa("I want to know about plots in DHA Margalla Orchard.")}">WhatsApp</a>${SITE_DEFAULTS.meet_link ? `<a class="btn line" href="${esc(SITE_DEFAULTS.meet_link)}" target="_blank" rel="noopener">Book a video call</a>` : ""}</div></div></section></main>
<footer class="dark">${FOOT}</footer>
</body></html>
`;
}
const part = (h, html) => `<section><h2>${h}</h2><div>${html}</div></section>`;
const steps = () => `<ol class="steps">${STEPS.map(([t, d]) => `<li><div><b>${esc(t)}</b>${esc(d)}</div></li>`).join("")}</ol>`;
const when = (s) => (([m, y]) => month(new Date(`1 ${m} ${y} UTC`)))((s || "Oct 2026").split(" "));

function blockPage(site, b, font) {
  const x = BLOCKS[b], fact = (v, l) => `<div><dt>${l}</dt><dd>${v}</dd></div>`;
  const facts = [fact(`about ${tens(x.plots)}`, `plots in Block ${b}`), fact(esc(x.sizes.replace(" · ", ", ")), "plot sizes")];
  if (x.price) facts.push(fact(ask(b), `asking price for 1 Kanal, ${when(x.asOf)}`));
  if (possession) facts.push(fact(month(possession[0]), "FGEHA's target for Block A possession"));
  const others = PAGES_BLOCKS.filter((o) => o !== b).map((o) => `<a href="/block-${o.toLowerCase()}">Block ${o}</a>`).join(" and ");
  const body = `<div class="body">${part("The scheme", `<p>${esc(INTRO)}</p>`)}
${part(`The plots of Block ${b}`, `<p>Every plot in Block ${b} has a number on FGEHA's approved layout plan. Open the plan, then tap a plot to see its number and size.</p><p><a class="btn line" href="/#plan-${b.toLowerCase()}">Open Block ${b} on the plan</a></p>`)}
${part("Plot sizes", `<p>${esc(FAQ.find((f) => /sizes/i.test(f[0]))[1])}</p>`)}
${part(`How to buy a plot in Block ${b}`, `${steps()}<p>More in the <a href="/buying-guide">buying guide</a>.</p>`)}
${part("Other blocks", `<p>See also ${others}, or <a href="/#prices">compare the prices of Blocks A, B and C</a>.</p><p class="fine">Prices change from plot to plot. Ask us for today's price of a plot.</p>`)}</div>`;
  const desc = `Block ${b} of DHA Margalla Orchard, Islamabad: about ${tens(x.plots)} plots, ${x.sizes.replace(" · ", " and ")}.${x.price ? ` 1 Kanal asking price ${ask(b)} (${x.asOf || "Oct 2026"}).` : ""} Book a call.`;
  return page(site, `/block-${b.toLowerCase()}`, `Block ${b}, DHA Margalla Orchard: plots and prices | WH Ventures`, desc,
    { pic: picture(b, `Block ${b} of DHA Margalla Orchard from the air, with its border marked, and the Margalla Hills behind`, b), lead: `<h1><span>Block ${b},</span> DHA\u00a0Margalla Orchard</h1><p>${esc(x.line)} ${PIC_NOTE}</p><dl class="facts" style="--n:${facts.length}">${facts.join("")}</dl>`, body }, font);
}

function guidePage(site, font) {
  const body = `<div class="body">${part("The scheme", `<p>${esc(INTRO)}</p>`)}
${part("The five steps", steps())}
${part("Questions buyers ask", `<dl class="qa">${FAQ.map(([q, a]) => `<dt>${esc(q)}</dt><dd>${esc(a)}</dd>`).join("")}</dl>`)}
${part("From development to possession", `<ul class="dates">${MILESTONES.map(([d, t, s]) => `<li><span>${month(d)}</span><div><b>${esc(t)}</b>${esc(s)}</div></li>`).join("")}</ul><p class="fine">Dates in the future are targets set by the authority.</p>`)}
${part("Check it yourself", `<ul class="dates">${SOURCES.map(([t, w, u]) => `<li><span>${esc(t)}</span><div><a href="${u}" target="_blank" rel="noopener">${esc(w)}</a></div></li>`).join("")}</ul>`)}</div>`;
  return page(site, "/buying-guide", "How to buy a plot in DHA Margalla Orchard: token, NDC, transfer | WH Ventures",
    "The steps to buy a plot in DHA Margalla Orchard, Islamabad: token (Bayana), NDC, transfer with biometrics, allotment letter. What you need and what to expect.",
    { lead: `<h1>How to buy a plot in DHA Margalla Orchard</h1><p>Five steps, from the first call to your allotment letter. What you need, and what to expect.</p>`, body }, font);
}

function privacyPage(site, font) {
  const text = readFileSync("tools/pages/privacy.html", "utf8"), h = text.match(/<h1>(.*?)<\/h1>/);
  return page(site, "/privacy", "Privacy policy · WH Ventures", "How WH Ventures (Private) Limited collects, uses and protects your personal data on www.whventures.com.pk.",
    { lead: `<h1>${h[1]}</h1>`, body: `<div class="doc">${text.replace(h[0], "")}</div>` }, font);
}

function notFound(site, font) {
  return page(site, "/404", "Page not found | WH Ventures", "This page does not exist.", { pic: picture("hero", "DHA Margalla Orchard from the air, with the Margalla Hills behind"), body: "",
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
${PAGES_BLOCKS.map((b) => `- [Block ${b}](${site}/block-${b.toLowerCase()}): ${BLOCKS[b].line}`).join("\n")}
- [Buying guide](${site}/buying-guide): token (Bayana), NDC, transfer, allotment letter; questions and answers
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
        .replace("</head>", `${jsonLd(site)}\n</head>`)
        .replace('<div id="app"></div>', () => `<div id="app">${homeHTML(defaultModel(Date.now()))}</div>`);
    },
    generateBundle(_, bundle) {
      if (real) for (const n of ["plot", "dusk", "night"]) for (const k of ["w", "p"]) if (!existsSync(`public/home/${n}-${k}.webp`)) this.error(`public/home/${n}-${k}.webp is missing: the part "Your plot today. Your home tomorrow." has no picture (tools/blender/home)`);
      const today = new Date().toISOString().slice(0, 10), file = (re) => Object.keys(bundle).find((f) => re.test(f)), font = { gloock: file(/gloock.*woff2$/), sans: file(/instrument-sans.*woff2$/) };
      const emit = (fileName, source) => this.emitFile({ type: "asset", fileName, source });
      for (const b of PAGES_BLOCKS) emit(`block-${b.toLowerCase()}.html`, blockPage(site, b, font));
      emit("buying-guide.html", guidePage(site, font));
      emit("privacy.html", privacyPage(site, font));
      emit("404.html", notFound(site, font));
      emit("llms.txt", llms(site));
      emit("sitemap.xml", sitemap(site, today));
    },
  };
}
