---
name: Margalla Teal Estate
description: The visual system of the WH Ventures website for plots in DHA Margalla Orchard, Islamabad.
colors:
  margalla-teal: "#0B3A40"
  abyss-teal: "#06252A"
  mist: "#EAF1EE"
  sage: "#A9C4C4"
  slate: "#41605F"
  orchard-gold: "#D2A746"
  gold-light: "#F0C96A"
  gold-ink: "#7A5F22"
  call-rose: "#B04761"
  call-rose-hover: "#C2546F"
  chart-enclave: "#00869C"
  chart-orchard: "#A06E08"
  white: "#FFFFFF"
typography:
  display:
    fontFamily: "Gloock, Georgia, serif"
    fontSize: "clamp(56px, 7.35vw, 136px)"
    fontWeight: 400
    lineHeight: 0.98
    letterSpacing: "-0.022em"
  headline:
    fontFamily: "Gloock, Georgia, serif"
    fontSize: "clamp(38px, 4.45vw, 68px)"
    fontWeight: 400
    lineHeight: 1.04
    letterSpacing: "-0.012em"
  title:
    fontFamily: "Gloock, Georgia, serif"
    fontSize: "clamp(25px, 2vw, 30px)"
    fontWeight: 400
    lineHeight: 1.2
  body:
    fontFamily: "Instrument Sans, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.55
  lead:
    fontFamily: "Instrument Sans, system-ui, sans-serif"
    fontSize: "clamp(18px, 1.4vw, 21px)"
    fontWeight: 400
    lineHeight: 1.5
  note:
    fontFamily: "Instrument Sans, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  team-ui:
    fontFamily: "Albert Sans, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
  team-data:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "13px"
    fontWeight: 500
rounded:
  tag: "5px"
  control: "8px"
  card: "12px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "20px"
  lg: "36px"
  xl: "64px"
  xxl: "132px"
components:
  button-primary:
    backgroundColor: "{colors.call-rose}"
    textColor: "{colors.white}"
    rounded: "{rounded.control}"
    padding: "0 24px"
    height: "50px"
  button-primary-hover:
    backgroundColor: "{colors.call-rose-hover}"
  button-line:
    backgroundColor: "transparent"
    textColor: "{colors.white}"
    rounded: "{rounded.control}"
    padding: "0 24px"
    height: "50px"
  button-gold:
    backgroundColor: "{colors.orchard-gold}"
    textColor: "{colors.abyss-teal}"
    rounded: "{rounded.control}"
  land-tag:
    backgroundColor: "{colors.abyss-teal}"
    textColor: "{colors.mist}"
    rounded: "{rounded.tag}"
    padding: "8px 11px 7px"
  form-card:
    backgroundColor: "{colors.white}"
    textColor: "{colors.abyss-teal}"
    rounded: "{rounded.card}"
    padding: "36px"
  input:
    backgroundColor: "{colors.white}"
    textColor: "{colors.abyss-teal}"
    rounded: "{rounded.control}"
    height: "54px"
---

# Design System: Margalla Teal Estate

## Overview

One idea: **you fly over the real land and land on your plot.** The page is a flight. It starts with the scheme in evening light under the Margalla Hills, goes down to the main gate, looks back at the city and Rawal Lake, rises over the whole scheme with its eight block letters, stops at Blocks A, B and C with their prices, and ends over the scheme at night, where the visitor leaves a phone number.

The page has only three kinds of ground:
1. **The land:** a picture of the real place, full screen. Dark text stands on the sky, light text stands on the land. No box around text.
2. **Paper:** plain mist with dark text. Facts, drawings, dates and answers stand here.
3. **The dark band:** plain Abyss Teal with light text. The price chart and the steps stand here, so the long part under the land is not one pale page.

The tone is exact and calm. Every number has a date and a source. The land and the drawings carry the page; there is no decoration.

**The colour standard lives in code.** `dha-orchard/app/web/src/brand/tokens.css` is the source of the Margalla Teal values. Where the styles are: `src/base.css` (both), `src/home.css` (public website only, every rule is inside a scope), `src/team.css` (sales system only, loaded after sign-in).

## Colors

