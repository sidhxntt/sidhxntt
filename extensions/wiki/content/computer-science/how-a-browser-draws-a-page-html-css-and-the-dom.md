---
title: "How a Browser Draws a Page: HTML, CSS and the DOM"
slug: "how-a-browser-draws-a-page-html-css-and-the-dom"
section: "Backend & Frontend"
group: "Browser & JavaScript"
order: 5004
icon: "🖼️"
cover: "https://images.unsplash.com/photo-1571415060716-baff5f717c37"
coverPosition: "50%"
---

<callout icon="🖌️" color="orange_bg">
<b>A browser gets text and turns it into a picture. On the way it builds two trees, works out where everything goes, and then paints. Sixty times per second, if something moves.</b>

- <b>HTML</b> = what is there. <b>CSS</b> = what it looks like. <b>JavaScript</b> = what happens
- <b>DOM</b> = the HTML as a tree in memory. That is what programs change, not the text
- A script in the wrong place holds everything up: <code>defer</code>
</callout>


<table-of-contents />

---

## In plain words

You furnish a room by post. A long letter arrives, sentence by sentence.

1. "There is a cupboard. In it three drawers." You draw a <b>family tree</b> of the furniture (<b>DOM</b>).
2. A second letter: "Cupboards are blue. Drawers are 20 cm high." (<b>CSS</b>)
3. You put both together, and work out with a tape measure <b>where</b> everything goes (<b>layout</b>).
4. Then you paint (<b>paint</b>).

If a sticky note says "stop reading, first carry out this order" (a <b>script</b>), the room stays empty meanwhile.

And if somebody makes the cupboard 10 cm wider afterwards, everything to the right of it has to be <b>measured</b> again. If he only paints it red, the tape measure stays in the drawer.

Where the comparison stops: you furnish a room once. During scrolling a browser does it again every 16 thousandths of a second.

---

## The three languages

```js
import { JSDOM } from "jsdom";
const html = `<!doctype html>
<html><head><title>Shop</title><style>h1 { color: teal } .cheap { font-weight: bold }</style></head>
<body><h1>Fruit</h1><ul id="list"><li class="cheap">Banana</li><li>Mango</li></ul></body></html>`;
const { window } = new JSDOM(html), { document } = window;

const show = (n, d = 0) => { if (n.nodeType === 1) { console.log("  ".repeat(d) + n.tagName.toLowerCase() + (n.id ? "#" + n.id : "")); n.childNodes.forEach((c) => show(c, d + 1)); } else if (n.textContent.trim()) console.log("  ".repeat(d) + JSON.stringify(n.textContent.trim().slice(0, 30))); };
show(document.documentElement);
console.log("colour of the heading:", window.getComputedStyle(document.querySelector("h1")).color);

const li = document.createElement("li"); li.textContent = "Papaya"; document.querySelector("#list").append(li);        // change the tree
console.log("the text we received: ", html.includes("Papaya"), "| the page now:", document.body.innerHTML.includes("Papaya"));
```

Output:

```text
html
  head
    title
      "Shop"
    style
      "h1 { color: teal } .cheap { fo"
  body
    h1
      "Fruit"
    ul#list
      li
        "Banana"
      li
        "Mango"
colour of the heading: rgb(0, 128, 128)
the text we received:  false | the page now: true
```

(jsdom is a browser without a screen, for tests. It builds the tree, but does not paint.)

The last line shows the most important thing: <b>"View source"</b> shows the letter. The <b>developer tools</b> (F12) show the room as it is now.

---

## From text to picture

![The five stations](cs-render-pipeline.svg)

1. <b>Parse the HTML</b> → DOM. While still loading, piece by piece.
2. <b>Parse the CSS</b> → CSSOM. Here everything is needed: a rule at the very end can override the first one. So <b>CSS blocks painting</b>.
3. <b>Both together</b> → render tree. Only what is visible: <code>display: none</code> is missing, <code>visibility: hidden</code> takes up space.
4. <b>Layout</b> (reflow): position and size of every box.
5. <b>Paint</b> and <b>composite</b>: colour the layers, lay them on top of each other. The graphics card helps with the latter.

