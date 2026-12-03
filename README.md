# mechron.ai

Source of the Mechron site, a Next.js app exported as static files and served by
GitHub Pages on the custom domain `mechron.ai`.

## How it gets published

Push to `main`. The workflow in `.github/workflows/deploy.yml` installs the
dependencies, runs `pnpm build` and deploys the resulting `out/` folder to Pages.
Nothing compiled is committed to the repo.

This needs one setting on GitHub: **Settings → Pages → Build and deployment →
Source: GitHub Actions**. The custom domain is kept in the same settings page.

## Structure

```
src/app/            Page, layout, global CSS, favicon and social image
src/components/     UI components
src/three/          The 3D scene (robot, stage, camera story)
src/lib/            Brand paths, contact link, helpers
public/             Copied as-is to the site root
public/deck/        Pitch deck (PT), hand-written HTML, served at /deck
public/deck_en/     Pitch deck (EN), served at /deck_en
public/icon.png     Favicon used by both decks (../icon.png). Keep it.
public/CNAME        Custom domain
tools/              Scripts that build and optimize the robot model
next.config.ts      Static export settings
```

## Static export limits

Pages only serves static files, so `next.config.ts` sets `output: "export"`.
Features that need a server are off:

- No Server Actions. The on-site contact form (`src/components/contact-form.tsx`,
  `src/app/actions.ts`) is not used; "Talk to us" opens the Formz link in
  `src/lib/brand.ts`. `ONSITE` in `src/app/page.tsx` is fixed to `false`.
- No image optimizer (`images.unoptimized`).
- No `cacheComponents` / `partialPrefetching`.

## Local development

The project needs pnpm 10 (see `packageManager` in `package.json`). `corepack`
picks the right version:

```
corepack pnpm install
corepack pnpm dev               # http://localhost:3000
```

To check the exact files Pages will serve:

```
corepack pnpm build             # writes ./out
python3 -m http.server 8000 -d out
```
