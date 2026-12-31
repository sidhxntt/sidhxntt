---
title: "React Components and Re-rendering"
slug: "react-components-and-re-rendering"
section: "Backend & Frontend"
group: "React"
order: 5009
icon: "🧱"
cover: "https://images.unsplash.com/photo-1555448049-8affc0fd79f3"
coverPosition: "50%"
---

<callout icon="🌳" color="green_bg">
<b>If a component changes, it and everything below it is drawn anew. Never what is above it.</b>

- <b>"Rendering" only means: React calls your function.</b> The page itself is only touched where something is different
- <b><code>key</code></b> tells React who is who in a list. With the position as a key, state ends up with the wrong neighbour
- First move the state to the right place. Only then think about <code>memo</code>. Or let the <b>React Compiler</b> do it
</callout>


<table-of-contents />

---

## In plain words

A company with a boss, heads of department and staff. The boss gets a new instruction and calls a meeting.

- <b>All</b> heads of department are called in, and they call in <b>all</b> their staff. Even those for whom nothing changes. (Default)
- Someone may put a note on the door: "Only disturb me if it concerns me." (<code>memo</code>)
- If something changes for one of the staff alone, he deals with it <b>himself</b>. The boss hears nothing of it.

A meeting is not a tragedy, as long as it is short. After it, most of them go back to their desks and change nothing. It only becomes expensive when a thousand people have to come sixty times per second.

Where the comparison stops: people get annoyed about superfluous meetings. A component does not mind being called. Most of the time this costs a few thousandths of a millisecond.

---

## Watch it happen

```jsx
import { useState, memo } from "react";
let log = []; const note = (n) => { log.push(n); };

const Child   = () => { note("Child"); return <i>child</i>; };
const Careful = memo(function Careful({ text }) { note("Careful"); return <i>{text}</i>; });
function Counter() { note("Counter"); const [n, set] = useState(0); return <button id="own" onClick={() => set(n + 1)}>{n}</button>; }
function Parent() {
  note("Parent"); const [n, set] = useState(0);
  return <div><button id="parent" onClick={() => set(n + 1)}>{n}</button><Child /><Careful text="same" /><Counter /></div>;
}
const show = (what) => { console.log(what.padEnd(26), log.join(", ")); log = []; };
await mount(<Parent />);   show("first time:");
await click("#parent");    show("parent changes:");
await click("#own");       show("only the counter changes:");
```

Output:

```text
first time:                Parent, Child, Careful, Counter
parent changes:            Parent, Child, Counter
only the counter changes:  Counter
```

So the two classic questions are answered:

- <b>Parent draws → children too?</b> Yes, by default. Even with unchanged props.
- <b>Child draws → parent too?</b> No. Only if the child calls a function that changes the <b>parent's</b> state.

![Which part is drawn anew?](cs-react-rerender.svg)

---

## Fewer drawings, without memo

### 1. State as far down as possible

```jsx
import { useState } from "react";
let slow = 0; const SlowList = () => { slow++; return <ul><li>10,000 lines</li></ul>; };

function Before() { const [t, set] = useState(""); return <><input value={t} onChange={(e) => set(e.target.value)} /><SlowList /></>; }

function Field() { const [t, set] = useState(""); return <input value={t} onChange={(e) => set(e.target.value)} />; }
function After() { return <><Field /><SlowList /></>; }                          // the state now lives only in the field

for (const [name, C] of [["before", Before], ["after", After]]) {
  await mount(<C />); slow = 0; for (const t of ["m", "ma", "man"]) await type("input", t); console.log(name, "- the slow list was drawn", slow, "more times");
}
```

Output:

```text
before - the slow list was drawn 3 more times
after - the slow list was drawn 0 more times
```

### 2. Pass contents through as children

```jsx
import { useState } from "react";
let slow = 0; const SlowList = () => { slow++; return <p>long</p>; };
function Panel({ children }) { const [open, set] = useState(true); return <div><button onClick={() => set(!open)}>{String(open)}</button>{children}</div>; }
await mount(<Panel><SlowList /></Panel>); slow = 0; await click("button"); await click("button"); console.log("drawn again:", slow);
```

Output:

```text
drawn again: 0
```

<code>Panel</code> draws, but <code>children</code> was created further out and is still <b>the same object</b>. So React skips it.

---

## memo, and why it often has no effect

```jsx
import { useState, memo, useCallback, useMemo } from "react";
const draws = {}; const Row = memo(function Row({ name }) { draws[name] = (draws[name] ?? 0) + 1; return <p>{name}</p>; });
function Page() {
  const [n, set] = useState(0), save = useCallback(() => {}, []), style = useMemo(() => ({ color: "red" }), []);
  return <><button onClick={() => set(n + 1)}>{n}</button>
    <Row name="text only" size={3} />
    <Row name="new function each time" onSave={() => {}} />
    <Row name="new object each time" style={{ color: "red" }} />
    <Row name="stable function and object" onSave={save} style={style} /></>;
}
await mount(<Page />); await click("button"); await click("button"); console.log(draws);
```

Output:

```text
{
  'text only': 1,
  'new function each time': 3,
  'new object each time': 3,
  'stable function and object': 1
}
```

<code>memo</code> compares each prop with <code>===</code>. A function or an object written directly in the JSX is <b>new every time</b>. So one careless prop undoes everything. Class components have the same thing under the name <code>PureComponent</code>.

### The React Compiler

Since October 2025 there is a finished tool that inserts all of this by itself when building, and more precisely than by hand. React's own recommendation for <b>new</b> code: rely on the compiler, and use <code>useMemo</code> and <code>useCallback</code> only where you need exact control. It requires that you keep to the rules of React. So knowing the rules has become <b>more</b> important, writing <code>memo</code> less.

