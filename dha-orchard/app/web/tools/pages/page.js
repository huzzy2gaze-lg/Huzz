// The only script of the block pages and the buying guide (tools/static-pages.js adds it). Without it every word and picture is still there.
// 1. The small drawings play once when they come into view, as on the home page (src/home.js, stories). A pointer or a tap plays them again. In the picture of the place the road is drawn and the names come.
// 2. The bar on phones goes away where the same buttons stand on the page.
// 3. The picture of the block grows to the full screen when the visitor opens the plan (index.html, "toplan"), and the files of the plan load in a quiet moment.
// 4. "Look around from the air" (src/around.js): its code and pictures load only when the visitor wants it. The address /block-a#around opens it at once. Back closes it.
// 5. The ad (utm_source ...) or the website that brought the visitor stays for the booking on the home page: adSource in src/site.js reads it.
try {
  const q = new URLSearchParams(location.search), ad = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "fbclid", "gclid"].filter((k) => q.get(k)).map((k) => `${k}=${q.get(k)}`.slice(0, 60)).join("&"), ref = document.referrer ? new URL(document.referrer) : null;
  if (ad) sessionStorage.setItem("wh_src", ad); else if (ref && ref.origin !== location.origin && !sessionStorage.getItem("wh_src")) sessionStorage.setItem("wh_src", "referrer=" + ref.hostname);
} catch {}
const air = document.querySelector("[data-around]");
if (air && !window.WebGL2RenderingContext) document.documentElement.classList.add("noair");
else if (air) {
  let view = null, busy = false, ours = false; const code = () => import(air.dataset.code), popped = () => view && view.close("back");
  const look = async (direct) => {
    if (busy) return; busy = true;
    const m = await code().catch(() => null); view = m && m.openAround({ block: air.dataset.around, onClose(how, to) {
      busy = false; view = null; removeEventListener("popstate", popped); if (to) return location.replace(to); if (how === "back") return;
      if (ours) history.back(); else history.replaceState(null, "", location.pathname + location.search);
    } });
    if (!view) { busy = false; document.documentElement.classList.add("noair"); return; }
    ours = !direct; if (ours) history.pushState({ around: 1 }, ""); addEventListener("popstate", popped);
  };
  air.addEventListener("click", () => look()); const ahead = () => code().then((m) => m.ahead(air.dataset.around)).catch(() => {}); for (const n of ["pointerover", "focus"]) air.addEventListener(n, ahead, { once: true });
  if (location.hash === "#around") look(true);
}
const map = document.querySelector(".map");
if (map) {
  addEventListener("pageswap", (e) => { const to = e.activation && e.activation.entry && e.activation.entry.url; map.style.viewTransitionName = to && /#plan-[a-h]$/.test(to) ? "land" : ""; });
  const net = navigator.connection || {}, ahead = () => { for (const f of (map.dataset.ahead || "").split(" ")) if (f) { const l = document.createElement("link"); l.rel = "prefetch"; l.href = f; if (/assets/.test(f)) l.crossOrigin = ""; document.head.append(l); } };
  if (!net.saveData && !/2g/.test(net.effectiveType || "")) addEventListener("load", () => setTimeout(ahead, 1800));
}
if ("IntersectionObserver" in window) {
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); e.target.classList.remove("wait"); } }, { rootMargin: "0px 0px -12% 0px", threshold: 0.2 });
    for (const e of document.querySelectorAll(".st5 > li, .st6 > li, .tl > li, .spot")) if (e.getBoundingClientRect().top > innerHeight * 0.8) { e.classList.add("play", "wait"); io.observe(e); }
    const again = (ev) => {
      const a = ev.target.closest && ev.target.closest(".art"), li = a && a.closest("li");
      if (!li || li.classList.contains("wait") || li.getAnimations({ subtree: true }).some((n) => n.playState === "running")) return;
      li.classList.remove("play"); void li.offsetWidth; li.classList.add("play");
    };
    addEventListener("pointerover", again); addEventListener("click", again);
  }
  const bar = document.querySelector(".cbar"), talk = document.querySelector(".talk .row");
  if (bar && talk) new IntersectionObserver((es) => { for (const e of es) bar.classList.toggle("away", e.isIntersecting); }, { rootMargin: "0px 0px -8% 0px" }).observe(talk);
}
