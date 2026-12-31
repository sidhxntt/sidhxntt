---
title: "Indexes from the Query's Side"
slug: "indexes-from-the-querys-side"
section: "Databases & SQL"
group: "SQL"
order: 4018
icon: "📇"
cover: "https://images.unsplash.com/photo-1582751836565-74f64cc184cb"
coverPosition: "50%"
---

<callout icon="📇" color="blue_bg">
<b>An index is a second, sorted copy of a few columns with a pointer to the row. It turns "read everything" into "look it up".</b>

- It speeds up reading and slows down writing, because it has to be kept up to date
- In an index on several columns the <b>order</b> matters: think of a phone book
- Do not guess. <code>EXPLAIN</code> shows what the database really does
</callout>


<table-of-contents />

---

## In plain words

A cookery book with 800 pages, and you want all recipes with ginger. Without an index you turn 800 pages. With the index at the back you look under G, find "ginger: 34, 210, 655" and open three pages.

- The index is sorted, though the recipes are not.
- It takes up extra pages.
- If you add a recipe, you must also add to the index.
- If you look for "recipes that contain salt", the index lists 700 pages. Then it is quicker to read the whole book.

Every point in this list applies to databases.

Where the comparison stops: you decide whether to use the index of a book. In a database the <b>optimiser</b> decides, on the basis of estimates, and sometimes it is wrong.

---

## See the difference

```sql
CREATE TABLE orders AS SELECT g AS id, ((g::bigint * 7919) % 50000)::int AS customer_id, CASE WHEN g % 100 = 0 THEN 'open' ELSE 'done' END AS status,
       date '2023-01-01' + (g / 500) AS day, g % 997 AS total FROM generate_series(1, 500000) g;
ANALYZE orders;
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF, BUFFERS) SELECT * FROM orders WHERE customer_id = 4711;
CREATE INDEX orders_customer ON orders (customer_id);
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF, BUFFERS) SELECT * FROM orders WHERE customer_id = 4711;
```

Output:

```text
                        QUERY PLAN
-----------------------------------------------------------
 Gather (actual rows=10 loops=1)
   Workers Planned: 2
   Workers Launched: 2
   Buffers: shared hit=2080 read=1120
   ->  Parallel Seq Scan on orders (actual rows=3 loops=3)
         Filter: (customer_id = 4711)
         Rows Removed by Filter: 166663
         Buffers: shared hit=2080 read=1120
 Planning:
   Buffers: shared hit=22

                             QUERY PLAN
---------------------------------------------------------------------
 Bitmap Heap Scan on orders (actual rows=10 loops=1)
   Recheck Cond: (customer_id = 4711)
   Heap Blocks: exact=10
   Buffers: shared hit=10 read=3
   ->  Bitmap Index Scan on orders_customer (actual rows=10 loops=1)
         Index Cond: (customer_id = 4711)
         Buffers: shared read=3
 Planning:
   Buffers: shared hit=15 read=1
```

Read the two plans:

- <b>Seq Scan</b> read the whole table to find 10 rows. "Rows Removed by Filter" is wasted work.
- With the index, only a handful of blocks (<b>buffers</b>, 8 KB each) were touched.

The index is a B-tree, whose shape is explained in [Trees, Search Trees and B-Trees](/wiki/computer-science/trees-search-trees-and-b-trees): three or four steps for any size of table.

### Reading a plan

| You see | It means |
| --- | --- |
| Seq Scan | Reads the whole table |
| Index Scan | Looks up in the index, fetches each row |
| Bitmap Heap Scan | Collects all hits first, then reads the table block by block |
| Index Only Scan | Everything needed was already in the index |
| rows=… estimated against actual | Far apart? The statistics are old, run <code>ANALYZE</code> |

---

## When the index is ignored

```sql
EXPLAIN (COSTS OFF) SELECT * FROM orders WHERE customer_id + 0 = 4711;
EXPLAIN (COSTS OFF) SELECT * FROM orders WHERE customer_id > 100;
EXPLAIN (COSTS OFF) SELECT * FROM orders WHERE customer_id < 100;
```

Output:

```text
                 QUERY PLAN
--------------------------------------------
 Gather
   Workers Planned: 2
   ->  Parallel Seq Scan on orders
         Filter: ((customer_id + 0) = 4711)

          QUERY PLAN
-------------------------------
 Seq Scan on orders
   Filter: (customer_id > 100)

                 QUERY PLAN
--------------------------------------------
 Bitmap Heap Scan on orders
   Recheck Cond: (customer_id < 100)
   ->  Bitmap Index Scan on orders_customer
         Index Cond: (customer_id < 100)
```

- <b>First:</b> a calculation on the column. The index is sorted by <code>customer_id</code>, not by <code>customer_id + 0</code>. The same happens with <code>lower(email)</code> or <code>date(created)</code>. Leave the column alone and move the work to the other side, or make an index on the expression: <code>CREATE INDEX ON users (lower(email))</code>.
- <b>Second:</b> almost all rows match. Jumping to and fro would be slower than reading straight through. The database is right.
- <b>Third:</b> few rows match, so the index is used.

