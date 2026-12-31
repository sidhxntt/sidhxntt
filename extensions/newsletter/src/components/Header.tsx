import Link from "next/link";
import { Menu, MenuButton } from "@/components/Menu";
import { Places } from "@/components/Places";
import { BASE } from "../lib/config";
import { AccountButton, SubscribeLink } from "./auth";

const LINKS = [
  { label: "Home", href: BASE },
  { label: "Series", href: `${BASE}#series` },
  { label: "Posts", href: `${BASE}#posts` },
  { label: "Topics", href: `${BASE}#topics` },
];

export function Header({ current }: { current?: "home" | "admin" }) {
  const links = LINKS.map((l) => ({ ...l, current: current === "home" && l.href === BASE }));
  const brand = (
    <Link className="nl-brand" href={BASE}>
      <span className="nl-brand__mark" aria-hidden="true" />
      <span className="nl-brand__name">
        SID&rsquo;s <span className="nl-brand__hand">newsletter</span>
      </span>
      <span className="sr-only">Newsletter home</span>
    </Link>
  );
  return (
    <>
      <header className="nl-header">
        <div className="wrap nl-header__inner">
          {brand}
          <nav className="nl-nav" aria-label="Newsletter">
            {links.map((l) => (
              <Link key={l.href} href={l.href} aria-current={l.current ? "page" : undefined}>
                {l.label}
              </Link>
            ))}
          </nav>
          <Places here="newsletter" />
          <div className="nl-header__end acct">
            <AccountButton />
            <SubscribeLink />
          </div>
          <MenuButton />
        </div>
      </header>
      <Menu
        here="newsletter"
        brand={brand}
        links={links}
        account={
          <div className="acct">
            <div className="acct__live">
              <AccountButton />
              <SubscribeLink />
            </div>
          </div>
        }
      />
    </>
  );
}

export function Footer() {
  return (
    <footer className="nl-footer">
      <div className="wrap nl-footer__inner">
        <p>Written by Siddhant Gupta</p>
        <p>
          More of my work at <a href="/">sidhxntt.dev</a>
        </p>
      </div>
    </footer>
  );
}
