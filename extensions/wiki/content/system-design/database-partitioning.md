---
title: "Database Partitioning"
slug: "database-partitioning"
section: "Fundamentals"
group: "Storage"
order: 2042
icon: "🃏"
cover: "https://images.unsplash.com/photo-1618519764140-d3cdc6496de1"
coverPosition: "39.88%"
---

<callout icon="🔪" color="yellow_bg">
**Partitioning cuts one large set of data into pieces, so that many machines can share storing and writing.** The key you cut by decides nearly everything.

- By range, by hash, or hash first and then sorted
- A good key is in your questions, has many values, is even, and stays
- Never cut by "modulo number of machines"
</callout>

<table-of-contents />

---

## In plain words

A telephone book for the whole country does not fit into one volume. So it is split.

- **By letter:** A to C, D to F... "All Millers" is easy to find. But the volume with S is far too thick, and Q is nearly empty
- **By a drawn number:** every name gets a volume by lot. All are equally thick. But "all names from Ma to Mi" is now spread across every volume

Splitting data is this choice. The rest of the page is about consequences.

**Two words:**

- **Partitioning:** the pieces lie on **one** server. They fail together
- **Sharding:** the pieces lie on **different** servers. Each fails for itself, and together they can store and write more

In interviews both are often used for the second. (Other systems say *tablet*, *vnode*, *region* or *vBucket*.)

---

## Why split?

- **Writing:** copies do not help here, because each must carry out every write. Pieces do
- **Size:** 50 TB do not fit well on one machine
- **Tidying:** throw away a month at once
- **Repairs:** a copy of 500 GB is back sooner than one of 50 TB

---

## Already useful on one server

Take 3 million events of one year, once in one table and once in twelve monthly pieces. PostgreSQL 16, on a small computer:

```sql
CREATE TABLE events (at date NOT NULL, user_id int, note text) PARTITION BY RANGE (at);
CREATE TABLE events_2026_05 PARTITION OF events FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');
```

| | One table | Twelve pieces |
| --- | --- | --- |
| Count the events in May (no index) | 90 ms | 14 ms |
| Remove January | 307 ms (`DELETE`) | 9 ms (`DROP TABLE`) |
| Size on disk after removing | Unchanged, 172 MB | Space free at once |

The database saw from the condition that only the piece for May matters, and did not touch the others. And dropping a piece does not go through 254,819 rows: it removes a file.

---

## Three ways to split

![The same eight orders, split in three ways](sd-partitioning-three.svg)

### 1) By range

January here, February there. Or A to F, G to M.

- **Good:** "from ... to ..." touches few pieces
- **Bad:** if you split by date, **all** new entries land in the newest piece. Eleven machines sleep and one is sweating

### 2) By hash

A calculation turns the key into a number that looks random, and the number decides on the piece.

- **Good:** evenly spread by itself
- **Bad:** neighbours are torn apart. "From ... to ..." must ask every piece

### 3) Both: hash first, then sorted

**This is the most useful one.** The first part of the key decides on the piece, and the second sorts within it:

```txt
key = (user_id, time)
       |        |
       |        +-- sorted inside the piece
       +-- decides which piece
```

Everything about one user lies in one place, and in order. "The last 20 posts of Asha" is one short read on one machine. DynamoDB and Cassandra are built around it.

(And **by list:** Germany here, India there. Useful when the law says where data must be.)

---

## Choosing the key: the most important decision

Four questions:

1. **Do my most frequent questions contain it?** Then they go to one piece. Otherwise all must be asked
2. **Does it have many different values?** `country` has 200, `user_id` has millions
3. **Is it even?** No single value with half of all entries
4. **Does it stay?** If the value changes, the row has to move house

| System | Good key | Bad key | Why |
| --- | --- | --- | --- |
| Chat | `chat_id`, then time | `sender_id` | A chat is read as a whole |
| Shop orders | `customer_id` | `status` | Four values, and they change |
| Sensors | `device_id` + day, then time | `time` | Otherwise all write to one place |
| Software for companies | `company_id` | | But one giant customer needs a plan |

