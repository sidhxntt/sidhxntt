import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Toc } from "../convert";

// What ../build.ts made from the Markdown. Only read while the site is built
// (and by `npm run dev`): every page is a finished file by the time it's live.

export type WikiPage = {
  book: string;
  slug: string;
  title: string;
  section: string;
  group: string;
  icon: string;
  /** an Unsplash address, a picture from ../content/covers, or a plain colour (#rrggbb) */
  cover: string;
  coverPosition: string;
  summary: string;
  minutes: number;
  toc: Toc;
};

export type Assets = {
  style: string;
  script: string;
  font: string;
  icon: string;
  /** titles, headings and summaries */
  light: string;
  /** every word */
  full: string;
  /** the account menu, for readers who sign in */
  account: string;
  /** what the profile shows of a saved page */
  cards: string;
  covers: Record<string, { src: string; width: number }[]>;
};

/** A page on the profile, under "<book>/<page>". cover is a picture or #rrggbb. */
export type SavedCard = { title: string; from: string; icon: string; minutes: number; cover: string };

const read = (file: string) => readFileSync(join(/* turbopackIgnore: true */ process.cwd(), "extensions/wiki/generated", file), "utf8");

const files = new Map<string, unknown>();
function json<T>(file: string): T {
  // `npm run dev` stays open while files change, so it reads them every time
  if (!files.has(file) || process.env.NODE_ENV === "development") files.set(file, JSON.parse(read(file)));
  return files.get(file) as T;
}

/** Every page of both books, in reading order. */
export const allPages = () => json<WikiPage[]>("pages.json");
export const pagesOf = (book: string) => allPages().filter((p) => p.book === book);
export const assets = () => json<Assets>("assets.json");
export const textOf = (p: { book: string; slug: string }) => read(`${p.book}/${p.slug}.html`);