How much a condition narrows things down is called <b>selectivity</b>. An email address narrows down to one row. "status = done" leaves 99%.

Other reasons: <code>LIKE '%ginger'</code> (you do not know the first letter), comparing a text column with a number, or a very small table.

---

## Several columns: the phone book rule

A phone book is sorted by surname, then by first name.

- "Rao, Asha": quick.
- "Everyone called Rao": quick.
- "Everyone whose first name is Asha": useless, turn all pages.

![Sorted by the first column, then by the second](cs-composite-index.svg)

```sql
CREATE INDEX orders_status_day ON orders (status, day);
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF, BUFFERS) SELECT count(*) FROM orders WHERE status = 'open' AND day = '2025-09-01';
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF, BUFFERS) SELECT count(*) FROM orders WHERE day = '2025-09-01';
EXPLAIN (COSTS OFF) SELECT id, day FROM orders WHERE status = 'open' ORDER BY day DESC LIMIT 5;
```

Output:

```text
                                   QUERY PLAN
---------------------------------------------------------------------------------
 Aggregate (actual rows=1 loops=1)
   Buffers: shared hit=4 read=3
   ->  Index Only Scan using orders_status_day on orders (actual rows=5 loops=1)
         Index Cond: ((status = 'open'::text) AND (day = '2025-09-01'::date))
         Heap Fetches: 5
         Buffers: shared hit=4 read=3
 Planning:
   Buffers: shared hit=38 read=1

                                    QUERY PLAN
-----------------------------------------------------------------------------------
 Aggregate (actual rows=1 loops=1)
   Buffers: shared hit=11 read=453
   ->  Index Only Scan using orders_status_day on orders (actual rows=500 loops=1)
         Index Cond: (day = '2025-09-01'::date)
         Heap Fetches: 500
         Buffers: shared hit=11 read=453

                         QUERY PLAN
-------------------------------------------------------------
 Limit
   ->  Index Scan Backward using orders_status_day on orders
         Index Cond: (status = 'open'::text)
```

- The first query uses both columns and touches a few blocks.
- The second one has no status. The plan also says "index", but look at the buffers: it had to walk through the <b>whole</b> index, like turning every page of the phone book. An index in the plan is not yet a good plan. PostgreSQL 18 and later can hop over the few different values of the first column, which is called a <b>skip scan</b>. That helps here, but do not design for it.
- The third needs no sorting at all, because the index is already in the right order. <code>LIMIT 5</code> reads five entries and stops.

A good order for the columns: first those compared with <code>=</code>, then the one with a range or the sort order.

---

## Two special kinds that save a lot

### Covering index

If all columns the query needs are in the index, the table is not read at all:

```sql
CREATE INDEX orders_cover ON orders (customer_id) INCLUDE (total); VACUUM orders;
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF) SELECT sum(total) FROM orders WHERE customer_id = 4711;
```

Output:

```text
                                 QUERY PLAN
-----------------------------------------------------------------------------
 Aggregate (actual rows=1 loops=1)
   ->  Index Only Scan using orders_cover on orders (actual rows=10 loops=1)
         Index Cond: (customer_id = 4711)
         Heap Fetches: 0
```

"Heap Fetches: 0" means the table was not touched.

### Partial index

Only 1% of the orders are open, and only those are looked for all the time. So index just those:

```sql
CREATE INDEX orders_open ON orders (day) WHERE status = 'open';
CREATE INDEX orders_day ON orders (day);
SELECT relname AS index, pg_size_pretty(pg_relation_size(oid)) AS size FROM pg_class WHERE relname IN ('orders_open', 'orders_day', 'orders_customer') ORDER BY 1;
```

Output:

```text
      index      |  size
-----------------+---------
 orders_customer | 4640 kB
 orders_day      | 3600 kB
 orders_open     | 80 kB
```

---

## What an index costs

```sql
CREATE TABLE plain (a int, b int, c int); CREATE TABLE busy (a int, b int, c int);
CREATE INDEX ON busy (a); CREATE INDEX ON busy (b); CREATE INDEX ON busy (c); CREATE INDEX ON busy (a, b); CREATE INDEX ON busy (b, c);
CREATE TABLE result (what text, ms numeric);
DO $$ DECLARE t timestamptz; BEGIN
  t := clock_timestamp(); INSERT INTO plain SELECT (g::bigint * 7919) % 100000, (g::bigint * 104729) % 100000, g FROM generate_series(1, 200000) g; INSERT INTO result VALUES ('no index', 1000 * extract(epoch FROM clock_timestamp() - t));
  t := clock_timestamp(); INSERT INTO busy  SELECT (g::bigint * 7919) % 100000, (g::bigint * 104729) % 100000, g FROM generate_series(1, 200000) g; INSERT INTO result VALUES ('five indexes', 1000 * extract(epoch FROM clock_timestamp() - t)); END $$;
SELECT what, round(ms) AS "ms for 200,000 inserts" FROM result;
```

