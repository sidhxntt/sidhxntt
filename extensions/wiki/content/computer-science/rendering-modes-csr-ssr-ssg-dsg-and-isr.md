---
title: "Rendering Modes: CSR, SSR, SSG, DSG and ISR"
slug: "rendering-modes-csr-ssr-ssg-dsg-and-isr"
section: "Backend & Frontend"
group: "React"
order: 5012
icon: "🏭"
cover: "https://images.unsplash.com/photo-1557413287-60f2f07fe204"
coverPosition: "50%"
---

<callout icon="🍽️" color="red_bg">
<b>The question is always the same: who builds the HTML, and when? In the browser, on the server for every visit, or once beforehand.</b>

- <b>SSG:</b> cooked beforehand. <b>SSR:</b> cooked when ordered. <b>CSR:</b> the guest gets ingredients and a recipe
- <b>ISR</b> and <b>DSG:</b> cooked beforehand, but refreshed or only started on the first order
- You decide per <b>page</b>, or even per part of a page. Not once for the whole site
</callout>


<table-of-contents />

---

## In plain words

Five ways of getting a meal:

- <b>CSR:</b> a box arrives with ingredients and a recipe. First you unpack and cook. Then you eat. Seconds are quick, because everything is already there.
- <b>SSR:</b> a restaurant. The cook starts when you order. Always fresh, but every guest costs work.
- <b>SSG:</b> a sandwich from the shelf. Made this morning, in your hand immediately. But if the price changes, all of them have to be made again.
- <b>ISR:</b> a shelf with a best-before time. If a sandwich is too old, you still get it, and a fresh one is made for the next guest.
- <b>DSG:</b> the menu has 10,000 dishes. Only the 100 popular ones are ready. A rare one is made at the first order, and after that it stands on the shelf too.

Where the comparison stops: a restaurant is sold out at some point. A finished file can be copied to a thousand places in the world at no cost.

---

## The three basic kinds, built by ourselves

```jsx
import { renderToString } from "react-dom/server"; import { useState } from "react";
const Page = ({ price }) => { const [n, set] = useState(0); return <main><h1>Tea: {price} euros</h1><button onClick={() => set(n + 1)}>{n} in the basket</button></main>; };
const shell = (inner) => `<div id="root">${inner}</div><script src="app.js"></script>`;
let price = 5;

const csr = () => shell("");                                         // empty: the browser builds everything
const ssr = () => shell(renderToString(<Page price={price} />));     // for every visit
const file = shell(renderToString(<Page price={price} />));          // SSG: once, while building
const ssg = () => file;

for (const [n, f] of Object.entries({ csr, ssr, ssg })) console.log(n.toUpperCase(), f());
price = 6; console.log("\nthe price changes to 6"); for (const [n, f] of Object.entries({ ssr, ssg })) console.log(n.toUpperCase(), "shows", f().match(/\d euros|\d<!-- --> euros/)[0][0]);
```

Output:

```text
CSR <div id="root"></div><script src="app.js"></script>
SSR <div id="root"><main><h1>Tea: <!-- -->5<!-- --> euros</h1><button>0<!-- --> in the basket</button></main></div><script src="app.js"></script>
SSG <div id="root"><main><h1>Tea: <!-- -->5<!-- --> euros</h1><button>0<!-- --> in the basket</button></main></div><script src="app.js"></script>

the price changes to 6
SSR shows 6
SSG shows 5
```

![What the visitor sees, and when](cs-rendering-timeline.svg)

| | <b>CSR</b> | <b>SSR</b> | <b>SSG</b> |
| --- | --- | --- | --- |
| HTML is made | In the browser | On the server, for every request | While building |
| First picture | Late | Early | <b>Earliest</b> |
| Up to date | Yes | Yes | As of the last build |
| Personal | Yes | Yes | No |
| Server | Only files | <b>Calculates for every visit</b> | Only files |
| Search engines | With difficulty | Good | Good |
| Typical | Admin area, tool behind a login | Shop with changing prices, news | Blog, documentation, advertising page |

