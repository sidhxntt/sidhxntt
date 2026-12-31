---
title: "React Basics"
slug: "react-basics"
section: "Backend & Frontend"
group: "React"
order: 5008
icon: "⚛️"
cover: "https://images.unsplash.com/photo-1649406458887-2b6561c36a4d"
coverPosition: "50%"
---

<callout icon="⚛️" color="blue_bg">
<b>With React you do not say how the page is to be changed. You say what it looks like for a given state. React works out the difference.</b>

- <b>Component</b> = a function that returns a piece of the page
- <b>Props</b> come from outside and cannot be changed. <b>State</b> belongs to the component. If it changes, React draws anew
- <b>JSX</b> looks like HTML, but is JavaScript
</callout>


<table-of-contents />

---

## In plain words

Two ways of getting a room painted:

- <b>Instructions:</b> "Go to the left-hand wall. Remove the picture. Take a brush. Paint from the top. Hang the picture back up." If somebody has moved the picture in the meantime, everything goes wrong.
- <b>A photo:</b> "This is what it should look like." A good painter compares the photo with the room and does only what is necessary.

Without React you write <b>instructions</b>: find the element, change the text, add a class. The more things can happen, the more instructions, and at some point nobody knows what the page looks like at the moment.

With React you deliver a <b>photo</b> for every state. React is the painter who compares.

Where the comparison stops: a photo is fixed. A component is rather a <b>recipe for photos</b>: "with 0 messages it looks like this, with 3 like that".

---

## The first component

```jsx
import { useState } from "react";

function LikeButton({ start }) {                          // props: come from outside
  const [likes, setLikes] = useState(start);              // state: belongs to this button
  return (
    <button className={likes > 5 ? "hot" : ""} onClick={() => setLikes(likes + 1)}>
      {likes === 0 ? "Be the first" : `${likes} likes`}
    </button>
  );
}

await mount(<LikeButton start={5} />);  console.log(html());
await click("button");                  console.log(html());
await mount(<><LikeButton key="a" start={0} /><LikeButton key="b" start={9} /></>);  console.log(html());
```

Output:

```text
<button class="">5 likes</button>
<button class="hot">6 likes</button>
<button class="">Be the first</button><button class="hot">9 likes</button>
```

(<code>mount</code>, <code>click</code> and <code>html</code> are small helpers for trying things out on this page. In a real project the start is <code>createRoot(document.getElementById("root")).render(&lt;App /&gt;)</code>.)

Nowhere did we say "change the text" or "add the class". We only described how it looks with <code>likes</code>. And two buttons each have <b>their own</b> state.

---

## JSX: HTML that is JavaScript

Before running, this is translated:

```js
import { transformSync } from "esbuild";
console.log(transformSync('const x = <p className="big">Hi {name}!</p>;', { loader: "jsx", jsx: "automatic" }).code.trim());
```

Output:

```text
import { jsxs } from "react/jsx-runtime";
const x = /* @__PURE__ */ jsxs("p", { className: "big", children: [
  "Hi ",
  name,
  "!"
] });
```

So a tag is a <b>function call</b>, and its result an ordinary object. That explains the rules:

| Rule | Why |
| --- | --- |
| <b>One</b> outer element, or <code>&lt;&gt;...&lt;/&gt;</code> | A function returns one value |
| <code>className</code>, <code>htmlFor</code> | <code>class</code> and <code>for</code> are reserved words in JavaScript |
| <code>{ }</code> for JavaScript | But only expressions, no <code>if</code> |
| Own components with a <b>capital letter</b> | <code>&lt;button&gt;</code> = HTML, <code>&lt;Button&gt;</code> = yours |
| Everything is closed: <code>&lt;br /&gt;</code> | |
| Text is escaped automatically | Protects against XSS: [Common Web Attacks and How to Stop Them](/wiki/computer-science/common-web-attacks-and-how-to-stop-them) |

```jsx
const Inbox = ({ user, mails }) => (
  <section>
    {user && <h2>Hello {user}</h2>}
    {mails.length > 0
      ? <ul>{mails.map((m) => <li key={m.id}>{m.text}</li>)}</ul>
      : <p>Nothing new</p>}
  </section>
);
await mount(<Inbox user="Asha" mails={[{ id: 1, text: "Lunch?" }, { id: 2, text: "<script>evil()</script>" }]} />); console.log(html());
await mount(<Inbox mails={[]} />); console.log(html());
await mount(<p>{[].length && <b>new</b>}</p>); console.log("the classic trap:", html());
```

Output:

```text
<section><h2>Hello Asha</h2><ul><li>Lunch?</li><li>&lt;script&gt;evil()&lt;/script&gt;</li></ul></section>
<section><p>Nothing new</p></section>
the classic trap: <p>0</p>
```

The trap: <code>0 && ...</code> gives <code>0</code>, and React displays it. Write <code>list.length > 0 && ...</code>.

---

## Data flows downwards

![Props go down, events come up](cs-react-data-flow.svg)

Two siblings need the same thing? Then it belongs to their <b>common parent</b> ("lifting state up"):

```jsx
import { useState } from "react";
const Search = ({ text, onText }) => <input value={text} onChange={(e) => onText(e.target.value)} />;
const Results = ({ items }) => <ul>{items.map((i) => <li key={i}>{i}</li>)}</ul>;

function Shop() {
  const [text, setText] = useState("");
  const found = ["mango", "banana", "papaya"].filter((f) => f.includes(text));      // calculated, NOT a second state
  return <><Search text={text} onText={setText} /><Results items={found} /><p>{found.length} found</p></>;
}
await mount(<Shop />); await type("input", "an"); console.log(html("ul"), html("p"));
```

