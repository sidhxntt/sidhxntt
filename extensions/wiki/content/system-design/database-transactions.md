---
title: "Database Transactions"
slug: "database-transactions"
section: "Domain Knowledge"
group: "Transactions"
order: 3001
icon: "🪣"
cover: "https://images.unsplash.com/photo-1550745165-9bc0b252726f"
coverPosition: "50%"
---

<callout icon="🤝" color="orange_bg">
**A transaction turns several changes into one: either all of them count, or none.**

- Four promises: all or nothing, the rules hold, nobody disturbs, it stays
- Inside belongs only what must succeed together
- Never call another service while a transaction is open
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [Making Writes Survive: fsync and Append-Only Logs](/wiki/computer-science/making-writes-survive-fsync-and-append-only-logs), [Race Conditions, Locks and Atomic Operations](/wiki/computer-science/race-conditions-locks-and-atomic-operations)

## In plain words

You swap stickers with a friend: your dinosaur for his racing car. There are two hand movements. If he runs away after the first, you have neither.

So you both put the stickers on the table, check, and then say "now!" Before "now", each can still take his back. After it, the swap counts, and nobody can say it never happened.

A **transaction** is this table with a "now!". It turns several changes into **one**: either all of them count, or none.

---

## What goes wrong without it

Selling a lamp:

1. Is there one left?
2. Reduce the stock
3. Write the order

- **Power cut after step 2:** the stock is one too low, but there is no order. The lamp has vanished
- **Two buyers at the same time:** both see "1 left", both buy. One lamp has been sold twice
- **Error in step 3:** who puts the stock back? You would have to write a repair for every possible place

You could try to handle all that yourself. With ten steps you would write more repair code than anything else, and still miss something. So the database does it for you.

---

## How it looks

```sql
BEGIN;
UPDATE products SET stock = stock - 1 WHERE id = 7 AND stock > 0;
INSERT INTO orders (customer, product) VALUES (42, 7);
COMMIT;      -- now!
```

`ROLLBACK` instead of `COMMIT`: everything back, as if nothing had happened. If the connection breaks off, that also counts as `ROLLBACK`.

### The life of a transaction

![From the first step to "counts" or "never happened"](sd-transactions-life.svg)

- **Active:** it is working
- **Partially committed:** the last step has run, but the result is not yet safely on disk
- **Committed:** safe. There is no way back, only a new, opposite transaction
- **Failed:** something went wrong
- **Aborted:** everything undone. Then the program can try again, or give up

---

## The four promises: ACID

### A: all or nothing (atomicity)

The database notes how it was before. If something goes wrong, it restores the old state.

### C: the rules hold (consistency)

Rules that you have given it, for example "stock never below 0", "every order has a customer". A transaction that breaks one is refused.

It only knows the rules you tell it. "The total must equal the sum of the items" is your business if you never wrote it down as a rule.

### I: nobody gets in each other's way (isolation)

A thousand transactions run at the same time, but each should feel as if it were alone. In practice there are several degrees of this, and the usual setting is **not** the strictest. This is so important that it has its own page: [Database Isolation Levels](/wiki/system-design/database-isolation-levels).

### D: what counts, stays (durability)

After "committed" you may pull the plug.

**How?** Before anything is changed in the tables, the change is written into a log at the end of a file (*write-ahead log*), and the database waits until it is really on the disk. After a crash it reads the log: what was committed is repeated, and what was half-finished is thrown away.

Against a **broken disk** this does not help. For that you need copies: [Database Replication](/wiki/system-design/database-replication).

---

## What belongs inside, and what does not

> As much as must succeed together, and as little as possible.

Because as long as a transaction is running, it holds locks, and others are waiting.

| | |
| --- | --- |
| **Inside** | Reduce stock, write order, note "email still to be sent" |
| **Outside** | Charging the card, sending an email, calling another service, waiting for a person |

The payment takes two seconds, and all this time the lamp is locked for everybody. Worse: a card charge **cannot be undone by `ROLLBACK`.** The database does not know the bank.

**So in three parts:**

1. Transaction: create the order as "waiting for payment", reserve the lamp for 15 minutes
2. Without a transaction: charge the card, with the order number as protection against doubles
3. Transaction: order "paid", or release the lamp again

This is the beginning of a [Saga Pattern](/wiki/system-design/saga-pattern).

---

