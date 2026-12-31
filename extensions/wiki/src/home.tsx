import { anchor, BASE, BOOKS, outline, pageHref } from "./books";
import { allPages, pagesOf } from "./data";
import { Document } from "./document";
import { Footer, Header, SearchForm } from "./parts";

// /wiki: the two books and where to start.
export function WikiHome() {
  return (
    <Document path={BASE}>
      <Header search={false} />
      <main id="main" className="wrap">
        <section className="hero">
          <span className="nb-tape" style={{ "--c": "var(--nb-mint)" } as React.CSSProperties}>
            Two books, one path
          </span>
          <h1>Learn the basics, then build big systems</h1>
          <p>
            {allPages().length} pages on computer science and system design, in plain words, with drawings and
            code you can run.
          </p>
          <SearchForm big />
        </section>
        <div className="books">
          {BOOKS.map((b) => {
            const pages = pagesOf(b.slug);
            return (
              <section key={b.slug} className="book nb-sheet" aria-labelledby={`${b.slug}-title`}>
                <span className="nb-tape" style={{ "--c": b.tone } as React.CSSProperties}>
                  {b.tape}
                </span>
                <h2 id={`${b.slug}-title`}>
                  <a href={`${BASE}/${b.slug}`}>{b.title}</a>
                </h2>
                <p>{b.about}</p>
                <ul>
                  {outline(pages).map((s) => (
                    <li key={s.name}>
                      <a href={`${BASE}/${b.slug}#${anchor(s.name)}`}>
                        <span>{s.name}</span>
                        <span>{s.count}</span>
                      </a>
                    </li>
                  ))}
                </ul>
                <a className="nb-btn" href={pageHref(pages[0])}>
                  Start with page 1
                </a>
              </section>
            );
          })}
        </div>
      </main>
      <Footer />
    </Document>
  );
}
