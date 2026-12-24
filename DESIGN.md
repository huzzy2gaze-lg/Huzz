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

One idea: **you fly over the real land and land on your plot.** The page is a flight. It starts with the scheme in evening light under the Margalla Hills, goes down to the main gate, looks back at the city and Rawal Lake, stops at Blocks A, B and C with their prices, and ends over the scheme at night, where the visitor leaves a phone number.

The page has only two kinds of ground:
1. **The land:** a picture of the real place, full screen. Dark text stands on the sky, light text stands on the land. No box around text.
2. **Paper:** plain mist with dark text. Facts, drawings, dates, steps and answers stand here.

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
- **Chart colours:** Margalla Enclave #00869C, Margalla Orchard #A06E08. They passed the colour-blind check together. Do not change one alone.

### Named Rules
**The One Rose Rule.** Rose means "act here" or "this is the one". Only one rose button is on the screen at a time: when a section shows its own, the button in the header changes to a line button. Rose is never decoration and never text for reading.

**The Shade Rule.** Text on the land needs a shade, and the shade is eased (many stops), never a hard edge. It never covers the block in focus.

## Typography

Gloock for everything that is said loud (headings, prices, names of steps), Instrument Sans for everything that is read or used. Both are in the repository as small files. Each has a reserve font with the same measure, so nothing jumps when they arrive. The sales system keeps Albert Sans and JetBrains Mono.

### Hierarchy
- **Display** (Gloock, 56 to 136px, on phones up to 60px): the first screen only. The hills stand a little in front of the letters.
- **Headline** (Gloock, 38 to 68px): one for each section, balanced lines, with a full stop.
- **Title** (Gloock, 25 to 30px): steps and dates.
- **Lead / Body / Note** (Instrument Sans, 18 to 21 / 17 / 15px). 15px is the smallest text on the page.

### Named Rules
**The No Kicker Rule.** No small label above a heading. The heading says enough.

**The One Line Rule.** A number and its unit, a block and its letter, a month and its year never break over two lines.

**The Plain English Rule.** Copy follows ASD-STE100: short sentences, simple words. Buttons name the action ("Book a call about Block B", "See its plots").

## Layout

- One margin for every section (`--m`, 20 to 88px, more on very wide screens). Left and right edges are the same everywhere.
- On the land, text stands in one column on the left (about 42% of the width) and the land stays free on the right. On a phone the land is in the upper part and the text comes in a teal panel below it.
- On paper, two unequal columns (5 to 7); the side changes from section to section. No row of equal cards.
- Phones: the header has the logo and two links. A bar at the bottom has Call, WhatsApp and Book a call; it names the block on the screen, and one tap lands on the form with name, number and button in view.
- Screens of 1680px and more get larger text, not more empty space.

## Elevation & Depth

Depth is real: it is the 3D land. The interface has no shadows and no glass. Layers from back to front: sky and headline, hills, land, text, films, paper, header.

The land comes from Blender (`tools/blender/`): true heights, a satellite picture of November 2026, every building and road of the open map, the official FGEHA plan. Cameras and light stand in one file, `views.json`. The browser shows these pictures on live terrain, so the flight between two views has real depth. Without 3D the same pictures change softly.

## Shapes

- Controls 8px, cards 12px, names on the land 5px. Pills only for the small choices in the form.
- Thin lines (1 to 1.5px) separate rows. No boxes around text, no coloured side stripes.

## Components

### Buttons
- **Primary** (rose, white, 50px high, 56px on the first screen). It gets a little smaller when pressed (.975).
- **Line** (border in the colour of the text): the second action.
- **Gold:** only "Find" in the plot search.

### Names on the land
A teal tag on a thin line that stands on the exact place. Names never cover each other: the less important one goes away.

### Prices
One panel, three tabs (Blocks A, B, C). The scroll, a click and the arrow keys change the block, and the camera flies to it. Today's price is a solid gold bar. The team's outlook is a striped bar, always with the word "outlook". The note under it says that it is not a promise.

### Drawings
The three plot sizes and the price chart are drawn to scale in SVG, with their own version for phones. The same facts are in text or a table.

### The numbered plan (signature)
The official FGEHA plan with every plot number. The camera goes down to it, and the plan appears at the same place and scale. The surround is light, the plan is at full strength. The chosen plot is rose with a white number. It opens in one movement: the words fade, a point with the plot number shows where the plot is, the camera flies straight to it, and the plan comes in while it lies on the land at its true place. The card comes when the plot stands in the middle of the free part of the screen. The view never jumps, and no part of the screen is ever empty. "Back" is the same way up, also from the middle of the flight. Numbers show only where they are large enough to read; far out, letters in dots name the blocks.

### The form
Name and phone number first, then the button. All other questions are optional and closed. An error stands under its own field.

## Motion

- The scroll moves the camera; the camera follows softly. Nothing else moves because the page scrolls, except the film that opens from the gate and the picture of the plot that changes into a home.
- Text does not fade in section by section. The headline rises once behind the hills.
- Short changes 120 to 340 ms, ease-out. Long moves (camera, film) follow the scroll or take at most 1.5 s. The visitor's own scroll or key press always stops an automatic move.
- Reduced motion: no flight, no film that starts by itself, all text visible.
- Film: 1080p on wide screens, a square cut on phones, only with a pause button, never when the visitor saves data.

## Do's and Don'ts

### Do:
- Do put a date and a source next to every price, and "outlook" next to every future figure.
- Do write "3D picture of the finished plan" where the land is shown, and "Illustration" at the home.
- Do change pictures and cameras together: `views.json`, `public/land/land.json` and the pictures belong to one version.
- Do keep the plan, its blocks and plot numbers exactly as FGEHA drew them, block order A to H.
- Do test every change at 390px, 360px, 768px, 1440px and 1920px, with reduced motion and without WebGL (`tests/flow-home.cjs`).

### Don't:
- Don't list WH Ventures' own plots or plot numbers on the site (owner's decision, December 2026).
- Don't put text in boxes on the land, and don't put blur or glass over it.
- Don't add a second rose button to a screen.
- Don't use text smaller than 15px on the public website.
- Don't add reviews, ratings, awards or "guaranteed returns".
