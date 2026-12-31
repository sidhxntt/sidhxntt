import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { api } from "@nl-convex/_generated/api";
import { load } from "@nl/lib/server";
import { socialCards } from "@/lib/site-metadata";
import { anchor, BASE, bookBySlug, IMAGE, outline } from "./books";
import { Card, Footer, Header, Unavailable } from "./parts";

type Props = { params: Promise<{ book: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const book = bookBySlug((await params).book);
  if (!book) return { title: "Not found" };
  const url = `${BASE}/${book.slug}`;
  return { title: book.title, description: book.about, alternates: { canonical: url }, ...socialCards(book.title, book.about, url, IMAGE) };
}

// /wiki/<book>: every page of a book, by section.
export default async function BookPage({ params }: Props) {
  const book = bookBySlug((await params).book);
  if (!book) notFound();
  const res = await load(api.wiki.book, { book: book.slug });
  const pages = res.ok ? res.data : [];
  const sections = outline(pages);
  return (
    <>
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
        {pages.length === 0 && <Unavailable />}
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
    </>
  );
}
