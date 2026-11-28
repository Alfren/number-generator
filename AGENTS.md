# AGENTS.md

## What this is

Vite + Preact app for drawing shuffled numbers one group at a time. The draw
stage is the main UI; group selection and creation live in a native dialog
drawer. There is no backend, router, test suite, or linter. `npm run build` is
the main automated verification; the deploy workflow runs it for every push.

## Commands

```sh
npm install        # after changing package.json
npm run dev        # Vite on 0.0.0.0:5173
npm run build      # production build in dist/
npm run preview    # serve dist/ on 0.0.0.0:4173
```

Manual checks that matter: theme toggle and persistence, open the Groups drawer,
select a different group, create a group, reveal to completion, shuffle/restart,
reset with confirmation, delete the selected group, invalid/duplicate input,
System Reset, and a narrow viewport. Test a fresh install in a private window or
by clearing site data.

## Deployment

- `.github/workflows/deploy.yml` builds and deploys `dist/` to GitHub Pages on
  every push to `master`.
- GitHub Pages must use **Source: GitHub Actions**. Do not commit `dist/` or
  `node_modules/`; both are ignored.
- Production assets are served from `/number-generator/` by default. Use the
  `VITE_BASE_PATH` environment variable for a custom domain or root deploy.
  Keep asset URLs relative or Vite-processed; don't hardcode root paths.

## Architecture

- `index.html` is the Vite entry; `src/main.jsx` mounts `App` from
  `src/app.jsx`. There is no server and no client-side routing.
- `src/db.js` owns IndexedDB: database `School_Groups`, object store `Groups`,
  keyPath `name`. Each record is `{ name, count: number[], next: number }`.
  `count` is the shuffled `1..n` sequence; `next` is the number of entries
  already revealed (a cursor, not the next value).
- Use `addGroup()` for new groups (atomic duplicate rejection), `mutateGroup()`
  for read-modify-write operations, and `deleteRecord()` for deletion. Do not
  split a mutation into separate get/put transactions.
- `src/random.js` uses `crypto.getRandomValues` with rejection sampling, falling
  back to `Math.random`. Keep the shuffle unbiased.
- `src/groups.js` owns validation constants, normalization, sorting, and
  formatting. Keep the 60-character name cap and 1–999 count bounds.
- `App` keeps only one `selectedGroup` on stage. Selection and theme are
  persisted in `localStorage` under `numberdraw:selected-group` and
  `numberdraw:theme`. If the selected group disappears, the first remaining
  group is selected.

## Conventions and gotchas

- Preact, not React: import hooks from `preact/hooks`, use `class` in JSX, and
  avoid React-only APIs.
- The Groups drawer (`#groupDrawer`) and confirmation dialog
  (`#confirmDialog`) are native `<dialog>` elements. Close the drawer before
  opening a confirmation, as the app does for delete/System Reset.
- The strict production CSP is injected by `vite.config.js`. Do not add inline
  `style` attributes, inline scripts, or `dangerouslySetInnerHTML`; put styles
  in `src/style.css` and render text through JSX. The dev server intentionally
  has no CSP because Vite HMR needs inline styles and a websocket.
- Theme colors are CSS variables under `:root[data-theme="dark"]` and
  `:root[data-theme="light"]`; add new UI colors there rather than hardcoding
  light/dark hex values.
- The large draw number uses container query units (`cqi`) and nowrap. Keep it
  inside the `.draw-display` container without clipping at narrow widths; the
  draw history chips are intentionally larger and scroll/wrap.
- GitHub Pages cannot set response headers, so the production meta CSP is the
  enforceable policy. If hosting elsewhere, mirror it as a header and add
  `frame-ancestors 'none'`.
- The native confirmation flow depends on `showModal()` and the `cancel` event.
  Preserve focus handling and the `aria-labelledby` / `aria-describedby` IDs.
