---
title: "Advanced React Patterns"
slug: "advanced-react-patterns"
section: "Backend & Frontend"
group: "React"
order: 5011
icon: "🧠"
cover: "https://images.unsplash.com/photo-1716051202784-bb60dd584301"
coverPosition: "50%"
---

<callout icon="🧰" color="orange_bg">
<b>All these patterns answer one of three questions: how do I share logic, how do I catch problems, how do I load less?</b>

- <b>Sharing logic:</b> earlier HOCs and render props, today almost always <b>your own hooks</b>
- <b>Catching:</b> an error boundary saves the rest of the page if one part crashes
- <b>Loading less:</b> <code>lazy</code> + <code>Suspense</code>, and <b>Server Components</b>, whose code never reaches the browser
</callout>


<table-of-contents />

---

## In plain words

A theatre.

- <b>Error boundary:</b> the safety curtain. If it burns on the stage, it comes down, and the audience in the foyer notices nothing.
- <b>Suspense:</b> "We'll be right back" in front of the curtain, while they are rebuilding behind it.
- <b>Lazy:</b> the scenery for act three stays in the van until it is needed.
- <b>Portal:</b> the actor plays on stage, but suddenly stands on the balcony. He still belongs to the play.
- <b>Server Component:</b> what the prop maker does in the workshop. The audience only gets to see the finished prop, not his tools.

Where the comparison stops: in the theatre everything is rehearsed beforehand. In the browser act three may be arriving over a poor mobile connection.

![One part crashes, one part is still loading, the rest works](cs-react-safety.svg)

---

## Sharing logic: three generations

The task: several components are to show "loading" in the same way.

```jsx
import { useState } from "react";
// 1. Higher-order component: a function that takes a component and returns a new one
const withLoading = (C) => function WithLoading({ loading, ...rest }) { return loading ? <p>Loading...</p> : <C {...rest} />; };
const Users = ({ names }) => <p>{names.join(", ")}</p>, UsersWithLoading = withLoading(Users);

// 2. Render props: the component passes its state to a function
function Toggle({ children }) { const [on, set] = useState(false); return children(on, () => set(!on)); }

// 3. Your own hook
function useToggle(start = false) { const [on, set] = useState(start); return [on, () => set((x) => !x)]; }
function Lamp() { const [on, flip] = useToggle(); return <button onClick={flip}>{on ? "light" : "dark"}</button>; }

await mount(<UsersWithLoading loading />); console.log("HOC:         ", html()); await mount(<UsersWithLoading names={["Asha", "Ben"]} />); console.log("             ", html());
await mount(<Toggle>{(on, flip) => <button onClick={flip}>{on ? "light" : "dark"}</button>}</Toggle>); await click("button"); console.log("render props:", html());
await mount(<Lamp />); await click("button"); console.log("own hook:    ", html());
```

Output:

```text
HOC:          <p>Loading...</p>
              <p>Asha, Ben</p>
render props: <button>light</button>
own hook:     <button>light</button>
```

| | Advantage | Disadvantage |
| --- | --- | --- |
| <b>HOC</b> | Can wrap without changing | Where does this prop come from? Names collide, deep nesting |
| <b>Render props</b> | Visible where the data come from | Pyramids of functions |
| <b>Hook</b> | Reads like ordinary code | Only shares logic, no appearance |

HOCs are still found in existing libraries, and <code>memo</code> is one. For new things: hooks.

### Parts that belong together

(<b>Compound components</b>) The outer component manages the state, the inner ones use it by means of Context. The user decides freely on the arrangement, as with <code>&lt;select&gt;</code> and <code>&lt;option&gt;</code>:

```jsx
import { createContext, use, useState } from "react";
const Ctx = createContext(null);
const Tabs = ({ start, children }) => { const [open, set] = useState(start); return <Ctx value={{ open, set }}>{children}</Ctx>; };
Tabs.Tab = ({ id, children }) => { const { open, set } = use(Ctx); return <button id={id} aria-selected={open === id} onClick={() => set(id)}>{children}</button>; };
Tabs.Panel = ({ id, children }) => use(Ctx).open === id ? <p>{children}</p> : null;
await mount(<Tabs start="a"><Tabs.Tab id="a">Price</Tabs.Tab><Tabs.Tab id="b">Reviews</Tabs.Tab><Tabs.Panel id="a">10 euros</Tabs.Panel><Tabs.Panel id="b">Good!</Tabs.Panel></Tabs>);
console.log(html("p")); await click("#b"); console.log(html("p"));
```