### Scripts hold everything up

![When does the script load, when does it run?](cs-script-loading.svg)

| | Loading | Running | For |
| --- | --- | --- | --- |
| <code>&lt;script src&gt;</code> | Blocks reading | At once | Hardly ever |
| <b><code>defer</code></b> | On the side | At the end, <b>in order</b> | Your own code |
| <code>async</code> | On the side | As soon as it is there, order by chance | Statistics, independent things |
| <code>type="module"</code> | On the side | Like <code>defer</code> | Modern |

---

## Making changes cheap

| What you change | Work | Examples |
| --- | --- | --- |
| <b>Geometry</b> | Layout + paint + composite | <code>width</code>, <code>top</code>, <code>font-size</code>, new elements |
| <b>Colour</b> | Paint + composite | <code>color</code>, <code>background</code> |
| <b><code>transform</code>, <code>opacity</code></b> | <b>Usually only composite</b> | Animations |

At 60 pictures per second you have 16.7 ms for everything. With 120 it is 8.3.

<b>Layout thrashing:</b> reading and writing alternately in a loop. Every reading of a size forces the browser to work out the layout <b>immediately</b>. Here with a counter instead of a real browser:

```js
class Page {                                                        // only counts how often a layout is needed
  #dirty = false; layouts = 0;
  write() { this.#dirty = true; }
  read() { if (this.#dirty) { this.layouts++; this.#dirty = false; } return 100; }
}
const a = new Page(); for (let i = 0; i < 500; i++) { a.read(); a.write(); }                          // read, write, read, write ...
const b = new Page(); for (let i = 0; i < 500; i++) b.read(); for (let i = 0; i < 500; i++) b.write(); b.read();
console.log("alternating:", a.layouts, "layouts | first read all, then write all:", b.layouts);
```

Output:

```text
alternating: 499 layouts | first read all, then write all: 1
```

So: first read everything, then write everything. This is also one of the reasons why React collects changes: [React Basics](/wiki/computer-science/react-basics).

---

## CSS: who wins?

If two rules contradict each other, it counts in this order: <code>!important</code>, then <b>specificity</b>, then <b>the later one</b>.

```js
import { JSDOM } from "jsdom";
const colour = (css) => { const w = new JSDOM(`<style>${css}</style><p id="x" class="note">Hi</p>`).window; return w.getComputedStyle(w.document.querySelector("p")).color; };
console.log("p, then .note:  ", colour(".note { color: green } p { color: red }"), "(class beats tag, although it comes earlier)");
console.log("#x beats .note: ", colour("#x { color: blue } .note { color: green }"));
console.log("same weight:    ", colour(".note { color: green } .note { color: orange }"), "(the later one)");
```

Output:

```text
p, then .note:   rgb(0, 128, 0) (class beats tag, although it comes earlier)
#x beats .note:  rgb(0, 0, 255)
same weight:     rgb(255, 165, 0) (the later one)
```

ID (1,0,0) > class (0,1,0) > tag (0,0,1). Tip: use almost only classes. Then there are no fights.

- <b>Box model:</b> content + padding + border + margin. With <code>box-sizing: border-box</code> the width means the whole box, as everybody expects.
- <b>Flexbox:</b> arrange in one direction. <b>Grid:</b> in two.
- <b>Media and container queries:</b> different layout according to the space.

---

## Events: bubbling upwards

```js
import { JSDOM } from "jsdom";
const { document } = new JSDOM(`<ul><li><button>delete</button></li></ul>`).window, seen = [];
document.querySelector("ul").addEventListener("click", (e) => seen.push(`ul (target: ${e.target.tagName})`));
document.querySelector("li").addEventListener("click", () => seen.push("li"));
document.querySelector("button").addEventListener("click", () => seen.push("button"));
document.querySelector("button").click(); console.log(seen.join(" -> "));
```

