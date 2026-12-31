---
title: "Change Data Capture"
slug: "change-data-capture"
section: "Fundamentals"
group: "Storage"
order: 2041
icon: "🗡️"
cover: "https://images.unsplash.com/photo-1594712844257-f20c563fe5de"
coverPosition: "50%"
---

<callout icon="📡" color="yellow_bg">
**Change Data Capture reads the diary a database already keeps, and passes every change on in the right order.**

- Never write to two systems and hope that both succeed
- One place decides, search, cache and reports follow
- Cancelled changes never appear, and nobody has to change the application
</callout>

<table-of-contents />

---

## In plain words

A shop has a main stock book. There is also a price list at the entrance, a list for the accountant, and a poster in the window. When a price changes, four things must change.

**First idea:** whoever changes the book also changes the other three. It works until someone forgets, is interrupted, or two people change things in a different order. Then the poster says 280 and the book says 300, and nobody knows since when.

**Better idea:** one person only ever reads the stock book, line by line, and copies every change to the other lists. Whoever changes the book does not need to know about the lists at all.

This reader is **Change Data Capture**, short CDC.

---

## The problem: writing in two places

A product is in the database, and also in the search engine. The obvious code:

```py
db.save(product)
search.save(product)
```

What can go wrong?

| Problem | Example |
| --- | --- |
| **One works, one does not** | The program crashes between the lines. The search never learns of it |
| **The order is mixed up** | Two people change the price: first 280, then 260. The database gets them in this order, the search the other way round. It shows 280 forever |
| **Everybody must know everything** | Ten programs change products, and each one must know search, cache and statistics |

This is called the **dual write problem**. A transaction does not help, because it does not reach across two systems. And trying again does not help with a crash.

![Left two writes that can drift apart, right one write and one reader](sd-cdc-dual-write.svg)

---

## The idea: the database already keeps a diary

To survive a power cut, every serious database writes each change into a **log** before anything else. In PostgreSQL it is called WAL, in MySQL the *binlog*. It is complete, and it is in the right order.

CDC reads this log and makes messages out of it.

![Flow diagram: Application, Its log, CDC reader such as Debezium, Kafka, Search, Cache, Data warehouse](diagram:flow-cb4aa8acabc5.svg)

---

## See it with your own eyes

PostgreSQL can show its log in readable form. You need `wal_level = logical` in the settings and a restart. Then:

```sql
CREATE TABLE product (id int PRIMARY KEY, name text, price int);
ALTER TABLE product REPLICA IDENTITY FULL;          -- also tell me the old values
SELECT pg_create_logical_replication_slot('search_feed', 'test_decoding');

INSERT INTO product VALUES (1, 'blue mug', 300);

BEGIN;
UPDATE product SET price = 280 WHERE id = 1;
INSERT INTO product VALUES (2, 'red mug', 300);
COMMIT;

BEGIN;
UPDATE product SET price = 1 WHERE id = 2;
ROLLBACK;                                           -- changed my mind

DELETE FROM product WHERE id = 2;

SELECT data FROM pg_logical_slot_get_changes('search_feed', NULL, NULL);
```

This is what came out on PostgreSQL 16 (shortened):

```txt
BEGIN 305949
INSERT: id:1 name:'blue mug' price:300
COMMIT 305949
BEGIN 305950
UPDATE: old: id:1 name:'blue mug' price:300  new: id:1 name:'blue mug' price:280
INSERT: id:2 name:'red mug' price:300
COMMIT 305950
BEGIN 305952
DELETE: id:2 name:'red mug' price:300
COMMIT 305952
```

Look at the numbers. **305951 is missing.** That was the transaction we cancelled. CDC shows only what really happened, in the order in which it was confirmed. Nobody had to change a line in the application.

<callout icon="⚠️" color="red_bg">
<b>Clean up after trying it.</b> The slot is a promise by the database: "I keep the log until you have read it." If the reader disappears, the log grows until the disk is full. Remove it with <code>SELECT pg_drop_replication_slot('search_feed');</code>, and in real life put an alarm on it.
</callout>

---

## What a message contains

- Which table, which row (primary key)
- What happened: insert, update, delete
- Values before and after (how much depends on the settings)
- The place in the log, so that a reader can continue exactly there after a break

---

## How it starts

A new search is empty. So CDC first takes a **snapshot**: it reads the whole table once and sends all rows, remembering the place in the log. Then it continues with the changes from that place. Without a gap, and without stopping the shop.

---

## Alternatives

| Way | Good | Weak |
| --- | --- | --- |
| **Read the log** | Complete, in order, hardly any load | One more system, rights on the log |
| **Ask every minute** ("what changed since 10:14?") | Very simple | Misses deletes and steps in between, needs a reliable time column |
| **Triggers** in the database | Complete | Slows down every write |
| **Outbox table** | The application says exactly what happened, in its own words | Needs a change in the application |

**The outbox** deserves a closer look. In the same transaction as the order you write a row into a table `outbox`: "OrderPlaced, number 55". CDC reads only this table. So you get meaningful events ("order placed") and not only technical ones ("column status changed from 1 to 2"), and still no dual write.

---

## What it costs

- More parts: reader, Kafka, receivers, and someone who watches them
- **Your table structure becomes public.** If you rename a column, receivers notice. The outbox avoids this
- **Doubles.** After a crash some messages come again. Receivers must be able to take that: "set to 280" is harmless, "minus 20" is not
- A small delay, usually under a second to a few seconds

### Is it worth it?

| Yes | Rather not |
| --- | --- |
| Several receivers | One receiver, few changes |
| The order matters | A nightly comparison is good enough |
| You cannot change the application | A small team without Kafka |

---

## Tools

- **Debezium:** open source, reads many databases, usually sends to Kafka
- **AWS DMS:** managed, also for moving a database
- **Fivetran, Airbyte:** ready-made paths into a data warehouse
- Several cloud databases have it built in, such as DynamoDB Streams

---

## What people use it for

- Keeping search and cache in step, see [Multi-System Data Sync](/wiki/system-design/multi-system-data-sync)
- Filling the data warehouse without nightly full copies
- Prepared views, see [Read-Write Separation & CQRS](/wiki/system-design/read-write-separation-cqrs)
- Moving to a new database without an outage: copy, follow, compare, switch over
- A trace of who changed what

---

## Deep dive (interview Q&A)

<toggle>
How is CDC different from event sourcing?

With event sourcing the **application** stores events as the truth. With CDC the truth is the ordinary table, and the changes are read off afterwards. CDC says *that* a column changed, event sourcing says *why*. See [Event Sourcing vs CRUD](/wiki/system-design/event-sourcing-vs-crud).
</toggle>

<toggle>
How do you keep the order with many receivers?

Use the primary key as the Kafka key. All changes to one product are then in one partition and stay in order. Between different products the order normally does not matter.
</toggle>

<toggle>
The search is wrong anyway. What now?

Take a new snapshot into a new index and switch over. And run a regular comparison: count rows, compare random samples. Trust in a pipeline comes from checking.
</toggle>

---

## Interview cheatsheet

- "Never write to two systems and hope"
- The database log is complete and in order, so read it
- Snapshot first, then the changes from that place
- Key = primary key, receivers can handle doubles
- Outbox when the event should have a meaning
- Watch the slot, or the disk fills up

Source: [PostgreSQL: logical decoding](https://www.postgresql.org/docs/16/logicaldecoding-explanation.html)
