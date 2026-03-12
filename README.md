# eBird Wrapped Lite

Mobile-first web demo that turns an eBird export CSV into a Spotify Wrapped-style scroll story.

## What it includes

- Scroll-animated, card-based wrapped experience for mobile and desktop
- CSV-first analytics pipeline using your local export file
- Metrics requested in `eBird_wrapped_requirements.md`, including:
  - total species, checklists, individuals, birding days
  - birds per month and average birds per day
  - state/province and country breakdowns
  - longest streak and highest-activity day
  - total distance traveled
  - most frequented place
  - ducks/raptors/etc family buckets (name-based grouping)
  - social birding stats with best-effort collaborator extraction from comments
  - rarest bird this year (personal rarity score)
  - selected-year vs lifetime comparisons
- Optional eBird API enrichment panel (`spplist` endpoint by region)
- Procedural ambient audio generated in-app (royalty-free)

## Files

- `index.html`: app shell and sections
- `styles.css`: mobile-first visual design and scroll styling
- `app.js`: rendering, interactions, animations, optional API calls
- `analytics.mjs`: CSV parser + analytics engine
- `MyEBirdData.csv`: local demo/testing dataset
- `debug-run.mjs`: quick node sanity check script

## Run locally

Use any static web server from this directory. Example:

```bash
python3 -m http.server 4173
```

Then open `http://localhost:4173`.

## Debug analytics in terminal

```bash
node debug-run.mjs
```

## Deploy to Vercel

This is a static app. From the project root:

```bash
vercel
```

`vercel.json` is included for static routing fallback.
