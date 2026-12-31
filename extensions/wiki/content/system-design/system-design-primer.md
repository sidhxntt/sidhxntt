---
title: "System Design Primer"
slug: "system-design-primer"
section: "Primer"
group: ""
order: 1001
icon: "💻"
cover: "https://images.unsplash.com/photo-1635776063043-ab23b4c226f6"
coverPosition: "50%"
---

<callout icon="✨" color="purple_bg">
**The whole of system design in one story: something hurts, you change one thing, and the change brings a smaller pain along.**

- Eight stages, from one machine to a large platform
- Eight parts, explained in everyday words
- From one sentence in the interview to a finished drawing
</callout>

<table-of-contents />

---

## In plain words

Meena fries samosas at home and sells them at her gate. One pan, one notebook, one Meena. That works for twenty customers.

Then the queue reaches the corner. She hires a second cook. She fries some in advance. She puts a boy at the front who only takes orders. She opens a second notebook, because everybody is waiting for the first. A year later there are six shops and a central kitchen.

She never planned six shops. Each time **something hurt**, she changed **one thing**, and the change brought a **new small problem** along.

System design is exactly this, with computers. This page tells the story once from start to finish, for a small social network called *Chirp*. Every stop has a link to the page that explains it properly.

<callout icon="🧭" color="gray_bg">
<b>Three ways to use this page.</b> New here: read it from top to bottom, then follow the [Study Guide](/wiki/system-design/study-guide). Interview tomorrow: read "The whole journey" and the [Cheat Sheet](/wiki/system-design/cheat-sheet). Just looking something up: go to "The eight parts".
</callout>

---

## What is system design, really?

You get a wish ("people should be able to post short messages and see those of their friends") and some conditions ("fast, never down, 200 million people"). You decide **which parts there are, what each one does, and how they talk**.

The boxes and arrows are the easy half. The other half is being able to say **why this box is there** and **what it costs**. A box without a reason is a mistake, even if it is a famous one.

It is not the same as designing classes. That is about one program being tidy inside. This is about many machines behaving well together, even when some of them are broken. The comparison is in [Introduction & Interview Template](/wiki/system-design/introduction-interview-template).

---

## The whole journey

![Eight stages. Each begins with a pain and ends with a new, smaller one](sd-primer-journey.svg)

### Stage 1: one machine

The program and the database live on one computer. That is not a bad design! It is the right one for a few thousand people. It is simple, cheap, and everything is in one place.

**What hurts next:** the program and the database fight for the same memory. And if the machine dies, everything is gone.

### Stage 2: the database moves out

Two machines, one for thinking and one for remembering. Now each can grow by itself, and backups go to a third place.

**What hurts next:** at 8 in the evening the program can no longer keep up.

### Stage 3: several copies of the program

Put four identical programs next to each other and a **load balancer** in front, which hands each request to one of them. This only works if the programs **remember nothing themselves**: whoever is logged in, what is in the basket, all that lies in a shared place. Then it does not matter who answers.

**What hurts next:** four programs now question one database. → [Load balancer](/wiki/system-design/load-balancer), [Servers: Stateless and Stateful](/wiki/computer-science/servers-stateless-and-stateful)

### Stage 4: remember the answers

99 of 100 requests are for reading, and most ask the same. So a **cache** sits in front of the database, a fast memory with the most popular answers. Pictures and videos go to **object storage** and are handed out by a **CDN**, which has copies in many cities.

**What hurts next:** the cache is sometimes out of date, and somebody must decide how much that matters. → [Caching Fundamentals](/wiki/system-design/caching-fundamentals), [Blob/Object Storage](/wiki/system-design/blob-object-storage)

### Stage 5: copies of the database

One database takes the writing, several copies take the reading. If the first one dies, a copy takes over.

**What hurts next:** a copy lags behind by a moment. You post something, reload, and it is not there. → [Database Replication](/wiki/system-design/database-replication), [The Consistency Problem](/wiki/system-design/the-consistency-problem)

### Stage 6: not everything at once

When someone posts, a thousand followers must be informed, the picture made smaller and the search updated. Nobody should wait for that. So: save, put a note in a **queue**, say "done". **Workers** take care of the rest. If there is a rush, the queue gets longer, but nothing breaks.

**What hurts next:** a note can be processed twice, so doing it twice must do no harm. → [Message Queues (AMQP vs Log-based)](/wiki/system-design/message-queues-amqp-vs-log-based), [Idempotency](/wiki/system-design/idempotency)

