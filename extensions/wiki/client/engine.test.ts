// @vitest-environment node
import { describe, expect, it } from "vitest";
import { buildWiki, searchIndex } from "../build";
import { near, Searcher, stem } from "./engine";

const wiki = buildWiki();
const { light, full } = searchIndex(wiki.pages, wiki.bodies);
const quick = new Searcher(light);
const deep = new Searcher(light);
deep.add(full);
const titles = (s: Searcher, q: string, n = 5) => s.search(q, n).map((h) => light.docs[h.doc][2]);

describe("search", () => {
  it("puts the page with that name first", () => {
    for (const title of ["Load balancer", "Redis", "Consistent Hashing", "Deadlocks", "Idempotency"]) {
      expect(titles(quick, title.toLowerCase())[0]).toBe(title);
      expect(titles(deep, title.toLowerCase())[0]).toBe(title);
    }
  });

  it("finds a page while its name is still being typed", () => {
    expect(titles(quick, "cach")[0]).toMatch(/^Cach/);
    for (const q of ["cachi", "cachin", "caching"]) expect(titles(quick, q)[0]).toBe("Caching Fundamentals");
  });

  it("forgives typing mistakes and a missing space", () => {
    expect(titles(quick, "kuberntes")[0]).toMatch(/Kubernetes/);
    expect(titles(quick, "indx").join()).toMatch(/Index/);
    expect(titles(quick, "loadbalancer")[0]).toBe("Load balancer");
  });

  it("goes to the heading when the title doesn't say it", () => {
    const [hit] = quick.search("two-phase commit", 1);
    expect(light.docs[hit.doc][2]).toBe("Distributed Transactions");
    const page = wiki.pages[hit.doc];
    expect(page.toc.map((t) => t.id)).toContain(hit.heading?.id);
  });

  it("finds words that are only in the text once that is loaded", () => {
    expect(quick.knows("websocket")).toBe(false);
    expect(deep.knows("websocket")).toBe(true);
    for (const h of deep.search("websocket", 5)) expect(wiki.bodies[h.doc].text.toLowerCase()).toContain("websocket");
  });

  it("answers odd searches with nothing, not an error", () => {
    for (const q of ["", "   ", "???", "zzzzqqq", "the", "\\ud83d", "a".repeat(500)]) expect(Array.isArray(deep.search(q, 5))).toBe(true);
    expect(deep.search("zzzzqqq", 5)).toEqual([]);
  });

  it("links every heading to an address that is on the page", () => {
    light.docs.forEach((d, i) => {
      for (const h of quick.search(d[2], 3)) if (h.heading) expect(wiki.bodies[h.doc].html).toContain(`id="${h.heading.id}"`);
      expect(d[1]).toBe(wiki.pages[i].slug);
    });
  });
});

it("treats forms of a word as one", () => {
  for (const group of [["cache", "caches", "caching", "cached"], ["query", "queries"], ["index", "indexes", "indexing"], ["scale", "scaling"], ["shard", "shards", "sharding"]]) {
    expect(new Set(group.map(stem)).size).toBe(1);
  }
  expect(stem("process")).toBe("process");
  expect(stem("string")).toBe("string");
});

it("counts typing mistakes", () => {
  expect(near("redis", "reids", 1)).toBe(true);
  expect(near("redis", "rds", 1)).toBe(false);
});