Output:

```text
     what     | ms for 200,000 inserts
--------------+------------------------
 no index     |                    117
 five indexes |                   1482
```

Each index is one more structure to update on each <code>INSERT</code>, and on many <code>UPDATE</code>s. It also takes space and memory. So: as few as possible, as many as necessary.

---

## Which kinds exist

| Kind | Good for |
| --- | --- |
| <b>B-tree</b> | The default: <code>=</code>, <code>&lt;</code>, <code>&gt;</code>, ranges, sorting, beginnings of texts |
| <b>Hash</b> | Only <code>=</code> |
| <b>GIN</b> | Many values in one field: words of a text, arrays, JSON |
| <b>GiST, SP-GiST</b> | Shapes, places, "nearest to me" |
| <b>BRIN</b> | Gigantic tables whose rows arrive in order, such as logs. Tiny |
| <b>Bitmap</b> | Few different values, in data warehouses. Oracle has it as an index type |

### Clustered or not?

In a <b>clustered</b> index the rows themselves lie in the order of the index. There can be only one, because rows can only lie in one order. In MySQL (InnoDB) and usually in SQL Server the primary key is clustered. In PostgreSQL and Oracle a normal table is a heap, a pile without order, and all indexes stand beside it.

### Dense or sparse?

A <b>dense</b> index has an entry for each row. A <b>sparse</b> one has an entry per block, which only works if the rows are sorted: you find the right block and then look inside. Large column stores work this way. Put an index on top of the index, and another on top of that, and you have a <b>multi-level index</b>, which is what a B-tree is.

### Hash organisation

The place of a row can also be <b>calculated</b> from its key. With a fixed number of buckets (<b>static hashing</b>) they overflow when the data grows, and then extra buckets are chained on. <b>Dynamic</b> (extendible) hashing splits only the bucket that is full. How that works in memory: [Hash Tables and Hash Functions](/wiki/computer-science/hash-tables-and-hash-functions).

---

## A method for slow queries

1. Find the query that costs the most in total: time × how often it runs.
2. <code>EXPLAIN (ANALYZE, BUFFERS)</code>. Look for large Seq Scans and for estimates that are far off.
3. Is the condition written so that an index could help?
4. Add <b>one</b> index and measure again.
5. Remove indexes that nobody uses. PostgreSQL counts the uses in <code>pg_stat_user_indexes</code>.

On a live system write <code>CREATE INDEX CONCURRENTLY</code>, otherwise writing to the table is blocked while the index is being built.

---

## Common mistakes

- <b>An index on every column.</b> Three single indexes are not the same as one on three columns.
- <b>The wrong order of columns.</b>
- <b>A function on the column</b> in the condition.
- <b>No index on foreign keys.</b> Primary keys and unique constraints get one automatically, foreign keys in PostgreSQL do not.
- <b>Testing with a hundred rows.</b> With so few, a full scan is always right.

---

## Deep dive (interview Q&A)

<toggle>
How does an index make a query quicker?

It is sorted, so the database finds the place in a few steps and reads only the matching rows, not the whole table.
</toggle>

<toggle>
Why not index everything?

Each index makes writing slower, needs space and memory, and gives the optimiser more to consider.
</toggle>

<toggle>
You have an index on (a, b). Which queries can use it well?

Those with a, or with a and b, and sorting by a, b. Not those with b alone.
</toggle>

<toggle>
What is a covering index?

One that contains all the columns a query needs, so the table itself is not read.
</toggle>

<toggle>
Clustered and non-clustered: what is the difference?

A clustered index determines the order of the rows themselves, so there is at most one. A non-clustered index is a separate structure with pointers to the rows.
</toggle>

<toggle>
The index exists, but the database reads the whole table. Why?

Too many rows match, there is a function on the column, the types do not fit, the leading column is missing, the statistics are old, or the table is small.
</toggle>

---

## Interview cheatsheet

- Reading quicker, writing slower.
- Phone book rule: leading columns first. Equality before range.
- Leave the column bare in WHERE.
- Covering: no visit to the table. Partial: only the rows that matter.
- EXPLAIN ANALYZE before and after.

## Where this leads

- [Data Structures Behind Databases](/wiki/system-design/data-structures-behind-databases): what is inside, B-tree against LSM tree
- [Database Optimization Techniques](/wiki/system-design/database-optimization-techniques): indexes as one tool among several
- [Geospatial Search Introduction](/wiki/system-design/geospatial-search-introduction) and [Inverted Index Fundamentals](/wiki/system-design/inverted-index-fundamentals): indexes for places and for words

Sources: [PostgreSQL index types](https://www.postgresql.org/docs/current/indexes-types.html), [index-only scans](https://www.postgresql.org/docs/current/indexes-index-only-scans.html), [multicolumn indexes](https://www.postgresql.org/docs/current/indexes-multicolumn.html). All statements were run in PostgreSQL 16.
