---
title: "Throughput"
slug: "throughput"
section: "Fundamentals"
group: "Non-functional requirements"
order: 2010
icon: "🏅"
cover: "https://images.unsplash.com/photo-1580477667995-2b94f01c9516"
coverPosition: "50%"
---

<callout icon="🛢️" color="pink_bg">
**Throughput is how much work gets finished per second.** There is always one narrowest point, and it sets the number.

- Throughput = how many at once ÷ how long each takes
- Copies help reading, slices help writing, queues smooth the rush
- Doing things in batches is often the biggest and cheapest win
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [Waiting Well: Blocking, Async I/O and Event Loops](/wiki/computer-science/waiting-well-blocking-async-i-o-and-event-loops), [Threads and Multithreading](/wiki/computer-science/threads-and-multithreading)

## In plain words

A motorway. **Latency** is how long *your* drive takes. **Throughput** is how many cars get through per hour.

You can improve throughput without making any single car faster: add lanes. And you can have a fast car on an empty road, which is good latency and poor throughput. When too many cars come, both get worse: a traffic jam.

In software throughput is the **work finished per second**: requests (RPS), transactions (TPS), rows or megabytes.

---

## The simple formula

```txt
throughput = how many work at the same time ÷ how long each one takes
```

Ten cashiers, each customer takes 2 minutes: 10 ÷ 2 = 5 customers a minute.

**Example.** A server has 50 workers. Each request takes 0.1 seconds. That is 50 ÷ 0.1 = **500 requests a second**. To reach 1,000 you have two ways:

1. **Make each one shorter** (0.05 seconds). This also helps latency
2. **Do more at once** (100 workers, or two servers)

The rest of this page is mostly about the second way. For the first see [Latency](/wiki/system-design/latency).

The same rule tells how many are inside at any moment: 500 a second × 0.1 seconds = 50. It is known as *Little's law*, and it is useful everywhere: connections, threads, people in a museum.

---

## What limits it?

There is always **one narrowest point**. Widening anything else changes nothing.

![The chain gives 800 a second, whatever the other parts can do](sd-throughput-bottleneck.svg)

So first find the narrow point. Look at what is at 100%: processor, disk, network, connections to the database, a lock. Repair it, and another part becomes the narrowest. Continue until it is enough.

---

## Three ways to do more at once

### 1) More readers: copies

Several copies of the data, and reading requests are shared among them. Three copies can answer about three times as many readers.

It does **not** help writing, because every write has to be done on **every** copy. See [Database Replication](/wiki/system-design/database-replication).

### 2) More writers: slices

Cut the data into parts on different machines. Now several machines write at the same time, each into its own part.

The price: someone must know where each piece lies, moving pieces is work, and questions across all parts are slow. And if everybody writes to the *same* part (today's date, a famous person), nothing is gained. See [Database Partitioning](/wiki/system-design/database-partitioning).

### 3) More hands: queues and workers

Put work in a line and let many workers take from it.

![Flow diagram: Producers accept work, Lane 1, Worker 1, Lane 2, Worker 2, Lane 3, Worker 3](diagram:flow-ab90cc25bfc6.svg)

You can add producers, lanes or workers. In systems like Kafka a lane is read by **one worker per group**, so with three lanes a fourth worker has nothing to do. More in [Kafka](/wiki/system-design/kafka).

Each single job may wait a little longer. You trade latency for throughput and safety.

---

## The cheapest trick: do things together

Carrying 100 bricks one by one means 100 walks. With a wheelbarrow it is one. This is **batching**, and it is often worth more than new machines:

```python
import os, sqlite3, tempfile, time


def insert(rows, per_commit):
    path = os.path.join(tempfile.mkdtemp(), "t.db")
    db = sqlite3.connect(path, isolation_level=None)
    db.execute("PRAGMA synchronous = FULL")
    db.execute("CREATE TABLE t (n INTEGER)")
    start = time.perf_counter()
    for i in range(0, rows, per_commit):
        db.execute("BEGIN")
        db.executemany("INSERT INTO t VALUES (?)", ((n,) for n in range(i, i + per_commit)))
        db.execute("COMMIT")                     # here the disk has to confirm
    return rows / (time.perf_counter() - start)


one, hundred = insert(500, 1), insert(20_000, 100)
print("100 rows per commit is faster:", hundred > 5 * one)
```

```txt
100 rows per commit is faster: True
```

Run it with your own print of `one` and `hundred` to see the numbers on your disk. The waiting at `COMMIT` is the same for one row and for a hundred.

**The price of batching:** the first brick waits until the wheelbarrow is full. So use two limits: "100 items **or** 50 milliseconds, whichever comes first".

---

## Throughput and latency together

Raise the load slowly and watch both:

![Up to the knee, more load is free. After it, only the waiting grows](sd-throughput-knee.svg)

At first, throughput rises and the waiting time stays flat. Near the limit there is a **knee**: the waiting time shoots up while hardly more gets done. If you push further, useful work can even fall, see [Overload Control: Load Shedding, Backpressure & Waiting Rooms](/wiki/system-design/overload-control-load-shedding-backpressure-waiting-rooms).

Run your system well before the knee, for example at 60 to 70% of the maximum.

---

## A worked example

**Goal:** save 20,000 sensor values a second. One database manages 2,000 single writes a second.

1. **Batches** of 100: now about 20,000 rows a second are possible in theory, with 200 writes. No room for peaks, though
2. **A queue** in front, so that short peaks to 60,000 only make the line longer
3. **Four slices** by sensor id: each takes 5,000 rows a second, far from its limit
4. **Growth:** twelve lanes in the queue from the start, so you can go from 4 to 12 workers without changing anything

---

## Common mistakes

- Buying machines before finding the narrow point
- Expecting copies to help with writing
- More workers than the database has connections. They wait, and now the database is the jam
- Testing with one user and multiplying
- Quoting throughput without latency. "10,000 a second" at 30 seconds waiting is worthless

---

## Deep dive (interview Q&A)

<toggle>
Is higher throughput always better?

Only useful work counts. Work that comes too late, or is done twice because of retries, is waste. Look at **goodput**: answers per second that still met the time limit.
</toggle>

<toggle>
How many workers should a service have?

For work that keeps the processor busy: about as many as there are cores. For work that mostly waits (for a database or another service): many more, or asynchronous code. Calculate with the formula: wanted requests per second × seconds each. Then test.
</toggle>

<toggle>
How do you measure the maximum?

With a load test that raises the rate step by step and records throughput, p99 and errors. Send at a **fixed rate**, and do not wait for each answer before sending the next, because otherwise the test slows down together with the system and hides the problem.
</toggle>

---

## Interview cheatsheet

- Throughput = number at once ÷ time each
- Find the narrow point first
- Copies for reading, slices for writing, workers for later
- Batches: often the biggest win, with a size limit and a time limit
- Stay before the knee
- Always say throughput **and** latency
