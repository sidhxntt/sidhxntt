"use client";

import { useEffect, useState } from "react";
import { AccountSlot } from "@nl/components/AccountSlot";
import { Menu, MenuButton } from "../Menu";
import { Places } from "../Places";

// The site's bar, always on screen: the section you're reading is the yellow
// tab, and the coloured ones lead to the newsletter and the wiki. On phones all
// of it is in the menu.

type Link = { label: string; href: string };

export function SiteNav({
  links,
  resume,
  heroId = "top",
}: {
  links: Link[];
  resume: Link;
  heroId?: string;
}) {
  const [active, setActive] = useState<string | null>(null);

  // the section in the middle of the screen is the current one; none on the hero
  useEffect(() => {
    const sections = links
      .map((l) => (l.href.startsWith("#") ? document.getElementById(l.href.slice(1)) : null))
      .filter((s): s is HTMLElement => !!s);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(`#${e.target.id}`);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    sections.forEach((s) => io.observe(s));
    const hero = document.getElementById(heroId);
    if (hero) io.observe(hero);
    return () => io.disconnect();
  }, [links, heroId]);

  const brand = (
    <a className="snav__home" href={`#${heroId}`} aria-label="Back to the top">
      <i aria-hidden />
      <span>SID</span>
    </a>
  );

  return (
    <>
      <header className="snav">
        <div className="snav__bar">
          {brand}
          <nav className="snav__tabs" aria-label="Sections">
            <ul>
              {links.map((l, i) => (
                <li key={l.href} data-on={active === l.href}>
                  <a href={l.href} aria-current={active === l.href ? "location" : undefined}>
                    <span className="snav__ico" data-i={i % 4} aria-hidden />
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <Places here="website" />
          <div className="snav__end">
            <a className="snav__resume" href={resume.href} target="_blank" rel="noopener">
              {resume.label}
            </a>
            <AccountSlot />
            <MenuButton />
          </div>
        </div>
      </header>
      <Menu here="website" brand={brand} links={[...links, { ...resume, external: true }]} account={<AccountSlot />} />
    </>
  );
}