---

## Hydration: bringing it to life

HTML from the server is visible, but <b>dead</b>: nobody listens to the button. The browser loads the JavaScript, React runs <b>once more</b> through all the components and attaches the listeners. This is <b>hydration</b>.

```jsx
import { renderToString } from "react-dom/server"; import { hydrateRoot } from "react-dom/client"; import { useState } from "react";
const Counter = () => { const [n, set] = useState(0); return <button onClick={() => set(n + 1)}>{n}</button>; };
const root = document.getElementById("root"); root.innerHTML = renderToString(<Counter />);
const before = root.firstChild; await click("button"); console.log("before hydration, after a click:", root.textContent);
await act(async () => hydrateRoot(root, <Counter />)); await click("button"); console.log("after hydration, after a click: ", root.textContent, "| same element:", before === root.firstChild);

const Now = ({ side }) => <p>{side}</p>, el = document.createElement("div"); el.innerHTML = renderToString(<Now side="server time 10:00" />);
await act(async () => hydrateRoot(el, <Now side="browser time 10:01" />, { onRecoverableError: (e) => console.log("complaint:", e.message.split(".")[0]) }));
```

Output:

```text
before hydration, after a click: 0
after hydration, after a click:  1 | same element: true
complaint: Hydration failed because the server rendered text didn't match the client
```

- Between "visible" and "usable" there is a gap. The button is there, but nothing happens. The more JavaScript, the longer.
- Both sides must deliver <b>the same</b>. Time, random numbers, <code>window.innerWidth</code>: different on both sides, and React complains (<b>hydration mismatch</b>).

---

## The mixed forms

```js
let price = 5, now = 0, built = 0; const build = () => { built++; return `price ${price}`; };
function isr(seconds) {                                                        // old one immediately, new one in the background
  let page = build(), at = 0;
  return () => { const answer = page; if (now - at >= seconds) { page = build(); at = now; } return answer; };
}
const visit = isr(60); const log = [];
for (const [t, p] of [[10, 5], [30, 6], [70, 6], [71, 6]]) { now = t; price = p; log.push(`second ${t}: real price ${p}, visitor sees "${visit()}"`); }
console.log(log.join("\n"), `\nbuilt ${built} times for 4 visits`);

const shelf = new Map(); let made = 0; for (let i = 0; i < 100; i++) shelf.set(i, "ready");          // DSG: only the popular ones
const dsg = (id) => { if (!shelf.has(id)) { made++; shelf.set(id, "ready"); return "made just now"; } return shelf.get(id); };
console.log("\nDSG: popular page 5:", dsg(5), "| rare page 7000:", dsg(7000), "| again:", dsg(7000));
```

Output:

```text
second 10: real price 5, visitor sees "price 5"
second 30: real price 6, visitor sees "price 5"
second 70: real price 6, visitor sees "price 5"
second 71: real price 6, visitor sees "price 6" 
built 2 times for 4 visits

DSG: popular page 5: ready | rare page 7000: made just now | again: ready
```

Look at second 70: this visitor still gets the <b>old</b> price. Only the next one gets the new one. This is called <b>stale while revalidate</b>.

| | <b>ISR</b> | <b>DSG</b> |
| --- | --- | --- |
| Means | Incremental Static Regeneration | <b>Deferred</b> Static Generation |
| From | Next.js | Gatsby |
| Idea | Refresh finished pages after a time or on request | Make rare pages only on the first visit |
| Afterwards | Refreshed again and again | Stays as it is until the next build |
| Needs | A server, or a suitable provider | The same |

