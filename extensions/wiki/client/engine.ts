// Search over the wiki, shared by the build and the browser. The browser scores
// titles, headings and summaries itself, which is quicker than downloading the
// scores. The full text is scored at build time, and only its scores are sent.

/** A heading's words, and its address when that isn't just slug(words). */
export type Heading = string | [text: string, id: string];
export type Doc = [book: number, slug: string, title: string, section: number, icon: string, minutes: number, summary: string, headings: Heading[]];

/** Sorted words, and for each one a flat list of: gap to the next page number, score. */
export type Postings = { words: string; hits: number[][] };
export type LightIndex = { books: string[]; labels: string[]; sections: string[]; docs: Doc[] };
export type FullIndex = Postings & { covers: string[] };

export type Hit = { doc: number; heading: { id: string; text: string } | null };

export const slug = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "part";
const textOf = (h: Heading) => (typeof h === "string" ? h : h[0]);

const STOP = new Set("a an and are as at be by do does for from how i in is it of on or that the this to what when where which who why with you your".split(" "));

export const words = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .match(/[\p{L}\p{N}]+(?:\+\+|#)?/gu) ?? [];

/** caching, caches and cache are the same word here. */
export function stem(word: string): string {
  if (word.length < 4 || /\d/.test(word)) return word;
  let w = word;
  if (w.endsWith("ies") && w.length > 4) w = `${w.slice(0, -3)}y`;
  else if (w.endsWith("s") && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
  const cut = /^(.*[aeiouy].*?)(?:ing|ed)$/.exec(w)?.[1];
  if (cut && cut.length >= 3) w = cut.replace(/([^lsz])\1$/, "$1");
  return w.length > 4 && w.endsWith("e") ? w.slice(0, -1) : w;
}

/** Scores every word on every page (BM25, by where the word is). */
export function postings(docs: { text: string; weight: number }[][]): Postings {
  const lengths = docs.map((fields) => fields.map((f) => words(f.text).length));
  const averages = docs[0].map((_, f) => lengths.reduce((n, l) => n + l[f], 0) / docs.length || 1);
  const index = new Map<string, Map<number, number[]>>();
  docs.forEach((fields, doc) =>
    fields.forEach((field, f) => {
      for (const word of words(field.text)) {
        const s = stem(word);
        if (s.length > 30) continue;
        const pages = index.get(s) ?? new Map<number, number[]>();
        const counts = pages.get(doc) ?? fields.map(() => 0);
        counts[f]++;
        pages.set(doc, counts);
        index.set(s, pages);
      }
    }),
  );
  const sorted = [...index].sort(([a], [b]) => (a < b ? -1 : 1));
  return {
    words: sorted.map(([w]) => w).join(" "),
    hits: sorted.map(([, pages]) => {
      const idf = Math.log(1 + (docs.length - pages.size + 0.5) / (pages.size + 0.5));
      let last = 0;
      return [...pages].flatMap(([doc, counts]) => {
        const score = counts.reduce((n, tf, f) => n + (docs[doc][f].weight * tf * 2.2) / (tf + 1.2 * (0.25 + (0.75 * lengths[doc][f]) / averages[f])), 0);
        const gap = doc - last;
        last = doc;
        return [gap, Math.max(1, Math.round(idf * score))];
      });
    }),
  };
}

/** Whether a and b are at most max typing mistakes apart (swapped letters count as one). */
export function near(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  let before: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      let cost = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (same ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cost = Math.min(cost, before[j - 2] + 1);
      row.push(cost);
      if (cost < best) best = cost;
    }
    if (best > max) return false;
    before = last;
    last = row;
  }
  return last[b.length] <= max;
}

const half = (word: string, stemmed: string) => word.startsWith(stemmed) && /^(i|in|ing|e|ed|es|s)$/.test(word.slice(stemmed.length));

export class Searcher {
  private lists: { words: string[]; hits: number[][] }[] = [];
  private titles: string[];
  private headings: { doc: number; at: number; text: string; stems: string[] }[] = [];

  constructor(private light: LightIndex) {
    this.add(
      postings(
        light.docs.map((d) => [
          { text: d[2], weight: 10 },
          { text: d[7].map(textOf).join(" "), weight: 3 },
          { text: d[6], weight: 2 },
        ]),
      ),
    );
    this.titles = light.docs.map((d) => words(d[2]).join(" "));
    light.docs.forEach((d, doc) =>
      d[7].forEach((h, at) => {
        const list = words(textOf(h));
        this.headings.push({ doc, at, text: list.join(" "), stems: list.map(stem) });
      }),
    );
  }

  /** Adds more words to look in: the full text, once it has loaded. */
  add(p: Postings) {
    this.lists.push({ words: p.words.split(" "), hits: p.hits });
  }

  /** Pages for one word of the search, with how well each fits. */
  private pagesFor(word: string, typing: boolean) {
    const found = new Map<number, number>();
    const s = stem(word);
    const take = (hits: number[], factor: number) => {
      let doc = 0;
      for (let i = 0; i < hits.length; i += 2) {
        doc += hits[i];
        found.set(doc, Math.max(found.get(doc) ?? 0, hits[i + 1] * factor));
      }
    };
    for (const list of this.lists) {
      list.words.forEach((w, i) => {
        if (w === s) take(list.hits[i], 1);
        else if (w.length > 1 && s.length > 1 && w.startsWith(s)) take(list.hits[i], typing ? 0.7 : 0.35);
        else if (typing && w.length > 3 && half(word, w)) take(list.hits[i], 0.9);
      });
    }
    // only a word that is in no page at all is treated as a typing mistake
    if (found.size === 0 && s.length > 3) {
      for (let max = 1; max <= (s.length > 6 ? 2 : 1) && found.size === 0; max++) {
        for (const list of this.lists) {
          list.words.forEach((w, i) => {
            if (w.length < 3) return;
            if (near(s, w, max)) take(list.hits[i], 0.4);
            else if (typing && w.length > s.length && near(s, w.slice(0, s.length), max)) take(list.hits[i], 0.05);
          });
        }
      }
    }
    return found;
  }

  /** Whether every word of a search is one of the words loaded so far. */
  knows(query: string) {
    return words(query).every((word) => {
      const s = stem(word);
      return this.lists.some((l) => l.words.some((w) => w.startsWith(s)));
    });
  }

  /** "loadbalancer" as "load balancer", when only the two halves are words here. */
  private split(word: string): string[] {
    const known = this.lists[0].words;
    if (word.length < 7 || this.knows(word)) return [word];
    for (let i = word.length - 3; i >= 3; i--) {
      const halves = [word.slice(0, i), word.slice(i)];
      if (halves.every((h) => known.includes(stem(h)))) return halves;
    }
    return [word];
  }

  search(query: string, limit: number): Hit[] {
    const typed = words(query.slice(0, 100)).slice(0, 8).flatMap((w) => this.split(w));
    if (typed.length === 0) return [];
    const useful = typed.filter((w) => !STOP.has(w));
    const terms = useful.length > 0 ? useful : typed;
    const typing = !/\s$/.test(query);
    const totals = new Map<number, { terms: number; score: number }>();
    terms.forEach((word, i) => {
      for (const [doc, score] of this.pagesFor(word, typing && i === terms.length - 1)) {
        const t = totals.get(doc) ?? { terms: 0, score: 0 };
        totals.set(doc, { terms: t.terms + 1, score: t.score + score });
      }
    });

    const phrase = typed.join(" ");
    const stems = terms.map(stem);
    const heads = new Map<number, { at: number; score: number }>();
    for (const h of this.headings) {
      const t = totals.get(h.doc);
      if (!t) continue;
      const all = stems.every((s) => h.stems.some((w) => w === s || (s.length > 2 && w.startsWith(s))));
      if (!all) continue;
      // a short heading that is just these words beats a long one with them in it
      const score = (h.text.includes(phrase) ? 30 : 10) + 20 / h.stems.length;
      if (score > (heads.get(h.doc)?.score ?? 0)) heads.set(h.doc, { at: h.at, score });
    }

    return [...totals]
      .map(([doc, t]) => {
        const title = this.titles[doc];
        let score = t.score + (heads.get(doc)?.score ?? 0);
        const whole = title === phrase || title.split(" ").map(stem).join(" ") === typed.map(stem).join(" ");
        if (whole) score += 1000;
        else if (title.startsWith(phrase)) score += 200;
        else if (title.includes(phrase)) score += 100;
        return { doc, terms: t.terms, score, inTitle: whole || title.includes(phrase) };
      })
      .sort((a, b) => b.terms - a.terms || b.score - a.score || a.doc - b.doc)
      .slice(0, limit)
      .map(({ doc, inTitle }) => {
        const at = inTitle ? undefined : heads.get(doc)?.at;
        if (at === undefined) return { doc, heading: null };
        const h = this.light.docs[doc][7][at];
        return { doc, heading: { text: textOf(h), id: typeof h === "string" ? slug(h) : h[1] } };
      });
  }
}
