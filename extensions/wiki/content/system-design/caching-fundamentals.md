---
title: "Caching Fundamentals"
slug: "caching-fundamentals"
section: "Fundamentals"
group: "Caching"
order: 2022
icon: "🎱"
cover: "https://images.unsplash.com/photo-1521911528923-9c3838123490"
coverPosition: "50%"
---

<callout icon="⚡" color="green_bg">
**A cache is a small, quick shelf for copies of what is needed all the time.**

- It works because most people want the same few things
- The question is not "should we cache?" but "how old may it be?"
- Browser, CDN, application and database each catch a part
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [The Memory Hierarchy and Locality](/wiki/computer-science/the-memory-hierarchy-and-locality), [Hash Tables and Hash Functions](/wiki/computer-science/hash-tables-and-hash-functions), [LRU Lists and Time to Live](/wiki/computer-science/lru-lists-and-time-to-live)

## In plain words

A cook could walk to the cellar for every pinch of salt. Nobody does. The salt stands next to the stove, because it is needed all the time.

**A cache is the shelf next to the stove.** A small, quick place for copies of what is needed often. The cellar is still there, and it has everything. The shelf only saves the walk.

Three things follow directly from the picture:

- The shelf is **small**, so you must choose what stands on it
- It holds **copies**. If the salt in the cellar is replaced, the one on the shelf is old
- If the shelf falls down, you are slow, but you can still cook

---

## Why it works

### Memory is much faster

| Way | About | If memory took 1 second... |
| --- | --- | --- |
| Cache inside the processor | 1 ns | a hundredth of a second |
| Main memory | 100 ns | **1 second** |
| SSD | 100,000 ns (0.1 ms) | 17 minutes |
| Another server in the same building | 500,000 ns (0.5 ms) | 1.4 hours |
| Hard disk, moving the head | 8,000,000 ns (8 ms) | 22 hours |
| Europe to the US and back | 150,000,000 ns (150 ms) | 17 days |

A cache like Redis is in memory, but on another server. So a read costs about half a millisecond, nearly all of it for the road. The gain is that the database does not have to search, join and calculate.

### Most people want the same

A shop has a million products, and the start page shows forty. A video site has millions of films, and everyone watches the same hundred this week. This is nearly always so: **a few things get most of the attention.** If every request were for something different, a cache would be useless.

---

## What it brings

```python
def effect(hit_rate, requests=10_000, cache_ms=0.5, db_ms=50):
    to_db = requests * (1 - hit_rate)
    average = hit_rate * cache_ms + (1 - hit_rate) * (cache_ms + db_ms)
    return average, to_db


print("hit rate   average   database gets")
for rate in (0, 0.5, 0.8, 0.9, 0.95, 0.99):
    average, to_db = effect(rate)
    print(f"{rate:>7.0%} {average:>7.1f} ms {to_db:>8,.0f} a second")
```

```txt
hit rate   average   database gets
     0%    50.5 ms   10,000 a second
    50%    25.5 ms    5,000 a second
    80%    10.5 ms    2,000 a second
    90%     5.5 ms    1,000 a second
    95%     3.0 ms      500 a second
    99%     1.0 ms      100 a second
```

**Hit rate** is the share of questions the cache could answer. Look at the last two rows: from 95% to 99% sounds like a detail, but the database gets **five times less**. And the other way round: if the hit rate falls from 99% to 95%, the database suddenly has five times the work.

So there are three gains: people wait less, the same database serves many more, and you need fewer machines. In an interview, say **which one** you want.

---

## The price: old copies

The question is never "should we cache?" but **"how old may it be?"**

| Data | May be old for | |
| --- | --- | --- |
| Product description | 5 minutes, or hours | Nobody notices |
| Number of new messages | A minute | Usually fine |
| Price in the basket | Not at all when paying | Check in the database |
| Share price for trading | Not at all | Do not cache |

Every entry gets a lifetime, the **TTL** (*time to live*). After that it is thrown away and fetched again.

---

## The four shelves

A request passes up to four places that may already know the answer:

![Each layer lets only the rest through. Of 1,000 requests, 42 reach the database](sd-cachefund-layers.svg)

The calculation: the browser answers 30%, the CDN 40% of the rest, the application cache 90% of what is left. 1,000 × 0.7 × 0.6 × 0.1 = **42**. Each layer alone is modest, together they are strong.

