---
title: "Middleware"
slug: "middleware"
section: "Backend & Frontend"
group: "Backend"
order: 5002
icon: "🚪"
cover: "https://images.unsplash.com/photo-1528870884180-5649b20f6435"
coverPosition: "50%"
---

<callout icon="🧅" color="blue_bg">
<b>Middleware is code that every request passes through before it reaches the actual function. Like a row of checks at the airport.</b>

- Each station may look, change, <b>pass on</b>, or <b>send back</b>
- <b>The order decides.</b> First identify, then check rights, then the work
- It keeps things that everybody needs (logging, login, errors) out of the individual functions
</callout>


<table-of-contents />

---

## In plain words

On the way to the aeroplane you go through stations: ticket control, security check, passport.

- Every station does <b>one</b> thing and knows nothing about the others.
- Each may <b>wave you on</b> or <b>stop you</b>. If you have no ticket, you never see the security check.
- Some hand you something: a sticker, a stamp. Later stations rely on it.
- The pilot at the end need not check a single ticket. He can rely on it: whoever is sitting here has been checked.

Imagine it the other way round: every pilot checks tickets, passports and bags himself. One of them would forget it. That is exactly what happens in programs without middleware.

Where the comparison stops: at the airport you go through once. A request goes <b>in</b> through all the layers and the answer goes <b>out</b> again through the same layers, in reverse order. So it is rather an <b>onion</b>.

---

## Build it yourself

The whole principle is ten lines long. Every station gets the request and a function <code>next</code>, which calls the rest:

```js
function app(...stations) {
  return async (req) => {
    const call = (i) => stations[i](req, () => call(i + 1));
    return call(0);
  };
}
const log = [];
const timer = async (req, next) => { log.push("timer in"); const res = await next(); log.push("timer out"); return { ...res, timed: true }; };
const login = async (req, next) => { log.push("login"); if (!req.token) return { status: 401 }; req.user = "asha"; return next(); };
const work = async (req) => { log.push("work"); return { status: 200, body: `hello ${req.user}` }; };

const handle = app(timer, login, work);
console.log(await handle({ token: "ok" }), "|", log.splice(0).join(" > "));
console.log(await handle({}), "|", log.splice(0).join(" > "));
```

Output:

```text
{ status: 200, body: 'hello asha', timed: true } | timer in > login > work > timer out
{ status: 401, timed: true } | timer in > login > timer out
```

In the second case "work" was never called. And the timer still noticed everything, because it lies further outside.

![A request passes through the layers, the answer goes back through them](cs-middleware-onion.svg)

---

## With Express

Express is the best-known web framework for Node.js. A middleware is a function with <code>req</code>, <code>res</code>, <code>next</code>:

```js
import express from "express";
const app = express();

app.use((req, res, next) => {                               // 1. for everything
  const start = performance.now();
  res.on("finish", () => console.log(`   log: ${req.method} ${req.originalUrl} -> ${res.statusCode}${performance.now() - start < 1000 ? "" : " slow!"}`));
  next();
});
app.use(express.json({ limit: "10kb" }));                   // 2. built in: read JSON into req.body

const admin = express.Router();                             // 3. only for /admin
admin.use((req, res, next) => req.get("x-role") === "admin" ? next() : res.status(403).json({ error: "not allowed" }));
admin.get("/stats", (req, res) => res.json({ users: 3 }));
app.use("/admin", admin);

app.post("/orders", (req, res) => res.status(201).json({ got: req.body }));
app.get("/broken", async () => { throw new Error("database password is wrong"); });

app.use((req, res) => res.status(404).json({ error: "no such page" }));               // 4. nobody felt responsible
app.use((err, req, res, next) => {                                                    // 5. FOUR parameters: errors
  console.log("   for us:", err.message);
  res.status(err.status ?? 500).json({ error: err.status ? "bad request" : "something went wrong" });
});

const server = app.listen(0), at = `http://127.0.0.1:${server.address().port}`;
const ask = async (path, o) => { const r = await fetch(at + path, o); console.log(r.status, await r.text()); };
await ask("/admin/stats"); await ask("/admin/stats", { headers: { "x-role": "admin" } });
const post = (body) => ({ method: "POST", headers: { "content-type": "application/json" }, body });
await ask("/orders", post('{"item":"tea"}')); await ask("/orders", post("{broken")); await ask("/broken"); await ask("/nothing");
server.close();
```

Output:

```text
   log: GET /admin/stats -> 403
