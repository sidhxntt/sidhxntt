import type { ReactNode } from "react";
import { Places, type Place } from "./Places";

// On a phone each bar is its name and this button, and everything else is in a
// menu that fills the screen. It's the browser's own popover, so it opens
// without any script; MENU_SCRIPT adds the finishing touches. Styles: bar.css.

export function MenuButton() {
  return (
    <button type="button" className="burger" popoverTarget="menu" aria-label="Open the menu">
      <span aria-hidden="true" />
    </button>
  );
}

type Props = {
  here: Place;
  /** the bar's own name, at the same spot */
  brand: ReactNode;
  links: { label: string; href: string; current?: boolean; external?: boolean }[];
  /** Sign in and Subscribe */
  account: ReactNode;
  /** goes above the links */
  children?: ReactNode;
};

/** Put it next to the page's header and main, not inside them. */
export function Menu({ here, brand, links, account, children }: Props) {
  return (
    <div id="menu" className="menu" popover="auto" role="dialog" aria-label="Menu">
      <div className="menu__paper nb-page" aria-hidden="true" />
      <div className="menu__bar">
        {brand}
        <button type="button" className="burger burger--close" popoverTarget="menu" popoverTargetAction="hide" aria-label="Close the menu">
          <span aria-hidden="true" />
        </button>
      </div>
      <div className="menu__in">
        {children}
        <nav aria-label="Menu">
          <ul className="menu__links">
            {links.map((l) => (
              <li key={l.href}>
                <a href={l.href} aria-current={l.current ? "page" : undefined} {...(l.external ? { target: "_blank", rel: "noopener" } : {})}>
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <Places here={here} />
        {account}
      </div>
    </div>
  );
}

/** Closes the menu for a link that stays on this page, or inside the newsletter
 *  (which changes pages without loading one). For any other link it stays open
 *  until the next page is there, so the old one doesn't flash by. Also keeps Tab
 *  inside the menu while it's open. */
export const MENU_SCRIPT = `(function(){function menu(){return document.getElementById("menu")}function shut(){var m=menu();if(m&&m.matches(":popover-open"))m.hidePopover()}document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("#menu a");if(!a||a.target||e.metaKey||e.ctrlKey||e.shiftKey)return;var n="/newsletter",h=location.pathname;if(a.origin===location.origin&&(a.pathname===h||a.pathname.indexOf(n)===0&&h.indexOf(n)===0))shut()});document.addEventListener("toggle",function(e){var m=e.target;if(m.id!=="menu")return;for(var n of m.parentElement.children)if(n!==m)n.inert=e.newState==="open"},true);addEventListener("pageshow",function(e){if(e.persisted)shut()})})();`;
