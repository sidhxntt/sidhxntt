import { BASE, convexConfigured } from "../lib/config";
import { GoogleMark } from "./GoogleMark";

/**
 * Sign in and Subscribe, for the bars outside the newsletter. Plain buttons, so
 * a visitor who isn't signed in downloads nothing for them: lib/account.ts gets
 * the real thing (AccountLive) for a reader who is, or who presses Sign in.
 */
export function AccountSlot() {
  return (
    <div className="acct">
      <div className="acct__still">
        {convexConfigured && (
          <button type="button" className="btn" data-acct-signin>
            <GoogleMark />
            <span>Sign in</span>
          </button>
        )}
        <a className="btn btn--solid" href={`${BASE}#subscribe`}>
          Subscribe
        </a>
      </div>
      {/* AccountLive draws in here */}
      <div className="acct__live" data-acct-live="" />
    </div>
  );
}
