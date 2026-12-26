// The facts of the website in one place: contact details, the blocks, the timeline, the steps of a purchase and the
// questions. The 3D home page uses them, and the build (vite.config.js) uses the same facts for the static pages that
// search engines and AI tools read (block pages, buying guide, structured data, llms.txt). No browser code here.
export const SITE_DEFAULTS = { phone: "+92 331 5223726", whatsapp: "+92 331 5223726", phone2: "+92 333 8563838", email: "info@whventures.com.pk", address: "Islamabad, Pakistan", hours: "9 am to 9 pm (Pakistan time)", meet_link: "https://calendar.google.com/calendar/appointments/schedules/AcZssZ3fJrpSQrbjtCjWar9-Euh_bRuAiqhFrJla9YK5Il5KtPk8GtRNPnyUEXdUvjzdnYFPcoqnH6rM" };

// plots, sizes: counted on FGEHA's layout plan (public/plotdata.json, 4,762 plots read; FGEHA gives 4,781). A size stands here when
// at least one plot in ten has it. With the corner plots, the sum of each size fits FGEHA's totals (3,104 / 900 / 777).
// place: where the block is, without the date of possession (the price card gives that date in a line of its own).
// price: market asking price for one plot (crore), on the date asOf (Oct 2026 if not given).
// outlookFrom: when the price moves, the outlook targets stay where the team set them (from the October 2026 price),
// so a rise uses up part of the gap. It never raises the 2027 and 2028 targets by itself.
export const BLOCKS = {
  A: { plots: 1039, sizes: "1 Kanal · 14 Marla", line: "The first block for possession, target July 2027. Near the main entrance.", more: "Next to the Margalla Orchards Walk commercial area.", lead: "The first block that FGEHA plans to hand over. Near the main entrance, next to the Margalla Orchards Walk commercial area.", place: "Near the main entrance, next to the Margalla Orchards Walk commercial area.", price: [4.3, 4.3], asOf: "Nov 2026", outlookFrom: 3.825, size: "1 Kanal" },
  B: { plots: 763, sizes: "1 Kanal", line: "In the middle of the plan. Possession after Block A.", place: "In the middle of the plan.", price: [3.75, 4.55], size: "1 Kanal" },
  C: { plots: 466, sizes: "1 Kanal", line: "Near the middle of the plan, between Blocks A and E. Possession after Block A.", place: "Near the middle of the plan, between Blocks A and E.", price: [4.3, 4.3], asOf: "Nov 2026", outlookFrom: 4.175, size: "1 Kanal" },
  D: { plots: 421, sizes: "1 Kanal", line: "At the centre of the scheme, with 1 Kanal plots.", price: null },
  E: { plots: 870, sizes: "10 Marla · 1 Kanal", line: "10 Marla plots (32 × 70 ft): the most affordable way into DHA Margalla Orchard.", price: [2.6, 2.8], size: "10 Marla" },
  F: { plots: 473, sizes: "1 Kanal · 14 Marla", line: "1 Kanal and 14 Marla plots. Ask us about plots here.", price: null },
  G: { plots: 561, sizes: "14 Marla · 1 Kanal", line: "14 Marla and 1 Kanal plots on higher ground with Margalla views.", price: [3.3, 3.3], size: "1 Kanal" },
  H: { plots: 169, sizes: "1 Kanal", line: "A compact block with 1 Kanal plots. Ask us about plots here.", price: null },
};

export const MILESTONES = [
  ["2025-09-26", "DHA Islamabad takes on the development", "FGEHA, the Supreme Court Bar Association and DHA Islamabad sign the agreement. Time for the work: three years."],
  ["2026-02-18", "Margalla Orchards Walk commercial ballot", "The commercial area in Block A."],
  ["2026-10-01", "50% of the development done", "FGEHA's progress report, October 2026."],
  ["2027-07-01", "Block A possession", "FGEHA's target date to hand over the plots of the first block."],
];