Output:

```text
10 euros
Good!
```

---

## Error boundary: only one part crashes

If a component throws an error while drawing and nobody catches it, React removes the <b>whole</b> page. White screen.

```jsx
import { Component } from "react";
class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }                          // what is shown
  componentDidCatch(error, info) { console.log("to the log:", error.message); }         // what is reported
  render() { return this.state.error ? <p>This part is unavailable at the moment.</p> : this.props.children; }
}
const Broken = () => { throw new Error("price is undefined"); };
console.error = () => {};                                                               // React reports it as well, not shown here
await mount(<><h1>Shop</h1><ErrorBoundary><Broken /></ErrorBoundary><footer>Contact</footer></>); console.log(html());
```

Output:

```text
to the log: price is undefined
<h1>Shop</h1><p>This part is unavailable at the moment.</p><footer>Contact</footer>
```

This is the only thing for which you still need a <b>class</b>. Or take the finished <code>react-error-boundary</code>.

- Put one round each <b>independent area</b>: page, side bar, comments.
- It does <b>not</b> catch errors in click handlers or in <code>setTimeout</code>. There <code>try / catch</code> is responsible.

---

## Loading less: lazy and Suspense

```jsx
import { lazy, Suspense, useState } from "react";
let loaded = false;
const Chart = lazy(() => new Promise((ok) => setTimeout(() => { loaded = true; ok({ default: () => <b>a large chart</b> }); }, 20)));     // really: lazy(() => import("./Chart"))
function Report() { const [open, set] = useState(false); return <><button onClick={() => set(true)}>show</button><Suspense fallback={<i>loading...</i>}>{open && <Chart />}</Suspense></>; }
await mount(<Report />); console.log("at the start: loaded =", loaded); await click("button"); console.log(html()); await wait(40); console.log(html());
```

Output:

```text
at the start: loaded = false
<button>show</button><i>loading...</i>
<button>show</button><b>a large chart</b>
```

Worthwhile for: whole pages, editors, charts, maps. Not for a button. And place the replacement so that nothing jumps.

<code>Suspense</code> also waits for <b>data</b>, if the library supports it. Nice about it: the loading display stands in one place and not in every component.

---

## Portals: somewhere else on the page

A dialogue inside a box with <code>overflow: hidden</code> would be cut off. A portal hangs it directly under <code>&lt;body&gt;</code>:

```jsx
import { createPortal } from "react-dom"; const log = [];
const Modal = ({ children }) => createPortal(<div className="modal">{children}</div>, document.getElementById("modal-root"));
await mount(<div onClick={() => log.push("the parent heard the click")} style={{ overflow: "hidden" }}>box<Modal><button>ok</button></Modal></div>);
console.log("root: ", html("#root")); console.log("modal:", html("#modal-root")); await click(".modal button"); console.log(log);
```

Output:

```text
root:  <div style="overflow: hidden;">box</div>
modal: <div class="modal"><button>ok</button></div>
[ 'the parent heard the click' ]
```

In the HTML it is somewhere else. For React it stays a <b>child</b>: Context works, and events bubble up to the React parent.

Today look at the browser's own <code>&lt;dialog&gt;</code> and the <code>popover</code> attribute first. They already bring keyboard and focus with them, which people like to forget in home-made ones.

---

## Staying responsive

If one change draws 5,000 rows, typing falters. <code>useTransition</code> and <code>useDeferredValue</code> say: "this part is less urgent":

```jsx
import { useDeferredValue, useState } from "react";
const log = [];
function Search() { const [t, set] = useState(""), late = useDeferredValue(t); log.push(`field "${t}" list "${late}"`); return <><input value={t} onChange={(e) => set(e.target.value)} /><p>{late}</p></>; }
await mount(<Search />); log.length = 0; await type("input", "mango"); console.log(log.join(" -> "));
```