Output:

```text
button -> li -> ul (target: BUTTON)
```

So <b>one</b> listener on the list is enough for a thousand buttons, including those that are only added later (<b>event delegation</b>).

---

## Is my page fast?

| Measure | Question | Good |
| --- | --- | --- |
| <b>LCP</b> | When is the largest thing visible? | Up to 2.5 s |
| <b>INP</b> | How long until the page reacts to a click? | Up to 200 ms |
| <b>CLS</b> | Does everything jump about while loading? | Up to 0.1 |

These are Google's <b>Core Web Vitals</b>. They apply to 75% of the visits, not to your fast laptop.

- <b>Images:</b> give <code>width</code> and <code>height</code>, otherwise the text jumps. Use WebP or AVIF, and <code>loading="lazy"</code> for everything further down (not for the large picture at the top).
- <b>Less JavaScript.</b> Every kilobyte has to be loaded, read and carried out.
- <b>Fonts:</b> <code>font-display: swap</code>.
- <b>Long lists:</b> only draw what is visible.

---

## For everybody

- <b>Use the right element.</b> A <code>&lt;button&gt;</code> can be reached with the keyboard and is read aloud correctly. A <code>&lt;div onclick&gt;</code> can do neither.
- <code>alt</code> for images, <code>&lt;label&gt;</code> for fields, headings in the right order.
- Sufficient contrast. Do not say anything with colour alone.

---

## Common mistakes

- <b>Script in the <code>&lt;head&gt;</code> without <code>defer</code>.</b> <code>querySelector</code> returns <code>null</code>, because the element does not exist yet.
- <b>Animating <code>left</code> and <code>top</code>.</b> Use <code>transform</code>.
- <b>Using <code>innerHTML</code> with foreign text.</b> XSS: [Common Web Attacks and How to Stop Them](/wiki/computer-science/common-web-attacks-and-how-to-stop-them).
- <b><code>!important</code> as a solution.</b> The next one needs two of them.
- <b>Only trying it out on your own computer.</b>

---

## Deep dive (interview Q&A)

<toggle>
What is the DOM?

The document as a tree of objects in memory. It comes from the HTML and can be changed with JavaScript.
</toggle>

<toggle>
What is the difference between reflow and repaint?

Reflow recalculates positions and sizes, repaint only colours anew. Reflow is more expensive and always leads to a repaint.
</toggle>

<toggle>
What is the difference between async and defer?

Both load on the side. defer runs after reading and in order, async runs immediately after loading.
</toggle>

<toggle>
Why does CSS block rendering?

Because later rules can override earlier ones. Without the complete CSS the page would be shown wrongly first.
</toggle>

<toggle>
What is event delegation?

One listener on the parent handles the events of all the children, because events bubble upwards.
</toggle>

<toggle>
Why are transform and opacity better for animations?

They need no new layout and usually no painting. The browser only shifts finished layers.
</toggle>

---

## Interview cheatsheet

- DOM + CSSOM → render tree → layout → paint → composite.
- defer for your own code.
- Read first, then write.
- 16.7 ms per picture.
- LCP 2.5 s, INP 200 ms, CLS 0.1.

## Where this leads

- [What Happens When You Open a Web Page](/wiki/computer-science/what-happens-when-you-open-a-web-page): how the text gets there
- [JavaScript: Callbacks, Promises and async/await](/wiki/computer-science/javascript-callbacks-promises-and-async-await): what the scripts do while waiting
- [React Basics](/wiki/computer-science/react-basics): describing instead of changing
- [Rendering Modes: CSR, SSR, SSG, DSG and ISR](/wiki/computer-science/rendering-modes-csr-ssr-ssg-dsg-and-isr): who builds the HTML?

Sources: [Core Web Vitals](https://web.dev/articles/vitals). The programs were run with Node.js 22 and jsdom. Layout and painting cannot be measured there, so the example with the counter is a model.
