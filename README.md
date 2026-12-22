# Know You

Know You is a browser-only digital city platform with three views:

- **Community Chat**: topic rooms, message stream, search, and a composer stored locally in IndexedDB.
- **Career City (LinkedIn)**: import a LinkedIn `Connections.csv` export or enter a manual connection count to generate exactly one 3D building per connection, grouped into **Company** districts with role-based building tiers (1–40 floors).
- **Dev City (GitHub)**: enter a GitHub profile URL or username to visualize public repositories (buildings scaled by stars, forks as side extensions, colored by programming language), followers (residential buildings), and recent public activity (moving vehicles).

All data stays in the current browser. Career City and Dev City snapshots are cached in a separate IndexedDB object store (`city-cache`) inside the existing `know-you` database (upgraded from v1 to v2 without modifying existing chat or backup records). An optional GitHub Personal Access Token stays strictly in session memory.

## Run locally

Requires Node.js 20 or newer.

```sh
npm install
npm run dev
```

To verify the production build:

```sh
npm run build
npm run preview
```

## Career City building rules

| Professional role | Building type | Floors |
| --- | --- | --- |
| Student or intern | Small house | 1–3 |
| Associate or junior professional | Residential building | 4–8 |
| Experienced professional | Office building | 9–15 |
| Manager or senior professional | Commercial tower | 16–25 |
| Director, founder or executive | Skyscraper | 26–40 |

## Dev City GitHub mapping

| GitHub data | City representation |
| --- | --- |
| Public repositories (up to 100 recent) | Buildings |
| Repository stars | Building height (2–40 floors) |
| Forks | Attached building extensions |
| Programming languages | Color-coded technology districts |
| Followers (up to 100 names + count up to 5,000) | Residential buildings |
| Recent public activity (last 90 days) | Moving vehicles |

## Publish on GitHub Pages / Vercel

- **GitHub Pages**: Push to `main` with **Settings → Pages → GitHub Actions** enabled. The included workflow builds and publishes `dist`. Vite uses `base: './'`.
- **Vercel**: Import the repository; build command is `npm run build` and output directory is `dist`.

## Project layout

```text
.github/workflows/        GitHub Pages deployment
src/app/                  App shell and top navigation
src/community/            Community Chat rooms and message stream
src/career-city/          LinkedIn CSV import, role classification, Career City UI
src/dev-city/             GitHub REST API client, Dev City generator & UI
src/city-engine/          Shared instanced buildings, districts, roads, vehicles, viewport
src/profile/              Profile and backup export/import dialog
src/storage/              IndexedDB v2 (chat data + city cache) and backup helpers
src/styles/               Responsive theme styles
```