### Stage 7: cut the data

One machine can no longer hold or write it all. So people with numbers 0 to 99 go to the first database, 100 to 199 to the second, and so on (in reality a bit cleverer).

**What hurts next:** questions that concern everybody ("who has the most followers?") now need all machines. And a star makes one of them glow. → [Database Partitioning](/wiki/system-design/database-partitioning), [Consistent Hashing](/wiki/system-design/consistent-hashing)

### Stage 8: divide the program

Two hundred people work on one program and stand on each other's feet. So it is divided by subject: posts, followers, messages. Each part has its own data and its own team. In front stands an **API gateway**, a reception that checks identity and shows the way.

**What hurts next:** what used to be a simple function call is now a phone call that can fail. → [Micro-services and Monolithic Architecture](/wiki/system-design/micro-services-and-monolithic-architecture), [Timeout, Retries, Circuit Breaker, Fallbacks & Service Discovery](/wiki/system-design/timeout-retries-circuit-breaker-fallbacks-service-discovery)

<callout icon="⚠️" color="yellow_bg">
<b>Don't start at stage 8.</b> Many good companies live happily at stage 5. In the interview, begin with stage 2 or 3 as well, and move on only when a number forces you to.
</callout>

---

## At which size do I need which stage?

Let's calculate it. The assumptions are deliberately simple: each person sends 20 requests a day, evenings are three times as busy as the average, one in 50 requests writes.

```python
import math

PER_DAY, PEAK, WRITE_SHARE = 20, 3, 1 / 50
APP, DB_READ, DB_WRITE = 500, 5_000, 2_000        # assumed: what one machine can do per second
HIT = 0.9                                          # share answered by the cache
KB_PER_WRITE, YEARS, DB_TB = 2, 3, 2               # 2 KB each, 3 years, at most 2 TB per database


def plan(people):
    load = people * PER_DAY * PEAK / 86_400
    writes = load * WRITE_SHARE
    reads = load - writes
    data = people * PER_DAY * WRITE_SHARE * KB_PER_WRITE * 365 * YEARS / 1e9
    return {
        "a second": f"{load:,.0f}",
        "programs": math.ceil(load / APP) + (1 if load > APP else 0),
        "read machines, no cache": math.ceil(reads / DB_READ),
        "with cache": math.ceil(reads * (1 - HIT) / DB_READ),
        "pieces": max(math.ceil(writes / DB_WRITE), math.ceil(data / DB_TB)),
        "data": f"{data:,.1f} TB",
    }


rows = {p: plan(p) for p in (10_000, 1_000_000, 10_000_000, 200_000_000)}
print(f"{'people a day':<24}" + "".join(f"{p:>13,}" for p in rows))
for key in rows[10_000]:
    print(f"{key:<24}" + "".join(f"{str(r[key]):>13}" for r in rows.values()))
```

```txt
people a day                   10,000    1,000,000   10,000,000  200,000,000
a second                            7          694        6,944      138,889
programs                            1            3           15          279
read machines, no cache             1            1            2           28
with cache                          1            1            1            3
pieces                              1            1            5           88
data                           0.0 TB       0.9 TB       8.8 TB     175.2 TB
```

Read it from left to right:

- **10,000 people:** a single machine is bored. Everything else is decoration
- **1 million:** a few programs behind a balancer. The database still manages alone, a second one is there **for safety**, not for speed
- **10 million:** the cache saves the first machine (and makes everything quicker anyway), and the data begins to need dividing
- **200 million:** many pieces, and nothing works without dividing any more

The values for a single machine are assumptions, not laws. Measure your own. But the **order** in which things get full is almost always this one.

---

## The eight parts

What each one is for, in everyday words. If you can explain these eight without notes, you can draw most systems.

<toggle>
<b>Services</b>: the cooks

**The pain:** one large program that nobody dares to change any more, or that cannot keep up.

**What it does:** carries out the work. It keeps nothing for itself, so ten can stand side by side. Divided by subject, each with its own data.

**Costs:** calls over the network fail sometimes. You need time limits, retries, monitoring.

**You meet it as:** Spring Boot, Express, Go, Django. → [Micro-services and Monolithic Architecture](/wiki/system-design/micro-services-and-monolithic-architecture)
</toggle>

<toggle>
<b>Relational database</b>: the bookkeeper

**The pain:** money must leave one account and arrive in another, both or neither.

**What it does:** strict tables with connections between them, and several changes as one step. Answers questions nobody thought of beforehand.

