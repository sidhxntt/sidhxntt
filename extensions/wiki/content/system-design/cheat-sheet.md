---
title: "Cheat Sheet"
slug: "cheat-sheet"
section: "Primer"
group: ""
order: 1002
icon: "🫢"
cover: "https://images.unsplash.com/photo-1536195892759-c8a3c8e1945e"
coverPosition: "50%"
---

<callout icon="✅" color="purple_bg">
**The printed list before take-off. It explains nothing, but it makes sure that you forget nothing.**

- Part 1: the conversation, minute by minute
- "When you hear X, think of Y"
- Part 2: twelve questions for every drawing
</callout>

<table-of-contents />

---

## In plain words

A pilot with 10,000 flying hours still goes through a printed list before take-off. Not because he does not know it, but because people forget things when they are nervous.

This page is that list. **It explains nothing.** Each line has a link to the page that does. The first half is for the conversation: what do I say, and when? The second half is for the details: twelve questions you ask of any finished drawing.

As an example, a taxi app runs through the whole page.

---

## Part 1: the conversation

![45 minutes. Whoever is still collecting wishes after 15 will not get to the interesting part](sd-cheat-clock.svg)

### 1. What must it do? (5 minutes)

- Who uses it? What are the **three** most important things they do?
- Which one of them is the heart?
- What do we leave out?

**Taxi:** passengers order and watch the car. Drivers accept and finish. Left out: sharing a car, tips, scheduled journeys.

> "I would concentrate on ordering, assigning and following the trip. I leave out payment details. Does that suit you?"

### 2. How well? (3 minutes)

Not all thirteen properties. **Two or three, each with a number**, and for each a part of the system.

| Property | Taxi |
| --- | --- |
| Quick | Driver found in a few seconds |
| Correct | A driver never gets two trips |
| Always there | Ordering works even if statistics fail |
| Size | 1 million people a day, up to 10,000 requests a second (assumed, ask!) |

And say where it **may** be inexact: the car on the map can be 4 seconds old. → [Non-functional Requirements](/wiki/system-design/non-functional-requirements)

### 3. Which things exist? (2 minutes)

Underline the nouns, and sort them:

| Kind | Taxi |
| --- | --- |
| **Heart** | Passenger, driver, trip |
| **Around it** | Payment, message, rating |
| **Calculated** | Waiting time, price |

What is calculated has no final say. It can always be calculated again.

### 4. How do they belong together? (3 minutes)

One passenger has many trips. One driver has many trips. One trip has one payment. Then immediately: **how will we look things up, and where does it live?**

- Trips: relational, because several things change together. Index on (passenger, time)
- Positions: in memory, because they are old after seconds
- And where does it get hot? Bengaluru on Friday evening is not one city among 500

→ [SQL vs No SQL](/wiki/system-design/sql-vs-no-sql), [Database Partitioning](/wiki/system-design/database-partitioning)

### 5. Which calls? (4 minutes)

Think in **journeys**, not in tables:

- Passenger: `POST /trips`, `GET /trips/{id}`, `POST /trips/{id}/cancel`
- Driver: `POST /trips/{id}/accept`, `POST /trips/{id}/finish`, positions over a permanently open line

Add two sentences: "Ordering has a number from the phone, so that pressing twice does not bring two cars. And there is a limit per person." → [API Design](/wiki/system-design/api-design), [Idempotency](/wiki/system-design/idempotency)

### 6. Which services? (2 minutes)

Divide by **what the business does**, not by technology: trips, drivers and positions, assigning, prices, payment, messages. Each owns its data, nobody reaches into another's database. → [Database Per Microservice](/wiki/system-design/database-per-microservice)

For a small task, one single service is a perfectly good answer. Say so.

### 7. The boring drawing (6 minutes)

Client, service, database. Go through one order with your finger: ordered, driver found, accepted, trip begins. **Nothing else.** No Redis, no Kafka.

> "This works for one city. Now let's see what breaks first."

### 8. Now make it large (12 minutes)

One after another, and only what is needed:

| What hurts | What helps | Taxi |
| --- | --- | --- |
| The program is at its limit | More of them, balancer in front | All services |
| The same is read again and again | Cache | Prices, map sections |
| "Who is near?" takes long | Boxes on the map | Free drivers per box |
| Something must appear at once | Open line | Car on the map |
| Nobody needs to wait for it | Queue | Receipt, messages, statistics |
| Too much for one database | Copies for reading, then cutting | By city |
| Two want the same | One conditional step in the database | Assigning a driver |