### 1) The browser

Your own device keeps pictures, styles and scripts. The server says for how long:

```txt
Cache-Control: public, max-age=31536000, immutable
```

One year? What if the file changes? The trick: **put a fingerprint of the content into the name**, such as `app.a3f2b1.js`. New content, new name, and the old copy is simply never asked for again.

### 2) The CDN

A **content delivery network** has servers in hundreds of cities. The first visitor in Tokyo waits for the trip to your server. Everyone after that gets the copy in Tokyo.

This gap is physics. A trip around half the world takes about 150 ms, however fast your server is. The only cure is to be **near**.

| CDN likes | CDN is useless for |
| --- | --- |
| The same for everybody: pictures, films, fonts, public pages | What only one person sees: basket, messages |
| Rarely changing | Changing every second: stock, bids |
| Few different addresses | Millions of different searches, each asked once |

**Origin shield.** When a popular file expires, 200 CDN locations ask your server at the same moment. A *shield* is one location that all others ask first. Your server then gets one request and not 200. Most CDNs offer it as a switch.

### 3) The application cache

Redis or Memcached, between your program and the database. **You** decide what goes in: a user, a product, a finished list.

The difference from the CDN is important. A CDN keeps **whole answers** under an address. Here you keep **pieces of data**. The user profile is stored once and used by the profile page, the settings and the feed. Delete one entry, and all three are fresh.

### 4) The database itself

Every database keeps recently used pages in memory (*buffer pool*). You do nothing for it, except buy enough memory. It explains why a database is slow in the first minutes after a restart.

---

## Which shelf for what?

| Data | CDN and browser | Application cache |
| --- | --- | --- |
| Pictures, scripts, styles | Yes | No |
| Public pages, documentation | Yes | Rarely needed |
| A personal answer | No | Yes, with the user in the key |
| A much-used database row | No | Yes |
| Product page | The frame, yes | Price and stock, briefly |
| Bank balance at the time of a transfer | No | No |

**The product page shows the trick:** the frame with pictures and description comes from the CDN and may be hours old. Price and stock are loaded separately and are seconds old. Every piece gets its own lifetime.

---

## Read on

- How do I name the entries? [Cache Key Design](/wiki/system-design/cache-key-design)
- Who fills the cache, and what happens on writing? [Read Patterns: Fetching Data & Write Patterns: Mutating Data](/wiki/system-design/read-patterns-fetching-data-write-patterns-mutating-data)
- How do I keep it fresh, and how large must it be? [Invalidation , Freshness, Eviction & Sizing](/wiki/system-design/invalidation-freshness-eviction-sizing)
- Why can it still be wrong? [The Consistency Problem](/wiki/system-design/the-consistency-problem)
- What goes wrong under load? [Cold Starts & Failure Modes](/wiki/system-design/cold-starts-failure-modes)
- More than one cache server: [Distributed Caching & Cache High Availability](/wiki/system-design/distributed-caching-cache-high-availability)
- The tool itself: [Redis](/wiki/system-design/redis)

---

## Common mistakes

- A cache to hide a missing database index. Repair the query first
- Caching everything, also what is asked once
- No lifetime, so mistakes live forever
- Not knowing what the database does when the cache is gone

---

## Deep dive (interview Q&A)

<toggle>
Can a cache make things slower?

Yes. With a low hit rate you pay twice: ask the cache, then ask the database anyway. Very large values can also take longer to transfer than a small database query.
</toggle>

<toggle>
Why not keep everything in memory and forget the database?

It is done for special cases. But memory costs far more than disk, and it is empty after a power cut. You would have to build again what a database already does well.
</toggle>

<toggle>
Cache inside the program or a separate server?

Inside is fastest, a hundred nanoseconds and no network. But each of 50 servers has its own copy, and they disagree. A separate one is shared by all. Many systems use both: a tiny one inside for a second or two, and Redis behind it.
</toggle>

---

## Interview cheatsheet

- A cache is a quick copy, the database keeps the truth
- "How old may it be?" is the real question
- From 95% to 99% means five times less for the database
- Browser, CDN, application, database: the layers multiply
- CDN keeps answers, Redis keeps pieces
- New content, new file name
