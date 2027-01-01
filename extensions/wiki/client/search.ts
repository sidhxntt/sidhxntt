import { watchAccount } from "../../newsletter/src/lib/account";
import { rememberPressed } from "./pressed";
import { Searcher, type FullIndex, type Hit, type LightIndex } from "./engine";

// The wiki's only script: the search box, and getting the account menu when
// it's needed. The search box, on every page: results while typing, without a
// server. The index is fetched when a reader first goes to the box. If this
// never loads, the form still goes to /wiki/search.

const data = (document.currentScript as HTMLScriptElement).dataset;
const LIMIT = 7;
const PAGE_LIMIT = 40;

let light: LightIndex | undefined;
let full: FullIndex | undefined;
let searcher: Searcher | undefined;
let loading: Promise<void> | undefined;
let loadingFull: Promise<void> | undefined;

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
}
// a failed load is forgotten, so the next key press tries again
const load = () =>
  (loading ??= fetchJson<LightIndex>(data.light!).then(
    (index) => {
      light = index;
      searcher = new Searcher(index);
    },
    (error) => {
      loading = undefined;
      throw error;
    },
  ));
const loadFull = () =>
  (loadingFull ??= Promise.all([load(), fetchJson<FullIndex>(data.full!)]).then(
    ([, index]) => {
      full = index;
      searcher!.add(index);
    },
    (error) => {
      loadingFull = undefined;
      throw error;
    },
  ));

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...children);
  return node;
}

function hrefOf(doc: number, heading?: string) {
  const d = light!.docs[doc];
  return `/wiki/${light!.books[d[0]]}/${d[1]}${heading ? `#${encodeURIComponent(heading)}` : ""}`;
}

/* ── The list under the box ─────────────────────────────────────────────── */

function suggest(form: HTMLFormElement, input: HTMLInputElement) {
  const list = el("div", "found");
  list.id = `${input.id}-found`;
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", "Search results");
  list.hidden = true;
  const status = el("p", "nb-sr");
  status.setAttribute("role", "status");
  form.append(list, status);
  for (const [name, value] of Object.entries({ role: "combobox", "aria-expanded": "false", "aria-controls": list.id, "aria-autocomplete": "list" })) input.setAttribute(name, value);

  let active = -1;
  const options = () => [...list.children] as HTMLAnchorElement[];

  function mark(next: number) {
    const all = options();
    all[active]?.removeAttribute("aria-selected");
    active = next;
    const chosen = all[active];
    chosen?.setAttribute("aria-selected", "true");
    chosen?.scrollIntoView({ block: "nearest" });
    if (chosen) input.setAttribute("aria-activedescendant", chosen.id);
    else input.removeAttribute("aria-activedescendant");
  }
  function show(open: boolean) {
    list.hidden = !open;
    input.setAttribute("aria-expanded", String(open));
    if (!open) mark(-1);
  }

  function draw() {
    const text = input.value;
    mark(-1);
    if (!text.trim() || !searcher || !light) return show(false);
    const hits = searcher.search(text, LIMIT);
    // titles and headings don't answer this one, so look through the text as well
    if (!full && (hits.length < LIMIT || !searcher.knows(text))) loadFull().then(refresh, () => {});
    const rows = hits.map(({ doc, heading }) => {
      const d = light!.docs[doc];
      const row = el(
        "a",
        "found__row",
        el("span", "found__icon", d[4]),
        el("span", "found__title", d[2]),
        el("span", "found__where", heading ? heading.text : `${light!.labels[d[0]]}, ${light!.sections[d[3]]}`),
      );
      row.href = hrefOf(doc, heading?.id);
      return row;
    });
    const all = el("a", "found__all", hits.length > 0 ? `All results for “${text.trim()}”` : full ? "Nothing found. Try one word, or a more general one." : "Searching…");
    all.href = `/wiki/search?q=${encodeURIComponent(text.trim())}`;
    rows.push(all);
    rows.forEach((row, i) => {
      row.id = `${list.id}-${i}`;
      row.tabIndex = -1;
      row.setAttribute("role", "option");
    });
    list.replaceChildren(...rows);
    status.textContent = `${hits.length} result${hits.length === 1 ? "" : "s"}`;
    show(true);
  }
  // a late index must not open the list for someone who has moved on
  const refresh = () => {
    if (form.contains(document.activeElement)) draw();
  };

  const ready = () => void load().then(refresh, () => {});
  input.addEventListener("pointerenter", () => void load().catch(() => {}), { once: true });
  input.addEventListener("focus", ready);
  input.addEventListener("input", () => (searcher ? draw() : ready()));
  input.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    const count = options().length;
    if (e.key === "Escape" && !list.hidden) {
      e.preventDefault();
      show(false);
    } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && list.hidden) {
      e.preventDefault();
      draw();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      // one step past either end is the box itself
      const step = e.key === "ArrowDown" ? 1 : -1;
      const next = active + step;
      mark(next < -1 ? count - 1 : next >= count ? -1 : next);
    } else if (e.key === "Enter" && active >= 0 && !list.hidden) {
      e.preventDefault();
      options()[active].click();
    }
  });
  form.addEventListener("focusout", (e) => {
    if (!form.contains(e.relatedTarget as Node | null)) show(false);
  });
  // pressing on a result must not take the focus, or the list closes first
  list.addEventListener("mousedown", (e) => e.preventDefault());
  // coming back with the browser's back button
  addEventListener("pageshow", (e) => e.persisted && show(false));
}

