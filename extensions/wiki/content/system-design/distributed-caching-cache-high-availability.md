---
title: "Distributed Caching & Cache High Availability"
slug: "distributed-caching-cache-high-availability"
section: "Fundamentals"
group: "Caching"
order: 2028
icon: "🎒"
cover: "https://images.unsplash.com/photo-1642370324100-324b21fab3a9"
coverPosition: "50%"
---

<callout icon="🕸️" color="green_bg">
**When one cache server is not enough, you divide the keys, keep copies, and let a majority decide who leads.**

- Divide so that a new server moves only a few keys
- A warm copy takes over when a server dies
- One key that everybody wants cannot be divided
</callout>

<table-of-contents />

---

## In plain words

The post office has become too small for one counter. So there are four now, and a sign: "A to F here, G to M there..." You do not ask four clerks, you go directly to the right one.

Later a fifth counter opens. If the letters are now divided in a completely new way, everybody runs to the wrong place for a day. A clever plan moves only a **few** letters.

And if one clerk falls ill? Then a colleague who has been watching takes over.

These are the three topics of this page: **dividing, growing, and replacing.** We look at how it is done with Redis. Building such a system from nothing is the task in [Design a Distributed Cache](/wiki/system-design/design-a-distributed-cache).

---

## Why more than one?

- **Memory.** 200 GB of popular data do not fit into one normal server. Four with 50 GB each do it
- **Quantity.** One Redis process handles roughly 100,000 or more simple commands a second, depending on the machine and the size of the values. Above that, you share

**Before you divide:** is it perhaps only one large value, or a bad key? One server is much easier to run than six.

---

## Who has my key?

### The simple way and its trap

```txt
server = hash(key) % 4
```

With a fifth server it becomes `% 5`, and the result changes for 80% of the keys. They are now looked for in the wrong place, and the database gets the traffic.

### The better way: consistent hashing

Servers and keys are placed on a circle, and each key belongs to the next server clockwise. A new server takes over only the piece before it, about one fifth of the keys. Explained with pictures: [Consistent Hashing](/wiki/system-design/consistent-hashing).

### What Redis Cluster does: 16,384 drawers

There is a fixed number of drawers, called **slots**:

```txt
slot = CRC16(key) % 16384
```

A key always lies in the same drawer. The servers share the drawers among them. A new server gets some drawers **with their content** from the others. All other keys stay where they are.

| Servers before and after | Drawers per server | Moved |
| --- | --- | --- |
| 3 to 4 | 5,461 to 4,096 | 25% |
| 4 to 5 | 4,096 to 3,277 | 20% |
| 6 to 7 | 2,731 to 2,341 | 14% |

This happens while everything is running.

### Keeping things together

Commands with several keys work only if all are in the same drawer. With curly brackets you decide what counts for the drawer:

```txt
cart:{42}:items   and   cart:{42}:total     -> only "42" is used, so the same drawer
```

Do not overdo it. If you put `{shop}` into every key, everything is on one server again.

---

## Who knows the way?

![Either every program knows the map, or somebody in between does](sd-cachedist-routing.svg)

| | The program knows the map | A proxy knows it |
| --- | --- | --- |
| Way | Straight to the right server | One more station |
| Program | Needs a cluster-capable library | Thinks there is only one server |
| Good for | Redis Cluster, lowest latency | Many languages, central rules |
| Weak | Many connections, the map must be kept up to date | The proxy must not fail either |

With Redis Cluster a wrongly addressed server answers `MOVED 3999 10.0.0.7`: "not here, go there". The library learns from it.

---

## One key that everybody wants

Dividing spreads **keys**, not **interest**. If the whole country looks at one product, its server is overloaded while the others are bored. What helps:

1. **A tiny cache in each program** for one or two seconds. The strongest cure
2. **Read copies** of this server
3. **Several copies of the key:** `product:77#1` to `#8`, read from a random one, and write to all

