---
title: "JavaScript: Callbacks, Promises and async/await"
slug: "javascript-callbacks-promises-and-async-await"
section: "Backend & Frontend"
group: "Browser & JavaScript"
order: 5005
icon: "⏲️"
cover: "https://images.unsplash.com/photo-1599474401169-fabd05f339d4"
coverPosition: "50%"
---

<callout icon="⏳" color="yellow_bg">
<b>JavaScript can only do one thing at a time, but it is very good at not waiting.</b>

- Whoever has to wait (network, timer, file) gives the work away and leaves a note: <b>"call me back"</b>
- <b>Promise</b> = a voucher for a result that comes later. <b>async/await</b> = the same, but readable
- Several independent things: <code>Promise.all</code>. One after the other only if one needs the other
</callout>


<table-of-contents />

---

## In plain words

A café with <b>one</b> waiter.

- He takes an order, passes the note to the kitchen, and <b>goes on to the next table</b>. He does not stand by the oven until the cake is done.
- When something is ready, the kitchen rings. He finishes what he is doing, <b>then</b> he fetches it.
- So one person serves twenty tables. As long as nothing takes long <b>at the table itself</b>. If a guest wants to tell him his life story, all the others wait.

The waiter is the one <b>thread</b> of JavaScript. The kitchen is the browser or Node.js, the ringing is the <b>event loop</b>.

And the three ways of dealing with "later":

- <b>Callback:</b> "When it's ready, do this and then that." Nested several times, it becomes unreadable.
- <b>Promise:</b> you get a numbered buzzer. It is waiting, or it lights up green, or red.
- <b>await:</b> "I'll sit down here until the buzzer goes off." Only <b>you</b> wait, not the café.

Where the comparison stops: a waiter could just interrupt a talkative guest. JavaScript never interrupts. Whoever has the turn keeps it until they are finished.

---

## In what order?

Guess before you read the output:

```js
console.log("1 start");
setTimeout(() => console.log("5 timer, 0 ms"), 0);
Promise.resolve().then(() => console.log("4 promise"));
(async () => { console.log("2 inside the async function"); await null; console.log("4b after await"); })();
console.log("3 end");
```

Output:

```text
1 start
2 inside the async function
3 end
4 promise
4b after await
5 timer, 0 ms
```

![Two queues, and the one for promises always comes first](cs-js-event-loop.svg)

1. First everything on the <b>stack</b> to the end.
2. Then <b>all</b> microtasks: promises, code after <code>await</code>.
3. Then <b>one</b> task: timer, click, network. And again from 2.

In a browser painting happens between the tasks. So whoever calculates for too long freezes the page:

```js
const t0 = performance.now();
setTimeout(() => console.log(`the timer wanted 10 ms, but had to wait ${performance.now() - t0 > 180 ? "about 200" : "less"}`), 10);
while (performance.now() - t0 < 200);                              // 200 ms of calculating: nobody else gets a turn
console.log("calculating finished");
```

Output:

```text
calculating finished
the timer wanted 10 ms, but had to wait about 200
```

---

## Three generations

The same task: fetch the user, then their orders, then the first item.

```js
const db = { user: { 1: { name: "Asha", orders: [7] } }, order: { 7: { items: ["tea"] } } };
// 1. callbacks: error first, then the result
const getC = (table, id, done) => setTimeout(() => db[table][id] ? done(null, db[table][id]) : done(new Error(`no ${table} ${id}`)), 5);
getC("user", 1, (err, u) => { if (err) return console.log(err.message);
  getC("order", u.orders[0], (err, o) => { if (err) return console.log(err.message);
    console.log("callbacks:", u.name, o.items[0]); }); });                            // further and further to the right

// 2. promises: a chain, one place for errors
const get = (table, id) => new Promise((ok, fail) => getC(table, id, (e, r) => e ? fail(e) : ok(r)));
get("user", 1).then((u) => get("order", u.orders[0])).then((o) => console.log("promises: ", o.items[0])).catch((e) => console.log(e.message));

// 3. async/await: reads like ordinary code
async function first(id) {
  try { const u = await get("user", id); const o = await get("order", u.orders[0]); return `${u.name} ${o.items[0]}`; }
  catch (e) { return "problem: " + e.message; }
}
console.log("await:    ", await first(1), "|", await first(99));
```

