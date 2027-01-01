import { act } from "react";
import { getFunctionName, type FunctionReference } from "convex/server";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";

// The Saved tab: newsletter posts and wiki pages in one list.

const post = { id: "p1", kind: "post", title: "A post", path: ["blogs", "a-post"], coverUrl: null, topic: "AI", publishedAt: 1, readingMinutes: 3, savedAt: 200 };
const profile = { name: "Ann", email: null, image: null, joinedAt: 1, saved: [post], liked: [], comments: [] };
let saves: { path: string; savedAt: number }[] = [];
const calls: [string, unknown][] = [];

vi.mock("convex/react", () => ({
  useConvexAuth: () => ({ isAuthenticated: true, isLoading: false }),
  useQuery: (q: FunctionReference<"query">) => (getFunctionName(q) === "wikiSaves:list" ? saves : profile),
  useMutation: (m: FunctionReference<"mutation">) => {
    const run = Object.assign(async (args: unknown) => void calls.push([getFunctionName(m), args]), { withOptimisticUpdate: () => run });
    return run;
  },
}));
vi.mock("@convex-dev/auth/react", () => ({ useAuthActions: () => ({ signIn: vi.fn(), signOut: vi.fn() }) }));
vi.mock("../lib/config", async (original) => ({ ...(await original<object>()), convexConfigured: true }));

const { Profile } = await import("./Profile");
const cards = {
  "system-design/redis": { title: "Redis", from: "Wiki, System design", icon: "🧰", minutes: 6, cover: "#b9cdf6" },
  "computer-science/http": { title: "HTTP", from: "Wiki, Computer science", icon: "🌐", minutes: 7, cover: "https://images.unsplash.com/x" },
};

let root: Root;
let host: HTMLDivElement;
beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});
beforeEach(() => {
  calls.length = 0;
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});
const render = () => act(async () => root.render(<Profile wikiCards="/wiki/assets/cards.json" />));
const titles = () => [...host.querySelectorAll(".row__title")].map((e) => e.textContent);

it("lists posts and wiki pages together, the latest saved first, without pages that are gone", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => cards })));
  saves = [
    { path: "system-design/redis", savedAt: 300 },
    { path: "system-design/a-page-that-is-gone", savedAt: 250 },
    { path: "computer-science/http", savedAt: 100 },
  ];
  await render();
  expect(titles()).toEqual(["Redis", "A post", "HTTP"]);
  expect(host.querySelector(".tabs__count")!.textContent).toBe("3");
  expect([...host.querySelectorAll("a.row")].map((a) => a.getAttribute("href"))).toEqual(["/wiki/system-design/redis", "/newsletter/blogs/a-post", "/wiki/computer-science/http"]);

  act(() => host.querySelector<HTMLButtonElement>('[aria-label="Remove Redis from saved"]')!.click());
  expect(calls).toEqual([["wikiSaves:set", { path: "system-design/redis", saved: false }]]);
});

it("doesn't fetch the wiki's titles when nothing from it is saved", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  saves = [];
  await render();
  expect(titles()).toEqual(["A post"]);
  expect(fetch).not.toHaveBeenCalled();
});

it("still shows the posts when the wiki's titles don't load", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("offline"))));
  saves = [{ path: "system-design/redis", savedAt: 300 }];
  await render();
  expect(titles()).toEqual(["A post"]);
});