### 9. Say what it costs (5 minutes)

For each larger decision **one sentence with "instead of" and "because"**:

- "Strict for payment, a bit old for positions, **because** nobody loses money over 4 seconds."
- "Assigning at once, the receipt later, **because** he waits for one and not for the other."
- "Relational for trips **instead of** NoSQL, **because** trip and payment change together."

### 10. And if something breaks? (3 minutes)

- How do I notice it before the customers do? Three curves: number of requests, errors, waiting time
- What happens if this box fails? Go to **every** box with your finger
- Retry with growing pauses, switch off what is dead, put what cannot be done on a separate pile

→ [Observability](/wiki/system-design/observability), [Timeout, Retries, Circuit Breaker, Fallbacks & Service Discovery](/wiki/system-design/timeout-retries-circuit-breaker-fallbacks-service-discovery)

---

## When you hear X, think of Y

Not an automatic answer, but a good first thought.

| You hear | Think of | Page |
| --- | --- | --- |
| "Near me" | Boxes on the map | [Choosing a Spatial Index](/wiki/system-design/choosing-a-spatial-index) |
| "Search the text" | Inverted index | [Inverted Index Fundamentals](/wiki/system-design/inverted-index-fundamentals) |
| "Top 10", "trending" | Counting in windows, heap, rough counting | [Count-Min Sketch](/wiki/system-design/count-min-sketch) |
| "How many different visitors?" | HyperLogLog | [HyperLogLog](/wiki/system-design/hyperloglog) |
| "Has he seen it already?" | Bloom filter | [Bloom Filters](/wiki/system-design/bloom-filters) |
| "Live", "typing..." | WebSocket or SSE | [Push vs Pull](/wiki/system-design/push-vs-pull) |
| "Only once", "money" | Own number per request, ledger | [Idempotency](/wiki/system-design/idempotency) |
| "The last ticket", "the last room" | One conditional step, reservation with expiry | [Database Locking & Concurrency](/wiki/system-design/database-locking-concurrency) |
| "Several services, all or nothing" | Steps with a way back | [Saga Pattern](/wiki/system-design/saga-pattern) |
| "Every night", "in 30 minutes" | Schedule with lending | [Design Job Scheduler](/wiki/system-design/design-job-scheduler) |
| "Large files" | Pieces, directly into storage | [File Chunking](/wiki/system-design/file-chunking) |
| "Short code", "order number" | Unique numbers | [Unique ID Generators](/wiki/system-design/unique-id-generators) |
| "Who changed what?" | Log of all events | [Event Sourcing vs CRUD](/wiki/system-design/event-sourcing-vs-crud) |
| "Everybody at 10 sharp" | Waiting room | [Overload Control: Load Shedding, Backpressure & Waiting Rooms](/wiki/system-design/overload-control-load-shedding-backpressure-waiting-rooms) |
| "A star with millions of followers" | Distribute for most, fetch for stars | [Fan-Out/Fan-In Pattern](/wiki/system-design/fan-out-fan-in-pattern) |
| "Reports over all the data" | Second database by columns | [OLTP (Transaction) or OLAP (Analytics)?](/wiki/system-design/oltp-transaction-or-olap-analytics) |
| "Ask our documents" | Search first, then the language model | [Retrieval-Augmented Generation (RAG)](/wiki/system-design/retrieval-augmented-generation-rag) |

---

## Part 2: twelve questions for every drawing

The drawing is there. Now it has to survive real life. Go through these twelve, from the entrance to the bill.

![The twelve questions, arranged in the order in which a request meets them](sd-cheat-layers.svg)

### 1. Can I add a second one without anybody noticing?

Services keep nothing for themselves. New ones start by themselves when the queue or the load grows. "Always to the same server" only if it cannot be avoided. → [How to Scale a System](/wiki/system-design/how-to-scale-a-system)

### 2. Whose data is it?

Each service its own database. Others ask politely or listen for changes. Copies for reading, and if reading and writing look very different, a separate shape for reading. → [Read-Write Separation & CQRS](/wiki/system-design/read-write-separation-cqrs), [Change Data Capture](/wiki/system-design/change-data-capture)

### 3. What is in the cache, for how long, and who throws it out?

Four answers, or no cache: **what, key, duration, what happens on a change.** Plus: what happens if it is empty? Copies can be in several places: at the edge, in the service, in front of the database.

| Way | In one sentence | Watch out |
| --- | --- | --- |
| Beside it | Service looks, fetches, puts in | First one waits |
| Through it, reading | Cache fetches by itself | Depends on the cache |
| Through it, writing | Both together | Writing is slower |
| Behind it | Cache first, database later | Can be lost! |

