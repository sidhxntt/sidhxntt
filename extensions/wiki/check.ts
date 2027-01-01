import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { brotliCompressSync, gzipSync } from "node:zlib";
import type { Assets, WikiPage } from "./src/data";

// Runs after `next build`, and fails it (so nothing is deployed) if a page of
// the wiki is missing, unfinished or too heavy.

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "../..");
const BUILT = join(ROOT, ".next/server/app");
const KB = 1024;
// compressed, with some room above what they are today
const LIMITS = { page: 16 * KB, book: 45 * KB, style: 9 * KB, script: 6 * KB, account: 120 * KB, light: 60 * KB, full: 190 * KB, cards: 45 * KB };

const pages = JSON.parse(readFileSync(join(HERE, "generated/pages.json"), "utf8")) as WikiPage[];
const assets = JSON.parse(readFileSync(join(HERE, "generated/assets.json"), "utf8")) as Assets;
const problems: string[] = [];

const inPublic = new Map<string, boolean>();
function check(path: string, limit: number, article?: string) {
  const file = join(BUILT, `${path}.body`);
  if (!existsSync(file)) return void problems.push(`${path} wasn't built ahead of time`);
  const html = readFileSync(file, "utf8");
  if (!html.startsWith("<!DOCTYPE html>") || !html.endsWith("</html>")) problems.push(`${path} isn't a whole page`);
  if (article && !html.includes(article)) problems.push(`${path} doesn't have its text`);
  if (html.includes("/_next/")) problems.push(`${path} loads something from Next`);
  for (const [src] of html.matchAll(/\/wiki\/(?:assets|pictures|covers)\/[^"\s,)]+/g)) {
    if (!inPublic.has(src)) inPublic.set(src, existsSync(join(ROOT, "public", src)));
    if (!inPublic.get(src)) problems.push(`${path}: there is no ${src}`);
  }
  const size = gzipSync(html).length;
  if (size > limit) problems.push(`${path} is ${(size / KB).toFixed(1)} KB, over its ${limit / KB} KB limit`);
  return size;
}

const sizes = pages.map((p) => check(`wiki/${p.book}/${p.slug}`, LIMITS.page, readFileSync(join(HERE, "generated", p.book, `${p.slug}.html`), "utf8")) ?? 0);
for (const book of new Set(pages.map((p) => p.book))) check(`wiki/${book}`, LIMITS.book);
check("wiki", LIMITS.page);
check("wiki/search", LIMITS.page);
for (const name of ["style", "script", "account", "light", "full", "cards"] as const) {
  const size = brotliCompressSync(readFileSync(join(ROOT, "public", assets[name]))).length;
  if (size > LIMITS[name]) problems.push(`${assets[name]} is ${(size / KB).toFixed(1)} KB, over its ${LIMITS[name] / KB} KB limit`);
}

if (problems.length) {
  console.error(`[wiki] ${problems.length} problems:\n${problems.slice(0, 30).join("\n")}`);
  process.exit(1);
}
sizes.sort((a, b) => a - b);
console.log(`[wiki] ${pages.length} pages checked: ${(sizes[sizes.length >> 1] / KB).toFixed(1)} KB each, the largest ${(sizes[sizes.length - 1] / KB).toFixed(1)} KB (gzip)`);
