---
title: "Cold Starts & Failure Modes"
slug: "cold-starts-failure-modes"
section: "Fundamentals"
group: "Caching"
order: 2027
icon: "🚄"
cover: "https://images.unsplash.com/photo-1639628735078-ed2f038a193e"
coverPosition: "23.02%"
---

<callout icon="🥶" color="green_bg">
**The database behind a cache is built for a small part of the traffic. On a bad day it gets all of it.**

- An empty cache means twenty times the work, at once
- Three accidents: asking for nothing, everything ending together, everyone wanting one
- A barrier in front of the database saves you in all of them
</callout>

<table-of-contents />

---

## In plain words

A village has a shop at the corner, and a big warehouse in the next town. Everyone buys at the corner. The road to the warehouse is narrow, but that is fine, because hardly anyone uses it.

One morning the shop is closed. The whole village drives to the warehouse, and the narrow road is blocked within minutes. **The warehouse was never too small. The road was built for the few.**

A database behind a cache is that warehouse. It is planned for 5% of the traffic. This page is about the days when it gets 100%.

---

## Part 1: the empty cache (cold start)

**In numbers:** 50,000 reads a second, and the cache answers 95%. The database gets 2,500. Now the cache is empty, and it gets 50,000: **20 times as much, at once.**

It gets slow. Programs wait for it, all connections are in use, and pages show errors. And because no query finishes, **the cache does not fill either.** The system cannot get up again by itself.

![The database is planned for the small part. An empty cache sends everything](sd-cachefail-cold.svg)

### When does it happen?

- A cache server died, and an empty one took its place
- You added a server, and a part of the keys now belongs to it
- Somebody cleared the cache "to be on the safe side"
- Many entries ended at the same time

### Warming up

| Way | How | When |
| --- | --- | --- |
| **Let it happen** | Real visitors fill it | The database has enough spare room |
| **Slowly** | 10% of the traffic to the new cache, then 25%, 50%, 100% | You replace a cache on purpose |
| **Fill it first** | Load the most-wanted entries beforehand: from yesterday's log, from a ranking, or as a copy of another cache server | You know your favourites |

Best of all is not to have an empty one: keep a copy (*replica*) that takes over **warm**, see [Distributed Caching & Cache High Availability](/wiki/system-design/distributed-caching-cache-high-availability).

### Protect the road

Whatever you do to warm up, put a barrier in front of the database: "at most 500 loads at the same time because of missing entries". Who does not get through receives an old copy, a simpler page, or "please try again". A slow start is much better than none.

---

## Part 2: three accidents with a full cache

### Penetration: asking for what does not exist

Somebody asks for product 999999999. Not in the cache. Not in the database either. So nothing is stored, and the next question goes to the database again. An attacker with random numbers can send everything past your cache.

**Cures:**

1. **Remember "does not exist"** too, for 30 to 60 seconds. Helps when the same wrong number comes again
2. **Ask a Bloom filter first.** A small structure that says "surely not there" or "maybe there", using about 10 bits per product. Random numbers are stopped before the cache. New products must be added to it. See [Bloom Filters](/wiki/system-design/bloom-filters)
3. **Check the form.** If your numbers have a check digit or a fixed form, most nonsense is refused without asking anybody

### Avalanche: everything ends together

10,000 entries were stored at the same time with the same lifetime, and end in the same second.

**Cures:**

1. **A little randomness** in the lifetime: 270 to 330 seconds and not always 300. In a test on the page [Invalidation , Freshness, Eviction & Sizing](/wiki/system-design/invalidation-freshness-eviction-sizing), this turned 10,000 in one second into 194
2. Fill the cache in steps
3. A second, small cache inside the program that catches the hardest second

### Stampede: everyone wants the same one

**One** very popular entry ends. In the 50 milliseconds until the new one is there, 200 readers find nothing, and all 200 ask the database for the same thing.

**Cures:**

1. **One goes, the others wait** (*single flight*, *request coalescing*)
2. **Show the old one** while one fetches the new
3. **Fetch before it ends,** for example at 80% of the lifetime

```python
import threading, time


class Loader:
    def __init__(self, together):
        self.together, self.lock, self.cache, self.db_calls = together, threading.Lock(), {}, 0

    def database(self):
        self.db_calls += 1
        time.sleep(0.05)
        return "article"

    def get(self):
        if "a" in self.cache:
            return self.cache["a"]
        if not self.together:
            self.cache["a"] = self.database()
            return self.cache["a"]
        with self.lock:                            # one goes, the others wait here
            if "a" not in self.cache:              # look again: maybe it is there now
                self.cache["a"] = self.database()
            return self.cache["a"]


for together in (False, True):
    loader = Loader(together)
    threads = [threading.Thread(target=loader.get) for _ in range(200)]
    for t in threads: t.start()
    for t in threads: t.join()
    print("one for all:" if together else "everyone:   ", loader.db_calls, "database calls for 200 readers")
```

```txt
everyone:    200 database calls for 200 readers
one for all: 1 database calls for 200 readers
```

The important line is the second look: `if "a" not in self.cache`. When the waiting readers get their turn, the first one has already filled it.

This lock works inside **one** program. With 50 servers there are at most 50 calls and not 10,000, which is usually good enough. If not, take a short lock in Redis, with a time limit, in case the one who went never comes back.

---

## Which cure for which accident?

| Accident | How you recognise it | First cure | Second |
| --- | --- | --- | --- |
| **Penetration** | Many misses for things that do not exist | Bloom filter | Remember "not there" |
| **Avalanche** | A wave of misses for many keys, often on the full minute | Randomness | Fill in steps |
| **Stampede** | A wave for **one** key | One goes, others wait | Show the old one |
| **Cold start** | Hit rate falls to nearly zero | Barrier before the database | Fill it first |

They do not exclude each other. Randomness costs one line, so always do it. One-for-all is worth it for every popular page. The filter when strangers can ask for any number.

---

## Seeing it in time

- **The most important alarm:** a sudden fall of the hit rate. Even from 95% to 90% **doubles** the work of the database
- Write updates and changes of servers into the same chart. Most falls begin exactly there
- **How fast does it recover?** A healthy cache is back to about 80% of its normal rate after some minutes. If it takes an hour, prepare a list for filling
- Misses by kind: one key, many keys, or keys that do not exist? This tells you the accident

---

## Common mistakes

- Clearing the cache as the first idea for every strange error
- A database that has never been tested without the cache
- A lock without a time limit
- Retries that make a full road even fuller, see [Overload Control: Load Shedding, Backpressure & Waiting Rooms](/wiki/system-design/overload-control-load-shedding-backpressure-waiting-rooms)

---

## Deep dive (interview Q&A)

<toggle>
All waiting readers wait for one. What if this one fails?

It must release the lock in any case, and the lock ends by itself after some seconds. Then the next one tries. The others should not wait forever: after a short time they take the old value or give a simple answer.
</toggle>

<toggle>
Can the database be made large enough for everything?

It can, and then you pay all year for 20 times the size to survive ten bad minutes. A barrier and a warm copy cost much less. But do keep some spare room: a database that is at 80% in normal times cannot take any miss.
</toggle>

<toggle>
How would you clear a cache of 100 GB that contains wrong data?

Not at once. Change the version in the keys for **one kind** of data after the other, watch the database, and continue when it is calm. The old entries disappear by themselves.
</toggle>

---

## Interview cheatsheet

- The database is built for the 5%, not for the 100%
- Penetration: does not exist. Avalanche: many end together. Stampede: one, wanted by all
- Randomness, one-for-all, old copy, filter
- A barrier before the database, always
- 95% to 90% means double the work
