import { BASE } from "./books";
import { Document } from "./document";
import { Footer, Header, SearchForm } from "./parts";

// /wiki/search?q=…: one page for every search. The browser reads the words from
// the address and fills in the results: ../client/search.ts
export function WikiSearch() {
  return (
    <Document title="Search" path={`${BASE}/search`} index={false} photos>
      <Header search={false} />
      <main id="main" className="wrap">
        <section className="hero hero--search">
          <h1 id="search-title">Search the wiki</h1>
          <SearchForm big />
          <p id="search-status" role="status" />
          <noscript>
            <p>
              Search needs JavaScript. Both books list all their pages: <a href={`${BASE}/computer-science`}>Computer science</a> and{" "}
              <a href={`${BASE}/system-design`}>System design</a>.
            </p>
          </noscript>
        </section>
        <ul className="cards" id="search-results" />
      </main>
      <Footer />
    </Document>
  );
}
