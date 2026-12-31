---
title: "CTEs and Recursive Queries"
slug: "ctes-and-recursive-queries"
section: "Databases & SQL"
group: "SQL"
order: 4016
icon: "🌀"
cover: "https://images.unsplash.com/photo-1617718951872-a6bcf8cc17f3"
coverPosition: "50%"
---

<callout icon="🌀" color="green_bg">
<b>A CTE gives a step of your query a name. The recursive form can go up or down a chain of any length: all bosses, all subfolders.</b>

- <code>WITH name AS (...)</code>: read from top to bottom, not from the inside out
- <b>Recursive:</b> a start, a step, repeated until nothing new comes
- <b>Always think of circles.</b> Otherwise the query never ends
</callout>


<table-of-contents />

---

## In plain words

A recipe: "Mix the sauce made of onions chopped finely and fried in butter with the noodles cooked in salted water." You have to read it three times.

Better:

1. <b>Onions:</b> chop, fry in butter.
2. <b>Noodles:</b> cook in salted water.
3. Mix onions and noodles.

It is the same dish. But each step has a name and you can check it individually. That is a <b>CTE</b> (common table expression).

And <b>recursive</b>? Imagine you want to know everybody who works under a boss. You ask her: "Who reports to you?" Then you ask each of those: "And to you?" And so on, until somebody says "nobody". You do not need to know beforehand how many levels there are.

Where the comparison stops: in a company nobody is the boss of their own boss. In data that does happen, and then you ask round in a circle for ever.

---

## Simple CTEs

```sql
CREATE TABLE staff (id int PRIMARY KEY, name text, team text, salary int);
INSERT INTO staff VALUES (1,'Asha','Data',90),(2,'Ben','Data',60),(3,'Chen','Web',70),(4,'Dev','Web',80),(5,'Eva','Web',50);

WITH per_team AS (
  SELECT team, avg(salary) AS average FROM staff GROUP BY team
), compared AS (
  SELECT s.name, s.team, s.salary, s.salary - t.average AS difference FROM staff s JOIN per_team t USING (team)
)
SELECT name, team, salary, round(difference) AS difference FROM compared WHERE difference > 0 ORDER BY name;
```

Output:

```text
 name | team | salary | difference
------+------+--------+------------
 Asha | Data |     90 |         15
 Chen | Web  |     70 |          3
 Dev  | Web  |     80 |         13
```

- Several with a comma, `WITH` only once.
- Each may use the ones before it.
- They exist only for this one query. Afterwards they are gone.

| | CTE | Subquery | View | Temporary table |
|---|---|---|---|---|
| Has a name | Yes | Only in `FROM` | Yes | Yes |
| Lives | One query | One query | Permanently | Until you log out |
| Usable several times | In this query | No | Everywhere | In this session |
| Own index | No | No | No | <b>Yes</b> |

### Changing data within it

In PostgreSQL a CTE may also change something and pass on the result. That way you move rows in one go:

```sql
CREATE TABLE orders (id int, day date); CREATE TABLE archive (LIKE orders);
INSERT INTO orders VALUES (1,'2024-05-01'),(2,'2025-12-01'),(3,'2026-02-01');
WITH moved AS (DELETE FROM orders WHERE day < '2026-01-01' RETURNING *) INSERT INTO archive SELECT * FROM moved;
SELECT (SELECT count(*) FROM orders) AS orders, (SELECT count(*) FROM archive) AS archive;
```

Output:

```text
 orders | archive
--------+---------
      1 |       2
```

---

## Is a CTE slow?

It used to be that PostgreSQL always calculated a CTE completely and stored it (up to version 11). Since version 12 it is different:

- Used <b>once</b>: put into the main query, as if you had written a subquery.
- Used <b>several times</b>, or recursive: calculated once and stored.

You can force both: `AS MATERIALIZED` and `AS NOT MATERIALIZED`. It makes a visible difference:

```sql
CREATE TABLE big AS SELECT i AS id, md5(i::text) AS t FROM generate_series(1, 100000) i;
CREATE UNIQUE INDEX ON big (id); ANALYZE big;
EXPLAIN (COSTS OFF) WITH b AS (SELECT * FROM big) SELECT * FROM b WHERE id = 7;
EXPLAIN (COSTS OFF) WITH b AS MATERIALIZED (SELECT * FROM big) SELECT * FROM b WHERE id = 7;
```