**Costs:** writing on many machines at the same time is laborious.

**You meet it as:** PostgreSQL, MySQL. → [SQL vs No SQL](/wiki/system-design/sql-vs-no-sql), [Database Transactions](/wiki/system-design/database-transactions)
</toggle>

<toggle>
<b>NoSQL databases</b>: the row of lockers

**The pain:** gigantic amounts, always found with the same key, or data that looks different each time.

**What it does:** spreads itself over many machines. There are several kinds: key and value, documents, wide rows, networks of relationships.

**Costs:** you must know beforehand how you will ask. Joining and changing several things together is limited or slower.

**You meet it as:** DynamoDB, Cassandra, MongoDB, Neo4j. → [Types Of Databases](/wiki/system-design/types-of-databases)
</toggle>

<toggle>
<b>Object storage</b>: the warehouse

**The pain:** photos and videos fill the database and make it slow.

**What it does:** stores a whole file under a name, cheaply and extremely safely. The database only keeps the name.

**Costs:** you replace a file as a whole, you do not change three letters in the middle. The first byte takes longer than from memory.

**You meet it as:** Amazon S3, Google Cloud Storage, Azure Blob. → [Blob/Object Storage](/wiki/system-design/blob-object-storage)
</toggle>

<toggle>
<b>Cache</b>: the notepad next to the telephone

**The pain:** the same question a thousand times a minute.

**What it does:** keeps answers in memory for a while. When there is no room left, it throws away what nobody has asked for lately.

**Costs:** answers can be old. And if it fails, everything hits the database at once.

**You meet it as:** Redis, Memcached. → [Caching Fundamentals](/wiki/system-design/caching-fundamentals), [Cold Starts & Failure Modes](/wiki/system-design/cold-starts-failure-modes)
</toggle>

<toggle>
<b>CDN</b>: the branch in your town

**The pain:** the server is in Mumbai, the viewer in São Paulo. Even light needs time.

**What it does:** keeps copies of pictures, videos and pages close to people.

**Costs:** taking something back everywhere takes a moment. Therefore new files get new names.

**You meet it as:** Cloudflare, CloudFront, Akamai. → [Latency](/wiki/system-design/latency)
</toggle>

<toggle>
<b>Message queue</b>: the row of order slips above the stove

**The pain:** a rush, or a neighbour that is currently broken, and orders get lost.

**What it does:** accepts quickly, keeps, and hands out at the speed at which it can be worked off. What fails again and again goes onto a separate pile.

**Costs:** the result comes later. And slips can come twice.

**You meet it as:** Kafka, RabbitMQ, Amazon SQS. → [Message Queues (AMQP vs Log-based)](/wiki/system-design/message-queues-amqp-vs-log-based), [Kafka](/wiki/system-design/kafka)
</toggle>

<toggle>
<b>API gateway</b>: the reception

**The pain:** the app would have to know thirty services, and each would check identity by itself.

**What it does:** one door. Checks who you are, limits the pushy ones, forwards, writes down.

**Costs:** one more stop on the way, and if it fails, everything stands still. So there are several of them.

**You meet it as:** Kong, NGINX, Amazon API Gateway. → [API Design](/wiki/system-design/api-design), [Design Rate Limiter](/wiki/system-design/design-rate-limiter)
</toggle>

---

## From one sentence to a drawing

"Design Chirp: people post short messages and immediately see those of their friends, reliably." The sentence already contains almost everything. **Underline it in three colours.**

![Verbs become calls, nouns become tables, adjectives become parts](sd-primer-words.svg)

### Verbs: what can you do?

| Wish | Call | Comment |
| --- | --- | --- |
| Post | `POST /posts` | With an own number from the phone, against posting twice |
| See one | `GET /posts/{id}` | Rarely changes, ideal for the cache |
| See the feed | `GET /feed?after=...` | "After this one" instead of page 7 |
| Follow | `PUT /follows/{person}` | Doing it twice changes nothing |
| Like | `PUT /posts/{id}/like` | The same |
| Comment | `POST /posts/{id}/comments` | |

Notice: **who** is posting is nowhere in the call. The server knows it from the login. If it were sent along, anybody could write in the name of somebody else.

### Nouns: what do we store?

Person, post, follow, like, comment. For each one ask: **who has the final say?** The posts service about posts. Everybody else only has a copy.

### Adjectives: what does it need?

