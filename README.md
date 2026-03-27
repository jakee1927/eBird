# eBird Wrapped Lite

Mobile-first web app that turns an eBird export CSV into a swipeable, one-stat-at-a-time wrapped experience.

## UI changes now included

- Fully opaque UI surfaces for readability (no transparent cards/overlays)
- New color system with high contrast and cleaner spacing
- One stat per slide for simple, fast scanning
- Short labels and reduced copy

## Libraries used

- `Swiper.js` for clean swipe navigation between stat slides
- `CountUp.js` for animated numeric stats

Both are loaded via CDN in `index.html`.

## What it computes

- species, checklists, individuals, distance
- monthly peak, streak, best day
- top state, top country, top location
- top bird group, rarest bird
- shared checklist and collaborator signal
- selected-year vs lifetime share

## Files

- `index.html`: app shell + CDN library includes
- `styles.css`: new opaque theme and slide styles
- `app.js`: slide rendering, Swiper/CountUp integration, interactions
- `analytics.mjs`: CSV parser + analytics engine
- `MyEBirdData.csv`: local demo/testing dataset
- `debug-run.mjs`: terminal analytics sanity check
- `vercel.json`: static routing

## Run

```bash
python3 -m http.server 4173
```

Open `http://localhost:4173`.

## Deploy

```bash
vercel
```
