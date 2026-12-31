---
title: "Views and Materialised Views"
slug: "views-and-materialised-views"
section: "Databases & SQL"
group: "SQL"
order: 4017
icon: "👓"
cover: "https://images.unsplash.com/photo-1762329854982-9bb811c3be64"
coverPosition: "50%"
---

<callout icon="👓" color="purple_bg">
<b>A view is a stored question with a name. A materialised view is a stored answer.</b>

- <b>View:</b> always up to date, costs the full work every time
- <b>Materialised view:</b> quick, but as old as the last refresh
- Views hide complicated things, protect columns, and let you rebuild tables without anyone noticing
</callout>


<table-of-contents />

---

## In plain words

You ask every morning: "What is the weather like in Pune, Delhi and Goa, only temperature, in one line each?"

- A <b>view</b> is an abbreviation for that. You say "weather" and your assistant looks out of all three windows <b>each time</b>. The answer is always right, but it takes a moment.
- A <b>materialised view</b> is a note on the fridge. The assistant wrote it at 6 o'clock. You read it in a second. But whether it has started raining since then, the note does not know.

Where the comparison stops: with the ordinary view nothing at all is stored except the text of the question. Not even a copy of the last answer.

---

## Creating and using a view

```sql
CREATE TABLE staff (id int PRIMARY KEY, name text, team text, salary int, left_on date);
INSERT INTO staff VALUES (1,'Asha','Data',90,NULL),(2,'Ben','Data',60,'2025-06-30'),(3,'Chen','Web',70,NULL);

CREATE VIEW colleague AS SELECT id, name, team FROM staff WHERE left_on IS NULL;       -- no salary, nobody who has left
SELECT * FROM colleague ORDER BY id;

INSERT INTO staff VALUES (4,'Dev','Web',80,NULL);
SELECT count(*) AS "now" FROM colleague;                                               -- up to date at once
```

Output:

```text
 id | name | team
----+------+------
  1 | Asha | Data
  3 | Chen | Web

 now
-----
   3
```

What are they good for?

| Purpose | Example |
|---|---|
| <b>Simplify</b> | A join over five tables gets one name |
| <b>Protect</b> | The team sees `colleague`, not the salaries |
| <b>One definition</b> | What is an "active customer"? In one place, not in thirty reports |
| <b>Decouple</b> | Rebuild tables, the view keeps its old form: [Data Models, Schemas and Data Independence](/wiki/computer-science/data-models-schemas-and-data-independence) |

### What happens behind the scenes?

The database puts the text of the view into your query and only then optimises. So a view is neither quicker nor slower than the query written out:

```sql
CREATE TABLE orders (id int PRIMARY KEY, customer_id int, total int);
INSERT INTO orders SELECT i, i % 1000, i % 90 FROM generate_series(1, 50000) i; ANALYZE orders;
CREATE VIEW large_order AS SELECT id, customer_id, total FROM orders WHERE total > 50;
EXPLAIN (COSTS OFF) SELECT total FROM large_order WHERE id = 77;
```

Output:

```text
               QUERY PLAN
----------------------------------------
 Index Scan using orders_pkey on orders
   Index Cond: (id = 77)
   Filter: (total > 50)
```

In the plan the view no longer appears at all. Only the table and both conditions.

---

## Kinds of views

- <b>Simple view:</b> one table, no grouping
- <b>Join view:</b> several tables
- <b>Inline view:</b> an old Oracle word for a subquery in `FROM`: [Subqueries](/wiki/computer-science/subqueries)
- <b>Materialised view:</b> see below
- <b>Recursive view:</b> with a recursive CTE inside: [CTEs and Recursive Queries](/wiki/computer-science/ctes-and-recursive-queries)

---

## Writing through a view

With a simple view that works, because it is clear which row is meant. But there is a surprise:

