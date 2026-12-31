import Link from "next/link";
import { api } from "@nl-convex/_generated/api";
import { load } from "@nl/lib/server";
import { anchor, BASE, BOOKS, outline } from "./books";
import { Footer, Header, SearchForm, Unavailable } from "./parts";

// /wiki: the two books and where to start.
export default async function WikiHome() {
  const books = await Promise.all(BOOKS.map(async (b) => ({ ...b, res: await load(api.wiki.book, { book: b.slug }) })));
  const total = books.reduce((n, b) => n + (b.res.ok ? b.res.data.length : 0), 0);
  return (
    <>
      <Header search={false} />
      <main id="main" className="wrap">
        <section className="hero">
          <span className="nb-tape" style={{ "--c": "var(--nb-mint)" } as React.CSSProperties}>
            Two books, one path
          </span>
          <h1>Learn the basics, then build big systems</h1>
          <p>
            {total > 0 ? `${total} pages` : "Notes"} on computer science and system design, in plain words, with drawings and
            code you can run.
          </p>
          <SearchForm big />
        </section>
        {total === 0 && <Unavailable />}
        <div className="books">
          {books.map((b) => {
            const sections = outline(b.res.ok ? b.res.data : []);
            if (!b.res.ok || sections.length === 0) return null;
            const first = b.res.data[0];
            return (
              <section key={b.slug} className="book nb-sheet" aria-labelledby={`${b.slug}-title`}>
                <span className="nb-tape" style={{ "--c": b.tone } as React.CSSProperties}>
                  {b.tape}
                </span>
                <h2 id={`${b.slug}-title`}>
                  <Link href={`${BASE}/${b.slug}`}>{b.title}</Link>
                </h2>
                <p>{b.about}</p>
                <ul>
                  {sections.map((s) => (
                    <li key={s.name}>
                      <Link href={`${BASE}/${b.slug}#${anchor(s.name)}`}>
                        <span>{s.name}</span>
                        <span>{s.count}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link className="nb-btn" href={`${BASE}/${b.slug}/${first.slug}`}>
                  Start with page 1
                </Link>
              </section>
            );
          })}
        </div>
      </main>
      <Footer />
    </>
  );
}
