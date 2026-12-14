# Dockworkers Branch website redesign — status

Last updated: 2026-08-12

## Why this exists

The live site (`../index.html` + subfolders) is a plain HTML/jQuery/Bootstrap-4
build where the homepage embeds most sections via `<iframe>` into separate
"Nicepage"-generated microsites (`aboutus/`, `gallery/`, `staff/`, `contact/`,
`districts/`, `news/`, `footer/`). Each iframe duplicates ~1.1MB of
`nicepage.css` + 159KB `nicepage.js` + its own jQuery copy (~9MB total,
near-identical). Images are ~12MB, mostly unoptimized JPEGs. Because each
iframe resizes independently after its own assets load, the page visibly
jumps/overlaps while loading, especially on slow connections.

Goal: rebuild lighter, remove Bootstrap/jQuery/Nicepage, use Tailwind CSS,
keep the same brand identity and (closely) the same visual design as the
live site, eliminate layout jank, and end up with a codebase that's easier
to maintain. Built in this sibling `redesign/` folder so the live site stays
untouched until it's approved and swapped in — **that swap has not
happened yet.**

## Current state

**Scope so far: homepage only.** `redesign/index.html` is a complete,
working rebuild of the homepage — no iframes, no jQuery/Bootstrap, no
Nicepage. Every section has been rebuilt in real HTML and then deliberately
re-aligned to visually match the live site section-by-section (colors,
fonts, layout patterns, carousel behavior), rather than being a from-scratch
reinterpretation. "Match the old site, but better organized" was the
explicit brief for the second pass.

Verified in-browser (desktop, tablet-boundary, and mobile widths) with no
console errors. Live site confirmed untouched via `git status` after every
round of changes (only `redesign/` — plus local `.claude/` tooling config —
shows as changed/untracked).

### Stack
- **Tailwind CSS v4**, CLI build (not CDN), CSS-first `@theme` config in
  `input.css` — no `tailwind.config.js`. Build: `npm run build` (minified,
  ~24KB output vs. ~9MB duplicated Nicepage CSS on the old site).
- **Vanilla JS**, three small modules: `js/nav.js` (mobile menu, executives
  dropdown, hero badge rotation, mobile search toggle), `js/carousel.js`
  (shared dependency-free scroll-snap carousel — supports prev/next,
  thumbnails, indicator dots, and optional autoplay), `js/videos.js`
  (YouTube lazy click-to-play carousel, ported from the earlier
  live-site Videos feature).
- **Images**: `scripts/optimize-images.mjs` (sharp) resizes/recompresses
  every image the homepage actually uses into `assets/images/`. Re-run with
  `npm run optimize-images` whenever a new source image is referenced.
- **Fonts**: Montserrat (both headings and body) — this is what the *live
  site's own CSS* specifies but never successfully loads (a pre-existing
  bug — no Google Fonts `<link>` for it). Redesign actually loads it
  properly, which both fixes that bug and matches the old site's intended
  look.

### Section-by-section notes (what changed vs. the first draft, to match the live site)
- **Utility bar**: logo → centered search → Complaints/Districts/Direction
  links, in that order (matches live site).