## Two at the same time: when is mixing allowed?

Running everything strictly one after another would be safe but slow. So the database mixes the steps of several transactions. The order in which it does this is called a **schedule**.

- **Serial:** one completely, then the next
- **Serialisable:** mixed, but the result is the same as in **some** serial order. That is the definition of "safe"

How do you recognise it? Two steps **clash** if they concern the same thing, belong to different transactions, and at least one of them writes. For each clash draw an arrow: who was first. **If the arrows run in a circle, it is not safe,** because then A would have to be before B and B before A.

```python
def check(schedule):
    """schedule: list of (transaction, 'r' or 'w', item). Returns a safe order, or None."""
    names = sorted({t for t, _, _ in schedule})
    before = {(a, b)
              for i, (a, x, item) in enumerate(schedule)
              for b, y, other in schedule[i + 1:]
              if a != b and item == other and "w" in (x, y)}
    order = []
    while len(order) < len(names):
        free = [n for n in names if n not in order
                and not any(b == n and a not in order for a, b in before)]
        if not free:
            return None, before                       # a circle
        order.append(free[0])
    return order, before


good = [("A", "r", "lamp"), ("A", "w", "lamp"), ("B", "r", "lamp"), ("A", "w", "order"), ("B", "w", "lamp")]
bad = [("A", "r", "lamp"), ("B", "r", "lamp"), ("A", "w", "lamp"), ("B", "w", "lamp")]

for name, s in (("mixed, but fine", good), ("both read first", bad)):
    order, arrows = check(s)
    print(f"{name}: arrows {sorted(arrows)} -> {'same as ' + ' then '.join(order) if order else 'NOT safe, a circle'}")
```

```txt
mixed, but fine: arrows [('A', 'B')] -> same as A then B
both read first: arrows [('A', 'B'), ('B', 'A')] -> NOT safe, a circle
```

The second one is the lamp that was sold twice.

**For completeness:** this test with arrows is called *conflict serialisable*. There is a slightly more generous one, *view serialisable*: everyone reads the same values from the same writers, and the same transaction writes last. Every schedule that passes the first test passes the second, too, but not the other way round. In practice databases use the first, because the second is very laborious to check. (If only the final numbers happen to be the same, it is called *result equivalent*, and that says nothing about other starting values.)

---

## In practice

1. **Short.** Milliseconds, not seconds
2. **Check and change in one step.** `UPDATE ... WHERE stock > 0`, then look whether a row was changed. Not first read, then think, then write
3. **Expect it to fail.** Sometimes the database stops one, because two block each other. That is normal. Try the **whole** transaction again, two or three times, with a short random pause
4. **Do not leave any open.** A forgotten one holds locks and prevents tidying up. Set a time limit
5. **Large changes in pieces.** Change ten million rows in portions of 5,000, not in one transaction

How the locks work: [Database Locking & Concurrency](/wiki/system-design/database-locking-concurrency).

---

## Common mistakes

- An email inside the transaction: it is sent, and then comes the `ROLLBACK`
- Catching the error and simply continuing. In PostgreSQL the transaction is then broken, and everything after it fails
- Believing that ACID protects from **every** race. The default setting does not
- One transaction around a whole web request

---

## Deep dive (interview Q&A)

<toggle>
How do you prevent the last ticket from being sold twice?

`UPDATE events SET free = free - 1 WHERE id = 7 AND free > 0`. The database lets only one at a time change this row. The second then sees `free = 0`, changes nothing, and gets "sold out". In addition, a rule `CHECK (free >= 0)` as a safety net.
</toggle>

<toggle>
The database crashes in the middle of a transaction. What do I find?

After the restart it reads its log. Transactions with a "committed" entry are completed, all others are undone. You find a clean state. The only unclear thing is on **your** side: if the connection broke off exactly at `COMMIT`, you do not know whether it went through. So ask, or use a unique order number and repeat.
</toggle>

<toggle>
Does a single UPDATE need a transaction?

It is one, automatically. Even if it changes a million rows, it is all or nothing. You need `BEGIN` only when several statements belong together.
</toggle>

---

## Interview cheatsheet

- "All or nothing, and afterwards it stays"
- ACID, each letter in one sentence, D with the log
- Inside: only what must succeed together. No external calls
- Safe = same result as one after another. A circle of arrows means no
- Short, check and change in one step, repeat as a whole
