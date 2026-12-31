---
title: "Database Optimization Techniques"
slug: "database-optimization-techniques"
section: "Fundamentals"
group: "Patterns & Templates"
order: 2050
icon: "⏲️"
cover: "https://images.unsplash.com/photo-1615493749624-7a97d4b18fe6"
coverPosition: "50%"
---

<callout icon="📖" color="blue_bg">
**Most slow databases are leafing through the whole book because the index at the back is missing.**

- Look with EXPLAIN before you change anything
- One right index: from 185 ms to well under 1 ms in the test
- Every index makes writing slower
</callout>

<table-of-contents />

---

## In plain words

You are looking for a recipe with pumpkin in a cookbook with 3,000 pages. You could leaf through it. Or you look in the index at the back: "Pumpkin: 212, 847". Done.

Most slow databases are cookbooks in which somebody **leafs through**. The machine is not too weak, it is only doing work that nobody needs. This page shows how you see that, and what you do about it, in the order in which it is worth it.

(How an index works inside: [Data Structures Behind Databases](/wiki/system-design/data-structures-behind-databases). When all this is no longer enough: [How to Scale Databases](/wiki/system-design/how-to-scale-databases).)

---

## Step 1: look, do not guess

**Which questions cost the most?** Not the slowest single one, but *time multiplied by how often*. PostgreSQL collects this in `pg_stat_statements`, and MySQL in the slow query log. A question of 20 ms that comes 5,000 times a minute is worse than a report of 8 seconds once a day.

**What does the database do?** Ask it: `EXPLAIN ANALYZE`.

An order table with 3 million rows in PostgreSQL 16, "the last ten orders of customer 77":

```sql
EXPLAIN ANALYZE
SELECT * FROM orders WHERE customer = 77 ORDER BY at DESC LIMIT 10;
```

```txt
Limit (actual rows=10)
  ->  Sort (actual rows=10)
        ->  Seq Scan on orders (actual rows=62)
              Filter: (customer = 77)
              Rows Removed by Filter: 2999938
Execution Time: 185.179 ms
```

Read it from the inside out. **Seq Scan:** it leafs through. **Rows Removed: 2,999,938:** nearly three million rows looked at in order to keep 62. That is the pattern to look for.

---

## Step 2: the right index

```sql
CREATE INDEX ON orders (customer);
```

| | Time | What happens |
| --- | --- | --- |
| No index | 185 ms | Looks at 3,000,000 rows |
| `(customer)` | 0.04 ms | Finds 62, sorts them, takes 10 |
| `(customer, at)` | 0.008 ms | Goes to the end of customer 77 and takes 10. No sorting |

(Times with everything already in memory. The first call took 0.3 ms.)

More than **4,000 times** faster, with one line.

### Several columns: the order matters

An index on `(customer, at)` is like a telephone book: sorted by surname, and then by first name.

![Everything about one customer lies together, and inside it by date](sd-dbopt-composite.svg)

- "Customer 77": quick
- "Customer 77 in May": quick
- "Everybody in May", without a customer: like looking for all people called "Asha" in the telephone book. In the test, even the search for one single moment took 62 ms, because the whole index had to be read

**The rule:** first the columns with `=`, then the one with `<`, `>` or the sorting.

### Three finer kinds

- **Covering:** all required columns are in the index, so the table is not touched at all: `CREATE INDEX ON orders (customer) INCLUDE (amount)`
- **Partial:** only the rows you are interested in: `CREATE INDEX ON orders (at) WHERE status = 'open'`. In the test 8 MB instead of 90 MB
- **On a calculation:** `CREATE INDEX ON users (lower(email))`

### When the index is not used

| In the question | Why not | Better |
| --- | --- | --- |
| `WHERE lower(email) = 'a@b.c'` | The index knows `email`, not `lower(email)` | Index on the calculation |
| `WHERE date(at) = '2026-05-01'` | The same | `at >= '2026-05-01' AND at < '2026-05-02'` |
| `WHERE name LIKE '%sha'` | A telephone book does not help with endings | Search index |
| `WHERE status = 'done'` | 90% of the rows fit. Leafing is quicker | Partial index for the rare ones |