// An answer is one text, or { p: first words, say: words before the list, list: points, then: last words, link: [words, address] or a list of these, ask: [words, question for WhatsApp] }. A point is one text, or [first words, text]
export const FAQ = [
  ["How do I know that the allotment letter is real?", { p: "Do not trust the paper alone. Before you pay, we compare the letter with the seller's CNIC and with the official plan: the same name, the same plot number, the same block and size.", say: "Then the sale goes through FGEHA:", list: ["FGEHA must approve the NDC (the paper which shows that nothing is owed on the plot)", "the transfer is made at FGEHA", "FGEHA gives you the new allotment letter in your name"], then: "You pay the rest of the price at the transfer, not before. The token agreement must say when you get the token back if FGEHA does not approve the NDC." }],
  ["I am not a government employee. Can I buy?", "Yes. The first owners are federal government employees, lawyers of the Supreme Court Bar Association and people who gave land for the scheme. You buy from one of these owners. At the transfer, FGEHA puts the plot in your name."],
  ["I live abroad. Can I buy a plot?", { p: "Yes, with your NICOP (the identity card for overseas Pakistanis). You can do the first steps from abroad, but not the last one.", list: [["From abroad", "we do the first calls by video. We show you the plot on the official plan and tell you what the check of the papers found."], ["In Islamabad", "at the transfer, the buyer gives fingerprints at FGEHA. Plan a trip for that step."], ["If you cannot travel", "ask us if FGEHA accepts a power of attorney in your case. We ask FGEHA before you pay the token."]], then: "Ask us before you book the flight.", ask: ["Ask us about a power of attorney", "I live abroad and cannot travel to Islamabad. Does FGEHA accept a power of attorney for the transfer of a plot?"] }],
  ["Who holds my token money?", { p: "You and the seller agree on this person before you pay. The token agreement gives the full name and the CNIC number. If the name is missing, do not pay.", say: "The agreement must also say:", list: ["when you get the money back", "what happens if FGEHA does not approve the NDC (the paper which shows that nothing is owed on the plot)"], then: "Do not pay before our five checks are done. Ask for a signed receipt when you pay, and keep it." }],
  ["What do I pay on top of the plot price?", { p: "Three costs can come on top:", list: ["FGEHA's transfer fee", "taxes", "instalments or development charges that the seller has not paid to FGEHA yet"], then: "FGEHA's payment plan for the owners ends on 30\u00a0June\u00a02027 for Block A and on 1\u00a0November\u00a02028 for the other blocks. So the sum is different for each plot. Ask us for it before you pay the token.", link: [["FGEHA: papers and fees for a transfer", "https://www.fgeha.gov.pk/procedure-for-transfer/"], ["FGEHA: the payment plan", "https://www.fgeha.gov.pk/margalla-orchards-housing-schema-park-road-development-update/"]] }],
  ["Can I pay in instalments?", "No. You pay the seller the full price of a residential plot."],
  ["Can I see a plot before I buy?", "Yes. Book a call, and an agent arranges a visit to the site and shows you the plot on the official plan."],
  ["What do I need for the transfer?", { p: "FGEHA asks the buyer for these papers:", list: ["your original CNIC or NICOP, and certified copies of it", "three new passport photos", "an indemnity bond on stamp paper"], then: "You also need the rest of the price: by pay order, bank transfer or another mode that FGEHA accepts. We tell you the exact list for your plot before the date.", link: ["FGEHA: the full list", "https://www.fgeha.gov.pk/procedure-for-transfer/"] }],
  ["Which plot sizes are there?", "1 Kanal (50\u00a0×\u00a090\u00a0ft, 500\u00a0sq\u00a0yd), 14 Marla (40\u00a0×\u00a080\u00a0ft, 356\u00a0sq\u00a0yd) and 10 Marla (32\u00a0×\u00a070\u00a0ft, 249\u00a0sq\u00a0yd)."],
  ["When can I get possession?", "Block A is the first block for possession. FGEHA's target is July 2027. The other blocks follow. FGEHA plans three years for the whole development, from September 2025."],
];
export const answerText = (a) => (typeof a === "string" ? a : `${a.p} ${a.say ? a.say + " " : ""}${Array.isArray(a.list[0]) ? a.list.map((x) => x.join(": ")).join(" ") : a.list.join(", ") + "."} ${a.then}`);
export const answerHTML = (a, wa) => (typeof a === "string" ? `<p>${a}</p>` : `<p>${a.p}</p>${a.say ? `<p>${a.say}</p>` : ""}<ul class="dots">${a.list.map((x) => `<li>${Array.isArray(x) ? `<b>${x[0]}:</b> ${x[1]}` : x}</li>`).join("")}</ul><p>${a.then}</p>${a.link ? (Array.isArray(a.link[0]) ? a.link : [a.link]).map(([w, u]) => `<p><a class="link" href="${u}" target="_blank" rel="noopener">${w}</a></p>`).join("") : ""}${a.ask ? `<p><a class="link" href="${wa(a.ask[1])}" target="_blank" rel="noopener">${a.ask[0]}</a></p>` : ""}`); // wa: makes the WhatsApp address of a question

// the questions on the home page: only those that the page itself does not answer. The buying guide has them all. Who develops
// the scheme and how a purchase works are not questions here: they are parts of both pages of their own
export const HOME_FAQ = FAQ.slice(0, 7);

