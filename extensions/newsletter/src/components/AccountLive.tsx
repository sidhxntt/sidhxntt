"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AccountButton, SubscribeLink, useGoogleSignIn } from "./auth";
import { Providers } from "./Providers";

/** The newsletter's own account menu, drawn into the bar of a page outside it. */
export function AccountLive({ signIn = false }: { signIn?: boolean }) {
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
      {leaving && <GoToGoogle onFail={() => setLeaving(false)} />}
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
