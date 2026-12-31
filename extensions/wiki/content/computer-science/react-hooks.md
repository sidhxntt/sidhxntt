---
title: "React Hooks"
slug: "react-hooks"
section: "Backend & Frontend"
group: "React"
order: 5010
icon: "🪝"
cover: "https://images.unsplash.com/photo-1634650254521-b1596c5a2d37"
coverPosition: "50%"
---

<callout icon="🪝" color="purple_bg">
<b>A function forgets everything when it ends. Hooks are its memory.</b>

- <b><code>useState</code></b> remembers and draws anew. <b><code>useRef</code></b> remembers quietly
- <b><code>useEffect</code></b> connects with the world outside: subscriptions, timers, the browser. You need it <b>less often</b> than you think
- Two rules: only at the top level, only in components or other hooks
</callout>


<table-of-contents />

---

## In plain words

A waiter with a very poor memory. After every round he forgets everything. So he has a <b>notebook</b> at the counter:

- <b>useState:</b> a page in the notebook. If something changes on it, he goes round again.
- <b>useRef:</b> a slip of paper in his trouser pocket. He can write on it and nobody notices.
- <b>useMemo:</b> the sum he has worked out once. As long as the order stays the same, he does not calculate again.
- <b>useEffect:</b> "When you have finished your round, ring the kitchen as well. And before you ring next time, hang up the old call."

And now the most important thing: he does not have <b>labels</b> on the pages. He only knows: "first page = drinks, second = food". If one day he skips the first page, everything is mixed up. That is why the order of the hooks must <b>always be the same</b>.

Where the comparison stops: the waiter's notebook always shows the latest state. In a component you see the state <b>as it was at the start of the round</b>. That causes the strangest mistakes of all.

---

## useState: remember

```jsx
import { useState } from "react";
function Three() {
  const [a, setA] = useState(0), [b, setB] = useState(0);
  const click3 = () => {
    setA(a + 1); setA(a + 1); setA(a + 1);                  // three times "0 + 1"
    setB((x) => x + 1); setB((x) => x + 1); setB((x) => x + 1);   // "take the latest and add one"
    console.log("directly afterwards a is still", a);
  };
  return <button onClick={click3}>{a} / {b}</button>;
}
await mount(<Three />); await click("button"); console.log("shown:", html("button"));
```

Output:

```text
directly afterwards a is still 0
shown: 1 / 3
```

<code>a</code> is a <b>constant</b> in this round. <code>setA</code> does not change it, it orders a new round. If the new value depends on the old one: give a <b>function</b>.

### Replace, do not change

```jsx
import { useState } from "react";
function List() {
  const [items, set] = useState([{ id: 1, name: "tea", done: false }]);
  return <><p>{items.map((i) => `${i.name}${i.done ? " (done)" : ""}`).join(", ")}</p>
    <button id="bad" onClick={() => { items.push({ id: 2, name: "SECRET" }); set(items); }} />
    <button id="good" onClick={() => set([...items, { id: 3, name: "cake" }])} />
    <button id="done" onClick={() => set(items.map((i) => i.id === 1 ? { ...i, done: true } : i))} /></>;
}
await mount(<List />); await click("#bad"); console.log("changed: ", html("p")); await click("#good"); console.log("replaced:", html("p")); await click("#done"); console.log("one of them:", html("p"));
```

Output:

```text
changed:  tea
replaced: tea, SECRET, cake
one of them: tea (done), SECRET, cake
```

With "bad" nothing happened: it is the same list, so React assumes that nothing has changed. The sneaky thing is that "SECRET" then appears with the <b>next</b> change. Such mistakes are hard to find.

---

## useEffect: the world outside

For everything that is <b>not</b> React: a subscription, a timer, <code>document.title</code>, a map library.

```jsx
import { useEffect, useState } from "react";
const log = [];
function Room({ id }) {
  useEffect(() => { log.push(`connect ${id}`); return () => log.push(`disconnect ${id}`); }, [id]);
  return <p>{id}</p>;
}
await mount(<Room id="A" />); await mount(<Room id="A" />); await mount(<Room id="B" />); await mount(null); console.log(log.join(" -> "));
```

Output:

```text
connect A -> disconnect A -> connect B -> disconnect B
```

![When the effect runs and when it clears up](cs-use-effect.svg)

| Second argument | Runs |
| --- | --- |
| <code>[id]</code> | At the start and when <code>id</code> changes |
| <code>[]</code> | Only at the start (and clears up at the end) |
| Missing | After <b>every</b> drawing. Hardly ever what you want |

