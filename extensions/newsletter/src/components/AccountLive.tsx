"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AccountButton, SubscribeLink, useGoogleSignIn } from "./auth";
import { Providers } from "./Providers";

/** The newsletter's own account menu, drawn into the bar of a page outside it.
 *  children is anything else on that page that needs to know who's reading. */
export function AccountLive({ signIn = false, children }: { signIn?: boolean; children?: ReactNode }) {
  const [slots, setSlots] = useState<Element[]>([]);
  // while Google opens, the button that was pressed stays and says so
  const [leaving, setLeaving] = useState(signIn);

  useEffect(() => {
    if (leaving) return;
    setSlots([...document.querySelectorAll("[data-acct-live]")]);
    document.documentElement.dataset.acct = "live";
  }, [leaving]);

  return (
    <Providers>
      {leaving ? <GoToGoogle onFail={() => setLeaving(false)} /> : children}
      {slots.map((slot, i) =>
        createPortal(
          <>
            <AccountButton />
            <SubscribeLink />
          </>,
          slot,
          i,
        ),
      )}
    </Providers>
  );
}

function GoToGoogle({ onFail }: { onFail: () => void }) {
  const signIn = useGoogleSignIn();
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    signIn().catch(onFail);
  }, [signIn, onFail]);
  return null;
}
