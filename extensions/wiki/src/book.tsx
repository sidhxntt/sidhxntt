import { anchor, BASE, outline, type Book } from "./books";
import { pagesOf } from "./data";
import { Document } from "./document";
import { Card, Footer, Header } from "./parts";

// /wiki/<book>: every page of a book, by section.
export function WikiBook({ book }: { book: Book }) {
  const sections = outline(pagesOf(book.slug));
  return (
    <Document title={book.title} description={book.about} path={`${BASE}/${book.slug}`} photos>
      <Header current={book.slug} />
      <main id="main" className="wrap">
        <section className="hero hero--book">
          <span className="nb-tape" style={{ "--c": book.tone } as React.CSSProperties}>
            {book.tape}
          </span>
          <h1>{book.title}</h1>
          <p>{book.about}</p>
          <nav aria-label="Sections">
            <ul className="jump">
              {sections.map((s) => (
                <li key={s.name}>
                  <a href={`#${anchor(s.name)}`}>
                    {s.name} <span>{s.count}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </section>
        {sections.map((s) => (
          <section key={s.name} className="section" aria-labelledby={anchor(s.name)}>
            <h2 id={anchor(s.name)}>{s.name}</h2>
            {s.groups.map((g) => (
              <div key={g.name} className="group">
                {g.name && <h3>{g.name}</h3>}
                <ul className="cards">
                  {g.pages.map((p) => (
                    <li key={p.slug}>
                      <Card page={p} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))}
      </main>
      <Footer />
    </Document>
  );
}
