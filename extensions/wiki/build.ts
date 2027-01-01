import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { build as bundle, type BuildOptions, type Plugin } from "esbuild";
import sharp from "sharp";
import { parse } from "yaml";
import { postings, slug, type Doc, type FullIndex, type LightIndex } from "./client/engine";
import { convert } from "./convert";
import { BOOKS, pageHref } from "./src/books";
import type { Assets, SavedCard, WikiPage } from "./src/data";

// npm run wiki:build             make everything the wiki is served from
// npm run wiki:build -- --check  only convert and check, write nothing
//
// `npm run dev` and `npm run build` run it first. It turns content/ into:
//   extensions/wiki/generated  the pages, read when the site is built
//   public/wiki                pictures, covers, styles, fonts and the search
//                              index, named by content so they never expire

const HERE = dirname(fileURLToPath(import.meta.url));
const CONTENT = join(HERE, "content");
const GENERATED = join(HERE, "generated");
const PUBLIC = join(HERE, "../../public");
const COVER_WIDTHS = [480, 800, 1400];

type Front = Record<"title" | "slug" | "section" | "group" | "icon" | "cover" | "coverPosition", string> & { order: number };
type Body = { html: string; text: string };

const hash = (data: string | Uint8Array) => createHash("sha256").update(data).digest("hex").slice(0, 10);

/** Converts every page and checks it. Writes nothing. */
export function buildWiki() {
  const pictures = new Map<string, { svg: string; src: string; width: number; height: number }>();
  for (const file of readdirSync(join(CONTENT, "images"))) {
    const svg = readFileSync(join(CONTENT, "images", file), "utf8");
    const box = /viewBox="([^"]+)"/.exec(svg)?.[1].trim().split(/[\s,]+/).map(Number);
    if (!box || box.length !== 4 || box.some(Number.isNaN)) throw new Error(`${file} has no viewBox`);
    const name = basename(file, ".svg");
    pictures.set(name, { svg, src: `/wiki/pictures/${name}.${hash(svg)}.svg`, width: Math.ceil(box[2]), height: Math.ceil(box[3]) });
  }

  const pages: WikiPage[] = [];
  const bodies: Body[] = [];
  const paths = new Set<string>(["/wiki"]);
  const problems: string[] = [];
  const used = new Set<string>();

  for (const { slug: book } of BOOKS) {
    const found: { page: WikiPage; order: number; body: Body }[] = [];
    for (const file of readdirSync(join(CONTENT, book)).sort()) {
      const [, front, source] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(readFileSync(join(CONTENT, book, file), "utf8")) ?? [];
      if (!front) throw new Error(`${file} has no front matter`);
      const { order, ...meta } = parse(front) as Front;
      const { html, toc, summary, text } = convert(source, {
        picture: (name) => {
          const picture = pictures.get(name);
          if (!picture) throw new Error(`${file}: no picture ${name}`);
          used.add(name);
          return picture;
        },
      });
      const page = { book, ...meta, summary, toc, minutes: Math.max(1, Math.round(text.split(" ").length / 200)) };
      if (!summary) problems.push(`${book}/${meta.slug}: no summary`);
      if (paths.has(pageHref(page))) problems.push(`${book}/${meta.slug}: two pages have this address`);
      paths.add(pageHref(page));
      found.push({ page, order, body: { html, text } });
    }
    paths.add(`/wiki/${book}`);
    // everything after this relies on the pages being in reading order
    for (const { page, body } of found.sort((a, b) => a.order - b.order)) {
      pages.push(page);
      bodies.push(body);
    }
  }

  bodies.forEach((b, i) => {
    for (const [, href] of b.html.matchAll(/<a href="(\/[^"#]*)/g)) if (!paths.has(href)) problems.push(`${pages[i].book}/${pages[i].slug}: broken link ${href}`);
  });
  for (const name of pictures.keys()) if (!used.has(name)) problems.push(`picture ${name} is on no page`);
  return { pages, bodies, pictures: [...pictures.values()], problems };
}

export function searchIndex(pages: WikiPage[], bodies: Body[]): { light: LightIndex; full: FullIndex } {
  const sections = [...new Set(pages.map((p) => p.section))];
  return {
    light: {
      books: BOOKS.map((b) => b.slug),
      labels: BOOKS.map((b) => b.label),
      sections,
      docs: pages.map((p): Doc => [BOOKS.findIndex((b) => b.slug === p.book), p.slug, p.title, sections.indexOf(p.section), p.icon, p.minutes, p.summary, p.toc.map((t) => (t.id === slug(t.text) ? t.text : [t.text, t.id]))]),
    },
    full: { covers: pages.map((p) => p.cover), ...postings(bodies.map((b) => [{ text: b.text, weight: 1 }])) },
  };
}

// the .woff copies are for browsers older than anything else here supports
const woff2Only: Plugin = {
  name: "woff2-only",
  setup(b) {
    b.onLoad({ filter: /@fontsource.*\.css$/ }, ({ path }) => ({
      contents: readFileSync(path, "utf8").replace(/,\s*url\([^)]*\.woff\) format\('woff'\)/g, ""),
      loader: "css",
    }));
  },
};