403 {"error":"not allowed"}
   log: GET /admin/stats -> 200
200 {"users":3}
   log: POST /orders -> 201
201 {"got":{"item":"tea"}}
   for us: Expected property name or '}' in JSON at position 1 (line 1 column 2)
   log: POST /orders -> 400
400 {"error":"bad request"}
   for us: database password is wrong
   log: GET /broken -> 500
500 {"error":"something went wrong"}
   log: GET /nothing -> 404
404 {"error":"no such page"}
```

(A role from a header that anybody can send is of course no protection. It only stands for a real login here: [API Authentication & Authorization](/wiki/system-design/api-authentication-authorization).)

What happens there:

| Kind | How | Example |
| --- | --- | --- |
| <b>For the whole application</b> | <code>app.use(fn)</code> | Logging |
| <b>For one area</b> | <code>router.use(fn)</code> | Everything under <code>/admin</code> |
| <b>For one route</b> | <code>app.get("/x", check, work)</code> | Only here |
| <b>Built in</b> | <code>express.json()</code>, <code>express.urlencoded()</code>, <code>express.static("public")</code> | Read bodies, deliver files |
| <b>From others</b> | <code>morgan</code>, <code>cors</code>, <code>helmet</code> | Log, CORS, safe headers |
| <b>For errors</b> | <b>Four</b> parameters, right at the end | One place for all errors |

Two things to notice:

- The visitor sees "something went wrong". <b>We</b> see the real reason. Never the other way round: [Common Web Attacks and How to Stop Them](/wiki/computer-science/common-web-attacks-and-how-to-stop-them).
- Since <b>Express 5</b> errors from <code>async</code> functions arrive in the error handler by themselves, as above with <code>/broken</code>. In Express 4 the request simply hung, unless you caught it yourself.

### What do cors and helmet do?

```js
import express from "express"; import cors from "cors"; import helmet from "helmet";
const app = express(); app.use(helmet()); app.use(cors({ origin: "https://app.example.com" })); app.get("/", (q, r) => r.send("hi"));
const plain = express(); plain.get("/", (q, r) => r.send("hi"));
const heads = async (a) => { const s = a.listen(0); const r = await fetch(`http://127.0.0.1:${s.address().port}/`); s.close(); return [...r.headers.keys()]; };
const a = await heads(plain), b = await heads(app);
console.log("without:", a.join(", ")); console.log("added:  ", b.filter((h) => !a.includes(h)).join(", ")); console.log("removed:", a.filter((h) => !b.includes(h)).join(", "));
```

Output:

```text
without: connection, content-length, content-type, date, etag, keep-alive, x-powered-by
added:   access-control-allow-origin, content-security-policy, cross-origin-opener-policy, cross-origin-resource-policy, origin-agent-cluster, referrer-policy, strict-transport-security, vary, x-content-type-options, x-dns-prefetch-control, x-download-options, x-frame-options, x-permitted-cross-domain-policies, x-xss-protection
removed: x-powered-by
```

Just a few lines, and a dozen well-known gaps are smaller.

---

## Order is everything

```js
import express from "express";
async function trial(order) {
  const app = express(), parts = { json: () => app.use(express.json()), route: () => app.post("/", (q, r) => r.send(typeof q.body)), guard: () => app.use((q, r) => r.sendStatus(401)) };
  order.forEach((p) => parts[p]());
  const s = app.listen(0), r = await fetch(`http://127.0.0.1:${s.address().port}/`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  console.log(order.join(" > ").padEnd(24), r.status, await r.text()); s.close();
}
await trial(["json", "route"]); await trial(["route", "json"]); await trial(["guard", "json", "route"]); await trial(["json", "route", "guard"]);
```

Output:

```text
json > route             200 object
route > json             200 undefined
guard > json > route     401 Unauthorized
json > route > guard     200 object
```

The last line is the dangerous one: the guard stands <b>behind</b> the door. No error message, no warning, everything is open.

A tried and tested order:

1. Request number (so that log lines belong together)
2. Logging and timing
3. Safe headers, CORS
4. Limit on the number of requests: [Design Rate Limiter](/wiki/system-design/design-rate-limiter)
5. Read the body, with a <b>size limit</b>
6. Who are you?
7. May you do this?
8. Is the input valid?
9. <b>The work</b>
10. Not found
11. Errors

The cheap and strict ones come first. Whoever is refused should cost as little as possible.

---

## The same idea everywhere

| | Name there |
| --- | --- |
| Express, Koa, Hono | Middleware |
| Python: Django, FastAPI | Middleware. (WSGI and ASGI are built like this from the start) |
| Java: Spring | Filter, interceptor |
| Go | Function that wraps a handler |
| Redux | Middleware between action and store |
| Next.js | <code>proxy.ts</code> (called <code>middleware.ts</code> until version 15) |
| A whole company | <b>API gateway</b>: middleware as its own machine in front of all services |

In Python you see the onion very clearly with decorators:

```py
import functools, time
def timed(f):
    @functools.wraps(f)
    def inner(req):
        t = time.perf_counter(); res = f(req); res["fast"] = time.perf_counter() - t < 1; return res
    return inner
def needs_login(f):
    @functools.wraps(f)
    def inner(req): return f(req) if req.get("user") else {"status": 401}
    return inner
@timed
@needs_login
def orders(req): return {"status": 200, "body": f"orders of {req['user']}"}
print(orders({"user": "asha"})); print(orders({}))
```

Output:

```text
{'status': 200, 'body': 'orders of asha', 'fast': True}
{'status': 401, 'fast': True}
```

---

## What does not belong in it

- <b>Business rules.</b> "Customers from Austria get 5% off" has no place there. Nobody will look for it there.
- <b>Slow things for everything.</b> A database query in the middleware costs time on <b>every</b> request, even for the logo.
- <b>Hidden dependencies.</b> If a function relies on <code>req.user</code>, it must be clear who sets it.

---

## Common mistakes

- <b>Forgetting <code>next()</code>.</b> The request hangs until the browser gives up.
- <b>Calling <code>next()</code> after having answered.</b> "Cannot set headers after they are sent".
- <b>Error handler with three parameters.</b> Express recognises it by the number. With three it is an ordinary one.
- <b>Error handler not at the end.</b>
- <b>No size limit when reading the body.</b>
- <b><code>cors()</code> without settings.</b> This allows <b>every</b> origin.

---

## Deep dive (interview Q&A)

<toggle>
What is middleware?

A function between the arrival of a request and the actual handler. It can read and change request and response, end the request, or pass it on.
</toggle>

<toggle>
What happens if next is not called?

The chain ends there. If no answer has been sent either, the client waits until the timeout.
</toggle>

<toggle>
How does Express recognise error middleware?

By its four parameters. It is called when a function throws or passes an error to next.
</toggle>

<toggle>
Why does the order matter?

Because they are run in the order of registration. A check after the route has no effect.
</toggle>

<toggle>
What is the difference between middleware and an API gateway?

The same idea on a different level: middleware runs within one program, a gateway as a service of its own in front of many programs.
</toggle>

---

## Interview cheatsheet

- Onion: in, and out again.
- Pass on, or answer. Never both, never neither.
- Order: log, protect, identify, check, work, errors.
- Four parameters = errors.
- Express 5 catches async errors.

## Where this leads

- [Servers: Stateless and Stateful](/wiki/computer-science/servers-stateless-and-stateful): what happens in front of it
- [HTTP](/wiki/computer-science/http): requests, headers and status codes
- [Common Web Attacks and How to Stop Them](/wiki/computer-science/common-web-attacks-and-how-to-stop-them): what helmet and cors are for
- [Design Rate Limiter](/wiki/system-design/design-rate-limiter): a middleware for a whole company

Sources: own runs with Express 5.3 on Node.js 22 and Python 3.13. The names in other frameworks are from their documentation and were not tried out here.
