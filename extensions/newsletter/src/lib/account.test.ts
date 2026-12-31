import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MARK_SIGNED_IN, watchAccount } from "./account";

// Pages outside the newsletter get the account code only when it's needed.

const page = document.documentElement;
const mark = () => new Function(MARK_SIGNED_IN)();
let stop = () => {};
let session: Record<string, string> = {};

beforeEach(() => {
  // a plain object is all MARK_SIGNED_IN needs, and Node has its own localStorage
  session = {};
  vi.stubGlobal("localStorage", session);
  delete page.dataset.acct;
  document.body.innerHTML = '<button data-acct-signin><span>Sign in</span></button>';
});
afterEach(() => {
  stop();
  vi.unstubAllGlobals();
});

describe("watchAccount", () => {
  it("loads nothing for a visitor who isn't signed in", () => {
    const load = vi.fn(async () => {});
    mark();
    stop = watchAccount(load);
    expect(load).not.toHaveBeenCalled();
    expect(page.dataset.acct).toBeUndefined();
  });

  it("loads the menu for a signed-in reader", () => {
    session.__convexAuthJWT_https = "x";
    const load = vi.fn(async () => {});
    mark();
    stop = watchAccount(load);
    expect(load).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("starts signing in once when Sign in is pressed", () => {
    const load = vi.fn(async () => {});
    stop = watchAccount(load);
    const button = document.querySelector("button")!;
    button.querySelector("span")!.click();
    button.click();
    expect(load).toHaveBeenCalledExactlyOnceWith(true);
    expect(button.disabled).toBe(true);
  });

  it("gives the buttons back when loading fails, and can be tried again", async () => {
    const load = vi.fn(async () => Promise.reject(new Error("offline")));
    stop = watchAccount(load);
    const button = document.querySelector("button")!;
    button.click();
    await vi.waitFor(() => expect(button.disabled).toBe(false));
    expect(button.textContent).toBe("Sign in");
    button.click();
    expect(load).toHaveBeenCalledTimes(2);
  });
});
