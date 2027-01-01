import { convexConfigured } from "@nl/lib/config";
import { anchor, BASE, bookBySlug, IMAGE, pageHref } from "./books";
import { pagesOf, textOf, type WikiPage as Page } from "./data";
import { Document } from "./document";
import { Cover, Footer, Header } from "./parts";

// /wiki/<book>/<page>: one page, with its chapter on the left and its contents
// on the right. The text is made by our own converter (../convert.ts) from the
// files in ../content, never from a visitor.
export function WikiPage({ page: p }: { page: Page }) {
  const book = bookBySlug(p.book)!;
  const pages = pagesOf(p.book);
  const at = pages.findIndex((x) => x.slug === p.slug);
  const [prev, next] = [pages[at - 1], pages[at + 1]];
  const chapter = pages.filter((x) => x.section === p.section && x.group === p.group);
  const sectionHref = `${BASE}/${book.slug}#${anchor(p.section)}`;
  const photo = p.cover.startsWith("https://");
  const image = photo ? { url: `${p.cover}?auto=format&fit=crop&q=75&w=1200&h=630`, alt: "" } : IMAGE;

  const chapterList = (
    <ol>
      {chapter.map((c) => (
        <li key={c.slug}>
          <a href={pageHref(c)} aria-current={c.slug === p.slug ? "page" : undefined}>
            {c.title}
          </a>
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
    <Document title={p.title} description={p.summary} path={pageHref(p)} image={image} photos={photo}>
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
                  <a href={BASE}>Wiki</a>
                </li>
                <li>
                  <a href={`${BASE}/${book.slug}`}>{book.title}</a>
                </li>
                <li>
                  <a href={sectionHref}>{p.section}</a>
                </li>
              </ol>
            </nav>
            <h1>
              <span className="paper__icon" aria-hidden="true">
                {p.icon}
              </span>
              {p.title}
            </h1>
            <div className="paper__meta">
              <span>{p.minutes} min read</span>
              {convexConfigured && (
                <>
                  <button type="button" className="save" aria-pressed="false" data-wiki-save={`${p.book}/${p.slug}`} data-acct-signin="">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M6.5 3.5h11a1 1 0 0 1 1 1v16l-6.5-4.2-6.5 4.2v-16a1 1 0 0 1 1-1Z" />
                    </svg>
                    <span>Save</span>
                  </button>
                  <a className="save__go" href="/newsletter/profile">
                    See it in your profile
                  </a>
                </>
              )}
            </div>
            <details className="contents">
              <summary>On this page</summary>
              {contents}
            </details>
            <div className="text" dangerouslySetInnerHTML={{ __html: textOf(p) }} />
            <nav className="turn" aria-label="Previous and next page">
              {prev ? (
                <a href={pageHref(prev)}>
                  <small>Previous</small>
                  {prev.title}
                </a>
              ) : (
                <span />
              )}
              {next && (
                <a className="turn__next" href={pageHref(next)}>
                  <small>Next</small>
                  {next.title}
                </a>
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
    </Document>
  );
}
