import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { api } from "@nl-convex/_generated/api";
import { load } from "@nl/lib/server";
import { socialCards } from "@/lib/site-metadata";
import { anchor, BASE, bookBySlug, IMAGE, pageHref } from "./books";
import { Cover, Footer, Header, Unavailable } from "./parts";

type Props = { params: Promise<{ book: string; slug: string }> };

const get = async (params: Props["params"]) => {
  const { book, slug } = await params;
  return load(api.wiki.page, { book, slug });
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const res = await get(params);
  if (!res.ok || !res.data) return { title: "Not found" };
  const p = res.data;
  const url = pageHref(p);
  const image = p.cover.startsWith("https://") ? { url: `${p.cover}?auto=format&fit=crop&q=75&w=1200&h=630`, alt: "" } : IMAGE;
  return { title: p.title, description: p.summary, alternates: { canonical: url }, ...socialCards(p.title, p.summary, url, image) };
}

// /wiki/<book>/<page>: one page, with its chapter on the left and its contents
// on the right. The text is made by our own converter (../convert.ts) from the
// files in ../content, never from a visitor.
export default async function WikiPage({ params }: Props) {
  const res = await get(params);
  if (res.ok && !res.data) notFound();
  const { book: bookSlug } = await params;
  const book = bookBySlug(bookSlug);
  if (!book) notFound();
  if (!res.ok || !res.data) {
    return (
      <>
        <Header current={book.slug} />
        <main id="main" className="wrap">
          <Unavailable />
        </main>
        <Footer />
      </>
    );
  }
  const p = res.data;
  const all = await load(api.wiki.book, { book: book.slug });
  const chapter = (all.ok ? all.data : []).filter((x) => x.section === p.section && x.group === p.group);
  const sectionHref = `${BASE}/${book.slug}#${anchor(p.section)}`;

  const chapterList = (
    <ol>
      {chapter.map((c) => (
        <li key={c.slug}>
          <Link href={pageHref(c)} prefetch={false} aria-current={c.slug === p.slug ? "page" : undefined}>
            {c.title}
          </Link>
        </li>
      ))}
    </ol>
  );
  const contents = (
    <ol>
      {p.toc.map((t) => (
        <li key={t.id}>
          <a href={`#${t.id}`}>{t.text}</a>
        </li>
      ))}
    </ol>
  );

  return (
    <>
      <Header current={book.slug} />
      <main id="main" className="reader">
        <nav className="side" aria-label={`Pages in ${p.group || p.section}`}>
          <p className="side__title">{p.group || p.section}</p>
          {chapterList}
        </nav>
        <article className="paper">
          <Cover page={p} wide />
          <div className="paper__in">
            <nav aria-label="Breadcrumb">
              <ol className="crumbs">
                <li>
                  <Link href={BASE}>Wiki</Link>
                </li>
                <li>
                  <Link href={`${BASE}/${book.slug}`}>{book.title}</Link>
                </li>
                <li>
                  <Link href={sectionHref}>{p.section}</Link>
                </li>
              </ol>
            </nav>
            <h1>
              <span className="paper__icon" aria-hidden="true">
                {p.icon}
              </span>
              {p.title}
            </h1>
            <p className="paper__meta">{p.minutes} min read</p>
            <details className="contents">
              <summary>On this page</summary>
              {contents}
            </details>
            <div className="text" dangerouslySetInnerHTML={{ __html: p.html }} />
            <nav className="turn" aria-label="Previous and next page">
              {p.prev ? (
                <Link href={pageHref({ book: book.slug, slug: p.prev.slug })}>
                  <small>Previous</small>
                  {p.prev.title}
                </Link>
              ) : (
                <span />
              )}
              {p.next && (
                <Link className="turn__next" href={pageHref({ book: book.slug, slug: p.next.slug })}>
                  <small>Next</small>
                  {p.next.title}
                </Link>
              )}
            </nav>
          </div>
        </article>
        <nav className="side side--right" aria-label="On this page">
          <p className="side__title">On this page</p>
          {contents}
        </nav>
      </main>
      <Footer />
    </>
  );
}
