import { toHtml } from "hast-util-to-html";
import { common, createLowlight } from "lowlight";
import { Marked } from "marked";

// Turns a page of extensions/wiki/content into what the site shows. The files
// are Markdown plus a few tags kept from Notion: <callout>, <toggle>,
// <columns>/<column>, and <b> <i> <code> <sub> <sup> inside a line.

export type Toc = { id: string; text: string }[];
export type Picture = { width: number; height: number };
type Options = { picture: (name: string) => Picture };

const lowlight = createLowlight(common);
const LANGUAGE: Record<string, string> = { py: "python", js: "javascript", jsx: "javascript", ts: "typescript", hcl: "ini" };
const PLAIN = new Set(["", "text", "txt"]);

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const slug = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "part";

export const plain = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .replace(/ ([.,:;?!)])/g, "$1")
    .trim();

const NAMES: Record<string, string> = { py: "Python", js: "JavaScript", ts: "TypeScript", sql: "SQL", yaml: "YAML", json: "JSON", hcl: "Terraform", css: "CSS", scss: "SCSS", jsx: "React", graphql: "GraphQL", nginx: "Nginx" };

function codeBlock(lang: string, code: string) {
  const text = code.replace(/\n$/, "");
  if (PLAIN.has(lang)) return `<pre class="output" tabindex="0"><code>${escape(text)}</code></pre>\n`;
  const name = LANGUAGE[lang] ?? lang;
  const inner = lowlight.registered(name) ? toHtml(lowlight.highlight(name, text)) : escape(text);
  const label = NAMES[lang] ?? NAMES[lang.slice(0, 2)] ?? lang[0].toUpperCase() + lang.slice(1);
  return `<pre data-lang="${escape(lang === "python" ? "Python" : lang === "bash" ? "Shell" : label)}" tabindex="0"><code>${inner}</code></pre>\n`;
}

