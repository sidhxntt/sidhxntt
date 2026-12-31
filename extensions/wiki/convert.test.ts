// @vitest-environment node
import { describe, expect, it } from "vitest";
import { convert } from "./convert";
import { buildWiki } from "./build";

const page = (source: string) => convert(source, { picture: () => ({ src: "/x.svg", width: 10, height: 5 }) });

describe("convert", () => {
  it("leaves code exactly as written", () => {
    const { html } = page("```txt\n<b>**a**</b> [x](y) `z`\n```");
    expect(html).toContain("&lt;b&gt;**a**&lt;/b&gt; [x](y) `z`");
  });

  it("shows unknown tags as text and never lets them through", () => {
    const { html } = page('Use <id> or <script>alert(1)</script> or <img src=x onerror="a()">.');
    expect(html).not.toMatch(/<(id|script|img)/);
    expect(html).toMatch(/&lt;id(>|&gt;)/);
  });

  it("makes fold-outs, boxes and columns, also inside each other", () => {
    const { html } = page('<columns>\n<column>\n<callout icon="💡" color="blue_bg">\n**Hi**\n\n- one\n</callout>\n</column>\n<column>\n<toggle>\nWhy?\n\nBecause `x`.\n</toggle>\n</column>\n</columns>');
    expect(html).toMatch(/<div class="columns"><div>[\s\S]*callout--blue[\s\S]*<strong>Hi<\/strong>[\s\S]*<li>one<\/li>[\s\S]*<details><summary>Why\?<\/summary><div>[\s\S]*<code>x<\/code>/);
  });

  it("gives headings their own addresses", () => {
    expect(page("## Same\n\n## Same").toc.map((t) => t.id)).toEqual(["same", "same-2"]);
  });

  it("does not strike out approximate numbers or link bare addresses", () => {
    const { html } = page("~5 to ~6 on http://shop");
    expect(html).not.toMatch(/<(del|a)\b/);
  });
});

it("the whole wiki converts, with no broken link or missing picture", () => {
  const { pages, problems } = buildWiki();
  expect(problems).toEqual([]);
  expect(pages).toHaveLength(361);
}, 60_000);
