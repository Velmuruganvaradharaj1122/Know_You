# Know You

Know You is a browser-only digital city simulator with two interfaces:

- **Community Chat**: topic rooms, message stream, search, and a composer. Messages can link to a city building or car.
- **Know You City**: explore an original isometric 3D city, place and edit buildings, add cars, watch traffic and time, and attach experience, technology details, phones, and other items to city places.

The city uses original procedural models inspired by the user's visual references. It does not include third-party sprite sheets or map artwork.

All data stays in the current browser. This phase has the interface of a community chat, but no cross-device messaging. There is no account system, shared city, or live community feed. Export a backup before clearing browser data, changing browsers, or moving from GitHub Pages to Vercel. Importing a backup replaces the current browser's Know You data. Questions and replies from the earlier prototype are shown as chat messages in their topic rooms.

## Run locally

Requires Node.js 20 or newer.

```sh
npm install
npm run dev
```

To check the production build:

```sh
npm run build
npm run preview
```

## Using the city

Open **Community Chat** to select a topic room, write a message, and search past messages. Press Enter to send or Shift+Enter for a new line. Open **Know You City** from the top navigation. Drag the scene to rotate, scroll to zoom, and click a building, car, or plot. The **City plots** grid in the editor is another way to select a plot. Choose an empty plot to build a home, apartment, office, shop, tower, warehouse, park, or stadium. Select a building to edit its details and attach inventory items. Use the controls above the map to pause traffic and city time or change their speed.

Existing entries from the earlier Asset Showcase appear in **Unplaced inventory**. Selecting a building lets you place them there. Existing browser data is upgraded when the app next opens.

## Publish on GitHub Pages

1. Push this folder as the root of a GitHub repository with a `main` branch.
2. In **Settings → Pages**, choose **GitHub Actions** as the build source.
3. The included workflow builds and publishes `dist` on each push to `main`.

The Vite `base: './'` setting lets static assets work under a repository path. In-page navigation avoids deep links that need a server rewrite.

## Move to Vercel

Import the same GitHub repository into Vercel. Vercel detects Vite; the build command is `npm run build` and the output folder is `dist`. A domain change means IndexedDB data will not move automatically. Each user should export a backup on the GitHub Pages site, then import it on the Vercel site.

## Project layout

```text
.github/workflows/  GitHub Pages deployment
src/app/            App shell and navigation
src/community/      Chat rooms, messages, and linked city subjects
src/city/scene/     Original city models, map, traffic, and camera
src/city/           Simulator controls and editor
src/showcase/       Inventory item editor
src/profile/        Profile and backup controls
src/storage/        Data types, IndexedDB, backup migration
src/styles/         Responsive styles
```
