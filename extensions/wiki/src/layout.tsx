import type { Metadata, Viewport } from "next";
import "@fontsource/silkscreen/400.css";
import "@fontsource/reenie-beanie/400.css";
import "@fontsource-variable/inter-tight/wght.css";
import "@/styles/notebook.css";
import { baseMetadata, socialCards } from "@/lib/site-metadata";
import { BASE, DESCRIPTION, IMAGE, TITLE } from "./books";
import "./wiki.css";

// Root layout for the wiki at /wiki, in the site's notebook look. Read-only:
// no accounts, no editor, nothing to sign in to.

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f1f2ee" };

export const metadata: Metadata = {
  ...baseMetadata,
  title: { default: TITLE, template: `%s — ${TITLE}` },
  description: DESCRIPTION,
  alternates: { canonical: BASE },
  ...socialCards(TITLE, DESCRIPTION, BASE, IMAGE),
};

export default function WikiLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="wiki nb-page">
        <a className="skip" href="#main">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
