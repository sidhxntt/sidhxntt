# Wiki

Two books at `sidhxntt.dev/wiki`: Computer Science Fundamentals (198 pages)
and System Design (163 pages). Read-only: there is no admin, editor or
sign-in, and no function on Convex that changes it. The newsletter's admin has
nothing to do with it.

```
extensions/wiki
├── content/     the pages as Markdown, and their drawings as SVG
├── convert.ts   Markdown → the HTML readers get
├── load.ts      puts everything into Convex
└── src/         the pages (imported as @wiki/*), mounted by src/app/(wiki)
```

The tables (`wikiPages`, `wikiBodies`, `wikiPictures`) and the queries
(`wiki.ts`) sit with the newsletter's in `extensions/newsletter/convex`, since
both use one deployment.

## Loading

```sh
npm run wiki:load -- --check   # convert and check links, change nothing
npm run wiki:load              # dev deployment
npm run wiki:load -- --prod    # production
```

It replaces the three wiki tables and touches nothing else. The deployment
needs the tables first: `npx convex dev` or `npx convex deploy`.

Covers come from Unsplash's own addresses. The public-domain ones that Notion
offers (NASA, museum and USDA pictures) are copied to `public/wiki/covers`.