The picture and the numbers are in [Design a Distributed Cache](/wiki/system-design/design-a-distributed-cache).

---

## When a server dies

With four servers, one death means that a quarter of the cache is gone. With a hit rate of 95%, the database goes from 5% of the traffic to **nearly 29%**, almost six times as much. So the more servers you have, the smaller each loss, and the more often one happens.

### Copies

Each server (*primary*) gets one or more *replicas*. They receive every change a moment later. When the primary dies, a replica takes over and is **warm**.

The last changes of a second may be missing. For a cache that is fine, because the truth is in the database.

### Who decides about the change?

| | Redis Sentinel | Redis Cluster |
| --- | --- | --- |
| For | One set of data with copies, not divided | Divided data |
| Who watches | Separate watchers, at least three | The servers watch each other |
| Who decides | A majority of the watchers | A majority of the primaries |
| Takes | Seconds, mostly the time you wait before believing it | The same |

![A majority must agree before a copy takes over](sd-cachedist-failover.svg)

**Why at least three watchers?** With two, a broken line between them leads to a tie. Three can always form a majority.

**Two leaders for a moment.** If the network is cut, the old primary may go on accepting changes on its side, while a new one was already chosen on the other. When the line is back, the old one must follow the new one, and its changes in between are lost. For a cache no problem. For locks and orders it is, see [Distributed Locks](/wiki/system-design/distributed-locks).

### When a whole part is missing

If a primary **and all its replicas** are gone, nobody serves its drawers. What then happens is decided by a setting:

- `cluster-require-full-coverage yes` (the default): the whole cluster stops accepting commands
- `no`: the rest goes on, and only keys in the missing drawers give errors

**For a cache, `no` is usually right.** Three quarters of a cache are much better than none.

---

## The cache is not the heart

It makes things quick, but it does not hold the truth. So plan for its failure:

- An error of the cache counts as "not there", with a short time limit (20 to 50 ms)
- If it does not answer several times, do not ask for a while, see [Timeout, Retries, Circuit Breaker, Fallbacks & Service Discovery](/wiki/system-design/timeout-retries-circuit-breaker-fallbacks-service-discovery)
- A barrier in front of the database, see [Cold Starts & Failure Modes](/wiki/system-design/cold-starts-failure-modes)
- Put copies into different buildings (*zones*)

---

## How many servers? An example

120 GB of data, 300,000 commands a second.

- By memory: at most 25 GB per server, so that copying stays quick. 120 ÷ 25 = 5
- By quantity: 300,000 ÷ 80,000 = 4
- The larger number, plus one for growth: **6 primaries**, each with one replica in another zone: 12 processes

---

## Common mistakes

- Dividing too early
- A primary and its replica on the same machine
- `KEYS *` on a large server: everybody waits
- Values of several megabytes
- Never having tried a failover

---

## Deep dive (interview Q&A)

<toggle>
Why 16,384 drawers?

The servers tell each other regularly who has which drawers. With 16,384 this list is a small 2 KB. That is fine enough for up to about 1,000 servers, and small enough to be sent all the time.
</toggle>

<toggle>
Read from replicas?

For popular data yes, if slightly old is acceptable. But count correctly: if primary and replica are each 80% busy and one dies, the other cannot take over. Reading from copies is not extra capacity you may use up completely.
</toggle>

<toggle>
Managed or own servers?

Cloud services (ElastiCache, MemoryDB, Memorystore and others) take care of copies, failover and updates. For most teams that is worth the money. You still have to choose keys, sizes and lifetimes yourself.
</toggle>

---

## Interview cheatsheet

- Divide for memory or for quantity, not for fun
- 16,384 fixed drawers, only drawers move
- `{42}` keeps things together
- One hot key is not solved by dividing
- Copies stay warm, a majority decides
- Lost quarter: the database gets about six times as much

Sources: [Redis Cluster specification](https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/), [Redis Sentinel](https://redis.io/docs/latest/operate/oss_and_stack/management/sentinel/)
