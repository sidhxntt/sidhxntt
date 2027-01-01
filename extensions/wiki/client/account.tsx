import { createRoot } from "react-dom/client";
import { AccountLive } from "../../newsletter/src/components/AccountLive";
import { WikiSave } from "./save";

/** The newsletter's account menu in the wiki's bar, and the page's Save button. */
export function mount(signIn: boolean) {
  createRoot(document.createElement("div")).render(
    <AccountLive signIn={signIn}>
      <WikiSave />
    </AccountLive>,
  );
}