### Primary
- **Abyss Teal** (#06252A): the text on light ground, the shade on the land, the panels on phones, the footer.
- **Margalla Teal** (#0B3A40): the brand colour for large quiet areas and the second kind of button in the form.

### Secondary
- **Mist** (#EAF1EE): the paper, and text on the land. **Sage** (#A9C4C4): small text on teal. **Slate** (#41605F): small text on mist.

### Tertiary
- **Orchard Gold** (#D2A746) and **Gold Light** (#F0C96A): figures, bars, the line of Park Road, the plot lines. **Gold Ink** (#7A5F22): gold text and focus rings on mist.
- **Call Rose** (#B04761, hover #C2546F): the call to act, and the one block or plot in focus.
- **Chart colours** (on Abyss Teal): Margalla Enclave #22A6BF, Margalla Orchard #C08F2C. They passed the colour-blind check together on this ground. Do not change one alone.

### Named Rules
**The One Rose Rule.** Rose means "act here" or "this is the one". On the card of a plot the rose button asks on WhatsApp if this plot is for sale, because that is the first question of a buyer; "Book a call" is the line button beside it. Only one rose button is on the screen at a time: when a section shows its own, the button in the header changes to a line button. Rose is never decoration and never text for reading.

**The White Plot Rule.** On the green land of the plan, plot numbers and names are white. Rose is only for the plot that is open.

**The Shade Rule.** Text on the land needs a shade, and the shade is eased (many stops), never a hard edge. It never covers the block in focus. On wide screens the shade beside the land belongs to the words: it goes with them and comes up from below with the price panel, so between two texts the land has the whole screen (`shadeTo` in `src/home.js`). On the first screen the headline stands in the sky, so the shade begins below the line of the hills (`--ry`) and never lies on a letter.

## Typography

Gloock for everything that is said loud (headings, prices, names of steps), Instrument Sans for everything that is read or used. Both are in the repository as small files. Each has a reserve font with the same measure, so nothing jumps when they arrive. The sales system keeps Albert Sans and JetBrains Mono.

### Hierarchy
- **Display** (Gloock, 56 to 136px, on phones up to 60px): the first screen only. The hills stand a little in front of the letters: they touch the feet, but the g and the p stay whole.
- **Headline** (Gloock, 38 to 68px): one for each section, balanced lines, with a full stop.
- Large Gloock gets a wider gap between the words (.05 to .08em). Without it "DHA Margalla" and "WH Ventures" read as one word.
- **Title** (Gloock, 21 to 30px): steps and dates.
- **Lead / Body / Note** (Instrument Sans, 18 to 21 / 17 / 15px). 15px is the smallest text on the page.

### Named Rules
**The No Kicker Rule.** No small label above a heading. The heading says enough.

**The One Line Rule.** A number and its unit, a block and its letter, a month and its year never break over two lines.

**The Plain English Rule.** Copy follows ASD-STE100: short sentences, simple words. Buttons name the action ("Book a call about Block B", "See its plots").

## Layout

- One margin for every section (`--m`, 20 to 88px, more on very wide screens). Left and right edges are the same everywhere.
- On the land, text stands in one column on the left (about 42% of the width) and the land stays free on the right. On a phone and on an upright tablet the land is in the upper part and the text comes on solid teal below it (`H.m.stack` in `src/home.js`); a tablet has room for two columns of text. The picture travels in with its window (`land.frame`, `frame()` in `src/home.js`): a visitor first sees the hills or the plan, never a strip of near ground. Two windows that are open at once each keep their own picture. A window opens close to its own camera place, so the land in it turns only a little. The plan picture of a phone looks to the west, exactly like the numbered plan: so the search flight goes only down there, without a turn.
- The window of a phone is low: its browser takes about 180 px, so an "844" phone often shows only 660. So the price card is short (the number on the left, what it means beside it, three slim bars, one button at one place; the price range always on one line, with air between the parts) and the whole block with its rose line and its name stands over it. Each picture moves up or down in its window until its subject is in the middle of the free part (`H.m.drop` in `src/home.js`). Names stay inside of the window: never under the menu, never cut by its edge.
- **The first screen of a phone shows the whole green scheme.** From top to bottom: menu, headline in two lines, hills, scheme, words. The words are short there (who we are, what 1 Kanal costs, one button, one small note), and they start below the scheme, also in a window of 390 x 664. The tall picture has its own camera for this: low, near and with a wide lens, so the scheme fills the width and stands right under the hills. In a low window the picture moves down until the hills are under the headline (`--want`, `--d0`, `--ry` in `src/home.css`). This is plain CSS, so it is right from the first moment; the live land reads the same number.
- There are two sets of pictures: wide (12 to 5) and tall (900 to 2068). The shape of the window chooses, not its width: below 19 to 20 it is the tall set. So `--ry`, the place of the hills behind the headline, also goes by the shape. The wide set also has larger files (`-x`, 3456 dots) for a mouse or a touchpad on a fine screen; the browser takes them only where it shows the difference, and phones never load them. A tablet cuts the tall pictures at the top and at the bottom; there each picture stands lower, so that its block is in the middle of the free part (`drop` in `src/home.js` and `src/land.js`). When the page rests, a phone draws the live land with exactly the dots of its picture (900 across, moved by whole dots), so the live land is as sharp as the still picture (`tests/land/sharp.cjs`).
- **Beside the words a block is always whole.** A laptop, a tablet on its side and a phone on its side have different shapes, so each wide picture moves to the left or to the right until its subject stands between the words and the edge of the window (`side` in `src/home.js` and `src/land.js`, `--side` in `src/home.css`). The live land, the lines, the names and a tap all use the same number.
- **A phone on its side** (up to 480px high) is not a small laptop. The words keep to the left half and are short: the first screen has two lines and two buttons, the price card has one column (tabs, price, three slim bars, buttons in one row). The right half belongs to the land. Nothing lies on the scheme.
- The thin line under a name on the land never goes through another name. If there is no room, the less important name stays away; the main gate, Park Road and the scheme stay as long as possible.
- One place on the land has another composition on wide screens: "Every plot has a number." There the land takes the full width, the words stand in the sky above it, and the plot search with the facts stands on one bar below it (`.numhead`, `.numbar`). So the long flight does not show the same column again and again. Its words come and go at their place; they never travel over the land. Between Park Road, this place and the prices the visitor never scrolls through a screen without words.
- On paper, two unequal columns (5 to 7); the side changes from section to section. No row of equal cards.
- Phones: the header has the logo and two links. A bar at the bottom has Call, WhatsApp and Book a call; it names the block on the screen, and one tap lands on the form with name, number and button in view.
- Screens of 1680px and more get larger text, not more empty space.

## Elevation & Depth

Depth is real: it is the 3D land. The interface has no shadows and no glass. Layers from back to front: sky and headline, hills, land, text, films, paper, header.

The land comes from Blender (`tools/blender/`): true heights, a satellite picture of November 2026, every building and road of the open map, the official FGEHA plan. Cameras and light stand in one file, `views.json`. The browser shows these pictures on live terrain, so the flight between two views has real depth. Without 3D the same pictures change softly. Where our land ends and the far hills begin lies soft evening haze that grows with the distance; there is never a hard band of fog.

## Shapes

- Controls 8px, cards 12px, names on the land 5px. Pills only for the small choices in the form.
- Thin lines (1 to 1.5px) separate rows. No boxes around text, no coloured side stripes.

## Components

### Buttons
- **Primary** (rose, white, 50px high, 56px on the first screen). It gets a little smaller when pressed (.975).
- **Line** (border in the colour of the text): the second action.
- **Gold:** only "Find" in the plot search.

### Names on the land
A teal tag on a thin line that stands on the exact place. On an upright screen the name of the main gate hangs under its point and the other names stand beside the road, so nothing lies on the yellow line of Park Road: on the home page, on the light pages, in every width. The yellow line has round corners. At its far end stands a gold arrow with a name, "To the Red Zone, 10 km", so the visitor sees where the road goes (`.tag.way` in `src/home.css`, `way` in `PLACES` in `src/home.js`, `.farend` on the light pages). The arrow comes when the line has arrived there. The way was measured on the open map: 10.4 km from the main gate. Small screens show a shorter name. Under 350 px of width, and on a phone on its side, the name of COMSATS stays away (the headline and the list have it), so the arrow and "Park Road" have room. This name has a fixed place, so it always chooses first; on a low window every other name takes the shortest line that is free. Names never cover each other and never lie on the menu: a name gets a longer line or moves a little to the side, and where there is no room for all, the farthest one goes away. Where all eight blocks are shown, thin mist lines show their borders, and two blocks share one line (`land.areas`, `net` in `land.json`); the one block in focus has a rose line. On wide screens the words stand on the left: every line on the land fades out before them (`land.words`).

### Prices
One panel, three tabs (Blocks A, B, C), of the same height for all three, so nothing jumps under the finger. The scroll, a click and the arrow keys change the block, and the camera flies to it. The figures are the average asking price of each block, and every place on the site calls them so; 4.25 crore is the average of the three, and the note says it. Today's price is a solid gold bar. The team's outlook is a striped bar, always with the word "outlook". The note under it says that it is not a promise. One line says when possession is planned, and only Block A has a date from FGEHA. The reason of our outlook is one sentence beside the chart. A second sentence says that it is the average of the whole scheme, and why the outlook for Blocks A, B and C is higher, so the words and the bars never seem to disagree. The long version stands in a closed row, "How we made our outlook", for the visitor who asks.

### Two lands, two prices
"4 km away" shows the whole comparison on one screen of a laptop: the headline, the land with both prices, and the chart. The land is one Blender picture of the real ground with both schemes (`tools/blender`, view `both`), a strip from edge to edge: Margalla Orchard in gold, Margalla Enclave in light teal, and a dotted line with the distance. A price tag for 1 Kanal stands beside each scheme, and a thin line goes from it to the land, so no word covers a scheme. The lines come from `tools/blender/both.py`: the Orchard from the plan, the Enclave from OpenStreetMap, both on the true ground. They draw themselves once. Under the strip stand the words on the left and the chart on the right, in the same two colours. On a phone the tag of the Orchard hangs over the lower edge of the picture. The distance is the straight line from middle to middle (3.9 km), and the note says so. After the chart comes one forecast in one sentence, then "Prices can also fall."

### Drawings
The price chart is drawn to scale in SVG, with its own version for phones, on the dark ground. On wide screens the chart stands under the picture of the land, on the same screen. A line under its title says which kind of price each scheme has: DHA's price in its ballots, and what sellers ask. It has one message, the difference: the filled line of the Enclave prices ends at today's price, a dotted line goes down to the price of the Orchard, and the difference stands there as the largest number of the page, in gold. Every price has its number at its point. The three plot sizes are one Blender picture from straight above, at one scale, like a photo from a drone (`tools/blender/home/sizes.py`): on each plot a pale example house with a flat roof and terraces, its drive, its lawn, a low wall with a gold line, and our own cars at their true size (`cars.py`), so a visitor feels the size without a number. The houses are drawn examples, and the text says so. The name and the feet stand as real text on a small teal plate at the back edge of each plot, like a sign that belongs to the plot. White words directly on the grass were not calm enough to read. The same facts are in a table. On phones and upright tablets the picture stands directly under its title.

### Dates and steps
On a laptop the dates stand as one vertical line beside a large photo of our own from the site, with a small 3D object for each date. On a phone the line comes first and the photos after it. The line is gold up to today. There stands a rose point with the word "Today", and after it the line is pale, so a plan never looks like a fact. The six steps from the first call to the allotment letter stand in the dark band, all in one row on a laptop, three in a row on a tablet, one under the other on a phone, each with its number and one 3D object. On a phone the six steps stand in two columns. On the home page each step has one short sentence. Below the row stands "Do not pay before we check the papers." with our five checks and what the token agreement must say, as two short lists whose ticks come one after the other. The guide has the long version (`STEPS_BRIEF` and `STEPS` in `src/content.js`, `timeline()` and `stepList()` in `src/home-view.js`). The checks have their own address (`#checks`): "How we check" on the first screen leads to them. Two links stand under them: "Is the letter real?" opens the first question of the page, "How do I know that the allotment letter is real?", and the other one opens "Who holds my token money?".

### Who does what
Four columns on Mist, one for each party: FGEHA owns the scheme, DHA Islamabad develops it, the seller sells you the plot, WH Ventures helps you buy. No picture stands here: the film before it has just shown the gate, and one thing never comes twice. The name is dark, the verb is quiet, and only our own name has the gold (`who()` in `src/home-view.js`). Each column has its own proof under it: the official papers under FGEHA and DHA, our five checks under the seller. So a visitor never has to look for the paper that belongs to a sentence. On a phone the four stand one under the other, each in three short lines.

### Contact
The last screen has the lit streets of the scheme at night. Left the numbers, large enough to tap, each with its own WhatsApp button, and the button for a video call; right the white form with name and number first. On laptops and tablets name and number stand side by side, so the form is short and the screen is full, without a large empty part. Nothing else. On a phone the numbers stand on calm teal under the picture, never on the lit streets.

### The ten small objects
Paper, a phone, a pen, a stamp, coins, a road, a key: made in Blender in the colours of the brand (`tools/blender/home/objects.py`), all with one light and one view, so they look like one family. Each object is one picture file with its parts side by side (`public/art/*.webp`), and `src/home-art.js` lays the parts on each other. So the parts can move: the pen signs, the lens finds the check marks, the stamp comes down, the letter rises out of its envelope. Each object moves once when it comes into view, about four seconds, one after the other in a row, and again when the visitor points at it. With reduced motion it stands finished. They are drawings, not real documents, and they carry no real name, number or seal.

### Our own photos and film
All photos and the film come from our own videos of the site (17 November 2026). They have one natural look: the grey of the road is neutral, the sky is blue and not green, the red earth is calm. The home page shows three of them right under the dates, as proof of the work (`work()`): the roller large, the new road and the street lamps beside it, with one line of words and one date for all three. The machine and the road fill the picture; the sky takes less than a third. One small correction in the CSS makes all of them equally warm. The buying guide starts with the main gate and shows the new road and the lamps. The film for phones is a tall cut of its own (4:5) in which the gate with its name, the digger, the roller and the road fill the picture; the picture stands above, the words below it, and both are on one screen.

### Lines around the blocks
The line around a block on the land is a calm, smoothed line (`tools/blender/rims.py`): every plot is inside it, and its area is 1 to 7% larger than the block. The exact shapes of the plots stay in the plan. The lines are the same with and without the live 3D: on the still pictures `src/home.js` (`rims()`) draws them over the picture, thin Mist lines between all eight blocks at "Every plot has a number", one rose line at the prices. Between two blocks there is one line, not two that lie side by side (`net()` in `rims.py`: every point belongs to the block in which it lies deepest). The camera shows the whole of Block A, B or C beside the price panel, or above it on a phone, so no line is cut.

### Close to the ground
Only the picture of the main gate comes close to the ground (one dot is 21 to 27 cm). There the land has small things (`tools/blender/near.py`, `--near` in `tools/blender/land_scene.py`): two carriageways of Park Road with one green strip, kerbs, lanes and lamp posts, equipment and solar panels on the roofs, walls, yards, parked cars, more kinds of trees, dry grass. Houses and roads stand where the open map has them; the small things are drawn. The open land of the scheme beside the gate is a meadow with fresh and dry grass in soft patches, short paths and wheel tracks: a flat beige area looks like an unfinished model. In all other pictures one dot is half a metre or more, so they do not get them. The lamp posts are thin and grey, with two arms (`thin()` in `tools/blender/land_scene.py`), in every view that comes near a road: the gate, Block C, the views all around and the numbered plan. Thick white posts look like a model railway. The name on the gate is white on a dark beam top, so it is readable from the air; its place and its form follow our photo of the real gate.

### The plots
Empty plots are land, not a football field. Each plot has its own natural tone: fresh grass, dry grass, or some open earth, with soft changes inside it, and no two neighbours are the same (`tools/blender/plan_paint.py`, `tools/blender/land_data.py`). The line between two plots is a narrow worn strip, a little lighter than the grass, never a white line. The green is deep and calm, never lime. The scheme still stands out, because the land around it is olive-brown. A new tone does not need a new render: `tools/blender/retone.py` gives the finished pictures the new ground.

### The town around the scheme
The land outside of the scheme is as real as the scheme. Its colours come from a satellite picture (Copernicus Sentinel), a little calmer than in nature: olive-brown earth, dry grass, dark woods, so the green scheme is the first thing that the eye finds. Houses and roads stand where the open map has them. Between them lie fields with young wheat and brown earth, hedges, paths and single trees, as around the real village; the roofs are darker than the ground and the walls. Fields, hedges, yards with walls, trees in the yards, upper floors, water tanks, solar panels, roof colours and small lanes are drawn (`--town` in `tools/blender/land_data.py`, `town()` in `tools/blender/land_scene.py`). In the part next to the scheme no house stands on bare earth: a lane goes from the nearest road to every house, the shortest free way between the walls. A way that many houses use is wider, as in a village that grew by itself. Trees stand beside the lanes, in the yards and on free ground, and cars are parked where the lane is wide enough. Large roofs have what real ones have: stair rooms, air units in rows, skylights, tanks, seams and stains. The trees have twelve forms, from tall and thin to flat and wide, and the street rows of the scheme have small gaps, so no row looks like a copy (`species()` in `tools/blender/land_scene.py`). Clouds put the land outside of the scheme into soft shade, but it never turns grey. From a distance of about 900 metres the towns are calmer than the scheme: pale roofs a little darker and warmer, black shadows a little lighter (`calm` in `tools/blender/views.json`, `calm()` and `towns()` in `tools/blender/finish.py`). This happens only where the houses stand close together. Without it a town looks like gravel, and the eye does not find the scheme first. In the pictures of the whole plan and of the flight to a plot (the lights `aft`, `frontp` and the ground from above) the grey roofs and shadows of the towns also get a warm tone of brick and sand, so nothing outside of the scheme is cold blue (the fourth part of `calm`). Woods keep their deep green, fields keep their light, and houses near the camera keep their full light. `tools/blender/pictures.sh` renders and finishes all pictures of the land, with the camera and the light of each one.

### The living first screen (signature)
Six pictures of the same view (sun, cloud shade, low sun, dusk, lamps, first sun) lie on the live land and mix dot by dot (`src/land-life.js`, `src/land-shaders.js`). Cloud shade moves over the land all the time. In the shade the land keeps its own colours and its small shadows, with a little more than half of the light, as under a real cloud: a shade that is only blue and pale looks like smoke (`living()` in `src/land-shaders.js`). Far away the haze takes it. After 14 seconds the sun comes into the picture at the top left, and the headline makes room for it: in four seconds it goes up to its place under the menu and gets smaller, only as much as it must (never under 78%). So the whole sun stands free between the words and the hills, with nearly two suns of sky for it. Behind the words it is only a white glare without an edge; its disc comes when it stands free under them. It is a light, not a flat circle: white in its middle, then yellow, then orange at a soft edge, and its lower side is always redder (`disc()` in `src/land-shaders.js`). It touches the ridge at 19.7 seconds and is gone at 23.3, always in a gap between two words, and no letter covers it. The sky over the hills is gold, then orange, then red near the sun, with rose and mauve far from it (`band()` and `sunset()` in `src/land-shaders.js`); the clouds and the haze take the same colours. When the sun is gone the red draws together at its place and stays there as an ember until the moon comes: low, wide and a dull orange red, never pink (`ember()`). The clouds lose their light and turn grey. The night comes down from above, so the sky behind the words is dark first and the last light stays on the hills. The warm colour belongs to the air, not to the land: the hills and the plain under the ember are grey with a little of it, never salmon red. While the sun touches the hills, their shade runs over the plain towards the visitor (`inSun()`), and the side of the hills that one sees gets darker step by step, with a warm glow under the sun and mist at their foot (`against()`, `flare()`). In front of the far hills this mist is one flat layer that ends at the same height for the eye (`foot` in `living()`); with the height of the ground every fold gets its own dark top, and the plain looks like water with waves. At 30 seconds the moon comes up behind the hills, to the right of the headline: first a weak light, then the disc, large and warm, then pale and higher, with the real dark seas on its face, and its silver light comes slowly over the land, more on the side where the moon stands, and into the haze under it. Then the hills are dark, and a last weak light stands in the sky behind them, so one sees their edge all night. The moon never lies behind a word: it goes up beside the last one, and it stays inside the right margin of the page. The headline stays up at night and comes back to the hills in the morning (60 to 64 s). On a computer the live land draws the headline and moves it itself; on a touch screen and in the light version the element of the page moves (`stepAside()` in `src/home.js`). One file knows the way of the sun, of the moon and of the headline (`src/land-sky.js`); the page tells it where the words stand in the day (`freeSky()` in `src/home.js`), so each screen has its own places. The edge of the hills comes from the pictures (`tools/land/skyline.py`: run it again after new pictures of the first screen, and `tools/land/lite.cjs` too). The place of the sun and of the moon is an illustration: this view looks to the north-north-east, and the real sun goes down more to the left, outside of the picture. The first lamps come on while that light is still there (24 s), and they stay on until the morning sky is bright, so the land is never dark without them: the lamps have their own clock (`uLit`), apart from the darkness. They come on as real ones do: the main boulevard first, from the gate to its end, then the streets on both sides of it, from the boulevard to the outer edge, and the first windows of the town at the same time. After the sun no wall stands in sunlight any more, and the land gives up its own colours and small shadows step by step (`own`). While it goes (21 to 25 s) and before it comes over the plain in the morning (56 to 61 s), the land keeps a very small part of the low light with its long soft shadows: a real dusk is never a brown veil (`uSoft`). The seconds in which the sun stands over the hills and goes down are the strongest picture of the evening. The light never comes in separate islands, and it begins soft: at dusk a street has a third of its light, and the full light comes with the dark. A weak lamp is cream, not orange. Behind the scheme the lamps are smaller, each has its own strength, some are white and one in eight is out, so a far road never looks like beads on a string. A weaker lamp leaves the soft light of its place, never a blue hole. In the morning all small streets go out together, and the boulevard goes out last. At night the streets of the scheme and the main roads shine, the moon stands high over the hills, and a few faint stars stand in the sky, none of them beside the moon. The sky is smooth at every hour, without bars or lines (`heaven()` and `stars()` in `src/land-shaders.js`). The town around them is quieter: only one window in eight has light, each with its own strength and its own warm colour (`windows` in `tools/blender/views.json`), so the scheme is always the brightest place. No house wall beside a street lamp is brighter than the lit streets (`wall` in `tools/blender/finish.py`). Small cars drive on Park Road, on the main boulevard and on the two large roads beside the scheme, on the left side as in Pakistan (`src/land-cars.js`; the lines come from the open map and from our plan, `tools/blender/drive.py`). By day a car is a short soft stroke of its colour along the road, never a hard dot. When the first lamps come on it has white lights in front and red ones behind. They take the light of the place where they are: bright in the sun, grey in the shade of a cloud, warm in the evening sun, like the parked cars in the pictures (`SUNAT` in `src/land-shaders.js`). The still first picture has no driving cars, because a car that stands there jumps when the live land comes. The cars are as small and as slow as real cars seen from the air: they make the land live, but they never call for the eye. It is one movement without a stop. The morning is not the evening backwards: the light comes back from the plain in the east, on the other side of the picture, with long shadows to the west, and the moon gets pale and goes. The picture of the first sun loads only when the evening begins, so it costs a short visit nothing. At 66 seconds it is day again. A small round button with a sun or a moon asks for the night at once. Then the day before the evening goes by in one second, and the sundown and the moonrise get the time: the whole way takes about nine seconds, the way back to the day 4.6 (`journey()` in `src/land-sky.js`). It stands alone in the lower right corner, away from the buttons that lead to a call. The words and buttons of the first screen have a soft shade that is as wide as they are, so they stay easy to read over the lit streets. By day this shade is the dark green of the page, at night it is the dark blue of the sky, also in the bar of the phone. The night that the visitor asked for stays, and the cars drive on in it. The picture lives only while the first screen is in view and somebody is there: it rests when the visitor scrolls on, types, or does nothing for three minutes. A visitor who opens the plan in the evening or at night comes back to the same light, not to a new day. A device without the live 3D land (an old phone, a slow graphics card, a computer without one) gets a light version of the same day (`src/land-lite.js`): five finished pictures from the same camera (the last sun, the red sky, the first lamps, the night, the first sun) come and go at the same moments, the sun and the moon are two small elements of the page behind the edge of the hills, at the same places as in the live land, and the shade of the clouds is one small picture on a flat plane that the browser itself moves in perspective, so it also runs smoothly on a weak phone (`tools/land/lite.cjs`, `tools/land/lite.py`). On a slow network the same cloud shade moves over the still picture until the live land is there, so the first screen is never dead for long. Only a visitor with reduced motion or with a data saver sees the still picture. This still picture is the first moment of the living one, taken only when the living picture is there completely (`tools/land/first.cjs`); a test compares the two. The headline stands on the hills in every size of screen: on a phone it always takes two lines; on almost square windows and on a phone on its side it takes one line. At night the headline and the header turn to Mist: once, in 0.2 seconds, at the moment when dark and pale words are equally easy to read on that sky (25.5 s in the evening, 55.4 s in the morning; measured, not guessed). The light passes this half-bright sky quickly both times, so no word is hard to read for long. The scheme is a little stronger in colour than the land around it (`tools/blender/accent.py`), in every light, so the eye finds it first.

### Look around from the air (signature)
A visitor can stand 120 metres above Block A, B or C and look to all sides: the plots, Park Road, the Margalla Hills, Rawal Lake (`src/around.js`, the pictures `round-` from `tools/blender/pictures.sh`, made with the same land and the same evening sun). From so near the eye needs things of a known size. So these pictures have dark asphalt with smooth edges, wheel tracks, kerbs and lane marks, cars, motorbikes and people on the roads and paths, weeds and bare earth on the plots, and trees with a real, full crown in rows along the streets. The ground near the eye has real grass: some 400,000 small tufts, green and dry, thinner on the open earth (`tools/blender/life.py`, the word `air` in `tools/blender/plan_paint.py`). They are drawn, as the houses are. The first look goes over the own block to the Margalla Hills, not over its edge to the next one (`START`), and the block lies in the sun at that moment (`SUN`). The button stands on the land and not in the price card: "Look around from the air" beside the prices on laptops and tablets, "Look around" in the card on phones, and on the first screen of the block pages (on laptops beside the words, on phones on the picture under the border, never on the line). Nothing loads before the visitor wants it: first a small picture, then the sharp parts, the part in front of the visitor first. The view turns slowly until the first touch. Then the hand leads: drag, wheel, two fingers, keys. Only the outline of this block is drawn, in rose. It is a strip of three metres on the ground itself, drawn by the shader from a map of the distance to the border, so it lies on the land like paint and never swings over the picture. Far away it gets thin, but never thinner than 2.6 dots, and it ends softly after about one kilometre. The own block stands in the light and the land around it is a little darker, never colder. The sky has fine white cirrus, bent by the wind (`sky()` in `tools/blender/finish.py`). On a tall phone the view is narrow, so the first look starts 8 degrees more to the left and the name of the block stays in the picture for a long time. The name of the block stands on it, in rose like the button; the names of the other two are buttons. A small plan shows the place and the direction, and it lies like the numbered plan. The words at the top say that it is a picture of the finished plan and that the site work is in progress. The title, the way back and the small words stand on one solid teal panel at the top left, so the sky stays free of shades. The way out is always there: Back, Escape, the back button of the browser. `/block-a#around` opens it at once. A browser without 3D has no button.

### The numbered plan (signature)
The land from straight above, made in Blender from the official FGEHA plan, with every plot and its number (`src/plan.js`, `tools/blender/plan_land.py`). The camera goes down to it, and the plan appears at the same place and scale, so the flight ends on the same green land that it started from. Outside of the scheme the land is a little darker. Numbers and names are white; the chosen plot is rose. The chosen block keeps one rose outline of the same strength all the way from the 3D land into the plan (`rope()` in `src/plan.js`), the light of the plan comes in the first quarter of the flight, together with the first turn, so the land never changes its colour late, and the other blocks stay darker (`src/rims.js`, `src/block-rims.json`). The words fade, and a point with the plot number shows where the plot is and stays until the red plot is there. The way to a plot is one flight of 2.2 s in two parts, without a stop (`visit` in `src/land-path.js`). In the first part the camera turns, tilts down and comes over the whole block; there it is slow for a moment, so the visitor sees where in the block the plot lies. In the second part it only goes straight down to the plot. The block stays complete on the screen in all of the first part, on phones too, and there the plot stays in the middle part of the width (30 to 70%), so its marker does not run from one edge to the other. A tap on a block shows the block: on an upright screen (phones, tablets) all of it, with its border and its name in rose, as large as it can be without a part of the border under a button; the letter of another block that would lie under a button moves a little on its own block (`seat()`), or stays away; the next tap on it goes down to the plot numbers of that place. On a wide screen the numbers can be read at once, so the tap goes straight there. The whole plan opens in one movement of 1.5 s. On the way the evening light of the 3D land becomes the light of the plan (measured: the same land in both pictures), so nobody sees the change from one to the other. A flight that starts at night brings the day on the way: the lamps go out and the land gets light in the first quarter of a second, and there is never a black screen between them. When the camera starts to turn, the edge of the still picture gets wide and soft, so no straight line shows between the sharp picture and the ground (`go` in `find()`, `src/land-shaders.js`). The sharp land of the plan takes over while the camera is slow over the block; the shade around the block comes with it. The card comes when the plot stands in the middle of the free part of the screen; it has two buttons ("Book a call", "WhatsApp", both know the plot) and a small sign to send the plot to somebody. The view never jumps, and no part of the screen is ever empty: one small picture of all the land is always there, sharp tiles lie over it. "Back" is the same way up, also from the middle of the flight; the words come back when the land is nearly still. Back to the first screen at night takes a little longer (1.6 s): the evening falls during the second half of the way, and the lamps come on under the camera. Numbers show only where they are large enough to read; far out, letters in dots name the blocks. A switch shows FGEHA's official drawing of the same place ("Land", "Official plan"). The land is an illustration: grass, trees, kerbs and road lines are drawn; plots and streets stand where the plan has them.

**The plots of one size.** A buyer asks first "Where are the 10 Marla plots?". The section "Three plot sizes." answers it with three rows. Each row has a small map of the scheme with its plots in gold (`tools/plan/size-pics.py`, from the official plan), the feet, FGEHA's number of plots of this size, and the main blocks. When a row comes into view, the light runs over its map from the main gate. The large picture beside the rows shows the three sizes at one scale; a tap on one of its plots does the same as its row. A tap opens the land: it goes dark, and all plots of this size light up in the same way, from the main gate outwards in about one second (`light` in `src/plan.js`). The same choice stands in the plan as "All sizes / 1 Kanal / 14 Marla / 10 Marla": on wide screens under "Land / Official plan", so the main gate stays free, on phones at the thumb above the block letters. From far the gold is full, and its edges are the finer the smaller the plan is (a thick edge on a small plot makes the gold brown); near the plots it is a glass, so the numbers stay easy to read. The letters of the blocks with nearly no plot of this size are pale, and the search bar goes to a block that has them. The foot of the plan always answers three questions in two short lines: what do I see ("14 Marla: 40 × 80 ft, 900 plots", or for Blocks A, B and C the asking price of 1 Kanal with its month), what does a tap do now ("Tap the gold to go closer."), and how do I ask ("Ask the price", "Ask about Block A": WhatsApp with the question already written). When a card is open, the foot is quiet, because the card has its own buttons (`helpLine()` in `src/site.js`). "+" keeps the gold plots in the window. It does not leave the chosen block, a plot that was found, or a place without gold. The plot in focus stays rose, on top. Gold means "this size" only while a size is chosen. On "Official plan" the ground is light, so the light works the other way round: the drawing gets pale like paper, and the plots of this size are full gold with a dark gold edge, near and far. When the block in the window has nearly no plot of this size, the whole plan comes back. On low windows no button lies on the whole plan. With less motion, all plots are gold at once.

When the plan opens from the lower half of the page, where no live land is in the window, the page stays behind it, and the plan comes in over the page. The first screen never shows in between.

**The plot stands beside its card, never under it.** The card of a plot lies at the lower edge of a phone and at the lower left of a wide window. The plot comes to the middle of the part that the card leaves free (`plotView` in `src/plan.js`): above the card, or beside it when the window is low. On a phone on its side the card is small. When a tapped plot lies under the card or under a button, the plan moves; if not, it stays still. The second tap of a double tap does nothing when the plan opens or closes (`oneTap` in `src/core.js`), because another layer lies at this place by then. A tap on the plan does one thing: the plot opens its card, and the click of the same tap never presses a button of this new card (`tapDone`).

**The page keeps its place.** A phone that is turned has other heights, so a place on the page is "this part, and so far in it", never a number of pixels (`marks` and `placeOf` in `src/home.js`). It holds when the phone is turned while the plan or the view from the air is open, for a step back, and for a new load of the page: the visitor comes back to the button that was tapped. While the plan is open the land gets its pictures for the turned phone, so "Back" is always one flight, never a cut (`turned` in `src/home.js`). A window that is nearly a square gets the wide or the upright layout from one rule, the same for the styles and for the script (`max-aspect-ratio: 19/20`).

**The page keeps its width.** On a Windows PC the scroll bar takes 15 px of the window, and it goes away while the plan is open. Then the page keeps this space free at the right side (`--bar` in `src/site.js`), so no word and no picture moves. The land and the strip of hills are always as wide as the whole window, also under the scroll bar (`100vw`); so the 3D land never changes its size. A frame shows which button has the focus only after a key, not after a tap (`byhand`).

### The light pages
Blocks A, B and C, the buying guide and the privacy page are plain files (`tools/static-pages.js`): the same colours, letters, steps, dates and drawings as the home page (the parts "pages-" of `src/home.css`), and only one small script (`tools/pages/page.js`). A block page starts with the land, the rose line around the block and its name on it. The first screen always has the name, the price and the button; on phones the price comes before the text. Under the asking price one line names the extra costs and leads to the guide. Then the plots by size next to the block from straight above (this picture is the one link to the plan; only the blocks and the main road next to it have names) with one sentence about who owns and who develops the scheme, the road distances, the other two blocks as two large pictures with their middle price (`tools/blender/cards.py`), and the six steps as a short row that leads to the guide. The large facts at the top belong to this block only: a date or a price of another block is never shown as its own. The guide starts with our own photo of the main gate. Its headings stay on the left while the text moves. Every "Book a call" on a block page opens the form with this block already in it (`#book-a`), and the WhatsApp message names the block.
Every page of a block shows where the block is: the land with Rawal Lake, Park Road in gold down to the main gate, and the own block with its rose border. Beside it (on phones below it) stand the distances. Lines and names come from the camera of the picture (`tools/block-outlines.mjs`), never drawn by hand. Every light page ends with the scheme at night behind "Talk to our team".

### A link to the plan
`#plan-b` or `#plan-b-310`, for example from WhatsApp: a picture of the block from straight above fills the screen at once, with the name of the block or the plot (`tools/plan/block-pics.cjs`, `#pre` in `index.html`). The live plan starts at exactly the same place and moves to the plots or to the one plot. On a block page the visitor taps the same picture, and it grows to the full screen first. A slow connection shows the picture until the sharp land is there, never an empty screen.

The picture that WhatsApp, Facebook and X show for a link is the first thing that many buyers see. `tools/og-image.cjs` makes it: the home page and the guide show the first screen with the whole title above the hills; each block page shows its own block with the rose line, its name and its plot sizes. No price stands in these pictures, because a price gets old and the picture stays in the chat. Run it again when the land pictures change. Each file stays under 300 KB.

### Who we are
The footer of every page says it in one line: "WH Ventures (Private) Limited is a private property company. We are not DHA or FGEHA."

### The form
Name and phone number first, then the button. All other questions are optional and closed. An error stands under its own field.

## Motion

- The scroll moves the camera; the camera follows softly. Nothing else moves because the page scrolls, except the film that opens from the gate and the picture of the plot that changes into a home. There a gold line first shows the real size of the plot, 50 by 90 feet, on the land; then the camera goes back a little and the house stands on the same ground (`plotLine()`, `wipeTick()`). The shade behind these words fills only their corner, so the plot stays bright.
- Text does not fade in section by section. The headline rises once behind the hills.
- The light of the first screen moves by itself (see "The living first screen"). It is slow: a cloud crosses the land in about 20 seconds, the evening takes about 17. Text and buttons never move with it.
- Short changes 120 to 340 ms, ease-out. Long moves (camera, film) follow the scroll or take at most 2.2 s. A search flight in which the land must turn a quarter turn or more (phones, the first picture) takes up to 22% longer, so the eye can follow the turn. The visitor's own scroll or key press always stops an automatic move.
- From page to page the screen fades in 0.3 s. The picture of a block grows to the plan in 0.55 s. Browsers without this feature change the page at once.
- Reduced motion: no flight, no moving light, no film that starts by itself, all text visible.
- Film: 1080p on wide screens, a tall cut (4:5) on phones, only with a pause button, never when the visitor saves data.

## Do's and Don'ts

### Do:
- Do put a date and a source next to every price, and "outlook" next to every future figure.
- Do write "3D picture of the finished plan" where the land is shown, and "Illustration" at the home.
- Do change pictures and cameras together: `views.json`, `public/land/land.json` and the pictures belong to one version.
- Do keep the plan, its blocks and plot numbers exactly as FGEHA drew them, block order A to H.
- Do test every change at 320, 360, 390 (844 and 664 high), 768, 820, 1024, 1440 and 1920px, on a tablet upright and on its side (1024x768, 1180x820, 1366x1024), on a phone on its side (780x360, 844x390, 932x430), with reduced motion and without WebGL (`tests/flow-home.cjs`). The test also measures how much of the headline is behind the hills, that the g and the p are whole, and that the words on a phone leave the green scheme free.

### Don't:
- Don't list WH Ventures' own plots or plot numbers on the site (owner's decision, December 2026).
- Don't put text in boxes on the land, and don't put blur or glass over it.
- Don't add a second rose button to a screen.
- Don't use text smaller than 15px on the public website.
- Don't add reviews, ratings, awards or "guaranteed returns".
