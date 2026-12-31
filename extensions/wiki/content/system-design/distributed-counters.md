---
title: "Distributed Counters"
slug: "distributed-counters"
section: "Fundamentals"
group: "Patterns & Templates"
order: 2076
icon: "🧮"
cover: "https://images.unsplash.com/photo-1548690596-f1722c190938"
coverPosition: "50%"
---

<callout icon="🧮" color="green_bg">
**Counting to one million is easy. Letting one million people add 1 at the same moment is not.**

- One counter row is a queue: every writer waits for the one before
- Split the counter into pieces, add to any piece, sum when reading
- Decide first how wrong the number may be, and for how long
</callout>

<table-of-contents />

---

## In plain words

A stadium has one gate and one person with a clicker, counting visitors. When ten people come, fine. When fifty thousand come, the queue goes round the block, and the count is not even the hard part. **Waiting for that one person is.**

So you open twenty gates with twenty clickers. Nobody waits. To know the total, you add up the twenty numbers. The total may be a few seconds old, and nobody minds.

That is the whole idea of a distributed counter. The rest of this page is about how to add up, how wrong the number may be, and when you must not do this at all.

---

## Why one row is slow

`UPDATE posts SET likes = likes + 1 WHERE id = 1` looks harmless. But the database must lock that row, change it, and save the change safely before the next writer may touch it. A million likes on one post means a million people in one line. The database is not busy. It is **waiting**.

This is called a **hot key** or hot row: one item gets far more traffic than the others, so adding more servers does not help. All the traffic still goes to the one that holds that row.

I measured it with PostgreSQL 16 on a small 2-CPU machine, 64 clients all adding 1 to the same counter:

![Same machine, same database, only the number of rows is different](sd-counters-bench.svg)

Your numbers will differ. The shape will not.

---

## The basic fix: split the counter

```sql
CREATE TABLE hits (
  page  int,
  shard int,
  n     bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (page, shard)
);

-- write: pick any of the 16 pieces at random
UPDATE hits SET n = n + 1 WHERE page = 1 AND shard = floor(random() * 16)::int;
```

<callout icon="🐞" color="red_bg">
<b>That update has a real bug.</b> PostgreSQL calculates <code>random()</code> again for every row it looks at, so one call may change zero, one or several rows. Choose the number in your application first, and send it as a value.
</callout>

```sql
-- correct: the application picked shard 11
UPDATE hits SET n = n + 1 WHERE page = 1 AND shard = 11;

-- read: add the pieces
SELECT sum(n) FROM hits WHERE page = 1;
```

**How many pieces?** Writes get easier with more, reads get heavier. Start with 1. Go to 16 or more only for items that become hot. Most posts will never need it.

**Reading 16 rows for every page view** is wasteful, so save the total in a cache for a few seconds. One reader pays, thousands do not.

---

## Four designs, from exact to very fast

| Design | How | Write speed | How exact |
| --- | --- | --- | --- |
| **One row** | Update in a transaction | Low for one hot item | Exact, now |
| **Split rows** | N rows, sum when reading | N times better, up to the machine limit | Exact when summed |
| **Memory first** | Redis `INCR`, saved to the database every few seconds | Very high | Can lose the last seconds after a crash |
| **Event stream** | Write "liked" to a log, workers add up in batches | Highest, and the raw facts are kept | Right after a short delay |

### Batching: the cheapest trick

Instead of 1,000 updates of +1, a server collects for one second and sends one update of **+1,000**. The same effect, a thousandth of the work. The risk: if the server dies, one second of counts dies with it.

```python
import random, threading
from collections import Counter

random.seed(7)
database = Counter()          # what is safely stored
writes = 0
lock = threading.Lock()


class Server:
    def __init__(self):
        self.pending = Counter()

    def like(self, post):
        self.pending[post] += 1

    def flush(self):
        global writes
        with lock:
            for post, n in self.pending.items():
                database[post] += n
                writes += 1
        self.pending.clear()


servers = [Server() for _ in range(10)]
for i in range(100_000):
    random.choice(servers).like("post-1" if random.random() < 0.9 else f"post-{i % 50}")
    if i % 10_000 == 9_999:           # once a "second"
        for s in servers:
            s.flush()

print("likes received:", 100_000)
print("likes stored:  ", sum(database.values()))
print("database writes:", writes)
```

