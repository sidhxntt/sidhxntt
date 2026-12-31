import { html } from "@wiki/document";
import { WikiSearch } from "@wiki/search";

export const dynamic = "force-static";
export const GET = () => html(<WikiSearch />);
