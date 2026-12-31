import type { Metadata, Viewport } from "next";
import "@fontsource/silkscreen/400.css";
import "@fontsource/reenie-beanie/400.css";
import "@fontsource-variable/inter-tight/wght.css";
import { profile } from "@/data/portfolio";
import { JSON_LD, SITE_DESCRIPTION, baseMetadata, socialCards } from "@/lib/site-metadata";
import { MENU_SCRIPT } from "@/components/Menu";
import { MARK_SIGNED_IN } from "@nl/lib/account";
import "@/styles/notebook.css";
import "@/styles/bar.css";
import "./landing.css";

// Root layout for the site at /: the notebook (src/styles/notebook.css),
// which is light only, like paper. Separate from the newsletter's root
// layout, so the two never share styles or scroll behaviour.

const TITLE = `${profile.name} — ${profile.role}`;

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f1f2ee",
};

export const metadata: Metadata = {
  ...baseMetadata,
  title: { default: TITLE, template: `%s — ${profile.name}` },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  ...socialCards(TITLE, SITE_DESCRIPTION, "/"),
};

export default function SiteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // the first script may add data-acct before React starts
    <html lang="en" suppressHydrationWarning>
      <body className="site nb-page">
        <script dangerouslySetInnerHTML={{ __html: MARK_SIGNED_IN + ";" + MENU_SCRIPT }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
        {children}
      </body>
    </html>
  );
}