Output:

```text
             QUERY PLAN
------------------------------------
 Index Scan using big_id_idx on big
   Index Cond: (id = 7)

       QUERY PLAN
-------------------------
 CTE Scan on b
   Filter: (id = 7)
   CTE b
     ->  Seq Scan on big
```

Above, the index finds the one row. Below, the whole table is read first.

---

## Recursive queries

![One level per round](cs-recursive-steps.svg)

Three parts:

1. <b>Start</b> (anchor): the first rows.
2. `UNION ALL`
3. <b>Step:</b> refers to itself and finds the next level from the <b>last</b> one.

It stops as soon as a round finds nothing new.

```sql
CREATE TABLE staff (id int PRIMARY KEY, name text, boss int);
INSERT INTO staff VALUES (1,'Priya',NULL),(2,'Asha',1),(3,'Ben',1),(4,'Chen',2),(5,'Dev',2),(6,'Eva',3),(7,'Finn',4);

WITH RECURSIVE under AS (
  SELECT id, name, 1 AS level, name AS path FROM staff WHERE boss IS NULL                       -- start
  UNION ALL
  SELECT s.id, s.name, u.level + 1, u.path || ' > ' || s.name FROM staff s JOIN under u ON s.boss = u.id   -- step
)
SELECT level, repeat('    ', level - 1) || name AS tree, path FROM under ORDER BY path;
```

Output:

```text
 level |       tree       |            path
-------+------------------+----------------------------
     1 | Priya            | Priya
     2 |     Asha         | Priya > Asha
     3 |         Chen     | Priya > Asha > Chen
     4 |             Finn | Priya > Asha > Chen > Finn
     3 |         Dev      | Priya > Asha > Dev
     2 |     Ben          | Priya > Ben
     3 |         Eva      | Priya > Ben > Eva
```

And upwards, from Finn to the top. You only turn the condition round:

```sql
WITH RECURSIVE up AS (
  SELECT id, name, boss, 0 AS steps FROM staff WHERE name = 'Finn'
  UNION ALL
  SELECT s.id, s.name, s.boss, up.steps + 1 FROM staff s JOIN up ON s.id = up.boss
)
SELECT steps, name FROM up ORDER BY steps;
```

Output:

```text
 steps | name
-------+-------
     0 | Finn
     1 | Chen
     2 | Asha
     3 | Priya
```

A normal join finds only a <b>fixed</b> number of levels. For "any number" you need recursion. That is exactly what plain relational algebra cannot do: [Relational Algebra and Calculus](/wiki/computer-science/relational-algebra-and-calculus).

### Without any table: generating rows

```sql
WITH RECURSIVE n AS (SELECT 1 AS i UNION ALL SELECT i + 1 FROM n WHERE i < 5) SELECT string_agg(i::text, ', ') AS numbers FROM n;
WITH RECURSIVE f AS (SELECT 0 AS a, 1 AS b UNION ALL SELECT b, a + b FROM f WHERE b < 60) SELECT string_agg(a::text, ', ') AS fibonacci FROM f;
```

Output:

```text
    numbers
---------------
 1, 2, 3, 4, 5

              fibonacci
-------------------------------------
 0, 1, 1, 2, 3, 5, 8, 13, 21, 34, 55
```

In PostgreSQL there is `generate_series` for the first. But the trick works everywhere, for example for a calendar with no missing days.

---

## Circles

Routes between towns: Pune → Mumbai → Goa → Pune. The naive query goes round for ever. Three brakes:

