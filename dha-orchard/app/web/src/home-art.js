// Small drawings for the dates and the steps: ink line, white paper, gold. Each tells its step once, when it comes into view
// (the motion is in home.css, "the small drawings"). Without motion every drawing shows its last picture.
const INK = "#0B3A40", GREY = "#A3BBB7", GOLD = "#D2A746", LINE = "#A67F25";
const art = (body, x = 0, w = 120) => `<svg class="art" viewBox="${x} 0 ${w} 88" aria-hidden="true" focusable="false">${body}</svg>`; // x, w: the drawings of the dates start at the edge of their text
const paper = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="#fff" stroke="${INK}"/>`;
const sign = (x, n) => `<path class="draw s${n}" pathLength="1" d="M${x} 66.5c1.8-7.5 3.8 2 5.6-1.6s2.4-4 4.2.6" stroke="${INK}" stroke-width="1.8"/>`;

// the dates, in the order of MILESTONES
export const DATE_ART = [
  // the tripartite agreement: three parties sign
  art(`${paper(22, 6, 60, 76)}<path d="M32 19h24" stroke="${LINE}" stroke-width="3"/><path d="M32 29h40M32 36h40M32 43h27M32 71h10M48 71h10M63 71h10" stroke="${GREY}" stroke-width="1.8"/>
    ${sign(32, 1)}${sign(48, 2)}${sign(63, 3)}<g transform="translate(76 64)"><g class="pen"><path d="M3.6-8L19-32l7.4 4.8L11-3.2z" fill="${GOLD}" stroke="${INK}"/><path d="M0 0l3.6-8L11-3.2z" fill="${INK}" stroke="${INK}"/></g></g>`, 21, 84),
  // the commercial ballot: a card goes into the box of the shops
  art(`<defs><clipPath id="art-slot"><rect x="0" y="-40" width="120" height="78"/></clipPath></defs><g clip-path="url(#art-slot)"><g class="card">${paper(47, 12, 26, 36)}<path d="M53 20h14M53 26h9" stroke="${GREY}" stroke-width="1.8"/></g></g>
    <rect x="22" y="38" width="76" height="44" rx="4" fill="${INK}"/><path d="M44 38h32" stroke="#06191C" stroke-width="4"/><g class="shop" stroke="${GOLD}"><path d="M46 56h28l-3.5-7h-21z"/><path d="M46 56c0 5 7 5 7 0 0 5 7 5 7 0 0 5 7 5 7 0 0 5 7 5 7 0"/><path d="M49 62v11h22V62"/></g>`, 21, 78),
  // half of the development is done
  art(`<circle cx="60" cy="44" r="33" stroke="#CBDAD7" stroke-width="7"/><path class="draw half" pathLength="1" d="M60 11a33 33 0 0 1 0 66" stroke="${LINE}" stroke-width="7"/><text x="60" y="52" text-anchor="middle" font-size="24" fill="#06252A">50%</text>`, 23, 74),
  // possession, the target: a plot with its four pegs, and the key
  art(`<path d="M12 76l26-30h70L88 76z" fill="rgba(210,167,70,.2)" stroke="${INK}" stroke-dasharray="5 6"/><path d="M12 69v13M38 39v13M108 39v13M88 69v13" stroke="${INK}" stroke-width="3.4"/>
    <g class="key" stroke="${LINE}" stroke-width="4.4"><circle cx="62" cy="16" r="9"/><path d="M62 25v36M62 50h8M62 59h7"/></g>`, 9.5, 101),
];

// the five steps, in the order of STEPS
export const STEP_ART = [
  // a call: it rings, we answer
  art(`<g class="phone"><path transform="translate(8 14) scale(2.7)" d="M6.5 3.5h3l1.5 4-2 1.5a12 12 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2z" fill="#fff" stroke="${INK}" stroke-width=".8"/></g>
    <path class="wave" d="M50 26a17 17 0 0 1 10 10" stroke="${LINE}" stroke-width="2.6"/><path class="wave w2" d="M54 14a30 30 0 0 1 18 18" stroke="${LINE}" stroke-width="2.6"/>
    <g class="say"><path d="M78 44h26a7 7 0 0 1 7 7v8a7 7 0 0 1-7 7H88l-8 7v-7h-2a7 7 0 0 1-7-7v-8a7 7 0 0 1 7-7z" fill="${INK}"/><g fill="#fff"><circle class="dot" cx="82" cy="55" r="2.3"/><circle class="dot d2" cx="91" cy="55" r="2.3"/><circle class="dot d3" cx="100" cy="55" r="2.3"/></g></g>`),
  // the token: four points agreed (price, transfer time, amount, mode of payment), then the coin
  art(`${paper(20, 6, 60, 76)}<path d="M44 20h26M44 36h21M44 52h26M44 68h15" stroke="${GREY}" stroke-width="2.2"/>
    <g stroke="${LINE}" stroke-width="2.6">${[20, 36, 52, 68].map((y, i) => `<path class="draw t${i + 1}" pathLength="1" d="M29 ${y}l3 3.4 6-7"/>`).join("")}</g>
    <g class="coin"><circle cx="88" cy="64" r="16" fill="${GOLD}" stroke="${INK}"/><circle cx="88" cy="64" r="11.5" stroke="#7A5F22" stroke-width="1.2"/><text x="88" y="69" text-anchor="middle" font-size="13" fill="#06252A">Rs</text></g>`),
  // the No Demand Certificate: the authority approves it
  art(`${paper(14, 10, 78, 66)}<rect x="19" y="15" width="68" height="56" rx="1.5" stroke="${GOLD}" stroke-width="1.2"/><text x="53" y="33" text-anchor="middle" font-size="15" fill="#06252A">NDC</text><path d="M31 41h44M37 48h32" stroke="${GREY}" stroke-width="2"/>
    <g class="mark"><g transform="rotate(-9 62 60)"><rect x="31" y="50" width="62" height="18" rx="3" fill="#fff" stroke="${LINE}" stroke-width="2.2"/><text x="62" y="63" text-anchor="middle" class="caps" font-size="9.6" fill="${LINE}">APPROVED</text></g></g>
    <g transform="translate(98 34)"><g class="stamp"><path d="M-5-26a5 5 0 0 1 10 0l1.5 14h-13z" fill="${INK}"/><rect x="-13" y="-12" width="26" height="9" rx="2.5" fill="${GOLD}" stroke="${INK}"/></g></g>`),
  // the transfer: biometrics, then it is confirmed
  art(`<rect x="32" y="4" width="56" height="80" rx="9" fill="#fff" stroke="${INK}"/><g class="finger" stroke="${INK}" stroke-width="2.2"><path d="M46 38c1-9 7-15 14-15s13 6 14 15"/><path d="M45 50c2-3 3-6 3-10 0-7 5-12 12-12s12 5 12 12c0 6-1 11-3 16"/><path d="M50 58c3-5 4-11 4-18 0-4 2-6 6-6s6 3 6 7c0 9-2 16-6 22"/><path d="M60 41c0 8-1 14-4 20"/></g>
    <path class="scan" d="M38 20h44" stroke="${GOLD}" stroke-width="3.2"/><g class="okay"><circle cx="86" cy="70" r="13" fill="${GOLD}" stroke="${INK}"/><path class="draw tick" pathLength="1" d="M80 70l4.5 4.8 8-9.4" stroke="#06252A" stroke-width="2.8"/></g>`),
  // the allotment letter comes out of its envelope
  art(`<defs><clipPath id="art-env"><rect x="0" y="-60" width="120" height="130"/></clipPath></defs><path d="M20 42l40-26 40 26v40H20z" fill="#14505A" stroke="${INK}"/><g clip-path="url(#art-env)"><g class="letter">${paper(31, 6, 58, 62)}<path d="M40 18h22" stroke="${LINE}" stroke-width="3"/><path d="M40 27h40M40 34h40M40 41h24" stroke="${GREY}" stroke-width="2"/></g></g>
    <path d="M20 42l40 24 40-24v37a3 3 0 0 1-3 3H23a3 3 0 0 1-3-3z" fill="#fff" stroke="${INK}"/><path d="M21 81l28-22M99 81L71 59" stroke="${INK}"/><g class="seal"><circle cx="60" cy="66" r="9.5" fill="${GOLD}" stroke="${INK}"/><path class="draw tick" pathLength="1" d="M55.8 66l3.2 3.4 5.6-6.6" stroke="#06252A" stroke-width="2.4"/></g>`),
];