Output:

```text
<li>mango</li><li>banana</li> 2 found
```

- The field shows what is in the state (<b>controlled</b>). There is only <b>one</b> truth.
- What can be <b>calculated</b> does not belong in the state. Otherwise you have two truths, and one day they contradict each other.

---

## What really happens when something changes

1. <b>Trigger:</b> <code>setLikes(...)</code>
2. <b>Render:</b> React calls your function again and gets a new description (the <b>virtual DOM</b>, a tree of objects)
3. <b>Compare:</b> old description with the new one (<b>reconciliation</b>)
4. <b>Commit:</b> change only the differences in the real DOM

Let us watch what is really touched:

```jsx
import { useState } from "react";
function Clock() { const [n, set] = useState(0); return <div><h1>A long heading</h1><p>{n}</p><button onClick={() => set(n + 1)}>+</button></div>; }
await mount(<Clock />);
const seen = []; const watcher = new window.MutationObserver((list) => list.forEach((m) => seen.push(`${m.type} in <${m.target.parentNode.tagName.toLowerCase()}>`)));
watcher.observe(document.getElementById("root"), { subtree: true, childList: true, characterData: true, attributes: true });
const heading = document.querySelector("h1"); await click("button"); await wait(5);
console.log("touched:", seen, "| heading is still the same element:", heading === document.querySelector("h1"));
```

Output:

```text
touched: [ 'characterData in <p>' ] | heading is still the same element: true
```

A single text was changed. "The virtual DOM is faster than the real one" is therefore not the point: comparing is <b>additional</b> work. The gain is that you may write as if everything were drawn anew, and it is still quick enough.

How does React compare?

- Another <b>type</b> (<code>div</code> becomes <code>section</code>): throw away the whole branch, including its state.
- The same type: only adjust the attributes.
- Lists: with the help of the <b>key</b>: [React Components and Re-rendering](/wiki/computer-science/react-components-and-re-rendering).

---

## Rules that spare you trouble

- <b>Do not change state, replace it.</b> <code>list.push(x)</code> is not noticed. <code>setList([...list, x])</code> is: [React Hooks](/wiki/computer-science/react-hooks).
- <b>Rendering must have no side effects.</b> No fetching, no saving in the function body. React may call it as often as it likes. In development <code>StrictMode</code> calls it twice on purpose, to uncover this.
- <b>One state per question.</b> Not <code>isLoading</code>, <code>isError</code>, <code>isDone</code>, but <b>one</b> <code>status</code>. Then impossible combinations do not exist.

---

## What else is there?

| For | Common |
| --- | --- |
| Start a project | <b>Vite</b> (only in the browser), <b>Next.js</b> (with a server) |
| Pages and addresses | React Router, TanStack Router, or included in Next.js |
| Data from the server | <b>TanStack Query</b>, SWR. They take care of caching, repeating, reloading |
| State for the whole application | First ordinary state and Context. Then Zustand, or Redux Toolkit |
| Forms | React Hook Form |
| Tests | Testing Library with Vitest or Jest |
| Mobile phones | React Native |
| Finding mistakes | The browser extension <b>React Developer Tools</b> |

Create React App, which is still recommended in many instructions, was retired in 2025. Gatsby has lost much of its importance.

And classes? <code>class X extends React.Component</code> is the old way. It still works, and you will meet it in existing projects. Everything new is written with functions. Only one thing still needs a class: [Advanced React Patterns](/wiki/computer-science/advanced-react-patterns).

---

## Common mistakes

- <b><code>onClick={save()}</code></b> calls immediately. Right: <code>onClick={save}</code> or <code>{() => save(id)}</code>.
- <b>Storing what can be calculated.</b>
- <b>Copying props into the state.</b> Later changes from outside are not noticed.
- <b><code>0 && ...</code></b>
- <b>Defining a component within a component.</b> With every drawing it is a new one, and its state is lost.
- <b>One component with 800 lines.</b>

---

## Deep dive (interview Q&A)

<toggle>
What is the virtual DOM?

A description of the interface made of light JavaScript objects. React compares the new one with the old and transfers only the differences to the real DOM.
</toggle>

<toggle>
What is the difference between props and state?

Props come from the parent and are read-only. State belongs to the component itself, and changing it triggers a new rendering.
</toggle>

<toggle>
What is JSX?

A notation that is translated into function calls. The result is objects that describe elements.
</toggle>

<toggle>
What does "lifting state up" mean?

State that several components need is moved to their nearest common parent and passed down as props.
</toggle>

<toggle>
What is a controlled component?

A form field whose value comes from React state and which reports every change through an event.
</toggle>

<toggle>
Why must rendering be pure?

Because React may repeat, interrupt or discard renderings. Side effects would then happen several times or at the wrong time.
</toggle>

---

## Interview cheatsheet

- Interface = function of the state.
- Props down, events up.
- Render → compare → commit.
- Calculate instead of storing.
- Replace, do not change.

## Where this leads

- [React Components and Re-rendering](/wiki/computer-science/react-components-and-re-rendering): when is what drawn anew?
- [React Hooks](/wiki/computer-science/react-hooks): state, effects and the rest
- [How a Browser Draws a Page: HTML, CSS and the DOM](/wiki/computer-science/how-a-browser-draws-a-page-html-css-and-the-dom): what the real DOM is
- [Rendering Modes: CSR, SSR, SSG, DSG and ISR](/wiki/computer-science/rendering-modes-csr-ssr-ssg-dsg-and-isr): React on the server

Sources: own runs with React 19.3 and jsdom. The tools in the table were not tried out.