```sql
CREATE TABLE route (a text, b text);
INSERT INTO route VALUES ('Pune','Mumbai'),('Mumbai','Goa'),('Goa','Pune'),('Mumbai','Surat');

-- 1. UNION instead of UNION ALL: rows already seen do not count again
WITH RECURSIVE reach AS (SELECT 'Pune' AS town UNION SELECT r.b FROM route r JOIN reach ON r.a = reach.town)
SELECT string_agg(town, ', ' ORDER BY town) AS reachable FROM reach;

-- 2. Carry the path along and look into it
WITH RECURSIVE way AS (
  SELECT 'Pune' AS town, ARRAY['Pune'] AS path
  UNION ALL
  SELECT r.b, way.path || r.b FROM route r JOIN way ON r.a = way.town WHERE r.b <> ALL (way.path)
) SELECT town, array_to_string(path, ' > ') AS path FROM way ORDER BY cardinality(path), town;

-- 3. The built-in brake (PostgreSQL 14 and later)
WITH RECURSIVE way AS (SELECT 'Pune' AS town UNION ALL SELECT r.b FROM route r JOIN way ON r.a = way.town) CYCLE town SET circle USING seen
SELECT town, circle FROM way ORDER BY cardinality(seen), town;
```

Output:

```text
        reachable
--------------------------
 Goa, Mumbai, Pune, Surat

  town  |         path
--------+-----------------------
 Pune   | Pune
 Mumbai | Pune > Mumbai
 Goa    | Pune > Mumbai > Goa
 Surat  | Pune > Mumbai > Surat

  town  | circle
--------+--------
 Pune   | f
 Mumbai | f
 Goa    | f
 Surat  | f
 Pune   | t
```

Number 1 only helps if the row is <b>completely</b> the same. As soon as you carry along a counter ("level"), every row is new and it runs for ever after all. Then take number 2 or 3.

As a safety net, always set a limit as well: `WHERE level < 50`.

This is a breadth-first search, by the way: [Graphs: BFS and DFS](/wiki/computer-science/graphs-bfs-and-dfs).

---

## Differences between products

| | Recursive with |
|---|---|
| PostgreSQL, MySQL 8, MariaDB, SQLite | `WITH RECURSIVE` |
| <b>SQL Server</b> | Only `WITH`, <b>without</b> the word `RECURSIVE`. Stops after 100 rounds with an error, unless you set `OPTION (MAXRECURSION n)` |
| Oracle | `WITH` without the word, or the old `CONNECT BY` |

---

## Common mistakes

- <b>No brake for circles.</b>
- <b>Writing twenty CTEs in one query.</b> From about seven onwards, nobody understands it any more. Then make views or tables of intermediate results.
- <b>Joining back to the whole result.</b> The step sees only the rows of the <b>last</b> round.
- <b>Searching deep trees with millions of nodes like this on every page view.</b> Then store the path in the row as well, or use a graph database.

---

## Deep dive (interview Q&A)

<toggle>
What is a CTE?

A named intermediate result that is defined with WITH and only applies to one query.
</toggle>

<toggle>
What parts does a recursive CTE consist of?

A non-recursive start and a recursive step, joined by UNION or UNION ALL. It is repeated until a round gives no new rows.
</toggle>

<toggle>
How do you prevent endless loops?

With UNION instead of UNION ALL, by carrying the path along and checking it, with the CYCLE clause, or with a maximum depth.
</toggle>

<toggle>
Is a CTE calculated only once?

In PostgreSQL from version 12 on: if it is used more than once or is recursive, yes. If used once, it is merged into the main query.
</toggle>

<toggle>
When a temporary table instead?

If you need the result in several queries, or an index on it.
</toggle>

---

## Interview cheatsheet

- WITH a AS (...), b AS (...) SELECT ...
- Start, UNION ALL, step.
- UNION, path, CYCLE, or limit.
- Once: merged. Several times: stored.
- SQL Server: without the word RECURSIVE.

## Where this leads

- [Graphs: BFS and DFS](/wiki/computer-science/graphs-bfs-and-dfs): the algorithm behind it
- [Views and Materialised Views](/wiki/computer-science/views-and-materialised-views): permanent names for queries
- [Data Lineage](/wiki/system-design/data-lineage): "what depends on this table?" is exactly such a query
- [Design a Comment System](/wiki/system-design/design-a-comment-system): replies to replies to replies

Sources: [PostgreSQL on WITH queries](https://www.postgresql.org/docs/current/queries-with.html). The examples were run in PostgreSQL 16. The remarks on other products were not.