→ [Read Patterns: Fetching Data & Write Patterns: Mutating Data](/wiki/system-design/read-patterns-fetching-data-write-patterns-mutating-data)

### 4. What can wait?

Everything the user does not look at at this moment. One gets it (task) or all interested ones get it (news)? What happens on the third failure? Can it come twice? → [Message Queues (AMQP vs Log-based)](/wiki/system-design/message-queues-amqp-vs-log-based), [Asynchronous Communications Through Messaging](/wiki/system-design/asynchronous-communications-through-messaging)

**Example:** "Payment succeeded" is news. The order moves on, the message goes out, statistics count it. The payment service does not know any of the three.

### 5. Who are you, and may you?

Identity at the entrance, permission **at the thing itself** (is it *your* trip?). Encrypted on the way and on disk. Passwords and keys in a safe, never in the code. → [API Authentication & Authorization](/wiki/system-design/api-authentication-authorization), [Security: Encryption, Secrets & Personal Data](/wiki/system-design/security-encryption-secrets-personal-data)

### 6. How do I see what is going on?

**Curves** say that something is wrong. **Traces** say where. **Logs** say why. One number per request that travels through all services. → [Observability](/wiki/system-design/observability)

### 7. What happens if this part dies?

Time limit on every call. Retry with growing, slightly random pauses, but only what may be done twice. A fuse that switches off a dead neighbour. And a reduced version: without recommendations the shop still sells. → [Implementation and Failure Handling](/wiki/system-design/implementation-and-failure-handling)

### 8. How exact must it be?

Money, stock, permissions: strict. Likes, views, positions: may be a bit old. Several services: steps with a way back. A joint commit over several databases only rarely, because one failure holds up all. → [Consistency Models](/wiki/system-design/consistency-models), [Distributed Transactions](/wiki/system-design/distributed-transactions)

### 9. Can the call still be changed in two years?

New fields only additional. New version when something would break. Lists always in sections. Writing always with a number against doubles. → [API Design](/wiki/system-design/api-design)

### 10. How do the parts find each other?

By name, never by fixed address, because machines come and go. Settings outside the program, changeable without a new version. → [Timeout, Retries, Circuit Breaker, Fallbacks & Service Discovery](/wiki/system-design/timeout-retries-circuit-breaker-fallbacks-service-discovery)

### 11. How does a new version get out?

First to one in a hundred, look, then more. And one button back. Database changes in small steps, so that old and new version run side by side. → [Releases: Canary, Blue-Green, Rollback & Live Migrations](/wiki/system-design/releases-canary-blue-green-rollback-live-migrations)

### 12. What does it cost?

The three large items are nearly always: running machines, stored data, **data going out**. Old things into cheap storage, unused things off. "That would work, but it would cost more than it brings in" is an excellent sentence in an interview.

---

## Numbers for the back pocket

| | |
| --- | --- |
| A day | 86,400 seconds, calculate with 100,000 |
| 1 million a day | about 12 a second |
| Busy hour | 2 to 5 times the average |
| 1 KB x 1 million | 1 GB |
| 99.9 % | almost 9 hours down a year |
| 99.99 % | almost 53 minutes |
| From memory | about 0.1 microseconds |
| From an SSD | about 0.1 milliseconds |
| Within a data centre | about 0.5 milliseconds there and back |
| India to the USA | about 200 milliseconds there and back |

How to calculate with them: [Resource Estimation](/wiki/system-design/resource-estimation), [Powers of Two, Units and Logarithms](/wiki/computer-science/powers-of-two-units-and-logarithms).

---

## Sentences that help

- *At the beginning:* "Before I draw anything, may I ask three questions?"
- *When unsure:* "I don't know that by heart. I would measure it. For now I assume 5,000 a second."
- *At a fork:* "I see two ways. The first is simpler, the second withstands more. With our size I take the first."
- *When you notice a mistake:* "That was wrong, because ... I change it here."
- *When time is short:* "I would like to go deeper into assigning. Or would you rather look at something else?"

And what costs points: silence, brand names without a reason, wanting to draw everything, defending a mistake.

---

## Interview cheatsheet

- **Wishes, properties, things, connections, calls, services, boring drawing, make it large, price, failure**
- Three functions, three properties, one heart
- No cache and no queue in the first drawing
- Every decision with "because"
- Then the twelve: copies, data, cache, waiting, identity, view, failure, exactness, contract, finding, release, bill
