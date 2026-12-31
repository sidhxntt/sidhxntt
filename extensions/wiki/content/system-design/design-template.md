---
title: "Design Template"
slug: "design-template"
section: "Fundamentals"
group: "Patterns & Templates"
order: 2059
icon: "🎫"
cover: "#a9e5c5"
coverPosition: "70%"
---

<callout icon="📐" color="blue_bg">
**One drawing that many large systems have in common:** read from a quick copy, write into a waiting line, and keep the database safe behind both.

- Reading ends at the cache nearly every time
- Writing is accepted at once and saved a moment later
- It is a starting point. Money and seats need a different path
</callout>

<table-of-contents />

---

## In plain words

Think of a busy library.

- **Borrowing** (reading) happens all day. So the popular books stand on a table at the entrance, where nobody has to search
- **Returning** (writing) is a box at the door. You drop the book and leave. Someone sorts the box later

Nobody walks into the archive in the cellar, although the archive is where everything really is.

Many large systems have exactly this shape: **quick reading from a prepared copy, quick writing into a box, and the real storage protected behind both.** This page explains the shape, and when you should **not** use it.

---

## The template

![Read path on top, write path below. The database is protected from both sides](sd-template-map.svg)

In one sentence each:

- **Write:** accept, put into the queue, answer, save later
- **Read:** take it from the cache, and go to the database only if it is not there

---

## The parts

### Services without memory

They receive requests, check them and pass them on. They keep nothing themselves, so ten more can be started at any time behind a [Load balancer](/wiki/system-design/load-balancer). Reading and writing are often separate services, because they grow at different speeds.

### The queue

A safe waiting line between accepting and saving. It exists for two reasons:

- **Different speeds.** Comments arrive at 5,000 a second during a match, and the database saves 1,000. Or booking has to ask another company, which takes two seconds
- **Safety when something is down.** If the service called the worker directly and the worker was restarting, the request would be lost. In the queue it waits

### The workers

They take messages at their own speed. One kind saves to the database, another refreshes the cache. More work? Start more workers.

### The database

The **truth**. If the cache is lost, it can be rebuilt from here. It is not asked for every page view, because it would be too slow and too expensive for that.

### The cache

The prepared copy in fast memory. Most reading ends here.

---

## The path of a comment

![Flow diagram: Asha, Write service, Queue, Worker, Database, Cache, Ravi](diagram:flow-d0ff852e94fe.svg)

Between "accepted" and "saved" there is a short time, normally well under a second. Ravi may see the page without the comment. Asha's app shows her own comment at once by itself.

---

## When this template is wrong

It is a starting point, not a law. The answer "accepted" does not mean "done", and that is not always good enough.

| Situation | Better |
| --- | --- |
| The user must know the result now: payment, last seat, username taken | Write directly to the database in a transaction, and answer after that |
| Few writes, as in most companies' software | Leave out the queue. Write directly |
| Data that changes all the time and must be exact | Read from the database |
| Small system | One service and one database. Really |

<callout icon="🧭" color="yellow_bg">
<b>A good way to say it:</b> "I start with a simple service and a database. Reading is heavy here, so I add a cache. Comments come in bursts and may appear a second later, so I add a queue." Every box has a reason.
</callout>

---

## One database per service

Never let the outside world, or another team's service, talk to your database directly. Put a service in front that owns it.

**Why?** If five services read your table, you can never rename a column again. If they use your API, you can change everything behind it. More in [Database Per Microservice](/wiki/system-design/database-per-microservice).

---

## Changing the template for a problem

| Problem | What you change |
| --- | --- |
| [Design Twitter](/wiki/system-design/design-twitter) | The cache holds a prepared feed per user, and the workers fill it |
| [Design URL Shortener](/wiki/system-design/design-url-shortener) | Almost only reading. The cache does nearly everything, and the queue is used for click counts |
| [System Design for Ticketmaster](/wiki/system-design/system-design-for-ticketmaster) | The booking itself is a direct, careful write |
| [Design WhatsApp](/wiki/system-design/design-whatsapp) | Live connections in place of ordinary requests |
| [YouTube System Design](/wiki/system-design/youtube-system-design) | Files go to object storage, the queue starts the video conversion |

---

## Deep dive (interview Q&A)

<toggle>
What happens if the worker saves to the database and crashes before it refreshes the cache?

The cache is old for a while. A lifetime on each cache entry limits this. Or the cache entry is only deleted, and the next reader fills it fresh. See [The Consistency Problem](/wiki/system-design/the-consistency-problem).
</toggle>

<toggle>
What if a message is processed twice?

It will happen, because after a crash the queue gives it out again. So the write must be repeatable: use the comment's own id as the key, and saving it a second time changes nothing. See [Idempotency](/wiki/system-design/idempotency).
</toggle>

<toggle>
What if the queue grows faster than the workers can follow?

Start more workers, as long as the database can take it. If not, make the writes larger and rarer (batches), or cut the database into parts. And set an alarm on the **age of the oldest message**, because that is what users feel.
</toggle>

<toggle>
Does the cache always sit beside the database?

No. The first caches are the browser and the CDN, for pictures and pages that are the same for everyone. See [Caching Fundamentals](/wiki/system-design/caching-fundamentals).
</toggle>

---

## Interview cheatsheet

- Read from the cache, write through a queue, the database is the truth
- "Accepted" is not "done". Say where that is a problem
- Money and seats: write directly, in a transaction
- One owner per database
- Every box needs a reason, or leave it out
