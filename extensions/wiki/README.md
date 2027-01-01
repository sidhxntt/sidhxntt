# Wiki

Two books at `sidhxntt.dev/wiki`: Computer Science Fundamentals (198 pages)
and System Design (163 pages). Read-only: no admin, no editor and no
database. Everything a reader gets is a finished file, made when the site is
built, so there is nothing to look up while they read.

```
extensions/wiki
├── content/     the pages as Markdown, their drawings (images/) and covers
├── convert.ts   Markdown → the HTML readers get
├── build.ts     content/ → generated/ and public/wiki (npm run wiki:build)
├── check.ts     runs after `next build`: every page is there, whole and small
├── client/      the browser's part: the search box, and the account menu
└── src/         the pages (imported as @wiki/*), mounted by src/app/(wiki)
```

`generated/` and `public/wiki/` are made by the build and not in git.

## Changing something

Edit the Markdown in `content/` and deploy. While `npm run dev` is open, run
`npm run wiki:build` after a change to `content/`, `client/` or a `.css` file;
changes to `src/*.tsx` show on refresh.

```sh
npm run wiki:build -- --check   # only convert and check links, write nothing
```

A broken link, a missing picture or a page without a summary stops the build.
So does a page that has grown past the limits at the top of `check.ts`.

## How it stays quick

- **Pages** are route handlers that return plain HTML, not `page.tsx` files.
  React writes them during the build and isn't sent to the browser. `next build`
  makes all of them; any other address is a 404.
- **Files** in `public/wiki` have a hash of their content in their name, and are
  served to be kept for a year (`next.config.ts`, and `netlify.toml` because
  Netlify serves `public/` without Next).
- **Search** runs in the browser. The titles, headings and summaries are fetched
  when a reader first goes to the box, and the words of the full text only when
  those don't answer the search, or on `/wiki/search`.
- **Links** are made ready while a pointer rests on them (speculation rules, in
  Chromium browsers).

- **Sign in** is a plain button. The newsletter's account menu (React and
  Convex, `client/account.tsx`) is fetched only for a reader who is signed in or
  presses it, so other visitors never reach Convex from here.
- **Save** puts a page on the reader's profile (`/newsletter/profile`). Convex
  keeps only its address, in `wikiSaves`; the profile takes the title and cover
  from `cards.json`, made by the build. Renaming a page's slug drops its saves.

Covers come from Unsplash's own addresses. The public-domain ones that Notion
offers (NASA, museum and USDA pictures) are in `content/covers`; the build makes
the sizes. A page names one as `/wiki/covers/<file>`.
