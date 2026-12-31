---
title: "How to Scale a System"
slug: "how-to-scale-a-system"
section: "Fundamentals"
group: "Introduction"
order: 2003
icon: "🚧"
cover: "https://images.unsplash.com/photo-1631582053308-40f482e7ace5"
coverPosition: "50%"
---

<callout icon="🎚️" color="blue_bg">
**Scaling means serving more people without getting slower or falling over.** There are about seven moves, and you rarely need more than three.

- First find out what is full, then act
- Bigger machine, more machines, split by job, split the data, cache, queue, separate reading and writing
- Each move has a price, so go up one step at a time
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [Servers: Stateless and Stateful](/wiki/computer-science/servers-stateless-and-stateful), [Threads and Multithreading](/wiki/computer-science/threads-and-multithreading)

## In plain words

Your pizzeria is full every evening. What can you do?

- Buy a **bigger oven** (scale up)
- Open **more kitchens** that all cook the same (scale out)
- Separate **pizza, pasta and drinks** into their own teams (split by job)
- Give the north of the city to one shop and the south to another (split the customers)
- Keep the ten favourite pizzas **ready** (cache)
- Hang orders on a **rail** instead of shouting them (queue)
- Let one team only take orders and another only show the menu (separate writing and reading)

These are the seven moves of scaling. There are hardly any others. A good design is choosing two or three of them for a reason.

Before any of them, **find out what is full.** A second oven does not help if the waiter is the problem.

---

## The seven moves

### 1) A bigger machine (vertical scaling)

More processors, more memory, faster disks. Nothing in the program changes.

**Good because** it is done in an hour. It is also the best answer for work that cannot be shared out, such as one large database.

**The limits:** there is a largest machine (cloud providers offer machines with more than 20 TB of memory), the price rises steeply near the top, and if this one machine fails, everything is gone.

### 2) More machines (horizontal scaling)

Several copies of the same service, with a [Load balancer](/wiki/system-design/load-balancer) in front.

**The condition** is that every copy can answer every request. So a copy must not keep things in its own memory, such as the user's shopping basket. Put that in a shared store. Such services are called **stateless**.

![One bigger box, or more of the same box](sd-scale-up-out.svg)

### 3) Split by job (decomposition)

One large program becomes several services: orders, payments, search. Each can grow alone. If only search is busy, only search gets more machines.

**The price:** what was a call inside a program is now a call over the network, which can be slow or fail. Split along business tasks that one team can own. Do not split early. See [Micro-services and Monolithic Architecture](/wiki/system-design/micro-services-and-monolithic-architecture).

### 4) Split the data (partitioning, sharding)

Each machine holds a slice: by user, by region, or by customer company. This is the only move that helps when there are **too many writes** or too much data for one machine.

**The price:** questions across slices are slow, and moving data to new machines needs a plan. See [Database Partitioning](/wiki/system-design/database-partitioning) and [Consistent Hashing](/wiki/system-design/consistent-hashing).

### 5) Keep answers ready (caching)

Most people ask for the same things. Keep those answers in fast memory (Redis, Memcached), or close to the user (CDN, the browser). If 90% are answered there, the database sees one tenth.

**The price:** the copy can be old. See [Caching Fundamentals](/wiki/system-design/caching-fundamentals).

### 6) Put work in a line (queues)

When writing comes in bursts, accept it quickly, put it in a line, and work it off at a steady speed. The database never sees the peak.

**The price:** the result comes later, and a repeated message must do no harm. See [Message Queues (AMQP vs Log-based)](/wiki/system-design/message-queues-amqp-vs-log-based).

### 7) Separate reading and writing

A social network reads much more than it writes. A network of temperature sensors writes much more than it reads. So treat them differently:

- **Read copies:** all writing goes to one main database (the leader), and copies (followers) answer the reading. See [Database Replication](/wiki/system-design/database-replication)
- **CQRS:** two different shapes of the same data. One is made for changing it safely, the other for finding it quickly. A common pair is MySQL for orders and Elasticsearch for searching them. Changes flow over a moment later, for example through [Change Data Capture](/wiki/system-design/change-data-capture). See [Read-Write Separation & CQRS](/wiki/system-design/read-write-separation-cqrs)

---

## The move everybody forgets: the browser

The cheapest request is the one that never reaches you. The user's device is a free computer:

- **Smaller files:** compress text, use modern picture formats, remove unused code
- **Load only what this page needs,** and the rest when it is opened (*code splitting*)
- **Tell the browser what it may keep** and for how long
- **Service workers:** a small program in the browser that can answer from its own store, even offline. Apps built this way are called PWAs (progressive web apps)

---

## You can also change the business

Not every solution is technical:

- Start the sale in different regions at different hours
- Put people into a waiting room for the first ten minutes, see [Overload Control: Load Shedding, Backpressure & Waiting Rooms](/wiki/system-design/overload-control-load-shedding-backpressure-waiting-rooms)
- Show the expected result at once and confirm it a moment later, if a mistake is harmless
- Produce large reports at night

Saying this in an interview shows that you think about the problem and not only about machines.

---

## Which move when?

| What you see | First try | Then |
| --- | --- | --- |
| Servers at 100%, database quiet | More copies of the service | Find the slow code |
| Database busy with **reading** | Index, cache | Read copies |
| Database busy with **writing** | Better queries, batches, larger machine | Queue, then split the data |
| Disk nearly full | Move old data to cheap storage | Split the data |
| Short, high peaks | Queue | Waiting room, spread in time |
| One feature disturbs all others | Give it its own service or pool | |
| Users far away are slow | CDN | Second region |

![A usual path. Many good products never go past step 4](sd-scale-path.svg)

---

## A worked example

A shop has one server and one database. On normal days 50 requests a second, on sale days 2,000.

1. **Measure.** The database is at 95%, and 80% of it is the same product pages
2. **Cache** product pages for 60 seconds. The database falls to about 25%
3. **Copies** of the web server, from 1 to 6 on sale days, behind a load balancer. Baskets move to Redis first
4. **Queue** for confirmation emails, because the mail provider is slow
5. **One read copy** of the database for reports

No sharding, no microservices, and the sale works. Stop when it works.

---

## Common mistakes

- Adding machines without knowing what is full
- Cutting the database into pieces when one missing index was the problem
- Keeping sessions in the memory of one server
- Testing with a hundred users and hoping for a hundred thousand
- Scaling the service until the database behind it breaks

---

## Deep dive (interview Q&A)

<toggle>
Does doubling the servers double the capacity?

Rarely. Some part is always shared: the database, a lock, a network line. If 5% of the work cannot be shared out, then even endless machines make it at most 20 times faster. This is known as Amdahl's law.
</toggle>

<toggle>
Up or out first?

Up, if one step solves it for a year and a short outage is acceptable. Out, if you need to survive the loss of a machine or have large daily swings. For web servers go out early, because it is easy. For the main database go up as long as you can.
</toggle>

<toggle>
How much spare room do you plan?

Enough for the peak **while one machine is missing**. With three machines, each should be at most at about 60% at peak, so that two can carry it.
</toggle>

---

## Interview cheatsheet

- "First I find out what is full"
- Bigger, more, split by job, split the data, cache, queue, separate reading and writing
- Reading problems: cache and copies. Writing problems: queue and shards
- Stateless first, or more copies do not help
- Name the price of each move
- The browser and the business can help too
