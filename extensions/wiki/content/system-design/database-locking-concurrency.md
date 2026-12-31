---
title: "Database Locking & Concurrency"
slug: "database-locking-concurrency"
section: "Domain Knowledge"
group: "Transactions"
order: 3003
icon: "🐬"
cover: "https://images.unsplash.com/photo-1523961131990-5ea7c61b2107"
coverPosition: "50%"
---

<callout icon="🚪" color="orange_bg">
**One bathroom, four people: lock the door first, or just go and come back if it is occupied.**

- Best of all: check and change in one single step
- Seldom crowded: version number. Often crowded: lock
- Always lock in the same order, and there is no deadlock
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [Race Conditions, Locks and Atomic Operations](/wiki/computer-science/race-conditions-locks-and-atomic-operations), [Deadlocks](/wiki/computer-science/deadlocks)

## In plain words

One bathroom, four people in the flat. Two attitudes:

- **The careful one** locks the door before he goes in. The others wait. Safe, but if he forgets to unlock it, the whole flat stands in the corridor
- **The easy-going one** simply goes. If somebody is already in there, he says "sorry" and comes back later. Wonderful if there are seldom two at once. At 7:30 in the morning he spends his time knocking

In databases these are called **pessimistic** and **optimistic** locking. Neither is better. It depends on how crowded it is.

---

## The problem

```py
stock = db.read("lamp")          # both read: 1
if stock >= 1:                   # both: yes!
    db.write("lamp", stock - 1)  # both write: 0
    db.create_order()            # two orders, one lamp
```

Between reading and writing lies a gap, and in this gap the world changes. Everything on this page is about closing it.

---

## Three ways

### 1) In one step (try this first)

```sql
UPDATE products SET stock = stock - 1 WHERE id = 7 AND stock > 0;
```

Checking and changing are one. If the answer is "0 rows changed", it was sold out. No version, no lock to think about. Works whenever the calculation is simple enough for the database.

### 2) Pessimistic: lock first

```sql
BEGIN;
SELECT stock FROM products WHERE id = 7 FOR UPDATE;   -- everybody else waits here
-- now calculate in peace
UPDATE products SET stock = 0 WHERE id = 7;
COMMIT;                                               -- door open
```

Two useful additions: `NOWAIT` (do not wait, report an error at once) and `SKIP LOCKED` (take the next free one, ideal for a list of jobs with many workers).

### 3) Optimistic: check at the end

Each row has a version number:

```sql
SELECT stock, version FROM products WHERE id = 7;     -- 5 pieces, version 12
-- calculate, as long as you like, without a lock
UPDATE products SET stock = 4, version = 13
WHERE id = 7 AND version = 12;                        -- 0 rows? somebody was faster
```

With 0 rows: read again, calculate again, try again. Good for forms: someone edits a page for ten minutes, and you cannot lock it for that long.

---

## Which is faster? Measured

40 workers buy 1,000 pieces altogether, with 2 ms of thinking time for each. PostgreSQL 16:

| | 1,000 different products | **One** product for all |
| --- | --- | --- |
| In one step | 0.19 s | **0.42 s** |
| Pessimistic | 0.25 s | 2.47 s |
| Optimistic | 0.28 s, 30 repeats | 4.89 s, **25,023 repeats** |

(All sold exactly 1,000. None of them made a mistake.)

You can see the character of each: without crowding there is hardly any difference. With crowding, optimistic means that 40 calculate, one wins, and 39 begin again.

**So:** seldom at the same time: optimistic. Often: pessimistic, or better, one step.

---

## Kinds of locks

- **Shared:** many may read at the same time
- **Exclusive:** one writes, nobody else gets in

| | Shared is held | Exclusive is held |
| --- | --- | --- |
| I want shared | Yes | Wait |
| I want exclusive | Wait | Wait |

(The simplest form only knows "locked" or "free", a *binary lock*. Then even readers wait for each other.)

And in sizes: a row, a page, a whole table. Large locks are easy to manage and get in many people's way. Changing the structure of a table usually needs one for the whole table, if only briefly. It is known for causing breakdowns: it waits for a long query, and everybody else then waits for **it**. So set a `lock_timeout`.

---

## Two-phase locking (2PL)

Locking each row separately is not enough. If you release A and only then take B, somebody can change something in between. The old rule that guarantees a safe order:

1. **Growing phase:** only take locks
2. **Shrinking phase:** only release them. After the first release, never take a new one

