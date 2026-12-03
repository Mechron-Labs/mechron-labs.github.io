# mechron.ai

What GitHub Pages serves at `mechron.ai` (see `CNAME`). This repo holds built
files only. The site source is a Next.js app that lives in a separate project
(`mechron_site`).

## What is here

```
index.html, 404.html, _next/, *.txt   Static export of the Next.js site (generated)
brand/ film/ models/                  The site's public assets (generated, copied from public/)
icon.svg, opengraph-image.jpg         Favicon and social image (generated)
.nojekyll                             Required: without it Pages drops the _next/ folder
deck/, deck_en/                       Pitch decks (PT and EN), hand-written HTML, not generated
icon.png                              Favicon used by both decks (../icon.png). Keep it.
CNAME                                 Custom domain
```

Do not edit the generated files by hand. Change the source and export again.

## Updating the site

The source is built for a Node server (Vercel). Pages only serves static files,
so the export needs four changes on top of the source:

1. `next.config.ts`: add `output: "export"` and `images: { unoptimized: true }`.
2. `next.config.ts`: remove `cacheComponents` and `partialPrefetching` (they need a server).
3. `src/app/page.tsx`: drop the `ContactForm` import and its branch. Server Actions
   do not exist in a static export, so contact always goes to the Formz link.
4. `src/app/layout.tsx`: add `metadataBase: new URL("https://mechron.ai")` so the
   social image gets an absolute URL.

One content change was made on top of `mechron_site` and is not in it. Reapply it,
or the export brings the old video back:

5. `src/app/page.tsx`, second `Film` card: video id `Kxyozb4YiPU`, title
   `Mechron demo`, note `T-799 runs a task, then asks how it went.`

Then build. The project needs pnpm 10 (see `packageManager` in `package.json`);
pnpm 9 fails on its `pnpm-workspace.yaml`. `corepack` picks the right version:

```
corepack pnpm install --frozen-lockfile
corepack pnpm build             # writes ./out
```

Replace everything in this repo except `deck/`, `deck_en/`, `icon.png`, `CNAME`,
`.nojekyll`, `.gitignore` and this file with the contents of `out/`.

## Publishing

Commit and push to `main`. Pages deploys straight from the branch, no workflow
and no build on GitHub's side.

## Local preview

```
python3 -m http.server 8000
# open http://localhost:8000
```
