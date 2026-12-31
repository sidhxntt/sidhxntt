import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { convert } from "./convert";

// npm run wiki:load            put the wiki into the dev deployment
// npm run wiki:load -- --prod  put it into production (what sidhxntt.dev reads)
// npm run wiki:load -- --check only convert and check, change nothing
//
// Replaces the three wiki tables and nothing else. Needs `npx convex dev` or
// `npx convex deploy` to have pushed the schema first.

const HERE = dirname(fileURLToPath(import.meta.url));
const CONTENT = join(HERE, "content");
const IMAGES = join(CONTENT, "images");
const BOOKS = ["computer-science", "system-design"];

type Front = Record<"title" | "slug" | "section" | "group" | "icon" | "cover" | "coverPosition", string> & { order: number };

export function buildWiki() {
  const pictures = new Map<string, { svg: string; width: number; height: number }>();
  for (const file of readdirSync(IMAGES)) {
    const svg = readFileSync(join(IMAGES, file), "utf8");
    const box = /viewBox="([^"]+)"/.exec(svg)?.[1].trim().split(/[\s,]+/).map(Number);
    if (!box || box.length !== 4 || box.some(Number.isNaN)) throw new Error(`${file} has no viewBox`);
    pictures.set(basename(file, ".svg"), { svg, width: Math.ceil(box[2]), height: Math.ceil(box[3]) });
  }

  const pages: object[] = [];
  const bodies: { book: string; slug: string; html: string; toc: object[]; text: string }[] = [];
  const paths = new Set<string>();
  const problems: string[] = [];
  const used = new Set<string>();

  for (const book of BOOKS) {
    for (const file of readdirSync(join(CONTENT, book)).sort()) {
      const [, front, source] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(readFileSync(join(CONTENT, book, file), "utf8")) ?? [];
      if (!front) throw new Error(`${file} has no front matter`);
      const meta = parse(front) as Front;
      const { html, toc, summary, text } = convert(source, {
        picture: (name) => {
          const found = pictures.get(name);
          if (!found) throw new Error(`${file}: no picture ${name}`);
          used.add(name);
          return found;
        },
      });
      if (!summary) problems.push(`${book}/${meta.slug}: no summary`);
      paths.add(`/wiki/${book}/${meta.slug}`);
      pages.push({ book, ...meta, summary, minutes: Math.max(1, Math.round(text.split(" ").length / 200)) });
      bodies.push({ book, slug: meta.slug, html, toc, text });
    }
    paths.add(`/wiki/${book}`);
  }

  for (const b of bodies) {
    for (const [, href] of b.html.matchAll(/<a href="(\/[^"#]*)/g)) if (!paths.has(href)) problems.push(`${b.book}/${b.slug}: broken link ${href}`);
  }
  for (const name of pictures.keys()) if (!used.has(name)) problems.push(`picture ${name} is on no page`);
  return { pages, bodies, pictures: [...pictures].map(([name, { svg }]) => ({ name, svg })), problems };
}

function main() {
  const args = process.argv.slice(2);
  const { problems, ...tables } = buildWiki();
  console.log(`${tables.pages.length} pages, ${tables.pictures.length} pictures`);
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  if (args.includes("--check")) return;

  const dir = mkdtempSync(join(tmpdir(), "wiki-"));
  try {
    for (const [table, rows] of [
      ["wikiPictures", tables.pictures],
      ["wikiBodies", tables.bodies],
      ["wikiPages", tables.pages],
    ] as const) {
      const file = join(dir, `${table}.jsonl`);
      writeFileSync(file, rows.map((r) => JSON.stringify(r)).join("\n"));
      execFileSync("npx", ["convex", "import", "--table", table, "--replace", "--yes", ...args, file], { stdio: "inherit" });
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
