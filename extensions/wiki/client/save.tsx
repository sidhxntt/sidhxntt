import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { api } from "../../newsletter/convex/_generated/api";
import { useGoogleSignIn } from "../../newsletter/src/components/auth";
import { takePressed, rememberPressed } from "./pressed";

/** Makes the Save button that came with the page work (src/page.tsx). */
export function WikiSave() {
  const [button] = useState(() => document.querySelector<HTMLButtonElement>("[data-wiki-save]"));
  return button && <SaveWith button={button} path={button.dataset.wikiSave!} />;
}

function SaveWith({ button, path }: { button: HTMLButtonElement; path: string }) {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const saved = useQuery(api.wikiSaves.isSaved, isAuthenticated ? { path } : "skip") ?? false;
  const [failed, setFailed] = useState(false);
  const set = useMutation(api.wikiSaves.set).withOptimisticUpdate((store, args) => store.setQuery(api.wikiSaves.isSaved, { path: args.path }, args.saved));
  const signIn = useGoogleSignIn();

  const save = (page: string, on: boolean) => {
    setFailed(false);
    set({ path: page, saved: on }).catch(() => setFailed(true));
  };

  // pressed before signing in, or while this was still loading
  useEffect(() => {
    const pressed = isAuthenticated && takePressed();
    if (pressed) save(pressed, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per sign-in
  }, [isAuthenticated]);

  useEffect(() => {
    if (isLoading) return;
    button.removeAttribute("data-acct-signin"); // from here on, this handles it
    button.disabled = false;
    button.setAttribute("aria-pressed", String(saved));
    button.querySelector("span")!.textContent = failed ? "Not saved, try again" : saved ? "Saved" : "Save";
  }, [button, isLoading, saved, failed]);

  useEffect(() => {
    if (isLoading) return;
    const onClick = () => {
      if (isAuthenticated) return save(path, !saved);
      rememberPressed(path);
      signIn().catch(() => setFailed(true));
    };
    button.addEventListener("click", onClick);
    return () => button.removeEventListener("click", onClick);
  });

  return null;
}