```sql
CREATE TABLE staff (id int PRIMARY KEY, name text, team text);
INSERT INTO staff VALUES (1,'Asha','Data'),(2,'Ben','Web');
CREATE VIEW data_team AS SELECT * FROM staff WHERE team = 'Data';
UPDATE data_team SET team = 'Web' WHERE id = 1;              -- allowed, and the row vanishes from the view
SELECT count(*) AS "still in data_team" FROM data_team;

UPDATE staff SET team = 'Data' WHERE id = 1;
CREATE OR REPLACE VIEW data_team AS SELECT * FROM staff WHERE team = 'Data' WITH CHECK OPTION;
UPDATE data_team SET team = 'Web' WHERE id = 1;              -- now refused
CREATE VIEW per_team AS SELECT team, count(*) AS people FROM staff GROUP BY team;
DELETE FROM per_team WHERE team = 'Web';                     -- which row should that be?
```

Output:

```text
 still in data_team
--------------------
                  0

ERROR:  new row violates check option for view "data_team"
ERROR:  cannot delete from view "per_team"
```

`WITH CHECK OPTION`: nobody may create or change a row through the view that they would then no longer see.

Not directly writable are views with `GROUP BY`, `DISTINCT`, `UNION`, `LIMIT`, and in PostgreSQL also those with a join. For these you can write an `INSTEAD OF` trigger: [Triggers and Stored Procedures](/wiki/computer-science/triggers-and-stored-procedures).

---

## Views as protection

```sql
CREATE TABLE staff (id int PRIMARY KEY, name text, salary int); INSERT INTO staff VALUES (1,'Asha',90);
CREATE VIEW public_staff AS SELECT id, name FROM staff;
DROP ROLE IF EXISTS intern; CREATE ROLE intern; GRANT USAGE ON SCHEMA public TO intern; GRANT SELECT ON public_staff TO intern;
SET ROLE intern;
SELECT * FROM public_staff;
SELECT * FROM staff;
RESET ROLE; REVOKE ALL ON SCHEMA public FROM intern; REVOKE ALL ON public_staff FROM intern; DROP ROLE intern;
```

Output:

```text
NOTICE:  role "intern" does not exist, skipping
 id | name
----+------
  1 | Asha

ERROR:  permission denied for table staff
```

The intern may use the view but not the table. The view works with the rights of its <b>owner</b>. That is handy, and sometimes dangerous: rules for single rows (row-level security) on the table may then not apply. Since PostgreSQL 15 you can turn this round with `security_invoker = true`.

---

## Materialised views

![Left the question is stored, right the answer](cs-view-vs-mat.svg)

```sql
CREATE TABLE sales (day date, shop int, amount int);
INSERT INTO sales SELECT '2026-01-01'::date + i % 90, i % 50, i % 300 FROM generate_series(1, 300000) i;
CREATE MATERIALIZED VIEW per_shop AS SELECT shop, sum(amount) AS total, count(*) AS n FROM sales GROUP BY shop;
CREATE UNIQUE INDEX ON per_shop (shop);

SELECT total FROM per_shop WHERE shop = 7;
INSERT INTO sales VALUES ('2026-03-31', 7, 1000000);
SELECT total AS "still the old one" FROM per_shop WHERE shop = 7;
REFRESH MATERIALIZED VIEW CONCURRENTLY per_shop;
SELECT total AS "after refreshing" FROM per_shop WHERE shop = 7;
```

Output:

```text
 total
--------
 792000

 still the old one
-------------------
            792000

 after refreshing
------------------
          1792000
```

How much does it save?

