import { createRoot } from "react-dom/client";
import { AccountLive } from "../../newsletter/src/components/AccountLive";

/** The newsletter's account menu, in the wiki's bar. */
export function mount(signIn: boolean) {
  createRoot(document.createElement("div")).render(<AccountLive signIn={signIn} />);
}