The returned function <b>clears up</b>: before the next run and at the end. Forgotten → the old connection stays open.

In development, <code>StrictMode</code> runs every effect twice (start, clear up, start). That is not a mistake. It shows you whether your clearing up works.

### Loading data, and the race in it

```jsx
import { useEffect, useState } from "react";
const load = (q) => new Promise((ok) => setTimeout(() => ok(`results for ${q}`), q === "man" ? 60 : 10));     // the older one is slower
function useSearch(q, careful) {
  const [r, set] = useState("...");
  useEffect(() => { let old = false; load(q).then((x) => { if (!careful || !old) set(x); }); return () => { old = true; }; }, [q]);
  return r;
}
const Page = ({ q, careful }) => <p>{useSearch(q, careful)}</p>;
for (const careful of [false, true]) { await mount(<Page key={careful} q="man" careful={careful} />); await mount(<Page key={careful} q="mango" careful={careful} />); await wait(90); console.log(careful ? "with clearing up:   " : "without:            ", html("p")); }
```

Output:

```text
without:             results for man
with clearing up:    results for mango
```

Without clearing up, the old answer arrives later and overwrites the new one. The user searched for "mango" and sees "man".

This, plus loading status, errors, caching and repeating: for real projects take <b>TanStack Query</b> or the methods of your framework instead of your own <code>useEffect</code>.

### When you do NOT need it

| Not like this | But |
| --- | --- |
| Effect that calculates something from the state and saves it | Calculate it while drawing |
| Effect that reacts to a click | Put it straight into <code>onClick</code> |
| Effect that resets a form when the user changes | <code>key={userId}</code> |
| Chain: effect changes state, which triggers an effect, which ... | Everything in <b>one</b> event |

---

## useRef: remember quietly

```jsx
import { useRef, useState } from "react";
let drawn = 0;
function Form() {
  drawn++; const field = useRef(null), clicks = useRef(0);
  return <><input ref={field} /><button onClick={() => { clicks.current++; field.current.focus(); console.log("clicks:", clicks.current, "| field has focus:", document.activeElement === field.current, "| drawn:", drawn); }} /></>;
}
await mount(<Form />); await click("button"); await click("button");
```

Output:

```text
clicks: 1 | field has focus: true | drawn: 1
clicks: 2 | field has focus: true | drawn: 1
```

- Get hold of a <b>real element</b>: focus, scroll, measure, play a video.
- Things that nobody sees: timer number, previous value.
- If it is to be <b>visible</b>, it belongs in the state. Do not read or write <code>.current</code> while drawing.

---

## useMemo and useCallback: do not do it again

```jsx
import { useMemo, useState } from "react";
let sorted = 0; const sort = (l) => { sorted++; return [...l].sort((a, b) => a - b); };
const numbers = [3, 1, 2];
function Table() {
  const [dark, set] = useState(false);
  const s = useMemo(() => sort(numbers), [numbers]);
  return <p className={dark ? "dark" : ""} onClick={() => set(!dark)}>{s.join(" ")}</p>;
}
await mount(<Table />); await click("p"); await click("p"); console.log("drawn three times, sorted", sorted, "time:", html("p"));
```

Output:

```text
drawn three times, sorted 1 time: 1 2 3
```

- <code>useMemo(() => value, [...])</code> remembers a <b>result</b>
- <code>useCallback(fn, [...])</code> remembers the <b>function itself</b>. It is the same as <code>useMemo(() => fn, [...])</code>

Useful for really expensive calculations, or for props of a <code>memo</code> component. Otherwise the remembering costs more than it saves. And in new projects the React Compiler does it: [React Components and Re-rendering](/wiki/computer-science/react-components-and-re-rendering).

---

## useReducer: when it becomes a lot

Several values that belong together, and many actions? Then put all the rules in <b>one</b> function:

```jsx
import { useReducer } from "react";
function reducer(s, a) {
  switch (a.type) {
    case "start":  return { status: "loading", data: null, error: null };
    case "ok":     return { status: "ready", data: a.data, error: null };
    case "failed": return { status: "error", data: null, error: a.error };
  }
}
console.log(reducer(reducer({ status: "idle" }, { type: "start" }), { type: "ok", data: 42 }));        // testable without React
function Box() { const [s, send] = useReducer(reducer, { status: "idle" }); return <p onClick={() => send({ type: "failed", error: "offline" })}>{s.status} {s.error}</p>; }
await mount(<Box />); await click("p"); console.log(html("p"));
```

Output:

```text
{ status: 'ready', data: 42, error: null }
error offline
```

A state such as "loading and at the same time error" cannot occur at all. Redux is the same principle for the whole application.