| Word in the task | Usually leads to |
| --- | --- |
| *immediately, live* | An open line instead of asking, results calculated beforehand |
| *reliably, never lost* | Copies, retrying, doing it twice does no harm |
| *always available* | Several of everything, in several places |
| *millions* | Cutting the data, queues, more machines |
| *secure, checkable* | Permissions, encryption, a log that nobody can change |

An adjective without a consequence can be left out. And a part without an adjective, too!

---

## The drawing grows

Now draw, and really start small.

**Drawing 1: one path for each wish.** Client → posts service → database. Client → feed service → database. Four or five short lines beside each other. Ugly, but complete.

**Drawing 2: tidy up.** Likes and comments are the same kind of thing ("somebody reacts to a post"). So one *reactions* service instead of two. Now there are several services, so one door in front.

**Drawing 3: only now go through the adjectives.** Each one may add something, and you say it aloud: "The feed must open quickly, and it is read a hundred times more than written. So I calculate it beforehand and keep it in memory."

![Flow diagram: Phone, Gateway, Posts, Reactions, Feed, Queue, Fill the feeds, Fill the search](diagram:flow-297163eaef3f.svg)

Compare it with the drawing in [Design Template](/wiki/system-design/design-template): it is the same one, only with names from this task.

---

## Three questions that certainly come

<toggle>
A star with 50 million followers posts. What happens?

If each follower gets a note in his box, that is 50 million writes for one post. So: for ordinary people fill the boxes, for stars nothing is distributed. Whoever opens his feed also fetches the latest posts of the few stars he follows. The limit between "ordinary" and "star" is a number you can adjust. In detail in [Design Twitter](/wiki/system-design/design-twitter) and [Fan-Out/Fan-In Pattern](/wiki/system-design/fan-out-fan-in-pattern).
</toggle>

<toggle>
How do you show what everybody is talking about right now?

Count words per minute, and add up the last 15 minutes. So that not everything ends up on one machine, each first counts for itself, then the leading ones are combined. "Popular" is not the same as "a lot": *good morning* is always frequent. What is interesting is what is **more frequent than usual**. The result is recalculated every few seconds and is the same for everybody, so it is perfect for the cache. See [Design Spotify Top-K Songs](/wiki/system-design/design-spotify-top-k-songs) and [Count-Min Sketch](/wiki/system-design/count-min-sketch).
</toggle>

<toggle>
How do you search billions of posts?

With an inverted index: for each word a list of the posts it occurs in. It is filled through the queue, so a post can be found a few seconds later, not at once. Divide by day, because almost everybody looks for something recent, so old days stay untouched. Then sort by relevance and freshness. See [Inverted Index Fundamentals](/wiki/system-design/inverted-index-fundamentals) and [Elasticsearch Architecture Essentials](/wiki/system-design/elasticsearch-architecture-essentials).
</toggle>

---

## How deep must it go?

The same question, asked at three heights:

- **Mid level:** *what* is strong consistency?
- **Senior:** *how* do you achieve it, and what does it cost?
- **Staff:** *do we need it here at all?* For the balance yes, for the number of likes no

So with experience, the answers do not get longer. The questions get better.

<toggle>
The names of the levels at large companies

| | Beginner | Mid | Senior | Above |
| --- | --- | --- | --- | --- |
| Google | L3 | L4 | L5 | L6 and up |
| Meta | E3 | E4 | E5 | E6 and up |
| Amazon | SDE I (L4) | SDE II (L5) | SDE III (L6) | Principal (L7) |
| Microsoft | 59 to 60 | 61 to 62 | 63 to 64 | 65 and up |
| Apple | ICT2 | ICT3 | ICT4 | ICT5 and up |

This is a rough comparison and it changes. Ask the recruiter which level the talk is meant for, because the same answer can be excellent for one and too thin for the next.
</toggle>

---

## Don't learn drawings by heart

It is tempting: watch ten videos, memorise ten drawings. It works until the first question that is not in the video. "Why a queue here?" And then there is silence.

Test yourself with the opposite exercise: take a finished drawing, **cover one part, and say what breaks**. Without the queue? Then a rush reaches the database. Without the cache? Then the database needs ten times as many machines. If nothing breaks, the part was superfluous.

Whoever can do that also manages a task he has never seen.

---

## Interview cheatsheet

- Something hurts, change one thing, name the new pain
- Order: balancer, cache, copies, queue, cutting, dividing the program
- Verbs = calls, nouns = tables, adjectives = parts
- First one path per wish, then tidy up, then the conditions
- Say what a part does before you say what it is called
- Cover a part: what breaks?