```bash
P="psql -X -h /tmp -U postgres -d scratch -q -At"
$P -c "DROP SCHEMA IF EXISTS demo CASCADE; CREATE SCHEMA demo;" 2> /dev/null
$P -c "CREATE TABLE demo.sales AS SELECT i % 50 AS shop, i % 300 AS amount FROM generate_series(1, 2000000) i"
$P -c "CREATE MATERIALIZED VIEW demo.per_shop AS SELECT shop, sum(amount) AS total FROM demo.sales GROUP BY shop"
time_of() { $P -c "EXPLAIN (ANALYZE, TIMING OFF, SUMMARY ON) $1" | grep "Execution Time" | awk '{print $3}'; }
A=$(time_of "SELECT shop, sum(amount) FROM demo.sales GROUP BY shop"); B=$(time_of "SELECT * FROM demo.per_shop")
echo "$A $B" | awk '{print ($1 > 100*$2) ? "the stored answer is more than 100 times faster" : "factor " int($1/$2)}'
$P -c "DROP SCHEMA demo CASCADE" 2> /dev/null
```

Output:

```text
the stored answer is more than 100 times faster
```

### Refreshing

| Way | Meaning |
|---|---|
| `REFRESH MATERIALIZED VIEW` | Calculates everything anew and <b>blocks readers</b> meanwhile |
| `... CONCURRENTLY` | Readers carry on with the old one. Needs a unique index, takes longer |
| Regularly (cron, Airflow) | Every hour, every night |
| Only the changes (<b>incremental</b>) | PostgreSQL cannot do this by itself. Oracle, Snowflake, BigQuery and streaming databases can, with restrictions |

The question is always the same: <b>how old may the answer be?</b> If "an hour" is fine, take a materialised view. In systems with several services this turns into a pattern of its own: [Read-Write Separation & CQRS](/wiki/system-design/read-write-separation-cqrs), [Pre-Computing Pattern](/wiki/system-design/pre-computing-pattern).

---

## Common mistakes

- <b>`SELECT *` in a view.</b> The columns are fixed when it is created. A new column in the table does <b>not</b> appear.
- <b>Views on views on views.</b> After four levels nobody knows any more what happens. The same join is done three times.
- <b>Thinking a view makes things faster.</b> Only the materialised one does.
- <b>Forgetting to refresh</b>, or never telling the readers how old the numbers are.
- <b>Dropping a table that views depend on.</b> `DROP ... CASCADE` takes the views along with it, without asking.

```sql
CREATE TABLE t (a int); INSERT INTO t VALUES (1);
CREATE VIEW v AS SELECT * FROM t;
ALTER TABLE t ADD COLUMN b int DEFAULT 5;
SELECT * FROM t; SELECT * FROM v;
DROP TABLE t;
```

Output:

```text
 a | b
---+---
 1 | 5

 a
---
 1

ERROR:  cannot drop table t because other objects depend on it
```

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between a view and a materialised view?

A view stores only the query and is executed anew every time. A materialised view stores the result and must be refreshed.
</toggle>

<toggle>
When can a view be updated?

If each of its rows can be traced clearly to one row in one table: no grouping, no DISTINCT, no set operations, in PostgreSQL no join.
</toggle>

<toggle>
What does WITH CHECK OPTION do?

It prevents inserting or changing rows through the view that do not meet the view's condition.
</toggle>

<toggle>
Does a view improve performance?

A normal one does not, it is merged into the query. A materialised one does.
</toggle>

<toggle>
What does REFRESH CONCURRENTLY need?

At least one unique index on plain columns covering all rows, and the view must already be filled.
</toggle>

---

## Interview cheatsheet

- View = question, materialised = answer.
- Up to date and slow, or fast and old.
- CHECK OPTION: no row may vanish.
- Owner's rights by default.
- CONCURRENTLY + unique index.

## Where this leads

- [Triggers and Stored Procedures](/wiki/computer-science/triggers-and-stored-procedures): writing through complicated views
- [Read-Write Separation & CQRS](/wiki/system-design/read-write-separation-cqrs): separate tables for reading and writing
- [Pre-Computing Pattern](/wiki/system-design/pre-computing-pattern): calculating beforehand in large systems

Sources: [PostgreSQL on materialised views](https://www.postgresql.org/docs/current/rules-materializedviews.html). The examples were run in PostgreSQL 16.
