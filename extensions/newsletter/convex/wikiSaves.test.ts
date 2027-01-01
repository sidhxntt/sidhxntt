// @vitest-environment edge-runtime
/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { expect, it } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.*s");

async function setup() {
  const t = convexTest(schema, modules);
  const reader = async (name: string) => {
    const id = await t.run((ctx) => ctx.db.insert("users", { name, email: `${name}@example.com` }));
    return t.withIdentity({ subject: `${id}|session-${id}` });
  };
  return { t, ann: await reader("ann"), ben: await reader("ben") };
}
const path = "system-design/load-balancer";

it("saves a wiki page once, for that reader only, and takes it back", async () => {
  const { t, ann, ben } = await setup();
  await ann.mutation(api.wikiSaves.set, { path, saved: true });
  await ann.mutation(api.wikiSaves.set, { path, saved: true });
  await ann.mutation(api.wikiSaves.set, { path: "computer-science/redis", saved: true });
  expect((await ann.query(api.wikiSaves.list, {})).map((s) => s.path)).toEqual(["computer-science/redis", path]);
  expect(await ann.query(api.wikiSaves.isSaved, { path })).toBe(true);

  expect(await ben.query(api.wikiSaves.isSaved, { path })).toBe(false);
  await ben.mutation(api.wikiSaves.set, { path, saved: false });
  expect(await ann.query(api.wikiSaves.isSaved, { path })).toBe(true);

  await ann.mutation(api.wikiSaves.set, { path, saved: false });
  expect(await ann.query(api.wikiSaves.isSaved, { path })).toBe(false);
  expect(await t.query(api.wikiSaves.list, {})).toEqual([]);
});

it("needs a signed-in reader and a wiki address", async () => {
  const { t, ann } = await setup();
  await expect(t.mutation(api.wikiSaves.set, { path, saved: true })).rejects.toThrow(/Sign in/);
  for (const bad of ["", "load-balancer", "a/b/c", "https://x.dev/a", "../a", `a/${"b".repeat(200)}`]) {
    await expect(ann.mutation(api.wikiSaves.set, { path: bad, saved: true })).rejects.toThrow(/page of the wiki/);
  }
});

it("stops at 500 saves", async () => {
  const { t, ann } = await setup();
  await ann.mutation(api.wikiSaves.set, { path, saved: true });
  await t.run(async (ctx) => {
    const { userId } = (await ctx.db.query("wikiSaves").first())!;
    for (let i = 0; i < 499; i++) await ctx.db.insert("wikiSaves", { userId, path: `b/p-${i}` });
  });
  await expect(ann.mutation(api.wikiSaves.set, { path: "b/one-more", saved: true })).rejects.toThrow(/up to 500/);
});
