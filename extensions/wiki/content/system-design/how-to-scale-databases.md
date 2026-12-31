---
title: "How to Scale Databases"
slug: "how-to-scale-databases"
section: "Fundamentals"
group: "Storage"
order: 2038
icon: "🚉"
cover: "https://images.unsplash.com/photo-1620075267033-09d12ec75b40"
coverPosition: "50%"
---

<callout icon="📈" color="yellow_bg">
**A database grows in steps, and each step costs more than the one before.** Go up only when you must.

- Tidy up, larger machine, cache: cheap and usually enough
- Copies help with reading, never with writing
- Dividing the data helps with writing, and costs joins and simple transactions
</callout>

<table-of-contents />

---

## In plain words

A small library with one librarian becomes popular. The queue grows. What can you do?

1. **Remove useless work.** She walks to the cellar for every question, although a card index would tell her at once
2. **A stronger librarian.** Works for a while
3. **A shelf with the ten favourite books next to the door.** Most people never reach the desk
4. **More copies of each book,** in several reading rooms. Many can read at once. But a **new** book must still be brought to every room
5. **Divide the collection.** A to K in this building, L to Z in the other. Now two people can also **receive** new books

Databases grow in exactly this order. Each step costs more than the one before, and most systems never need step 5.

---

## First: what is too slow?

| Complaint | Usual cause | Helps |
| --- | --- | --- |
| A few questions are slow | Missing index | Step 1 |
| Everything is slow, far more reading than writing | Too many readers | Cache, copies |
| Writing is slow, the disk is always busy | Too many writes for one machine | Dividing |
| The disk is nearly full | Too much data | Archive, then dividing |
| "Too many connections" | Each server opens its own | A connection pool |

Measure first. A company that divides its database because of one missing index has a much larger problem afterwards.

---

## The staircase

![Go up only when the step you are on is no longer enough](sd-scaledb-stairs.svg)

### Step 1: tidy up

- Look at the slowest queries and add the index that is missing. In my test it turned 131 ms into less than 1 ms, for one small command
- Use a **connection pool** (such as PgBouncer). Each connection costs memory, and a few dozen busy ones are often enough for thousands of users
- Move old data and heavy reports out, see [OLTP (Transaction) or OLAP (Analytics)?](/wiki/system-design/oltp-transaction-or-olap-analytics)

### Step 2: a larger machine

More memory is the best buy: when the data that is used daily fits into memory, the disk hardly matters. No change in the program. The end: there is a largest machine, its price grows faster than its strength, and it is still **one** machine that can fail.

### Step 3: a cache

What is asked again and again is answered from memory. If 90% of questions are answered there, the database sees only a tenth. Everything about it: [Caching Fundamentals](/wiki/system-design/caching-fundamentals).

### Step 4: copies for reading

One database accepts all writes (**primary**) and passes them on to copies (**replicas**). The readers are divided among the copies.

**What it does not solve:** each copy must carry out **every** write as well. Ten copies, ten times the reading, but not one write more. And a copy is always slightly behind.

Details: [Database Replication](/wiki/system-design/database-replication).

### Step 5: divide by subject (federation)

Users, orders and products each get their own database. Each can grow alone, and each team looks after its own.

**The price:** a question over two subjects can no longer be one join. The program asks twice and puts it together, and a transaction over both is not simple any more, see [Distributed Transactions](/wiki/system-design/distributed-transactions).

*Federation* has a second meaning: **one** question over several databases that stay where they are. A tool such as Trino, or foreign tables in PostgreSQL, fetches the parts and joins them. Nothing has to be copied, which is good for occasional questions. But the slowest source decides the speed, everything travels through the network, and rights must be right in many places.

### Step 6: divide one table (sharding)

Customers 1 to 1 million here, the next million there. Now even one huge table can be written by many machines. It is the strongest step and the one with the most consequences: [Database Partitioning](/wiki/system-design/database-partitioning).

---

## Copies and pieces together

Large systems do both. The data is cut into pieces, and each piece has copies on other machines:

![Each machine leads one piece and keeps copies of others](sd-scaledb-both.svg)

If machine 2 fails, the copy of piece B on machine 3 takes over. Machine 3 then has more to do for a while, so machines should not be loaded to the edge.

---

## A calculation

A shop with 20,000 questions a second and 500 writes a second. Suppose one machine does 5,000 simple questions.

1. A cache that answers 80%: 4,000 remain for the database
2. One primary and two copies: about 2,000 questions for each copy, and one may fail
3. 500 writes: easy for one machine

**No sharding needed.** Many candidates begin with 16 shards here. With 50,000 writes a second it would be different.

---

## Common mistakes

- Sharding first, because it sounds like a large company
- Copies against slow **writes**
- Reading from a copy directly after writing, and being surprised
- Five thousand direct connections from serverless functions

---

## Deep dive (interview Q&A)

<toggle>
Are there databases that do all this by themselves?

Yes. DynamoDB, Cassandra, Spanner and CockroachDB divide and copy automatically. You save the work, but not the thinking: the choice of the key still decides whether the work is spread, and whether a question touches one machine or all.
</toggle>

<toggle>
How do I add a step without closing the shop?

Copies are easy: the new one catches up in the background. For dividing: write to old and new, copy the old data over, compare, switch reading, and only then stop the old one. Each step can be taken back.
</toggle>

<toggle>
Which numbers do you watch?

Processor, share of answers from memory, disk waiting, number of connections, how far the copies are behind, and the slowest 1% of queries. They tell you beforehand which step is next.
</toggle>

---

## Interview cheatsheet

- Index, larger machine, cache, copies, by subject, by key: in this order
- Copies help reading, dividing helps writing
- Calculate before you divide
- Pieces **and** copies in large systems
- Say what each step costs
