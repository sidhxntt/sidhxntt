// The three places that make up the site, as coloured index tabs on every bar:
// they lead somewhere else, unlike the plain tabs next to them. Styles: bar.css.

const PLACES = [
  { id: "newsletter", label: "Newsletter", href: "/newsletter" },
  { id: "wiki", label: "Wiki", href: "/wiki" },
  { id: "website", label: "Website", href: "/" },
] as const;

export type Place = (typeof PLACES)[number]["id"];

/** Links to the places you're not in. */
export function Places({ here }: { here: Place }) {
  return (
    <nav className="places" aria-label="Siddhant's other pages">
      {PLACES.filter((p) => p.id !== here).map((p) => (
        // each place is its own document, so this is a plain link
        <a key={p.id} href={p.href} data-place={p.id}>
          {p.label}
        </a>
      ))}
    </nav>
  );
}