export function convert(source: string, options: Options): { html: string; toc: Toc; summary: string; text: string } {
  const kept: string[] = [];
  // private-use characters, so nothing in the text can look like a token
  const keep = (html: string) => `\uE000${kept.push(html) - 1}\uE001`;
  const restore = (html: string): string => {
    const out = html.replace(/<p>\uE000(\d+)\uE001<\/p>|\uE000(\d+)\uE001/g, (_, block, inline) => kept[Number(block ?? inline)]);
    return /\uE000\d+\uE001/.test(out) ? restore(out) : out;
  };

  const toc: Toc = [];
  const ids = new Map<string, number>();

  const marked = new Marked({
    gfm: true,
    breaks: true,
    // "~5 to ~6" isn't struck out, and a bare address isn't a link
    tokenizer: { del: () => undefined, url: () => undefined },
    renderer: {
      heading({ tokens, depth }) {
        const inner = this.parser.parseInline(tokens);
        const text = plain(restore(inner));
        const base = slug(text);
        const n = ids.get(base) ?? 0;
        ids.set(base, n + 1);
        const id = n ? `${base}-${n + 1}` : base;
        if (depth <= 2) toc.push({ id, text });
        return `<h${depth} id="${id}">${inner}</h${depth}>\n`;
      },
      image({ href, text }) {
        const name = href.replace(/^diagram:/, "").replace(/\.svg$/, "");
        const { width, height } = options.picture(name);
        const img = `<img src="/wiki/pictures/${name}" width="${width}" height="${height}" alt="${escape(text)}" loading="lazy" decoding="async">`;
        return href.startsWith("diagram:")
          ? `<figure class="diagram" tabindex="0">${img}</figure>`
          : `<figure><div class="drawing" tabindex="0">${img}</div>${text ? `<figcaption aria-hidden="true">${escape(text)}</figcaption>` : ""}</figure>`;
      },
      link({ href, tokens }) {
        const inner = this.parser.parseInline(tokens);
        const out = /^https?:/.test(href) ? ' target="_blank" rel="noopener noreferrer"' : "";
        return `<a href="${escape(href)}"${out}>${inner}</a>`;
      },
      table({ header, rows }) {
        const row = (cells: typeof header, tag: "th" | "td") =>
          `<tr>${cells.map((c) => `<${tag}${tag === "th" ? ' scope="col"' : ""}>${this.parser.parseInline(c.tokens)}</${tag}>`).join("")}</tr>`;
        return `<div class="table" tabindex="0"><table><thead>${row(header, "th")}</thead><tbody>${rows.map((r) => row(r, "td")).join("")}</tbody></table></div>\n`;
      },
    },
  });

  // code first: nothing below may touch it
  let md = source.replace(/^([ \t]*)(`{3,})(\w*)[^\n]*\n([\s\S]*?)^[ \t]*\2[ \t]*$/gm, (_, indent: string, _fence, lang: string, code: string) => {
    const body = indent ? code.split("\n").map((l) => (l.startsWith(indent) ? l.slice(indent.length) : l)).join("\n") : code;
    return `\n${indent}${keep(codeBlock(lang, body))}\n`;
  });
  md = md.replace(/<code>([\s\S]*?)<\/code>/g, (_, t: string) => keep(`<code>${escape(t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&"))}</code>`));
  md = md.replace(/(?<!`)(`+)(?!`)([^\n]*?[^`\n])\1(?!`)/g, (_, _ticks, t: string) => keep(`<code>${escape(t.replace(/\\\|/g, "|").trim())}</code>`));
  // the page draws its own contents list
  md = md.replace(/<table-of-contents \/>\s*(?:---[ \t]*\n)?/g, "");
  // anything else in angle brackets is text, not a tag
  md = md.replace(/<(?!\/?(?:b|i|sub|sup|br|callout|toggle|columns|column)\b[^<>]*>)/g, "&lt;");

  const block = (html: string) => `\n\n${keep(html)}\n\n`;
  const render = (text: string): string => {
    let t = text;
    // innermost first, so nested blocks work
    const INNER = /<(callout|toggle|column|columns)\b([^>]*)>((?:(?!<(?:callout|toggle|columns?)\b)[\s\S])*?)<\/\1>/;
    for (let m = INNER.exec(t); m; m = INNER.exec(t)) {
      const [all, tag, attrs, raw] = m;
      const inner = raw.replace(/^\n+|\s+$/g, "").replace(new RegExp(`^${/^[ \t]*/.exec(raw.replace(/^\n+/, ""))![0]}`, "gm"), "");
      let html: string;
      if (tag === "callout") {
        const icon = /icon="([^"]*)"/.exec(attrs)?.[1] ?? "";
        const color = /color="(\w+?)_bg"/.exec(attrs)?.[1] ?? "gray";
        html = `<div class="callout callout--${color}" role="note"><span class="callout__icon" aria-hidden="true">${icon}</span><div>${marked.parse(inner)}</div></div>`;
      } else if (tag === "toggle") {
        const [title, ...rest] = inner.split("\n");
        html = `<details><summary>${marked.parseInline(title)}</summary><div>${marked.parse(rest.join("\n"))}</div></details>`;
      } else if (tag === "column") html = `<div>${marked.parse(inner)}</div>`;
      else html = `<div class="columns">${marked.parse(inner)}</div>`;
      t = t.slice(0, m.index) + block(html) + t.slice(m.index + all.length);
    }
    return marked.parse(t) as string;
  };

  let html = restore(render(md));
  html = html.replace(/<p><strong>Read first, if these words are new:<\/strong>([\s\S]*?)<\/p>/, '<p class="read-first"><strong>Read first, if these words are new</strong>$1</p>');
  html = html.replace(/<p>(<figure[\s\S]*?<\/figure>)<\/p>/g, "$1");
  if (/[\uE000\uE001]/.test(html)) throw new Error("a kept piece was not put back");

  const text = plain(html.replace(/<pre[\s\S]*?<\/pre>/g, " ").replace(/<figcaption[\s\S]*?<\/figcaption>/g, " "));
  const head = /<div class="callout[\s\S]*?<div>\s*<p>([\s\S]*?)<\/p>/.exec(html)?.[1] ?? "";
  const summary = plain(head);
  return { html, toc, summary, text };
}
