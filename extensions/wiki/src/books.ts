// The two books, in the order they are meant to be read.
export const BASE = "/wiki";
export const TITLE = "Siddhant's wiki";
export const DESCRIPTION =
  "Computer science fundamentals and system design, explained in plain words by Siddhant Gupta, with drawings and code you can run.";
export const IMAGE = { url: "/og/wiki.jpg", alt: "Learn the basics, then build big systems: Siddhant's wiki, on lined notebook paper." };

export type Book = { slug: string; title: string; label: string; tape: string; tone: string; about: string };

export const BOOKS: Book[] = [
  {
    slug: "computer-science",
    title: "Computer Science Fundamentals",
    label: "Computer science",
    tape: "Book 1: start here",
    tone: "var(--nb-tape-yellow)",
    about: "How one thing works: a processor, a lock, an index, a network packet, a language model.",
  },
  {
    slug: "system-design",
    title: "System Design",
    label: "System design",
    tape: "Book 2",
    tone: "var(--nb-note-blue)",
    about: "How to combine those things into something that survives a million users.",
  },
];

export const bookBySlug = (slug: string) => BOOKS.find((b) => b.slug === slug);
export const pageHref = (p: { book: string; slug: string }) => `${BASE}/${p.book}/${p.slug}`;
export const anchor = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Pages by section, then by group, both in reading order. */
export function outline<T extends { section: string; group: string }>(pages: T[]) {
  const sections = new Map<string, Map<string, T[]>>();
  for (const p of pages) {
    const groups = sections.get(p.section) ?? new Map<string, T[]>();
    groups.set(p.group, [...(groups.get(p.group) ?? []), p]);
    sections.set(p.section, groups);
  }
  return [...sections].map(([name, groups]) => ({
    name,
    count: [...groups.values()].reduce((n, g) => n + g.length, 0),
    groups: [...groups].map(([group, items]) => ({ name: group, pages: items })),
  }));
}