**What a wrong key costs:** a question to all pieces (*scatter and gather*) is as slow as the slowest. With one piece that is slow in 1% of cases, a question to 100 pieces is slow in 63% of cases (1 minus 0.99 to the power of 100).

---

## Hot spots

Even with a good key, one entry can be too popular: a star with 100 million followers, or the one product everybody wants today.

- **Cache** the reading. That solves most of it
- **Split the key:** `star#0` to `star#9`, writing goes to a random one. Reading must then collect ten. Only for the few really hot ones
- **Give it a machine of its own**

See also [Distributed Counters](/wiki/system-design/distributed-counters).

---

## When a question does not contain the key

Orders are split by customer. Now someone asks for "all orders with product 77". Two kinds of additional index:

| | Local index | Global index |
| --- | --- | --- |
| Where | Every piece indexes its own rows | An index of its own, split by product |
| Writing | Quick, one place | Slower, a second place |
| Reading | Ask **all** pieces | Ask **one** |
| | | Often a moment behind |

DynamoDB offers both. (Its local index goes one better: it only answers within one key, so it does not have to ask everywhere.)

---

## Adding machines

Four machines are full, and a fifth arrives. With "hash modulo 4", now "modulo 5", **80% of all keys** would have to move. Nobody wants that. Three better ways:

- **Many small pieces from the beginning.** 1,000 pieces on 4 machines, 250 each. The fifth takes 50 from each. Whole pieces move, and no key changes its piece. (Redis Cluster does this with 16,384 slots.)
- **Split when full.** A piece that grows beyond a limit becomes two. (HBase, Spanner, MongoDB.)
- **A hash ring:** [Consistent Hashing](/wiki/system-design/consistent-hashing)

Move slowly: the moving itself costs network and disk, exactly while the system is already busy.

---

## How does a request find its piece?

![Flow diagram: App, Router, List: which piece lies where](diagram:flow-51efa6274c27.svg)

Either a router stands in front, or the client knows the list itself, or you ask any machine and it passes the question on. In all cases somebody must keep the **list** correct, often with ZooKeeper or etcd or by the machines among themselves.

---

## What you lose

- **Joins** across pieces
- **Transactions** across pieces, or they are slow: [Distributed Transactions](/wiki/system-design/distributed-transactions)
- **Counting up ids** (1, 2, 3): [Unique ID Generators](/wiki/system-design/unique-id-generators)
- **"Unique email"** across all pieces, if you split by something else
- **Simplicity.** Backups, changes to tables, searching for errors: everything times the number of pieces

That is why you do it only when the earlier steps are used up, see [How to Scale Databases](/wiki/system-design/how-to-scale-databases).

---

## Common mistakes

- Splitting by date and wondering about one hot machine
- "Hash modulo number of machines"
- Splitting without copies: with 20 machines, one is always broken
- Splitting because the table has 10 million rows. That is small

---

## Deep dive (interview Q&A)

<toggle>
Can I change the key later?

Only by copying everything into a new, differently split set, while both are kept up to date. That is a project of weeks. So spend time on this decision, and write down the five most frequent questions beforehand.
</toggle>

<toggle>
How do you list the newest orders of the whole shop, if they are split by customer?

Not from there. A second store arranged for this question, fed by events: a search engine, an analytics store, or a small table "newest 1,000". Asking all pieces every time works for an internal page with three visitors a day.
</toggle>

<toggle>
How many pieces should I begin with?

More than machines, so that they can move as a whole. A few hundred is often sensible. Too many has a cost as well: each piece needs a little memory and shows up in the list.
</toggle>

---

## Interview cheatsheet

- Range: from-to, danger of hot newest piece. Hash: even, no from-to. Both: hash, then sorted
- Key: in the question, many values, even, stays
- Never "modulo number of machines". Many small pieces that move
- Name one hot spot and its cure
- Pieces always with copies
- Say what is lost: joins, transactions, unique
