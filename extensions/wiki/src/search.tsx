import type { Metadata } from "next";
import { api } from "@nl-convex/_generated/api";
import { load } from "@nl/lib/server";
import { Card, Footer, Header, SearchForm, Unavailable } from "./parts";

export const metadata: Metadata = { title: "Search", robots: { index: false } };

type Props = { searchParams: Promise<{ q?: string | string[] }> };

// /wiki/search?q=…
export default async function WikiSearch({ searchParams }: Props) {
  const { q } = await searchParams;
  const text = (Array.isArray(q) ? q[0] : (q ?? "")).trim().slice(0, 100);
  const res = text ? await load(api.wiki.search, { text }) : null;
  const hits = res?.ok ? res.data : [];
  return (
    <>
      <Header search={false} />
      <main id="main" className="wrap">
        <section className="hero hero--search">
          <h1>{text ? `Pages about “${text}”` : "Search the wiki"}</h1>
          <SearchForm big value={text} />
        </section>
        {res && !res.ok && <Unavailable />}
        {res?.ok && hits.length === 0 && (
          <div className="notice">
            <h2>Nothing found</h2>
            <p>Try one word, or a more general one.</p>
          </div>
        )}
        <ul className="cards">
          {hits.map((p) => (
            <li key={`${p.book}/${p.slug}`}>
              <Card page={p} showBook />
            </li>
          ))}
        </ul>
      </main>
      <Footer />
    </>
  );
}