(Some texts write out DSG as "dynamic site generation" and describe SSR under this name. In Gatsby's own documentation the D stands for <b>deferred</b>.)

### Streaming and partial prerendering

You need not wait for the slowest part:

- <b>Streaming:</b> the server sends the frame at once and the slow parts afterwards, in the same answer. In between is the placeholder from <code>Suspense</code>: [Advanced React Patterns](/wiki/computer-science/advanced-react-patterns).
- <b>Partial prerendering:</b> the frame is <b>static</b> (SSG), only the holes are filled on every visit (SSR). In Next.js this is the default with "Cache Components", which was introduced with version 16: whatever you mark with <code>"use cache"</code> is kept, everything else is fresh.

![One page, three kinds](cs-partial-prerender.svg)

So the question "SSR or SSG?" is increasingly becoming "<b>which part</b> of the page changes for whom?"

---

## How do I decide?

![Four questions](cs-rendering-choice.svg)

A shop as an example:

| Page | Kind | Why |
| --- | --- | --- |
| Start page | ISR, one minute | Same for everyone, should be quick |
| Product | Frame static, price and stock fresh | Search engines and correct price |
| Search | SSR, or CSR after the first page | Endless combinations |
| Basket, account | CSR | Personal, no search engine needed |
| Terms, blog | SSG | Changes twice a year |

And remember: if the page is the same for everybody, a finished file on a CDN beats everything else. Always ask first whether you need a server at all.

---

## Search engines

Google does execute JavaScript, but later and not always completely. Many others, and the previews in chat programs, do <b>not</b>. So title, description and main text belong in the HTML that is delivered. You can check it in seconds: <code>curl</code> the page and look for the text.

---

## Common mistakes

- <b>Everything as SSR "because it is modern".</b> You pay for calculating a page anew a million times that never changes.
- <b>A blog as pure CSR.</b> Empty page for all who do not execute JavaScript.
- <b>Building personal data into static pages.</b> Then everyone sees Asha's name. This has really happened with wrongly set caches.
- <b>Forgetting hydration.</b> "Visible after 0.5 s" does not mean "usable after 0.5 s".
- <b>Secrets in client code.</b> Whatever is delivered can be read by anybody.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between SSR and CSR?

With SSR the server delivers finished HTML. With CSR it delivers an almost empty page and JavaScript, which builds the page in the browser.
</toggle>

<toggle>
What is hydration?

React runs through the finished HTML from the server in the browser and attaches state and event listeners without building the elements anew.
</toggle>

<toggle>
What is the difference between SSG, ISR and DSG?

SSG builds all pages beforehand. ISR refreshes finished pages while running. DSG builds rare pages only on the first request.
</toggle>

<toggle>
When does SSR make sense?

If the content depends on the request or changes constantly and has to be visible immediately and to search engines.
</toggle>

<toggle>
What is a hydration mismatch?

Server and browser deliver different results for the same component, for example because of time, random numbers or the size of the window.
</toggle>

<toggle>
What does streaming bring?

The frame of the page appears immediately, slow parts follow. The whole page no longer waits for the slowest query.
</toggle>

---

## Interview cheatsheet

- Who and when?
- SSG first, SSR if it has to be, CSR behind the login.
- ISR: old immediately, new for the next one.
- Visible ≠ usable.
- Per part, not per site.

## Where this leads

- [Advanced React Patterns](/wiki/computer-science/advanced-react-patterns): Server Components and Suspense
- [How a Browser Draws a Page: HTML, CSS and the DOM](/wiki/computer-science/how-a-browser-draws-a-page-html-css-and-the-dom): what happens to the HTML
- [CloudFront](/wiki/computer-science/cloudfront): finished pages close to the visitor
- [Caching Fundamentals](/wiki/system-design/caching-fundamentals): the same trade-offs between fresh and fast

Sources: [Gatsby, Deferred Static Generation](https://www.gatsbyjs.com/docs/reference/rendering-options/deferred-static-generation/), [Next.js, Cache Components](https://nextjs.org/docs/app/api-reference/config/next-config-js/cacheComponents). Own runs with React 19.3. Next.js and Gatsby themselves were not run.
