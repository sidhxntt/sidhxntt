---
title: "Design a Distributed Cache"
slug: "design-a-distributed-cache"
section: "Real Use Cases"
group: ""
order: 4039
icon: "🧊"
cover: "https://images.unsplash.com/photo-1541692641319-981cc79ee10a"
coverPosition: "50%"
---

<callout icon="🧊" color="blue_bg">
**Goal:** Build a shared memory for many machines that answers in under a millisecond and grows by adding servers.

- It is a cache, so losing data is allowed. That keeps it simple
- Every client must know which machine has a key without asking
- The hard cases: a dead machine, one very hot key, everyone missing at once
</callout>

<table-of-contents />

---

## In plain words

A cook keeps salt, oil and onions on the worktop, not in the cellar. The worktop is small, so what is rarely used goes back down.

A cache is that worktop for data: small, very fast, and always a **copy** of something kept safely elsewhere. When one kitchen is too small, you open several, and every cook must know which worktop has the onions **without asking around**.

This page builds the worktop itself, a system like Memcached or Redis Cluster. *When and how to use* a cache is explained in [Caching Fundamentals](/wiki/system-design/caching-fundamentals).

---

## What we are building

<columns>
<column>
### It must

1. `get(key)`, `set(key, value, ttl)`, `delete(key)`
2. Forget entries after their time is up (**TTL**, time to live)
3. Throw out little-used entries when memory is full
4. Grow by adding machines
</column>
<column>
### And it should be

- **Very fast:** under 1 ms inside a data centre
- **Always there:** a dead machine means more misses, not an error
- **Even:** no machine much fuller or busier than others
</column>
</columns>

**One choice makes everything easier:** it is a cache, so losing data is allowed. We never have to be as careful as a database.

---

## Rough numbers

| | |
| --- | --- |
| Data to hold | 1 TB, entries of about 1 KB, so 1 billion entries |
| Machines with 64 GB for data | 1,000 ÷ 64 ≈ **16**, and twice that with one copy each |
| Traffic | 2 million requests a second ÷ 16 = 125,000 per machine |
| Network | 125,000 × 1 KB = 125 MB a second = **1 gigabit a second** per machine |

Look at the last row. The network can fill up before the processor does.

---

## One machine

We need two things at once: find an entry immediately, and know which one was used longest ago. No single simple structure can do both, so we join two:

- A **hash table** finds the entry in one step
- A **linked list** keeps the order. Used entries move to the front, and the last one is thrown out

Both together are called an LRU cache (*least recently used*). Working code is in [LLD: LRU Cache](/wiki/system-design/lld-lru-cache).

**Expiry.** Nobody can check a billion entries every second. Two lazy methods together are enough: check the time when an entry is **read**, and in the background look at a few **random** entries and remove the dead ones.

**Memory.** Asking the operating system for memory for each entry leaves holes over time, until half is wasted. Memcached cuts memory into fixed sizes beforehand: boxes of 64 bytes, 80, 100 and so on. An entry goes into the smallest box it fits. A little is wasted in each box, but nothing is ever broken into pieces.

**Which rule for throwing out?**

| Rule | Throws out | Weak at |
| --- | --- | --- |
| **LRU** | What was not used for longest | One big scan pushes out all the good entries |
| **LFU** | What is used least often | Old favourites stay too long |
| **TTL only** | What expires first | Does not know what is popular |

---

## Many machines

Which machine has the key `user:42`? Asking all is too slow. The client must be able to calculate it.

**First idea:** `hash(key) % 16`. Works until you add machine 17. Then the result changes for nearly every key, almost all entries are suddenly in the wrong place, and the database gets the full traffic at once.

**Better:** consistent hashing. Adding a machine moves only a small part of the keys:

```python
import bisect, hashlib


def h(text):
    return int(hashlib.md5(text.encode()).hexdigest(), 16)


class Ring:
    def __init__(self, machines, points=200):
        self.ring = sorted((h(f"{m}#{i}"), m) for m in machines for i in range(points))
        self.places = [p for p, _ in self.ring]

    def machine(self, key):
        i = bisect.bisect(self.places, h(key)) % len(self.ring)
        return self.ring[i][1]


keys = [f"user:{i}" for i in range(50_000)]
before, after = [f"m{i}" for i in range(16)], [f"m{i}" for i in range(17)]

moved = sum(before[h(k) % 16] != after[h(k) % 17] for k in keys)
print(f"modulo:             {moved / len(keys):.0%} of the keys move")

a, b = Ring(before), Ring(after)
moved = sum(a.machine(k) != b.machine(k) for k in keys)
print(f"consistent hashing: {moved / len(keys):.0%} of the keys move")
```

