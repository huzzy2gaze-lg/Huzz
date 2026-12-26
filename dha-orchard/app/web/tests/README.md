# Browser tests

Playwright flows. Run them from the folder `dha-orchard/app/web`.

First make a test build and start a server for it. The test build has a demo database in the browser (`?demo`), so no test touches the real data.

```bash
npx vite build --mode test --outDir /tmp/dist-t --emptyOutDir
npx vite preview --port 4173 --outDir /tmp/dist-t
```

| File | What it tests | Needs |
| --- | --- | --- |
| `flow-home.cjs` | The home page: every section on laptop and phone, the price blocks, the site film, the home film, keys, 13 sizes of screen from 360 to 2560 px (with a phone on its side and upright tablets: the headline stands in the sky, no word lies on a block), reduced motion, the names and the lines around the blocks without the live 3D, the booking form, a booking without a connection; `plan`: every way to a plot (link, form, letters, search), the plot in the middle with its card, Back also in the middle of the flight; `weak`: the Back button, a slow or missing plan, a plot without a number, a form sent before the script. `node tests/flow-home.cjs [desk\|phone\|sizes\|calm\|book\|weak] [port] [gl]` (`gl`: with the live 3D, slow without a graphics card) | the test build |
| `flow-plotmap.cjs` | The numbered plan: open it, open a block, tap a plot, search, go back. The green land lies sharp under the plots with no bare place, the switch "Land" / "Official plan" works, every picture of the land loads (it prints how many KB one visit needs) | the test build |
| `flow-sizes.cjs` | The three plot sizes: the rows with their maps, one tap to the land, all plots of this size in gold and no other plot, the choice in the plan, gold on the official plan too, nothing of the old size after a quick change, a double tap opens only the size, Back to the same row, only with the keyboard, and with less motion | the test build |
| `flow-late.cjs` | The plan data and the land come from the network in any order: the lines lie on the land, and a tap on a block finds this block |
| `flow-lite.cjs` | The living first screen without the live 3D: clouds, evening, night, the headline that makes room, the sun that goes down between two words with no letter over it, and the moon that never lies behind a word (on 14 sizes of screen), the first words on a small phone on its side, the button, a scroll, the plan, a turned phone, less motion and data saver (nothing moves), a slow network, a graphics card that stops, a computer without one | the test build |
| `flow-turn.cjs` | The phone or tablet is turned: the visitor stays at the same place, also with the plan open, after a link, and after a step back; a plot with its card stays in the free part of the window; the page is loaded again while the plan is open; a tap on a plot presses no button of its new card. A window that is nearly a square, with a scroll bar: the script and the styles choose the same layout. `land`: with the live 3D the way back after a turn is one flight, and the first screen never shows in between. `node tests/flow-turn.cjs [port] [land]` | the test build |
| `flow-pages.cjs` | The light pages (Blocks A, B, C, buying guide, privacy, "page not found") from 360 to 1920 px: pictures, links, plot counts from the plan, the drawings play once, the bar on phones, the form that knows the block, the picture that opens the plan, a link to a plot, a plan that does not load, less motion, no script | the test build |
| `flow-around.cjs` | "Look around from the air": the hand, the wheel, the keys, the block letters, the ways out, 14 sizes of screen; no network, and the network again; `leave`: from a plot on the plan to the booking form, and the 3D land is at its place again. `node tests/flow-around.cjs [home\|ways\|phone\|leave\|pages\|sizes] [port]` | the test build |
| `flow-net.cjs` | The live build on a bad network: a booking when a file is lost, a plan that comes late or not at all, links with marks after the address, Back to the same place, the ad that brought the visitor. The test answers every request itself, so no booking reaches the server. `node tests/flow-net.cjs [folder]` | a live build in its own folder: `npx vite build --outDir /tmp/dist-p --emptyOutDir` |
| `flow-public.cjs` | A visitor on the real build: links, share links, old links, no text of the sales system | a build with `--mode bare` on port 4176 |
| `flow7.cjs` | A booked call from the website arrives with the admin, is assigned and becomes a client | the test build |
| `flow.cjs` | Agents ask to pre-book, an admin approves, sale, privacy between agents, team page | the test build |
| `flow2.cjs` | Deal file, stage details, photo upload, calendar, privacy, phone width | the test build |
| `flow3.cjs` | Protected viewer (PDF and photo), download request and approval, screenshot key report, calendar | the test build |
| `land/poses.cjs` | At each camera stop the live 3D equals the picture from Blender: on a laptop, a phone and an upright tablet (`w`, `p`, `t`) | `npx vite --port 5199 --strictPort` |
| `land/fly.cjs` | The flight from the land to the numbered plan ends exactly on the plan | the same |
| `land/points.cjs` | A tap on the land finds the right plot and block | the same |
| `land/window.cjs` | The picture travels with its window: the same picture, only lower; names and taps go with it; two open windows each keep their own picture | the same |
| `land/life.cjs` | The 3D sleeps when nothing moves, resizes, ends without errors, and tells the page when the graphics card stops it | the same |
| `land/sharp.cjs` | At rest the live land has all dots of its pictures, in motion fewer | the same |
| `land/phone.cjs` | A phone rests when its visitor rests: at the main gate no picture loads again, the living light starts without a black frame, the first screen gets all its dots back after a scroll | the same |
| `land/light.cjs` | The living first screen: the clouds move, evening and night come after a while, the sun is a white glare high in the sky and a light with a gold edge at the hills, and goes down behind them in an orange sky, a red glow stays at its place and is gone at night, the hills get darker step by step and are dark against the sky at night, the moon comes up from behind them, the button for night and day, the light rests when the visitor scrolls on, nothing stays in memory | the same |
| `flow-art.cjs`, `flow5-art.cjs` | The old claude.ai test page. Not kept up to date since the new design of December 2026 | `npm run build:artifact`, then a static server on port 8766 |

A note about pictures from these tests: a browser without a graphics card cuts a 3D canvas when a solid layer covers a part of it. Phones and laptops do not do this.
