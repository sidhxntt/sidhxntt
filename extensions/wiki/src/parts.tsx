/* eslint-disable @next/next/no-img-element, @next/next/no-html-link-for-pages -- plain HTML pages, with pictures already sized */
import { AccountSlot } from "@nl/components/AccountSlot";
import { Menu, MenuButton } from "@/components/Menu";
import { Places } from "@/components/Places";
import { BASE, BOOKS, pageHref } from "./books";
import { assets, type WikiPage } from "./data";

const WIDTHS = [480, 800, 1400];

/** The same cover at each width. */
function sizes(cover: string) {
  const local = assets().covers[cover];
  if (local) return local;
  return WIDTHS.map((width) => ({ width, src: `${cover}?auto=format&fit=crop&q=70&w=${width}` }));
}

/** A page's cover: a photo, or a plain colour with the page's icon. */
export function Cover({ page, wide = false }: { page: Pick<WikiPage, "cover" | "coverPosition" | "icon">; wide?: boolean }) {
  if (page.cover.startsWith("#")) {
    return (
      <span className="cover cover--plain" style={{ background: page.cover }} aria-hidden="true">
        {page.icon}
      </span>
    );
  }
  const [small, medium, large] = sizes(page.cover);
  const style = page.coverPosition === "50%" ? undefined : { objectPosition: `center ${page.coverPosition}` };
  return (
    <span className="cover">
      {wide ? (
        <img
          src={large.src}
          srcSet={[small, medium, large].map((s) => `${s.src} ${s.width}w`).join(", ")}
          // phones have very dense screens; two thirds of that is as sharp as a photo needs
          sizes="(max-width: 860px) 67vw, 800px"
          alt=""
          style={style}
          fetchPriority="high"
        />
      ) : (
        <img src={small.src} srcSet={`${medium.src} 2x`} alt="" style={style} loading="lazy" decoding="async" />
      )}
    </span>
  );
}

// the search page draws the same card in the browser: ../client/search.ts
export function Card({ page }: { page: WikiPage }) {
  return (
    <a className="card" href={pageHref(page)}>
      <Cover page={page} />
      <span className="card__body">
        <span className="card__title">{page.title}</span>
        <span className="card__summary">{page.summary}</span>
        <span className="card__meta">{page.minutes} min read</span>
      </span>
    </a>
  );
}

// ../client/search.ts adds the list of results under it
export function SearchForm({ big = false, id = "wiki-search" }: { big?: boolean; id?: string }) {
  return (
    <form className={big ? "search search--big" : "search"} action={`${BASE}/search`} role="search">
      <label className="nb-sr" htmlFor={id}>
        Search the wiki
      </label>
      <input id={id} name="q" type="search" maxLength={100} placeholder={big ? "Search for a topic, like caching" : "Search"} autoComplete="off" />
      <button type="submit">{big ? "Search" : <span className="nb-sr">Search</span>}</button>
    </form>
  );
}

export function Header({ current, search = true }: { current?: string; search?: boolean }) {
  const brand = (
    <a className="top__brand" href={BASE}>
      <span className="top__dot" aria-hidden="true" />
      SID&rsquo;s <span className="nb-hand">wiki</span>
      <span className="nb-sr">, home</span>
    </a>
  );
  const links = BOOKS.map((b) => ({ label: b.label, href: `${BASE}/${b.slug}`, current: current === b.slug }));
  return (
    <>
      <header className="top">
        {brand}
        <nav className="top__nav" aria-label="Wiki">
          {links.map((l) => (
            <a key={l.href} href={l.href} aria-current={l.current ? "page" : undefined}>
              {l.label}
            </a>
          ))}
        </nav>
        <Places here="wiki" />
        {search && <SearchForm />}
        <AccountSlot />
        <MenuButton />
      </header>
      <Menu here="wiki" brand={brand} links={links} account={<AccountSlot />}>
        <SearchForm id="menu-search" />
      </Menu>
    </>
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