---

## Keys: who is who?

```jsx
const Item = ({ name }) => <li>{name} <input defaultValue="" /></li>;
for (const kind of ["index", "id"]) {
  const list = (people) => <ul key={kind}>{people.map((p, i) => <Item key={kind === "index" ? i : p.id} name={p.name} />)}</ul>;
  const asha = { id: 1, name: "Asha" }, ben = { id: 2, name: "Ben" };
  await mount(list([asha, ben])); document.querySelector("input").value = "a note about Asha";
  await mount(list([ben]));                                                       // Asha is removed
  console.log(`key = ${kind}:`.padEnd(13), `${document.querySelector("li").textContent.trim()} has "${document.querySelector("input").value}"`);
}
```

Output:

```text
key = index:  Ben has "a note about Asha"
key = id:     Ben has ""
```

With the position as key, Ben suddenly has the note about Asha. React sees: "number 0 is still there, only the name is different".

- <b>Key = a fixed ID from the data.</b> Position only if the list never changes. <code>Math.random()</code> never: then everything is built anew every time.
- <b>Useful trick:</b> a different <code>key</code> deliberately resets a component. <code>&lt;Form key={userId} /&gt;</code>: new user, empty form.

---

## Reaching far down: Context

Passing the colour theme through ten levels, although only the lowest one needs it: this is called <b>prop drilling</b>. Context is a radio station: whoever wants to can tune in.

```jsx
import { createContext, use, useState, memo } from "react";
const Theme = createContext("light"); const log = [];
const Button = memo(() => { log.push("Button"); return <button id="x" className={use(Theme)}>ok</button>; });
const Middle = memo(() => { log.push("Middle"); return <Button />; });
function App() { const [t, set] = useState("light"); return <Theme value={t}><i id="switch" onClick={() => set("dark")} /><Middle /></Theme>; }
await mount(<App />); log.length = 0; await click("#switch"); console.log("drawn:", log, html("div"));
```

Output:

```text
drawn: [ 'Button' ] <i id="switch"></i><button id="x" class="dark">ok</button>
```

The middle one was not touched. But <b>everyone</b> who listens draws anew on <b>every</b> change. So:

- Good for things that <b>change rarely</b>: theme, language, logged-in user.
- Not one large context for everything. Several small ones.
- Often you do not need it at all: pass finished pieces through as <code>children</code>.

(In React 19 <code>&lt;Theme value&gt;</code> is enough. Before that it was <code>&lt;Theme.Provider value&gt;</code>, and <code>useContext</code> instead of <code>use</code>. Both still work.)

---

## How to divide a page

![From the picture to the tree](cs-component-tree.svg)

- <b>One task per component.</b> If you need "and" to describe it, there are two.
- <b>Fetch above, show below.</b> Components that only show something can be reused and tested easily.
- <b>Do not extract too early.</b> Twice the same is a coincidence, three times a pattern.
- <b>Names from the subject:</b> <code>InvoiceRow</code> instead of <code>Item2</code>.

---

## Finding what is slow

1. <b>React Developer Tools → Profiler:</b> record, click, look at who took how long and why.
2. Move the state further down.
3. Long lists: only draw what is visible (<b>virtualisation</b>, for example TanStack Virtual).
4. Load large parts only when they are needed: [Advanced React Patterns](/wiki/computer-science/advanced-react-patterns).
5. Only then <code>memo</code>, where the compiler does not help.

And always measure the <b>finished build</b>. The development version is considerably slower.

---

## Common mistakes

- <b>Considering every drawing a problem.</b>
- <b><code>memo</code> everywhere</b>, together with new objects in the props.
- <b>Position as a key</b> in lists that can be sorted or deleted from.
- <b>One context with everything.</b>
- <b>Components within components.</b>

---

## Deep dive (interview Q&A)

<toggle>
When does a component re-render?

When its own state changes, when its parent renders, or when a context it reads changes.
</toggle>

<toggle>
What does React.memo do?

It skips rendering if all the props are the same as last time according to a shallow comparison.
</toggle>

<toggle>
Why is the index bad as a key?

If the order changes, the same key belongs to a different element. State and DOM contents then stick to the wrong one.
</toggle>

<toggle>
What is prop drilling, and how do you avoid it?

Passing props through components that do not need them. Remedies: composition with children, Context, or a store for state.
</toggle>

<toggle>
Does a re-render mean that the DOM changes?

No. React only changes the DOM where the new result differs from the old one.
</toggle>

<toggle>
What does the React Compiler do?

It inserts memoisation automatically at build time, so that manual useMemo, useCallback and memo are mostly unnecessary.
</toggle>

---

## Interview cheatsheet

- Down yes, up no.
- Render ≠ DOM change.
- State down, contents as children.
- memo: ===, one new object ruins it.
- key = ID.

## Where this leads

- [React Hooks](/wiki/computer-science/react-hooks): useMemo and useCallback in detail
- [Advanced React Patterns](/wiki/computer-science/advanced-react-patterns): splitting code, catching errors
- [Trees, Search Trees and B-Trees](/wiki/computer-science/trees-search-trees-and-b-trees): the structure behind it
- [How a Browser Draws a Page: HTML, CSS and the DOM](/wiki/computer-science/how-a-browser-draws-a-page-html-css-and-the-dom): why touching the DOM is expensive

Sources: [React Compiler 1.0](https://react.dev/blog/2025/10/07/react-compiler-1). Own runs with React 19.3 and jsdom, without the compiler.