/* ── /wiki/search ───────────────────────────────────────────────────────── */

function card(doc: number, heading: Hit["heading"]) {
  const d = light!.docs[doc];
  const cover = full!.covers[doc];
  let picture: HTMLElement;
  if (cover.startsWith("#")) {
    picture = el("span", "cover cover--plain", d[4]);
    picture.style.background = cover;
    picture.setAttribute("aria-hidden", "true");
  } else {
    const img = el("img", "");
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    const at = (w: number) => `${cover}?auto=format&fit=crop&q=70&w=${w}`;
    if (cover.startsWith("https:")) img.srcset = `${at(800)} 2x`;
    img.src = cover.startsWith("https:") ? at(480) : cover;
    picture = el("span", "cover", img);
  }
  const body = el("span", "card__body", el("span", "card__book", light!.labels[d[0]]), el("span", "card__title", d[2]), el("span", "card__summary", d[6]));
  if (heading) body.append(el("span", "card__part", `Go to: ${heading.text}`));
  body.append(el("span", "card__meta", `${d[5]} min read`));
  const link = el("a", "card", picture, body);
  link.href = hrefOf(doc, heading?.id);
  return el("li", "", link);
}

function resultsPage(results: HTMLElement, form: HTMLFormElement, input: HTMLInputElement) {
  const title = document.getElementById("search-title")!;
  const status = document.getElementById("search-status")!;
  const pageTitle = document.title;

  function draw() {
    const text = input.value.trim();
    title.textContent = text ? `Pages about “${text}”` : "Search the wiki";
    document.title = text ? `${text} — ${pageTitle}` : pageTitle;
    const hits = text && searcher ? searcher.search(input.value, PAGE_LIMIT) : [];
    results.replaceChildren(...hits.map((h) => card(h.doc, h.heading)));
    status.textContent = !text ? "" : hits.length > 0 ? `${hits.length === PAGE_LIMIT ? `The best ${PAGE_LIMIT}` : hits.length} ${hits.length === 1 ? "page" : "pages"}` : "Nothing found. Try one word, or a more general one.";
  }
  const start = () => {
    if (input.value.trim() && !full) status.textContent = "Searching…";
    return loadFull().then(draw, () => {
      status.textContent = "Search didn’t load. Check your connection and try again.";
    });
  };
  const fromAddress = () => {
    input.value = (new URLSearchParams(location.search).get("q") ?? "").slice(0, 100);
    void start();
  };
  input.addEventListener("input", () => {
    const text = input.value.trim();
    history.replaceState(null, "", text ? `?q=${encodeURIComponent(text)}` : location.pathname);
    void start();
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    void start();
  });
  fromAddress();
}

/* ── Sign in ────────────────────────────────────────────────────────────── */

// Save asks a visitor to sign in first (it's a data-acct-signin button until the
// account code takes over), and the page is saved once they're back
document.addEventListener(
  "click",
  (e) => {
    const save = (e.target as Element).closest?.<HTMLElement>("[data-wiki-save][data-acct-signin]");
    if (save) rememberPressed(save.dataset.wikiSave!);
  },
  true,
);

watchAccount(async (signIn) => {
  const { mount } = (await import(data.account!)) as typeof import("./account");
  mount(signIn);
});

/* ── Start ──────────────────────────────────────────────────────────────── */

const boxes: HTMLInputElement[] = [];
const results = document.getElementById("search-results");
for (const form of document.querySelectorAll<HTMLFormElement>("form.search")) {
  const input = form.querySelector("input")!;
  boxes.push(input);
  if (results && form.classList.contains("search--big")) resultsPage(results, form, input);
  else suggest(form, input);
}

// "/" or Cmd/Ctrl+K goes to the box
document.addEventListener("keydown", (e) => {
  const target = e.target as HTMLElement;
  const writing = target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
  const slash = e.key === "/" && !writing && !e.metaKey && !e.ctrlKey && !e.altKey;
  if (!slash && !(e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey)) return;
  e.preventDefault();
  // on a narrow window the only one is in the menu
  const input = boxes.find((b) => b.offsetParent !== null) ?? boxes[boxes.length - 1];
  if (input.offsetParent === null) document.getElementById("menu")?.showPopover();
  input.focus();
  input.select();
});
