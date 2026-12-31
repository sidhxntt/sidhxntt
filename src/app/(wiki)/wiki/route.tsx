import { html } from "@wiki/document";
import { WikiHome } from "@wiki/home";

// The wiki lives in extensions/wiki; these files only mount it here. Every
// route is made once, when the site is built, and doesn't change until the next.
export const dynamic = "force-static";
export const GET = () => html(<WikiHome />);