Output:

```text
field "mango" list "" -> field "mango" list "mango"
```

First the field with the old list, then the list. React may <b>interrupt</b> the second drawing if you go on typing. In older texts this is called "Concurrent Mode".

---

## Server Components

An ordinary component runs in the browser (and possibly on the server beforehand). A <b>Server Component</b> runs <b>only</b> on the server:

```jsx
// app/product/page.jsx: a Server Component, may be async and ask the database directly
export default async function Page() {
  const products = await db.product.findMany();
  return <ul>{products.map((p) => <li key={p.id}>{p.name} <AddToCart id={p.id} /></li>)}</ul>;
}

// add-to-cart.jsx
"use client";                                   // from here on: browser
export function AddToCart({ id }) { const [n, set] = useState(0); return <button onClick={() => set(n + 1)}>{n}</button>; }
```

(Not run here. It needs a framework such as Next.js.)

| | Server Component | Client Component |
| --- | --- | --- |
| Code in the browser | <b>None</b> | Yes |
| Database, secrets | Allowed | <b>Never</b> |
| <code>useState</code>, <code>onClick</code> | No | Yes |
| May contain | Both | Only gets the others passed in as <code>children</code> |

A frequent mix-up: this is not the same as [Rendering Modes: CSR, SSR, SSG, DSG and ISR](/wiki/computer-science/rendering-modes-csr-ssr-ssg-dsg-and-isr) with SSR. With SSR the component runs <b>twice</b>, on the server and again in the browser. A Server Component does so <b>once</b>. They have been stable since React 19 and are no longer an experiment.

---

## Which one for what?

| Problem | Solution |
| --- | --- |
| Same logic in several places | Your own hook |
| Several parts, one common state | Compound components |
| One part crashes | Error boundary |
| First loading takes too long | <code>lazy</code>, Server Components |
| Dialogue is cut off | <code>&lt;dialog&gt;</code>, portal |
| Typing falters | <code>useDeferredValue</code>, short lists |

---

## Common mistakes

- <b>No error boundary at all.</b> One missing price, and the whole shop is white.
- <b>Splitting everything into tiny pieces.</b> Fifty small requests instead of one.
- <b><code>lazy</code> within a component.</b> It is then loaded again with every drawing. It belongs outside.
- <b><code>"use client"</code> right at the top of everything.</b> Then nothing is gained.
- <b>Learning a pattern and then looking for a problem.</b>

---

## Deep dive (interview Q&A)

<toggle>
What is a higher-order component?

A function that takes a component and returns a new one with additional abilities. Today mostly replaced by hooks.
</toggle>

<toggle>
What does an error boundary not catch?

Errors in event handlers, in asynchronous code, on server rendering and in itself.
</toggle>

<toggle>
What does Suspense do?

It shows a replacement as long as something below it is not ready: code loaded with lazy, or data from a suitable library.
</toggle>

<toggle>
What are portals for?

To place contents elsewhere in the DOM, for example dialogues, while they stay part of the React tree.
</toggle>

<toggle>
What is the difference between SSR and Server Components?

SSR produces HTML from components that then run in the browser as well. Server Components only run on the server, and their code is not delivered.
</toggle>

<toggle>
What is code splitting?

Dividing the program into parts that are only loaded when needed, for example with a dynamic import.
</toggle>

---

## Interview cheatsheet

- HOC, render props → hooks.
- Boundary: class, not for events.
- lazy outside, Suspense around it.
- Portal: DOM elsewhere, React here.
- Server Component: zero code in the browser.

## Where this leads

- [Rendering Modes: CSR, SSR, SSG, DSG and ISR](/wiki/computer-science/rendering-modes-csr-ssr-ssg-dsg-and-isr): where is the HTML built?
- [React Hooks](/wiki/computer-science/react-hooks): the building blocks
- [Linters, Monorepos and Turborepo](/wiki/computer-science/linters-monorepos-and-turborepo): how code is split
- [Failure Handling Patterns](/wiki/system-design/failure-handling-patterns): safety curtains in large systems

Sources: own runs with React 19.3 and jsdom. The Server Component example was not run.
