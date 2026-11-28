# Number Draw

A local-first random group picker built with **Vite + Preact**. One group owns
the stage at a time: reveal the next number, keep its history visible, and use
the Groups drawer to switch sets. Groups are stored in IndexedDB — there are no
accounts, network requests, or tracking.

## Features

- A single large draw stage with the current number, progress, and history.
- A Groups drawer for selecting the active group, creating new groups, deleting
  groups, and resetting all data.
- Dark and light themes, persisted in `localStorage`.
- Create groups with a unique name and 1–999 numbers.
- Fisher–Yates shuffle using `crypto.getRandomValues` when available.
- Reveal numbers one at a time and shuffle/restart when a group is complete.
- Responsive layout, keyboard-accessible controls, native dialogs, and
  live-region feedback.
- No third-party runtime scripts or CDN dependencies.

## Requirements

- Node.js `^20.19.0` or `>=22.12.0`
- npm

## Development

```sh
npm install
npm run dev
```

Vite is configured to listen on `0.0.0.0:5173`:

- Local: <http://localhost:5173/>
- Network: `http://<your-lan-ip>:5173/`

Production build and preview:

```sh
npm run build
npm run preview
```

The build output is written to `dist/`.

## Deployment

GitHub Pages is deployed from the `master` branch by
`.github/workflows/deploy.yml`. On every push to `master`, the workflow runs
`npm ci`, builds the app, and publishes `dist/` with GitHub Pages.

Because this repository has a build step, GitHub Pages must use
**Settings → Pages → Build and deployment → Source: GitHub Actions**. The old
“deploy from the master branch root” mode cannot serve Vite's source files.

The production base path defaults to `/number-generator/`, matching the project
site URL. For a custom domain or root deployment, override it:

```sh
VITE_BASE_PATH=/ npm run build
```

## Data and storage

Groups live in the IndexedDB database `School_Groups`, object store `Groups`,
with `name` as the key. Each record is:

```js
{
  name: "Team standup",
  count: [7, 2, 19, ...], // shuffled 1..n sequence
  next: 3                  // number of entries already revealed
}
```

`next` is a reveal cursor, not the next number itself. “Reset all data” closes
the current database connection, deletes the database, and reloads the page.
Use a private window or clear site data to test a fresh install.

Interface preferences are stored separately in `localStorage`:

- `numberdraw:theme` — `dark` or `light`
- `numberdraw:selected-group` — the group shown on the draw stage

Only one group is displayed at a time. If the selected group is deleted, the
next group in the drawer becomes active.

## Security notes

- The production build injects a strict CSP via `vite.config.js`:
  `default-src 'none'`, `script-src 'self'`, `style-src 'self'`,
  `connect-src 'none'`, and no inline scripts or styles. The dev server omits
  the CSP because Vite's HMR client needs inline styles and a websocket.
- User-provided text is rendered through Preact/JSX, never
  `dangerouslySetInnerHTML`, `innerHTML`, or `eval`.
- Group names are limited to 60 characters, counts are limited to 1–999, and
  uniqueness is enforced with IndexedDB `add()` plus a case-insensitive check.
- The app makes no network requests and has no third-party runtime dependencies
  beyond Preact.
- GitHub Pages cannot send custom response headers, so the meta CSP is the
  enforceable layer there. If you move to header-capable hosting, send the same
  policy as a header and add `frame-ancestors 'none'`.

## Project layout

```text
index.html                 Vite entry
src/main.jsx               Preact mount point
src/app.jsx                Draw stage, drawer, theme, and actions
src/db.js                  IndexedDB access and transactions
src/groups.js              Validation, normalization, formatting helpers
src/random.js              Crypto-backed shuffle
src/style.css              Theme variables, draw stage, drawer, responsive UI
vite.config.js             Preact plugin, production base path, CSP injection
.github/workflows/deploy.yml
public/favicon.png         Copied to the build as-is
```

## License

MIT