---

## Your own hooks

A function that begins with <code>use</code> and uses other hooks. It shares <b>logic</b>, not state: each component has its own.

```jsx
import { useEffect, useState } from "react";
function useDebounced(value, ms) {
  const [late, set] = useState(value);
  useEffect(() => { const t = setTimeout(() => set(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return late;
}
function Search() { const [t, set] = useState(""), q = useDebounced(t, 40); return <><input value={t} onChange={(e) => set(e.target.value)} /><p>{t} | asks for: {q}</p></>; }
await mount(<Search />); for (const t of ["m", "ma", "man"]) await type("input", t); console.log(html("p")); await wait(60); console.log(html("p"));
```

Output:

```text
man | asks for: 
man | asks for: man
```

---

## The two rules, and why

1. <b>Only at the top level.</b> Not in <code>if</code>, loops, or after a <code>return</code>.
2. <b>Only in components and hooks.</b>

React recognises hooks by their <b>order</b>. This is the whole secret:

```js
let slots = [], i = 0;
const useState = (first) => { const n = i++; slots[n] ??= first; return [slots[n], (v) => { slots[n] = v; }]; };
const render = (C, props) => { i = 0; return C(props); };
function Card({ showAge }) { let age = "-"; if (showAge) [age] = useState(31); const [name] = useState("Asha"); return `${name}, ${age}`; }      // forbidden!
console.log(render(Card, { showAge: true })); console.log(render(Card, { showAge: false }));
```

Output:

```text
Asha, 31
31, -
```

In the second round "Asha" has turned into "31", because one hook was missing in front. The ESLint plugin <code>react-hooks</code> finds this. (The exception is <code>use()</code> from React 19. It may stand in an <code>if</code>.)

---

## Overview

| Hook | Remembers | Draws anew | For |
| --- | --- | --- | --- |
| <code>useState</code> | A value | Yes | Whatever is visible |
| <code>useReducer</code> | Connected values | Yes | Many actions |
| <code>useRef</code> | A value or element | <b>No</b> | Focus, timers |
| <code>useMemo</code>, <code>useCallback</code> | Result, function | No | Expensive things |
| <code>useEffect</code> | | | Connection to the outside |
| <code>useContext</code> / <code>use</code> | | When the context changes | Theme, user |
| <code>useTransition</code> | | Later, can be interrupted | Keep typing smooth |
| <code>useActionState</code>, <code>useOptimistic</code> | | Yes | Forms (React 19) |

---

## Common mistakes

- <b>Reading state directly after setting it.</b>
- <b>Changing objects and lists.</b>
- <b>Leaving out dependencies</b> to "silence" the linter. The effect then works with outdated values (<b>stale closure</b>).
- <b>Objects in the dependencies</b> that are new every time: an endless loop.
- <b><code>useEffect(async () => ...)</code>.</b> An effect must return a function for clearing up, not a promise.
- <b>Effects for everything.</b>

---

## Deep dive (interview Q&A)

<toggle>
Why must hooks not be in conditions?

React assigns the stored values by the order of the calls. If one is missing, all the following ones get the wrong value.
</toggle>

<toggle>
What is the difference between useMemo and useCallback?

useMemo stores the result of a function, useCallback the function itself.
</toggle>

<toggle>
What is the difference between useRef and useState?

Both keep a value between renderings. Only changing state triggers a new rendering.
</toggle>

<toggle>
When does the cleanup function of useEffect run?

Before the effect runs again because of changed dependencies, and when the component is removed.
</toggle>

<toggle>
Why use the function form of setState?

It receives the latest value, so several updates in one event build on each other.
</toggle>

<toggle>
What is a stale closure?

A function that still holds the values of an earlier rendering, for example in a timer with empty dependencies.
</toggle>

---

## Interview cheatsheet

- State = photo of this round.
- set(x => x + 1).
- Effect: connect, clear up.
- Ref: quiet. State: visible.
- Order is everything.

## Where this leads

- [React Components and Re-rendering](/wiki/computer-science/react-components-and-re-rendering): what a change sets in motion
- [Advanced React Patterns](/wiki/computer-science/advanced-react-patterns): patterns with hooks
- [JavaScript: Callbacks, Promises and async/await](/wiki/computer-science/javascript-callbacks-promises-and-async-await): debounce, races, cancelling
- [Linters, Monorepos and Turborepo](/wiki/computer-science/linters-monorepos-and-turborepo): the linter that knows the rules

Sources: own runs with React 19.3 and jsdom. The hooks in the last two rows of the overview are only described.
