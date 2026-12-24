// The objects of the dates and the steps: small things in real 3D (tools/blender/home/objects.py makes them in Blender, public/art).
// An object has two to five layers from one camera. They stand side by side in one picture; every layer shows its part of it.
// Each object tells its step once, when it comes into view: the layers move (home.css, "the motion of the objects").
// Without motion, and without a script, every object shows its last picture.
export const ver = () => (typeof __LAND_V__ === "string" ? "?v=" + __LAND_V__ : globalThis.__LAND_V__ ? "?v=" + globalThis.__LAND_V__ : ""); // land, home and art have one version (vite.config.js)
const W = 520, H = 390;
const art = (name, ...layers) => `<span class="art o-${name}" aria-hidden="true">${layers.map((l, i) => { const pic = `<img src="art/${name}.webp${ver()}" width="${W * layers.length}" height="${H}" style="object-position:${((100 * i) / (layers.length - 1)).toFixed(2)}% 0" loading="lazy" decoding="async" alt="" class="l-${l}">`; return l === "letter" || l === "slip" ? `<span class="slit s-${l}">${pic}</span>` : pic; }).join("")}</span>`;

// the dates, in the order of MILESTONES: three parties sign, a card for the ballot of the shops, half of the road is done, the key of the plot
export const dateArt = () => [art("deal", "still", "signs", "pen"), art("ballot", "still", "slip"), art("half", "still", "road", "roller", "post"), art("plot", "still", "pegs", "key")];
// the six steps, in the order of STEPS: a call, the glass over the papers, token and coins, the certificate and its stamp, card and fingerprint, the letter
export const stepArt = () => [art("call", "phone", "waves", "say"), art("check", "still", "ticks", "lens"), art("token", "still", "coin"), art("ndc", "still", "mark", "stamp"), art("transfer", "still", "print", "scan", "cnic", "okay"), art("letter", "still", "letter", "still")];