Output:

```text
callbacks: Asha tea
promises:  tea
await:     Asha tea | problem: no user 99
```

An <code>async</code> function <b>always</b> returns a promise. And <code>await</code> underneath is just a <code>.then</code>.

A promise has three states: <b>pending</b>, <b>fulfilled</b>, <b>rejected</b>. Once decided, it never changes again.

---

## At the same time or one after another?

The most frequent mistake with <code>await</code>:

```js
const load = (name, ms) => new Promise((ok) => setTimeout(() => ok(name), ms));
const time = async (label, f) => { const t = performance.now(); const r = await f(); console.log(label.padEnd(20), `about ${Math.round((performance.now() - t) / 100) * 100} ms`, r); };
await time("one after another", async () => [await load("weather", 100), await load("news", 100), await load("shares", 100)]);
await time("at the same time", () => Promise.all([load("weather", 100), load("news", 100), load("shares", 100)]));
```

Output:

```text
one after another    about 300 ms [ 'weather', 'news', 'shares' ]
at the same time     about 100 ms [ 'weather', 'news', 'shares' ]
```

In the first version news waits for the weather, although it has nothing to do with it.

| | Waits for | On an error |
| --- | --- | --- |
| <b><code>Promise.all</code></b> | All | Gives up at once |
| <b><code>Promise.allSettled</code></b> | All | Says for each: worked or not |
| <code>Promise.race</code> | The first, good or bad | Counts too |
| <code>Promise.any</code> | The first <b>good</b> one | Ignores it, as long as another comes |

```js
const ok = (v, ms) => new Promise((r) => setTimeout(() => r(v), ms)), bad = (v, ms) => new Promise((_, r) => setTimeout(() => r(new Error(v)), ms));
await Promise.all([ok("A", 5), bad("B broken", 1)]).catch((e) => console.log("all:       ", e.message));
console.log("allSettled:", (await Promise.allSettled([ok("A", 5), bad("B broken", 1)])).map((r) => r.value ?? r.reason.message));
console.log("any:       ", await Promise.any([ok("slow but good", 5), bad("fast but broken", 1)]));
```

Output:

```text
all:        B broken
allSettled: [ 'A', 'B broken' ]
any:        slow but good
```

And if there are 1,000? Not all at once. Then the other side collapses. A few "workers" take turns:

```js
async function pool(items, limit, job) {
  const out = []; let next = 0, busy = 0, max = 0;
  await Promise.all(Array.from({ length: limit }, async () => {
    while (next < items.length) { const i = next++; max = Math.max(max, ++busy); out[i] = await job(items[i]); busy--; }
  }));
  return { out, max };
}
const r = await pool([1, 2, 3, 4, 5, 6, 7], 3, async (x) => { await new Promise((ok) => setTimeout(ok, 5)); return x * x; });
console.log(r.out.join(" "), "| never more than", r.max, "at the same time");
```

Output:

```text
1 4 9 16 25 36 49 | never more than 3 at the same time
```

---

## Errors and giving up

```js
import http from "node:http";
const server = http.createServer((q, s) => { if (q.url === "/slow") setTimeout(() => s.end("late"), 2000); else { s.statusCode = 500; s.end("oh no"); } }).listen(0);
await new Promise((r) => server.on("listening", r)); const at = `http://127.0.0.1:${server.address().port}`;