![First only taking, then only releasing](sd-locking-2pl.svg)

**Strict 2PL** keeps the write locks until `COMMIT`. Why? If you release early and then roll back, others have already read your value. They would have to be rolled back too, and those who read from them... (*cascading aborts*). Nearly all databases with locks work strictly.

(**Pre-claiming** goes even further: demand all locks at the beginning, or do not start. Then nobody can get stuck, but you must know everything beforehand.)

2PL guarantees a correct result. But it does **not** protect from the next problem.

---

## Deadlock

Asha has locked account 1 and wants account 2. Ravi has locked account 2 and wants account 1. Both wait, for ever.

In PostgreSQL this really looks like this, after about one second:

```txt
deadlock detected
DETAIL:  Process 14415 waits for ShareLock on transaction 306057; blocked by process 14416.
         Process 14416 waits for ShareLock on transaction 306058; blocked by process 14415.
```

One was stopped, and the other finished normally.

### Finding it

The database draws arrows: who is waiting for whom (*wait-for graph*). **A circle is a deadlock.** Then one is chosen, rolled back, and has to try again.

![Whoever waits points at the one who holds the lock](sd-locking-circle.svg)

### Avoiding it

- **Always in the same order.** For a transfer, always lock the account with the smaller number first. Then no circle can form. This one habit prevents most cases
- **Short transactions**
- **Only one row** if possible
- **A time limit** for waiting

### Avoiding it by age

Some systems let it never come to a circle. Each transaction gets a time stamp when it starts, so there are older and younger ones:

| | An older one wants something from a younger | A younger one wants something from an older |
| --- | --- | --- |
| **Wait-die** | The older waits | The younger stops |
| **Wound-wait** | The younger is stopped, the older gets it | The younger waits |

In both, waiting only goes in **one** direction, so never in a circle. And whoever was stopped begins again **with the old time stamp**. So it gets older and older compared to the others and wins some time. Otherwise it could be thrown out for ever (*starvation*).

---

## Entirely without locks: by time stamp

Another idea: everybody gets a number, and the result must be as if they had run in this order. For each value the database remembers who last read and wrote it.

- I want to **read**, but a younger one has already written: too late, I start again
- I want to **write**, but a younger one has already read or written: too late, I start again

*Thomas's write rule* saves some repeats: if a younger one has already **written** (and nobody has read in between), my value would be overwritten anyway. So simply skip it.

No waiting, no deadlock, but more repeats. Today most databases mix the ideas: several versions for reading ([Database Isolation Levels](/wiki/system-design/database-isolation-levels)), locks for writing.

---

## Beyond one database

A row lock only works inside **one** database. If two servers must not run the same nightly job, you need something larger: [Distributed Locks](/wiki/system-design/distributed-locks). And if a million people want one product, even the fastest lock does not help: then you need a queue in front, see [Design a Flash Sale (Inventory System)](/wiki/system-design/design-a-flash-sale-inventory-system).

---

## Common mistakes

- Holding a lock while calling another service
- Optimistic without checking the number of changed rows
- Repeating optimistically without a pause, at a thousand per second
- `FOR UPDATE` on a question without an index: far more rows are looked at and waited for than necessary

---

## Deep dive (interview Q&A)

<toggle>
How do you build a job list with 50 workers in PostgreSQL?

`SELECT ... WHERE status = 'open' ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED`. Each worker gets a different job, and nobody waits. If a worker dies, its lock is released, and the job is free again. Good up to some thousand jobs a second.
</toggle>

<toggle>
Two administrators edit the same text for ten minutes. What do you do?

Optimistic with a version number. Whoever saves second sees: "Ravi has changed this in the meantime", with both versions side by side. In addition a friendly note while editing: "Ravi has this page open". A real lock for ten minutes would be bad: people go to lunch.
</toggle>

<toggle>
How do you see what is waiting for what in a live system?

In PostgreSQL, `pg_stat_activity` with `pg_blocking_pids()`: who is waiting and who is to blame. Usually it is one forgotten open transaction ("idle in transaction"). End it, and then set a time limit for such cases.
</toggle>

---

## Interview cheatsheet

- The gap between reading and writing
- First: check and change in one step
- Seldom clashes: version number. Often: lock
- 2PL: first only take, then only release, strict until the end
- Deadlock: same order everywhere, and repeat
- Wait-die, wound-wait: by age, keep the old time stamp

Measurements: own runs on PostgreSQL 16