```txt
modulo:             94% of the keys move
consistent hashing: 7% of the keys move
```

How the ring works, with pictures, is on the page [Consistent Hashing](/wiki/system-design/consistent-hashing).

### Who does the calculation?

| Place | Good | Bad |
| --- | --- | --- |
| **Library in each application** | No extra step, fastest | Every language needs one, and all must know the same list of machines |
| **Proxy in between** | Applications stay simple | One more hop, one more thing to run |
| **Any cache machine**, which sends you on | Simple start | Some requests need two hops |

The list of machines is kept in a small coordination service. Clients are told when it changes. For a short time two clients may have different lists and store the same key in two places. With a cache, the short lifetime of the entries repairs this by itself.

---

## A machine dies

Its entries are gone. That is 1/16 of the cache, so all those requests go to the database. If 95% of 2 million requests a second were answered by the cache, the database normally sees 100,000 a second. Now it sees 100,000 + 1/16 of the rest, **about 220,000**. More than double, from one dead machine.

So we do three things:

1. **One copy of each machine.** The copy receives changes a little later (asynchronously) and takes over in seconds. A few of the newest entries may be missing. For a cache this is fine
2. **Do not spread the load at once.** If a machine is silent for only 5 seconds, simply count its keys as misses. Moving keys around for every hiccup does more harm
3. **Protect the database** with a limit on parallel loads, see [Overload Control: Load Shedding, Backpressure & Waiting Rooms](/wiki/system-design/overload-control-load-shedding-backpressure-waiting-rooms)

---

## One key that everybody wants

A film star marries. The key `profile:star` gets 500,000 requests a second. Consistent hashing sends all of them to **one** machine. More machines do not help.

![A hot key overloads one machine. Copies in the applications take the load away](sd-distcache-hotkey.svg)

- **Keep it in the application too**, for one or two seconds. With 200 application servers, the cache then sees about 200 requests a second for this key instead of 500,000
- **Several copies** under the names `profile:star#1` to `#8`, and each reader picks one at random
- **Find hot keys** by counting a small sample of requests

---

## Everybody misses at the same time

A popular entry expires. In the next 50 milliseconds, 3,000 requests find nothing, and all 3,000 ask the database for the same thing.

The cache can help. On the first miss it gives a **permit** to one client: "you load it". The others are told "wait a moment and ask again", or they get the old value. Memcached and Facebook call this permit a *lease*. More on this in [Cold Starts & Failure Modes](/wiki/system-design/cold-starts-failure-modes).

---

## Keeping it correct

A cache can always be a little behind. The cache can only offer good tools:

- **Delete, do not overwrite,** when the data changes. Two overwrites can arrive in the wrong order, two deletes cannot do harm
- **Compare and set:** "change it only if it is still version 8"
- **A lifetime on every entry**, so that every mistake ends by itself

The rest is up to the application, see [The Consistency Problem](/wiki/system-design/the-consistency-problem).

---

## What to watch

| Number | What it tells |
| --- | --- |
| Hit rate | Is the cache useful? A sudden drop is the most important alarm |
| Entries thrown out per second | Memory is too small |
| p99 answer time | Overload, or entries that are too large |
| Traffic per machine | Hot keys, uneven distribution |
| Connections | Too many clients per machine |

---

## Deep dive (interview Q&A)

<toggle>
One thread or many threads per machine?

One thread needs no locks and is easy to understand (the way Redis runs commands). To use 16 cores, run several instances per machine. Many threads (Memcached) use one instance, but need fine locks: one for each part of the hash table, so threads rarely meet.
</toggle>

<toggle>
Why does get-many become slower with more machines?

A page that needs 100 keys asks up to 16 machines and waits for the slowest one. With 100 machines it waits for the slowest of 100. So put things that are used together on the same machine, by hashing only a common part of the key such as the user id.
</toggle>

<toggle>
A new, empty cache is started. What happens?

Everything misses, and the database gets the full traffic. Fill it first with the most-used keys, or send only a small share of the traffic to it and raise it slowly.
</toggle>

<toggle>
How large may a value be?

Keep it small. A 5 MB value blocks the network and a single-threaded server for a long moment, and all others wait. Set a limit (Memcached uses 1 MB by default), compress, or split it.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Hash table plus list, TTL, modulo problem, consistent hashing |
| Senior | Copies and failover, hot keys, permits for misses, client or proxy |
| Staff | What a dead machine does to the database, memory layout, network limits, warm-up |

---

## Interview cheatsheet

- "It is a cache: losing data is allowed, that keeps it simple"
- Hash table to find, linked list to throw out
- Modulo moves 94% of keys, consistent hashing about 7%
- Hot key: copy it into the applications for a second
- One loads, the others wait
- Always say what the database sees when a cache machine dies