try { await fetch(at + "/slow", { signal: AbortSignal.timeout(100) }); } catch (e) { console.log("/slow:", e.name); }
const res = await fetch(at + "/broken"); console.log("/broken: no exception! ok =", res.ok, "status =", res.status);
server.closeAllConnections(); server.close();
```

Output:

```text
/slow: TimeoutError
/broken: no exception! ok = false status = 500
```

- <b><code>fetch</code> does not consider a 500 an error.</b> Only a broken connection is one. So always check <code>res.ok</code>.
- <b>There is no time limit</b> unless you set one: [Latency, Bandwidth and Timeouts](/wiki/computer-science/latency-bandwidth-and-timeouts).
- <b>A forgotten <code>await</code></b> means: errors disappear, and the function goes on too early. Node.js ends the program for an error that nobody catches ("unhandled rejection").
- <code>forEach</code> does not wait. Use <code>for ... of</code>, or <code>Promise.all</code> with <code>map</code>.

---

## Too many events: debounce and throttle

Somebody types "mango" in the search field. Five requests?

```js
const debounce = (f, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
const throttle = (f, ms) => { let last = -Infinity; return (...a) => { const n = performance.now(); if (n - last >= ms) { last = n; f(...a); } }; };
let d = [], t = [], sent = 0; const search = debounce((x) => d.push(x), 50), scroll = throttle((x) => t.push(x), 100);
for (const x of ["m", "ma", "man", "mang", "mango"]) { search(x); await new Promise((r) => setTimeout(r, 10)); }
for (let i = 0; i < 30; i++) { sent++; scroll(i); await new Promise((r) => setTimeout(r, 10)); }
await new Promise((r) => setTimeout(r, 80)); console.log("debounce sent:", d, "| throttle let through", t.length < 6 ? "a handful" : t.length, "of", sent);
```

Output:

```text
debounce sent: [ 'mango' ] | throttle let through a handful of 30
```

- <b>Debounce:</b> only when it is quiet. Search field.
- <b>Throttle:</b> at most every x milliseconds. Scrolling.

A second trap in the search field: the answer to "man" may arrive <b>after</b> the one to "mango". So cancel the old request (<code>AbortController</code>) or ignore its answer.

---

## Really calculating at the same time

<code>async</code> helps with <b>waiting</b>, not with <b>calculating</b>. For large calculations there are:

- <b>Web Workers</b> (browser), <b>Worker Threads</b> (Node.js): real threads with their own memory. They send each other messages.
- Cutting the work into small pieces and letting others have a turn in between.

---

## Common mistakes

- <b><code>await</code> in a loop</b> where <code>Promise.all</code> would work.
- <b><code>Promise.all</code> for a thousand requests.</b>
- <b>Not checking <code>res.ok</code>.</b>
- <b><code>async</code> in <code>new Promise(async ...)</code>.</b> Errors in it get lost.
- <b>"async makes it faster."</b> It only makes waiting cheaper.

---

## Deep dive (interview Q&A)

<toggle>
What is the event loop?

A loop that takes the next task from the queue whenever the call stack is empty, and processes all microtasks after each task.
</toggle>

<toggle>
What is the difference between microtasks and macrotasks?

Microtasks (promises) are all processed before the next task. Macrotasks (timers, events) are taken one at a time.
</toggle>

<toggle>
Why does setTimeout(f, 0) not run immediately?

It only puts f into the queue. First the current code runs to the end, then all microtasks.
</toggle>

<toggle>
What is the difference between Promise.all and Promise.allSettled?

all fails as soon as one fails. allSettled waits for all of them and reports each result separately.
</toggle>

<toggle>
Does async/await block?

Only the function in which it stands. The thread is free for other things meanwhile.
</toggle>

<toggle>
How do you cancel a fetch?

With an AbortController, or with AbortSignal.timeout for a time limit.
</toggle>

---

## Interview cheatsheet

- One thread, two queues.
- Stack → all microtasks → one task.
- Independent = Promise.all.
- fetch: check ok, set a timeout.
- Debounce = quiet. Throttle = rhythm.

## Where this leads

- [Waiting Well: Blocking, Async I/O and Event Loops](/wiki/computer-science/waiting-well-blocking-async-i-o-and-event-loops): the idea behind it, for all languages
- [Threads and Multithreading](/wiki/computer-science/threads-and-multithreading): real parallelism
- [React Hooks](/wiki/computer-science/react-hooks): loading data in a component
- [Asynchronous Communications Through Messaging](/wiki/system-design/asynchronous-communications-through-messaging): "call me back" between whole services

Sources: own runs with Node.js 22. Browsers follow the same order, but were not tried out here.