async function main() {
  const { pages, bodies, pictures, problems } = buildWiki();
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  console.log(`[wiki] ${pages.length} pages, ${pictures.length} pictures, no broken links`);
  if (process.argv.includes("--check")) return;

  const kept = new Set<string>();
  // the name says what is inside, so a file that is there is already right
  const write = (path: string, data: string | Uint8Array) => {
    kept.add(path);
    if (existsSync(path)) return;
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, data);
  };
  const asset = (name: string, data: string | Uint8Array) => {
    const ext = extname(name);
    const href = `/wiki/assets/${basename(name, ext)}.${hash(data)}${ext}`;
    write(join(PUBLIC, href), data);
    return href;
  };

  for (const p of pictures) write(join(PUBLIC, p.src), p.svg);

  const covers: Assets["covers"] = {};
  await Promise.all(
    readdirSync(join(CONTENT, "covers")).map(async (file) => {
      const source = readFileSync(join(CONTENT, "covers", file));
      const name = basename(file, extname(file));
      covers[`/wiki/covers/${file}`] = await Promise.all(
        COVER_WIDTHS.map(async (width) => {
          const src = `/wiki/covers/${name}-${width}.${hash(source)}.webp`;
          const path = join(PUBLIC, src);
          write(path, existsSync(path) ? "" : await sharp(source).resize({ width, withoutEnlargement: true }).webp({ quality: 74 }).toBuffer());
          return { src, width };
        }),
      );
    }),
  );
  for (const p of pages) {
    if (p.cover.startsWith("/") && !covers[p.cover]) throw new Error(`${p.book}/${p.slug}: no cover ${p.cover}`);
  }

  // the account menu needs the Convex address, which `next build` gets the same way
  const { loadEnvConfig } = await import("@next/env");
  loadEnvConfig(join(HERE, "../.."), process.env.npm_lifecycle_event === "predev", { info: () => {}, error: console.error });
  const shared = {
    outdir: join(PUBLIC, "wiki/assets"),
    entryNames: "[name].[hash]",
    assetNames: "[name].[hash]",
    publicPath: "/wiki/assets",
    bundle: true,
    minify: true,
    write: false,
    target: ["chrome111", "safari16.4", "firefox114"],
    loader: { ".woff2": "file" },
    plugins: [woff2Only],
    logLevel: "warning",
  } satisfies BuildOptions;
  const built = await Promise.all([
    bundle({ ...shared, format: "iife", entryPoints: { style: join(HERE, "src/style.css"), search: join(HERE, "client/search.ts") } }),
    bundle({
      ...shared,
      format: "esm",
      entryPoints: { account: join(HERE, "client/account.tsx") },
      jsx: "automatic",
      // the menu is the newsletter's, made for Next; these stand in for it
      alias: { "next/link": join(HERE, "client/next.tsx"), "next/navigation": join(HERE, "client/next.tsx") },
      define: {
        "process.env.NODE_ENV": '"production"',
        "process.env.NEXT_PUBLIC_CONVEX_URL": JSON.stringify(process.env.NEXT_PUBLIC_CONVEX_URL ?? ""),
      },
    }),
  ]);
  const outputFiles = built.flatMap((b) => b.outputFiles);
  for (const f of outputFiles) write(f.path, f.contents);
  const output = (match: RegExp) => {
    const file = outputFiles.find((f) => match.test(f.path));
    if (!file) throw new Error(`nothing was built for ${match}`);
    return `/${relative(PUBLIC, file.path)}`;
  };

  const { light, full } = searchIndex(pages, bodies);
  // the results page shows covers, so it needs the small one of each
  full.covers = full.covers.map((c) => covers[c]?.[0].src ?? c);
  const assets: Assets = {
    style: output(/style\.\w+\.css$/),
    script: output(/search\.\w+\.js$/),
    account: output(/account\.\w+\.js$/),
    font: output(/inter-tight-latin-wght-normal\.\w+\.woff2$/),
    light: asset("search.json", JSON.stringify(light)),
    cards: asset(
      "cards.json",
      JSON.stringify(
        Object.fromEntries(
          pages.map((p): [string, SavedCard] => {
            const cover = p.cover.startsWith("https:") ? `${p.cover}?auto=format&fit=crop&q=70&w=320` : (covers[p.cover]?.[0].src ?? p.cover);
            return [`${p.book}/${p.slug}`, { title: p.title, from: `Wiki, ${BOOKS.find((b) => b.slug === p.book)!.label}`, icon: p.icon, minutes: p.minutes, cover }];
          }),
        ),
      ),
    ),
    full: asset("search-text.json", JSON.stringify(full)),
    // the site's own icon is 160 KB; a tab shows it at 32 pixels at most
    icon: asset("icon.png", await sharp(join(HERE, "../../src/app/icon.png")).resize(64).png({ palette: true }).toBuffer()),
    covers,
  };

  // files from an earlier build
  for (const entry of readdirSync(join(PUBLIC, "wiki"), { recursive: true, withFileTypes: true })) {
    const path = join(entry.parentPath, entry.name);
    if (entry.isFile() && !kept.has(path)) rmSync(path);
  }

  rmSync(GENERATED, { recursive: true, force: true });
  for (const b of BOOKS) mkdirSync(join(GENERATED, b.slug), { recursive: true });
  pages.forEach((p, i) => writeFileSync(join(GENERATED, p.book, `${p.slug}.html`), bodies[i].html));
  writeFileSync(join(GENERATED, "pages.json"), JSON.stringify(pages));
  writeFileSync(join(GENERATED, "assets.json"), JSON.stringify(assets));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
