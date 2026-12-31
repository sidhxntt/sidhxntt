import type { AnchorHTMLAttributes } from "react";

// What the account menu uses of Next, for a page without it: plain links, and
// an address that only changes by loading another page.
export default function Link(props: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a {...props} />;
}
export const usePathname = () => location.pathname;
