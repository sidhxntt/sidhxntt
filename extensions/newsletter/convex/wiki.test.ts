/// <reference types="vite/client" />
// @vitest-environment edge-runtime
import { convexTest } from "convex-test";
import { expect, it } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";
import * as wiki from "./wiki";

const modules = import.meta.glob("./**/*.*s");
const row = (slug: string, order: number) => ({
  book: "b", slug, title: `Page ${slug}`, section: "S", group: "G", order, icon: "", cover: "#ffffff", coverPosition: "50%", summary: "", minutes: 1,
});

it("lists a book in reading order and links each page to its neighbours", async () => {
  const t = convexTest(schema, modules);
  await t.run(async (ctx) => {
    for (const [slug, order] of [["three", 3], ["one", 1], ["two", 2]] as const) {
      await ctx.db.insert("wikiPages", row(slug, order));
      await ctx.db.insert("wikiBodies", { book: "b", slug, html: `<p>${slug}</p>`, toc: [], text: slug });
    }
  });
  expect((await t.query(api.wiki.book, { book: "b" })).map((p) => p.slug)).toEqual(["one", "two", "three"]);
  const two = await t.query(api.wiki.page, { book: "b", slug: "two" });
  expect([two?.prev?.slug, two?.next?.slug, two?.html]).toEqual(["one", "three", "<p>two</p>"]);
  expect((await t.query(api.wiki.page, { book: "b", slug: "one" }))?.prev).toBeNull();
  expect(await t.query(api.wiki.page, { book: "b", slug: "nope" })).toBeNull();
});

it("can only be read", () => {
  for (const f of Object.values(wiki)) expect((f as unknown as { isQuery?: boolean }).isQuery).toBe(true);
});
