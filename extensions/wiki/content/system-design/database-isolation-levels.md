---
title: "Database Isolation Levels"
slug: "database-isolation-levels"
section: "Domain Knowledge"
group: "Transactions"
order: 3002
icon: "🎷"
cover: "https://images.unsplash.com/photo-1644088379091-d574269d422f"
coverPosition: "50%"
---

<callout icon="📸" color="orange_bg">
**Isolation levels decide how much two people working at the same time may notice of each other.**

- The usual setting can lose a deposit without any error message
- Stricter means fewer surprises and more waiting or repeating
- Start with the rule that must never be broken
</callout>

<table-of-contents />

---

## In plain words

Two people edit the same shopping list. How strictly should you separate them?

- **Not at all:** you see how the other types and deletes again. You buy cheese that he only had in mind for a second
- **Only finished lines:** you see what he has finished. But if you look twice, it may have changed in between
- **A photo:** at the beginning you take a picture and work only with that. Calm, but perhaps out of date
- **One after the other:** only one has the list. Never a misunderstanding, but someone is waiting

These are the four **isolation levels** of a database. The stricter, the fewer surprises, and the more waiting or repeating.

**Why it concerns you:** the default is **not** the strictest. Many programs have mistakes that only show when two people click in the same tenth of a second.

---

## Five things that can go wrong

![Three surprises when reading, two when writing](sd-isolation-anomalies.svg)

| Name | What happens | Example |
| --- | --- | --- |
| **Dirty read** | You see something that is taken back afterwards | You see a payment that never happened |
| **Non-repeatable read** | You read the same row twice, and it is different | The balance changes in the middle of the report |
| **Phantom** | You ask the same question twice, and there are more rows | 50 free seats, then 49 |
| **Lost update** | Both read 100, both add 10, both write 110 | One deposit has vanished |
| **Write skew** | Each one alone is fine, both together are not | See below |

**Write skew, the sneaky one:** rule: at least one doctor must be on duty. Asha and Ravi are on duty, and both feel ill. Both look: "two on duty, so I can go." Both sign out. **Nobody is there.** They changed *different* rows, so no lock noticed anything.

---

## The four levels, really tried out

The textbook says one thing, and each database does it a little differently. So I ran two connections against each other on PostgreSQL 16:

| | READ COMMITTED (default) | REPEATABLE READ | SERIALIZABLE |
| --- | --- | --- | --- |
| Dirty read | Prevented | Prevented | Prevented |
| Read the same row twice | **100, then 50** | 100, 100 | 100, 100 |
| Count twice | **2, then 3** | 2, 2 | 2, 2 |
| 100 + 10 + 10 | **110, without an error** | 110, and the second gets an error | 110, and the second gets an error |
| Doctors left | **0** | **0** | 1, and the second gets an error |

Three things stand out:

1. In the **default**, a deposit is lost, and **nobody notices.** No error message
2. REPEATABLE READ protects against this by refusing the second one. Your program must then try again
3. Only SERIALIZABLE saves the doctors

(The fourth level, READ UNCOMMITTED, does allow dirty reads according to the standard. PostgreSQL treats it like READ COMMITTED.)

The errors look like this, and they mean "please again":

```txt
could not serialize access due to concurrent update
could not serialize access due to read/write dependencies among transactions
```

---

## How does the database do it?

**Not with locks for readers,** but with several versions. When a row is changed, the old one stays for a while. Whoever began earlier still sees the old one. This is called **MVCC** (*multi-version concurrency control*). The great advantage: **readers do not wait for writers, and writers do not wait for readers.**

- READ COMMITTED: a new photo for each **statement**
- REPEATABLE READ: **one** photo for the whole transaction
- SERIALIZABLE: one photo, and in addition it notes who has read what. If a dangerous circle forms, it stops one

The old versions must be cleared away some time. A transaction that stays open for hours prevents this, and the table swells up.

---

## Other databases

| | Default | To know |
| --- | --- | --- |
| PostgreSQL | READ COMMITTED | REPEATABLE READ prevents phantoms, too |
| MySQL (InnoDB) | REPEATABLE READ | A lost update is **possible** there: read normally, then write a fixed value |
| Oracle | READ COMMITTED | "Serializable" there is a photo, so write skew is possible |
| SQL Server | READ COMMITTED | Readers wait for writers, unless you switch on versions |

**The names are the same, but the behaviour is not.** So try it out: two windows, two transactions, five minutes.

---

## What should I use?

Not simply the strictest for everything. Think from the **rule that must never be broken**:

![Flow diagram: Is there a rule that two at once could break?, Default, Is it about one row?, Check and change in one step UPDATE ... WHERE stock > 0, Can the database express the rule?, Unique or exclusion rule, SERIALIZABLE + repeat, or lock on purpose](diagram:flow-16de702ac519.svg)

- **Stock, balance:** one step: `UPDATE ... SET balance = balance - 30 WHERE balance >= 30`
- **Room booked twice:** a rule in the database that forbids overlapping times
- **Doctors on duty:** SERIALIZABLE, or first lock one common row ("ward 3")
- **Reports with several questions that should fit together:** REPEATABLE READ, read only

---

## Common mistakes

- First `SELECT`, then calculate in the program, then `UPDATE` with the result. That is the classic for lost updates
- SERIALIZABLE without a repeat loop. Then users get to see the error messages
- Repeating only the last statement. The **whole** transaction must be done again, because what was read is out of date
- Testing alone. Alone, everything works

---

## Deep dive (interview Q&A)

<toggle>
Why is SERIALIZABLE not the default everywhere?

Because of the repeats. If many want the same rows, many are refused and do their work twice. With little overlap the cost is small, often a few percent. Some companies do take it as their default, and I would seriously consider it for a system with money.
</toggle>

<toggle>
What is the difference between isolation and consistency between copies?

Isolation: several transactions in one database disturb each other. Consistency models: several **copies** of the same data show different things. A database can be perfect in the one and weak in the other. See [Consistency Models](/wiki/system-design/consistency-models).
</toggle>

<toggle>
How do you protect against write skew without SERIALIZABLE?

Make a clash visible. Both must touch the **same** row: lock the row "ward 3" with `SELECT ... FOR UPDATE` before you count. Or keep the number of doctors in this row and reduce it with a condition.
</toggle>

---

## Interview cheatsheet

- Four levels, five surprises
- The default allows lost updates, silently
- MVCC: versions, so that reading and writing do not wait for each other
- Start with the rule, then the mildest means that protects it
- Strict levels need a repeat of the whole transaction

Results: own runs on PostgreSQL 16
