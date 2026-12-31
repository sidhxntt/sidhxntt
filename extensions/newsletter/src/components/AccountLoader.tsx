"use client";

import { useEffect, useState, type ComponentType } from "react";
import { watchAccount } from "../lib/account";

/** Makes the AccountSlots of a Next page work. The wiki has its own: client/search.ts. */
export function AccountLoader() {
  const [live, setLive] = useState<{ View: ComponentType<{ signIn?: boolean }>; signIn: boolean } | null>(null);
  useEffect(
    () =>
      watchAccount(async (signIn) => {
        const { AccountLive } = await import("./AccountLive");
        setLive({ View: AccountLive, signIn });
      }),
    [],
  );
  return live && <live.View signIn={live.signIn} />;
}