- **Primary nav**: flat solid `#026bb7` bar, full-width justified links,
  sits between the utility bar and the hero (not overlaid on the hero video
  like the first draft had it). Kept `position: sticky` as a deliberate
  improvement over the live site (which doesn't stick).
- **Hero**: left-aligned, large bold heading (was centered/small in the
  first draft). Badge image bottom-right sized with `11vw` (was fixed
  80–112px, too small).
- **Presidents**: circular photos directly on the section background (no
  card/shadow wrapper), name/title centered below, prev/next arrows below
  the row. Autoplay every 5s (matches Bootstrap `data-ride="carousel"` on
  the live site), pauses on hover/touch.
- **News & Events**: full-bleed blue band behind the cards, now an actual
  carousel with prev/next arrows (was a static 4-col grid with no controls
  in the first draft — the live site's News section, embedded from
  `news/index.html`, is a horizontally-scrollable widget with nav arrows).
- **Executives**: rectangular photos, name/title left-aligned in a
  `bg-gray-100` strip below (not centered/circular). Grid capped at 4
  columns max.
- **Staff**: rebuilt as a full-bleed blue-band autoplay carousel with dot
  indicators and name/title revealed on hover — matches the live site's
  Nicepage carousel widget (`staff/index.html`). The first draft had this
  as a static grid, which was wrong.
- **About Us**: two overlapping photos on the left (offset, white border)
  + a `bg-gray-100` panel on the right with Who We Are / Our Mission / Our
  Vision stacked — matches `aboutus/index.html`. The first draft used three
  generic equal white cards, which looked nothing like the source.
- **Districts**: full-width blue band, sticky photo on the left, white-text
  accordion on the right (no white card wrapper) — matches
  `districts/index.html`'s look. All 16 districts shown (live site
  paginates behind a "View More"; redesign shows the full list, a
  deliberate usability improvement).
- **Gallery / Videos**: main viewer + horizontal thumbnail strip with
  title overlay, arrows overlaid on the image — already matched closely
  from the first draft, minimal changes needed.
- **Contact**: outlined pill submit button (was filled solid).
- **Footer**: real Instagram/Twitter/Facebook/phone SVG icons (was
  text-abbreviation circles), red "Contact Us" pill (was white).
- **Direction map**: widened to `max-w-7xl` (was `max-w-5xl`).

### A real bug found and fixed along the way
Editing `js/carousel.js` didn't take effect in the browser even after a
hard navigate — Chrome was serving a stale cached copy of the *script
file* specifically (the HTML's own cache-busting query param doesn't
affect subresources). Fixed by adding `?v=2` to the three `<script src>`
tags. **If carousel/nav/video JS changes stop showing up in testing again,
bump that version query string.**

## How to resume testing

```bash
cd redesign
npm run build          # rebuild CSS after any HTML/CSS change
npm run serve          # serves from repo root on :8792 (needed so ../news/,
                        # ../documents/, ../pastexecutives.html etc. resolve)
# open http://localhost:8792/redesign/index.html
```

Note: `npm run serve` as defined serves from `redesign/`'s own directory;
in practice we've been running the server from the **repo root**
(`python3 -m http.server 8792` from `dockworkers/`, not from inside
`redesign/`) so that the homepage's `../news/`, `../documents/`,
`../pastexecutives.html` cross-links resolve. Do that if `npm run serve`
gives 404s on those links.

## Not started yet (explicitly out of scope so far)

**Phase 2**: porting the ~15 remaining standalone pages to the same design
system — news articles (`news1.html`–`news6.html`), past executives,
presidents detail, staff detail, districts detail, aboutus detail,
C.B.A./documents detail, contact, gallery detail. These still only exist as
the old Nicepage/iframe pages. Not touched, not planned in detail yet.

## Deploy reminder

`../DEPLOYMENT.md` describes the live-site rsync deploy flow. It does
**not** yet permanently exclude `redesign/` or `.claude/` from that rsync
command — when we last deployed a live-site change (the Videos section
video list), the exclusions were added by hand to that one command
(`--exclude='redesign' --exclude='.claude'`). **Any future deploy of the
live site must keep those exclusions** until the day `redesign/` is
promoted to be the live site — at which point `DEPLOYMENT.md` itself will
need to change since the deploy target will be `redesign/` instead of the
repo root. Worth codifying this properly the next time we touch
`DEPLOYMENT.md`, rather than relying on remembering it by hand each time.

## Next steps when we pick this back up

1. Get final visual sign-off from the client/stakeholder on the homepage.
2. Decide Phase 2 scope/order (which standalone pages first).
3. Before the live swap: run a real network-throttling check (Chrome
   DevTools "Slow 3G") — this was in the original plan and never actually
   done with real DevTools throttling (the available tooling couldn't
   drive it), only verified indirectly via an image/aspect-ratio audit.
4. Update `DEPLOYMENT.md` for the eventual cutover.
