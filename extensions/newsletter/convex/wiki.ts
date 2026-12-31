import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { query } from "./_generated/server";

// The wiki at /wiki. Queries only: it is published as it is, with no admin and
// no way to change it from the site.

const MAX_PAGES = 500; // per book; the larger one has 198
const MAX_HITS = 20;

const link = (p: Doc<"wikiPages">) => ({ slug: p.slug, title: p.title });

const card = (p: Doc<"wikiPages">) => ({
  book: p.book,
  slug: p.slug,
  title: p.title,
  section: p.section,
  group: p.group,
  icon: p.icon,
  cover: p.cover,
  coverPosition: p.coverPosition,
  summary: p.summary,
  minutes: p.minutes,
});

export type WikiCard = ReturnType<typeof card>;

/** Every page of a book, in reading order, without the text. */
export const book = query({
  args: { book: v.string() },
  handler: async (ctx, { book }) => {
    const pages = await ctx.db
      .query("wikiPages")
      .withIndex("by_book_and_order", (q) => q.eq("book", book))
      .take(MAX_PAGES);
    return pages.map(card);
  },
});

/** One page with its text and its neighbours. */
export const page = query({
  args: { book: v.string(), slug: v.string() },
  handler: async (ctx, { book, slug }) => {
    const found = await ctx.db
      .query("wikiPages")
      .withIndex("by_book_and_slug", (q) => q.eq("book", book).eq("slug", slug))
      .unique();
    const body = await ctx.db
      .query("wikiBodies")
      .withIndex("by_book_and_slug", (q) => q.eq("book", book).eq("slug", slug))
      .unique();
    if (!found || !body) return null;
    const [prev, next] = await Promise.all([
      ctx.db
        .query("wikiPages")
        .withIndex("by_book_and_order", (q) => q.eq("book", book).lt("order", found.order))
        .order("desc")
        .first(),
      ctx.db
        .query("wikiPages")
        .withIndex("by_book_and_order", (q) => q.eq("book", book).gt("order", found.order))
        .first(),
    ]);
    return {
      ...card(found),
      html: body.html,
      toc: body.toc,
      prev: prev && link(prev),
      next: next && link(next),
    };
  },
});

/** Pages whose title matches first, then pages whose text does. */
export const search = query({
  args: { text: v.string() },
  handler: async (ctx, { text }) => {
    const words = text.trim().slice(0, 100);
    if (!words) return [];
    const [titles, bodies] = await Promise.all([
      ctx.db.query("wikiPages").withSearchIndex("search_title", (q) => q.search("title", words)).take(8),
      ctx.db.query("wikiBodies").withSearchIndex("search_text", (q) => q.search("text", words)).take(MAX_HITS),
    ]);
    const hits = new Map(titles.map((p) => [`${p.book}/${p.slug}`, p]));
    for (const b of bodies) {
      const key = `${b.book}/${b.slug}`;
      if (hits.has(key) || hits.size >= MAX_HITS) continue;
      const p = await ctx.db
        .query("wikiPages")
        .withIndex("by_book_and_slug", (q) => q.eq("book", b.book).eq("slug", b.slug))
        .unique();
      if (p) hits.set(key, p);
    }
    return [...hits.values()].map(card);
  },
});

export const picture = query({
  args: { name: v.string() },
  handler: async (ctx, { name }) => {
    const found = await ctx.db
      .query("wikiPictures")
      .withIndex("by_name", (q) => q.eq("name", name))
      .unique();
    return found?.svg ?? null;
  },
});
