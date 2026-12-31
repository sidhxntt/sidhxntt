/* eslint-disable @next/next/no-img-element -- covers are already sized by Unsplash */
import Link from "next/link";
import type { WikiCard } from "@nl-convex/wiki";
import { BASE, BOOKS, pageHref } from "./books";

const sized = (url: string, w: number) => (url.startsWith("https://images.unsplash.com/") ? `${url}?auto=format&fit=crop&q=70&w=${w}` : url);

/** A page's cover: a photo, or a plain colour with the page's icon. */
export function Cover({ page, wide = false }: { page: Pick<WikiCard, "cover" | "coverPosition" | "icon">; wide?: boolean }) {
  if (page.cover.startsWith("#")) {
    return (
      <span className="cover cover--plain" style={{ background: page.cover }} aria-hidden="true">
        {page.icon}
      </span>
    );
  }
  return (
    <span className="cover">
      <img
        src={sized(page.cover, wide ? 1400 : 480)}
        srcSet={wide ? undefined : `${sized(page.cover, 480)} 1x, ${sized(page.cover, 800)} 2x`}
        alt=""
        style={{ objectPosition: `center ${page.coverPosition}` }}
        loading={wide ? "eager" : "lazy"}
        decoding="async"
      />
    </span>
  );
}

export function Card({ page, showBook = false }: { page: WikiCard; showBook?: boolean }) {
  return (
    <Link className="card" href={pageHref(page)} prefetch={false}>
      <Cover page={page} />
      <span className="card__body">
        {showBook && <span className="card__book">{BOOKS.find((b) => b.slug === page.book)?.label}</span>}
        <span className="card__title">{page.title}</span>
        <span className="card__summary">{page.summary}</span>
        <span className="card__meta">{page.minutes} min read</span>
      </span>
    </Link>
  );
}

export function SearchForm({ value = "", id = "wiki-search", big = false }: { value?: string; id?: string; big?: boolean }) {
  return (
    <form className={big ? "search search--big" : "search"} action={`${BASE}/search`} role="search">
      <label className="nb-sr" htmlFor={id}>
        Search the wiki
      </label>
      <input id={id} name="q" type="search" defaultValue={value} placeholder={big ? "Search for a topic, like caching" : "Search"} autoComplete="off" />
      <button type="submit">{big ? "Search" : <span className="nb-sr">Search</span>}</button>
    </form>
  );
}

export function Header({ current, search = true }: { current?: string; search?: boolean }) {
  return (
    <header className="top">
      <Link className="top__brand" href={BASE}>
        <span className="top__dot" aria-hidden="true" />
        SID&rsquo;s <span className="nb-hand">wiki</span>
        <span className="nb-sr">, home</span>
      </Link>
      <nav className="top__nav" aria-label="Wiki">
        {BOOKS.map((b) => (
          <Link key={b.slug} href={`${BASE}/${b.slug}`} aria-current={current === b.slug ? "page" : undefined}>
            {b.label}
          </Link>
        ))}
        <a className="top__more" href="/newsletter">
          Newsletter
        </a>
        <a className="top__more" href="/">
          Website
        </a>
      </nav>
      {search && <SearchForm />}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="foot">
      <p>Written by Siddhant Gupta</p>
      <p>
        <a href="/newsletter">Newsletter</a> <a href="/">sidhxntt.dev</a>
      </p>
    </footer>
  );
}

export function Unavailable() {
  return (
    <div className="notice">
      <h2>The wiki didn&rsquo;t load</h2>
      <p>Refresh in a moment.</p>
    </div>
  );
}