// [name, text, words before the list and the list itself (only where a step has one)]. The buying guide has all of it; the home page has STEPS_BRIEF, and the two lists below the six steps
export const STEPS_BRIEF = ["We help you choose a plot.", "Five checks of the plot and the seller.", "You pay the first part of the price and get a signed receipt.", "The No Demand Certificate: nothing is owed on the plot.", "You and the seller go to FGEHA. You pay the rest.", "FGEHA gives it to you, in your name."];
export const STEPS = [
  ["A call with us", "We answer your questions and help you choose a block and a plot."],
  ["We check the papers", "We check the plot and the seller, and tell you what we find. Do not pay before that.", "The five checks:", [["Allotment letter", "the original, in the seller's name"], ["The seller's CNIC", "the same person as on the letter"], ["Plot number", "on the official plan, same block and size"], ["Dues", "what is unpaid. FGEHA can cancel a plot for it"], ["Court cases", "no case about this plot"]]],
  ["Token (Bayana)", "You agree the price and the transfer date with the seller, and pay the token, the first part of the price. Ask for a signed receipt.", "The token agreement must say:", ["who holds the money, with the CNIC number", "when you get it back", "what happens if the NDC is not approved"]],
  ["NDC", "The No Demand Certificate. It shows that nothing is owed on the plot. FGEHA must approve it."],
  ["Transfer", "You and the seller go to FGEHA in Islamabad and give your fingerprints. You pay the rest of the price. We go with you."],
  ["Allotment letter", "FGEHA gives you a receipt, then the allotment letter in your name."],
];

// ---------------------------------------------------------------- prices and the outlook
// The team's outlook (client offer, Nov 2026): a 1 Kanal plot asked about 3.8 crore in October 2026; DHA sells the same
// size in Margalla Enclave for 7.29 crore. Outlook: about 85% of that by July 2027 (6.2), level by the end of 2028 (7.3).
// That is the growth of an average plot; each block has its own rate and starts from its own price (the owner's decision).
export const TODAY_1K = 3.8, LISTINGS_1K = 22, ENCLAVE_1K = 7.29, OUT_2027 = 6.2 / TODAY_1K, OUT_2028 = 7.3 / TODAY_1K;
export const PRICED = ["A", "B", "C"]; // the blocks the home page shows prices for
export function outlook(b) {
  const x = BLOCKS[b]; if (!x || !x.price) return null;
  const mid = (x.price[0] + x.price[1]) / 2, base = x.outlookFrom || mid;
  return { today: x.price, mid, y27: base * OUT_2027, y28: base * OUT_2028, asOf: x.asOf || "Oct 2026" };
}
// DHA's own prices for 1 Kanal in DHA Margalla Enclave (crore)
export const ENCLAVE = [["2025-03-01", 4.41], ["2025-12-01", 5.6], ["2026-09-01", 7.29]];

// By road from the main gate, on OpenStreetMap roads (December 2026): the shortest way, rounded to whole kilometres. To the airport: the fastest way, over the main roads (44.5 km; the shortest way is 38 km, through the old town of Rawalpindi).
export const DISTANCES = [
  ["COMSATS University", "across the road"],
  ["National Institute of Health", "5 km"],
  ["Faizabad interchange", "10 km"],
  ["Serena Hotel, Red Zone", "10 km"],
  ["Blue Area, Centaurus", "16 km"],
  ["Islamabad Airport", "about 45 km"],
];

// The plot sizes of the scheme: [name, wide (ft), deep (ft), square yards]
// name, feet, square yards, its key in the plan (src/geo.js), and FGEHA's number of plots of this size in the scheme (together 4,781)
export const PLOT_SIZES = [["1 Kanal", 50, 90, 500, "1K", 3104], ["14 Marla", 40, 80, 356, "14M", 900], ["10 Marla", 32, 70, 249, "10M", 777]];

// Who does what (facts: FGEHA and DHA Islamabad announcements of September 2025). The numbers: which of the SOURCES show it
export const WHO = [
  ["FGEHA", "owns the scheme", "The Federal Government Employees Housing Authority. Its approved plan gives every plot its number.", [2]],
  ["DHA Islamabad", "develops it", "Roads, services and earthwork, under the agreement of September 2025.", [0, 1]],
  ["The seller", "sells you the plot", "The person whose name is on the allotment letter. At the transfer, FGEHA puts the plot in your name.", [3]],
  ["WH Ventures", "helps you buy", "We find the plot with you, check the papers and go with you to the transfer.", []],
];

// Where a visitor can check the facts: [what, from whom, link]. Only official pages.
export const SOURCES = [
  ["The agreement", "Government press release, 2025", "https://pid.gov.pk/site/press_detail/30471"],
  ["The progress", "FGEHA, October 2026", "https://www.fgeha.gov.pk/margalla-orchards-housing-schema-park-road-development-update/"],
  ["The layout plan", "FGEHA, PDF", "https://www.fgeha.gov.pk/wp-content/uploads/2022/09/LOP-PR.pdf"],
  ["The transfer", "FGEHA, papers and fees", "https://www.fgeha.gov.pk/procedure-for-transfer/"],
  ["The payment plan", "FGEHA, October 2026", "https://www.fgeha.gov.pk/margalla-orchards-housing-schema-park-road-development-update/"],
  ["Unpaid dues", "FGEHA's notice, 22 December 2026", "https://www.fgeha.gov.pk/notice-regarding-payment-of-outstanding-installments-and-dues-for-allottees-of-sectors-f-14-15-margalla-orchard/"],
  ["The real website", "FGEHA's warning about a false copy", "https://www.fgeha.gov.pk/public-notice-beware-of-fake-website-fgeha-org-is-a-replica-fake-website/"],
];