```txt
likes received: 100000
likes stored:   100000
database writes: 4369
```

---

## Counting people instead of clicks

"How many likes" must not count the same person twice. A plain +1 cannot know that, and phones repeat requests when the network is bad.

**Store the fact, then count.** Keep a table of who liked what:

```sql
CREATE TABLE likes (
  post_id bigint,
  user_id bigint,
  PRIMARY KEY (post_id, user_id)     -- the same like twice is impossible
);
```

Add 1 to the counter only when the insert really added a row. If the counter ever looks wrong, count the table again and repair it. **The counter is a copy, the table is the truth.**

**When there are too many to store**, such as unique visitors per page, a small structure called HyperLogLog gives an estimate that is usually within about 1%, in a few kilobytes. See [HyperLogLog](/wiki/system-design/hyperloglog).

---

## Counting in several regions

India and Europe both accept likes, and the line between them can break. If both change the same number, one overwrites the other.

The answer is again to split: each region owns **its own piece** and only ever increases it. The total is the sum. When regions exchange data, each piece simply takes the **higher** value, so it does not matter in which order messages arrive or whether they arrive twice. This is called a *grow-only counter*, one of a family named CRDTs.

![Each region changes only its own piece, so nothing is ever overwritten](sd-counters-regions.svg)

To allow "unlike", keep two such counters, one for plus and one for minus, and subtract.

---

## When a fast counter is the wrong tool

| Question | Why it must be exact | What to do |
| --- | --- | --- |
| Seats left | Selling the same seat twice | Conditional update, see [Design a Flash Sale (Inventory System)](/wiki/system-design/design-a-flash-sale-inventory-system) |
| Account balance | It is money | Ledger entries in transactions, see [Design a Payment System](/wiki/system-design/design-a-payment-system) |
| API calls that are billed | A customer pays for it | Store events, count them without repeats |
| Likes, views, plays | Nobody can check 1,204,338 | All the tricks above |

For stock, splitting still helps in a different form: give each of 10 shards 100 of the 1,000 items. Each sells only its own. When one is empty, it asks another.

---

## A like button, end to end

![Flow diagram: App, Like service, Log, split by post, Workers add up for 1 second, Readers](diagram:flow-7596c47434a4.svg)

The app shows **the user's own like at once**, without waiting for the total. People notice if their own click is missing. They do not notice if the total is two seconds old.

---

## Common mistakes

- Splitting every counter from day one, when only a few items are ever hot
- Counting rows with `COUNT(*)` on each page view
- Adding +1 again when a request is repeated
- Reading the number, adding 1 in the program, and writing it back. Two programs doing this lose an update
- Showing an estimate where a customer expects an invoice

---

## Deep dive (interview Q&A)

<toggle>
How do you know which items are hot?

Count writes per key over the last seconds, for example with a [Count-Min Sketch](/wiki/system-design/count-min-sketch), or watch for lock waits. When a key passes a limit, raise its number of shards. Readers must know the current number, so store it next to the counter.
</toggle>

<toggle>
Can you go from 16 pieces back to 1?

Yes. Stop new writes to the extra pieces, add their values into piece 0 in one transaction, and lower the shard number. Doing it in one transaction means a reader never sees the total dip.
</toggle>

<toggle>
Redis can do many thousands of INCR per second. Why split at all?

One key lives on one Redis server and is handled by one thread, so it has a ceiling too. Most sites never reach it. If you do, split the key into `likes:1:0` to `likes:1:15` and sum them. See [Redis](/wiki/system-design/redis).
</toggle>

<toggle>
The worker crashed after adding +870 but before saving its position. What happens?

It adds the same 870 again after the restart. Save the total and the position in the **same** database transaction, or store with each batch an id that is refused the second time.
</toggle>

---

## Interview cheatsheet

- "One hot row is a queue. Split the row, add when reading"
- Ask: "How wrong may it be, and for how long?"
- Batch: one +1,000 instead of a thousand +1
- Keep who-liked-what as the truth, the counter as a copy
- Never use an approximate counter for stock or money

Sources: [PostgreSQL: explicit locking](https://www.postgresql.org/docs/current/explicit-locking.html), own measurement with pgbench