In the test, a comparison with a changed column (`customer::text = '77'`) took 274 ms in spite of the index.

### What an index costs

Every index must be updated with every write. 500,000 new rows:

| | Time |
| --- | --- |
| No index | 0.3 s |
| Five indexes | 5.4 s |

**18 times slower.** So: an index for real questions, and delete those that nobody uses (`pg_stat_user_indexes` shows it).

On a live table: `CREATE INDEX CONCURRENTLY`. Without this word, nobody can write while it is being built.

---

## Step 3: ask better questions

- **Only what you need.** `SELECT *` also carries the 2 MB description along
- **No loop.** 50 orders, and one question for each customer, are 51 questions (*N+1*). Fetch all customers in one: `WHERE id = ANY(...)` or a join. Program libraries (ORMs) do this secretly, so look at the log
- **No large `OFFSET`.** `OFFSET 1000000` reads a million rows and throws them away. Remember the last one instead: `WHERE id < 8412 ORDER BY id DESC LIMIT 20`
- **In groups.** 1,000 rows in one `INSERT` instead of 1,000 inserts
- **Short transactions.** Never wait for another service inside one: others are waiting for the lock

---

## Step 4: store it differently

### Repeat on purpose (denormalise)

If each list shows the customer's name, write the name into the order. No join any more. In return you must change it in many places if she renames herself. Or you do not: the name **at the time of the order** is often even right.

Good when it is read far more often than changed.

### Save answers

"Sales per month and region" does not have to be calculated for everyone who looks. See [Pre-Computing Pattern](/wiki/system-design/pre-computing-pattern).

### Separate the old from the new

90% of questions concern the last 30 days, but 95% of the rows are older. If you put the old ones somewhere else, the important part fits into memory again.

- One piece per month, and old pieces are moved or dropped, see [Database Partitioning](/wiki/system-design/database-partitioning)
- Old orders into object storage as Parquet files, readable for reports
- In the app: "older orders" may take two seconds

---

## In which order?

![Flow diagram: Look EXPLAIN, Index, Better question, Store differently, Cache, copies, Divide](diagram:flow-1bf5e1dc1e5e.svg)

Each step to the right costs more and is harder to undo. The first two solve most cases.

---

## Common mistakes

- An index on every column "to be safe"
- Testing with 100 rows. There, everything is quick, and leafing is even right
- Changing several things at once. Then nobody knows what helped
- Making the machine larger before anyone has looked at `EXPLAIN`
- Forgetting to look again in half a year. The data has grown, and the questions are different

---

## Deep dive (interview Q&A)

<toggle>
The question was quick yesterday and is slow today. Nothing was changed.

Probably the plan has changed. The database estimates from statistics how many rows will come, and if these are outdated, it chooses badly. `ANALYZE` renews them. Other reasons: the table no longer fits into memory, someone holds a lock, or a customer with an unusual amount of data is asking.
</toggle>

<toggle>
Two single indexes, on customer and on status, or one on both?

One on both is usually better for a question with both. The database can combine two (*bitmap*), but that is more work. One index `(customer, status)` also covers questions about customer alone, so the single one on customer can go.
</toggle>

<toggle>
How do I find out whether everything fits into memory?

By how many pages come from memory rather than disk (*hit ratio*). In PostgreSQL, `pg_stat_database` shows it. For daily business it should be close to 99%. If it falls, the working part has become too large.
</toggle>

---

## Interview cheatsheet

- Look first: `EXPLAIN`, rows looked at against rows needed
- Combined index: equal first, then range or sorting
- An index costs writing: say the number of indexes
- No N+1, no large OFFSET, no `SELECT *`
- Then: repeat, prepare, separate old from new
- Only then more machines

Numbers: own measurements with PostgreSQL 16, on a small computer
