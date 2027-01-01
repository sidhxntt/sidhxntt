import type { Metadata } from "next";
import { assets } from "@wiki/data";
import { Footer, Header } from "../components/Header";
import { Profile } from "../components/Profile";

// /newsletter/profile — a signed-in reader's saved posts and
// wiki pages, likes and comments.

export const metadata: Metadata = { title: "Your profile", robots: { index: false, follow: false } };

export default function ProfilePage() {
  return (
    <>
      <Header />
      <main id="main" className="wrap profile">
        <Profile wikiCards={assets().cards} />
      </main>
      <Footer />
    </>
  );
}
