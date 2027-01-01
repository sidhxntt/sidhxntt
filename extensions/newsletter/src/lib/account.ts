// Decides when a page outside the newsletter needs the account code (React,
// Convex and Convex Auth): only for a signed-in reader, for one coming back
// from Google, and for one who presses Sign in.

/** Runs before the page is drawn, so a signed-in reader never sees "Sign in".
 *  Convex Auth keeps the session in localStorage under this name. */
export const MARK_SIGNED_IN = `try{if(Object.keys(localStorage).some(function(k){return k.indexOf("__convexAuthJWT")===0})||/[?&]code=/.test(location.search))document.documentElement.dataset.acct="in"}catch(e){}`;

/** load draws the account; signIn also starts Google sign-in. Returns a cleanup. */
export function watchAccount(load: (signIn: boolean) => Promise<void>): () => void {
  const page = document.documentElement;
  let opened = false;

  const open = (signIn: boolean) => {
    if (opened) return;
    opened = true;
    load(signIn).catch(() => {
      // offline, say: back to the plain buttons, which can be pressed again
      opened = false;
      delete page.dataset.acct;
      document.querySelectorAll<HTMLButtonElement>("[data-acct-signin]:disabled").forEach((b) => label(b, b.dataset.was ?? "", false));
    });
  };
  const label = (button: HTMLButtonElement, text: string, busy: boolean) => {
    button.disabled = busy;
    const span = button.querySelector("span");
    if (span) span.textContent = text;
  };
  const onClick = (e: MouseEvent) => {
    const button = (e.target as Element).closest?.<HTMLButtonElement>("[data-acct-signin]");
    if (!button) return;
    button.dataset.was = button.querySelector("span")?.textContent ?? "";
    label(button, "Opening…", true);
    open(true);
  };
  // back from Google without signing in: the page returns as it was left
  const onShow = (e: PageTransitionEvent) => {
    if (e.persisted && document.querySelector("[data-acct-signin]:disabled")) location.reload();
  };

  document.addEventListener("click", onClick);
  addEventListener("pageshow", onShow);
  if (page.dataset.acct === "in") {
    // a page the browser prepares ahead of time may never be looked at
    if ((document as Document & { prerendering?: boolean }).prerendering) document.addEventListener("prerenderingchange", () => open(false), { once: true });
    else open(false);
  }
  return () => {
    document.removeEventListener("click", onClick);
    removeEventListener("pageshow", onShow);
  };
}
