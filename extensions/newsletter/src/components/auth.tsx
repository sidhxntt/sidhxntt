"use client";

import Link from "next/link";
import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth, useQuery } from "convex/react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactElement } from "react";
import { api } from "@nl-convex/_generated/api";
import { BASE, convexConfigured } from "../lib/config";
import { Avatar } from "./Avatar";
import { GoogleMark } from "./GoogleMark";

/** Start Google sign-in and come back to this page afterwards. */
export function useGoogleSignIn() {
  const { signIn } = useAuthActions();
  return () => signIn("google", { redirectTo: window.location.pathname + window.location.search });
}

export function SignInButton({ label = "Sign in", className = "btn" }: { label?: string; className?: string }) {
  const signIn = useGoogleSignIn();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      onClick={() => {
        setBusy(true);
        void signIn().catch(() => setBusy(false));
      }}
    >
      <GoogleMark />
      {busy ? "Opening Google…" : label}
    </button>
  );
}

/** The header's Subscribe button; the author never sees it. */
export function SubscribeLink() {
  const link = (
    <Link className="btn btn--solid" href={`${BASE}#subscribe`}>
      Subscribe
    </Link>
  );
  if (!convexConfigured) return link;
  return <SubscribeLinkFor>{link}</SubscribeLinkFor>;
}

function SubscribeLinkFor({ children }: { children: ReactElement }) {
  const { isAuthenticated } = useConvexAuth();
  const me = useQuery(api.users.me, isAuthenticated ? {} : "skip");
  return me?.isAdmin ? null : children;
}

/** The header's sign-in button, or the signed-in reader's menu. */
export function AccountButton() {
  if (!convexConfigured) return null;
  return <Account />;
}

function Account() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const me = useQuery(api.users.me, isAuthenticated ? {} : "skip");
  const { signOut } = useAuthActions();
  const menu = useMenuDismiss();

  if (isLoading || (isAuthenticated && me === undefined)) {
    return <span className="avatar skel" style={{ width: 44, height: 44 }} aria-hidden="true" />;
  }
  if (!isAuthenticated || !me) return <SignInButton />;

  return (
    <>
      {me.isAdmin && (
        <Link className="btn btn--primary" href={`${BASE}/admin`}>
          Admin
        </Link>
      )}
      <details className="nl-user" ref={menu}>
        <summary aria-label={`Account: ${me.name}`}>
          <Avatar name={me.name} image={me.image} size={44} />
        </summary>
        <div className="nl-user__menu">
          <div className="nl-user__who">
            Signed in as <strong>{me.name}</strong>
            {me.email && <div>{me.email}</div>}
          </div>
          <Link href={`${BASE}/profile`}>Your profile</Link>
          {me.isAdmin && <Link href={`${BASE}/admin`}>Write and manage</Link>}
          <button type="button" onClick={() => void signOut()}>
            Sign out
          </button>
        </div>
      </details>
    </>
  );
}

// A <details> menu that closes like a menu should: on a click outside, on
// Escape (handing focus back to its button) and when the page changes.
function useMenuDismiss() {
  const ref = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();
  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [pathname]);
  useEffect(() => {
    const onPointer = (e: PointerEvent) => {
      const el = ref.current;
      if (el?.open && !el.contains(e.target as Node)) el.open = false;
    };
    const onKey = (e: KeyboardEvent) => {
      const el = ref.current;
      if (e.key === "Escape" && el?.open) {
        el.open = false;
        el.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);
  return ref;
}
