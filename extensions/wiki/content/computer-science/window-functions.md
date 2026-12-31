---
title: "Window Functions"
slug: "window-functions"
section: "Databases & SQL"
group: "SQL"
order: 4014
icon: "🪟"
cover: "https://images.unsplash.com/photo-1573399054516-90665ecc44be"
coverPosition: "50%"
---

<callout icon="🪟" color="green_bg">
<b>GROUP BY turns many rows into one. A window function keeps every row and writes next to it what it knows about its neighbours.</b>

- <code>PARTITION BY</code>: who are my neighbours? <code>ORDER BY</code>: in what order do they stand?
- <b>Typical questions:</b> the three best per group, running total, difference from yesterday
- They run <b>after</b> <code>WHERE</code> and <code>GROUP BY</code>. So you need an outer query for filtering
</callout>


<table-of-contents />

---

## In plain words

After a race, all the runners stand in the hall.

- `GROUP BY` sends everyone home and puts up a notice: "Women's average: 52 minutes." You no longer see a single runner.
- A window function leaves everyone standing and hangs a sign around each neck: "3rd place, 40 seconds behind the one in front, 2 minutes faster than your group's average."

To write the sign, you look out of a <b>window</b> from each runner at a certain part of the others: only the same group, or only those who finished before them.

Where the comparison stops: in a hall you see everybody at once. The database has to sort for it, and with a hundred million rows that is noticeable.

---

## The structure

<b>function() OVER (PARTITION BY group ORDER BY order frame)</b>

![One row looks at its neighbours](cs-window-anatomy.svg)

- <b>PARTITION BY:</b> begins anew for each group. Leave it out: everything is one group
- <b>ORDER BY:</b> the order within the group
- <b>Frame:</b> which part of it counts, for example "the last three rows"

```sql
CREATE TABLE run (name text, class text, minutes int);
INSERT INTO run VALUES ('Asha','A',48),('Ben','A',52),('Chen','A',52),('Dev','A',60),('Eva','B',45),('Finn','B',55);

SELECT class, avg(minutes)::int AS average FROM run GROUP BY class ORDER BY class;

SELECT name, class, minutes,
       avg(minutes) OVER (PARTITION BY class)::int           AS average,
       minutes - avg(minutes) OVER (PARTITION BY class)::int AS difference
FROM run ORDER BY class, minutes, name;
```

Output:

```text
 class | average
-------+---------
 A     |      53
 B     |      50

 name | class | minutes | average | difference
------+-------+---------+---------+------------
 Asha | A     |      48 |      53 |         -5
 Ben  | A     |      52 |      53 |         -1
 Chen | A     |      52 |      53 |         -1
 Dev  | A     |      60 |      53 |          7
 Eva  | B     |      45 |      50 |         -5
 Finn | B     |      55 |      50 |          5
```

Above, two rows. Below, all six, each with the average of its class.

---

## Numbering and ranking

```sql
SELECT name, minutes,
       row_number() OVER w, rank() OVER w, dense_rank() OVER w, ntile(2) OVER w AS half
FROM run WHERE class = 'A' WINDOW w AS (ORDER BY minutes) ORDER BY minutes, name;
```

Output:

```text
 name | minutes | row_number | rank | dense_rank | half
------+---------+------------+------+------------+------
 Asha |      48 |          1 |    1 |          1 |    1
 Ben  |      52 |          2 |    2 |          2 |    1
 Chen |      52 |          3 |    2 |          2 |    2
 Dev  |      60 |          4 |    4 |          3 |    2
```

| Function | With equal values | Use |
|---|---|---|
| `row_number` | Counts on anyway: 1, 2, 3, 4 | Exactly N, removing duplicates |
| `rank` | Same place, then a <b>gap</b>: 1, 2, 2, 4 | As in sport |
| `dense_rank` | Same place, no gap: 1, 2, 2, 3 | "The third-highest price" |
| `ntile(n)` | Divides into n groups of equal size | Quarters, tenths |
| `percent_rank`, `cume_dist` | Position from 0 to 1 | Percentiles |

With `row_number` and equal values it is <b>chance</b> who comes first. Add a column that decides (`ORDER BY minutes, id`), otherwise the result changes from run to run.

### First, second, last

`first_value`, `nth_value` and `last_value` fetch a value from a certain place of the window. Useful for "how far behind the winner?":

```sql
CREATE TABLE score (name TEXT, team TEXT, points INT);
INSERT INTO score VALUES ('Ana', 'red', 90), ('Ben', 'red', 70), ('Cleo', 'red', 50), ('Dev', 'blue', 80), ('Eli', 'blue', 60);
SELECT name, team, points, first_value(name) OVER w AS best, nth_value(name, 2) OVER w AS second, first_value(points) OVER w - points AS behind
FROM score WINDOW w AS (PARTITION BY team ORDER BY points DESC ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING) ORDER BY team, points DESC;
```

Output:

```text
 name | team | points | best | second | behind
------+------+--------+------+--------+--------
 Dev  | blue |     80 | Dev  | Eli    |      0
 Eli  | blue |     60 | Dev  | Eli    |     20
 Ana  | red  |     90 | Ana  | Ben    |      0
 Ben  | red  |     70 | Ana  | Ben    |     20
 Cleo | red  |     50 | Ana  | Ben    |     40
```

Why the long `ROWS BETWEEN ...`? Without it the window ends at the current row, and for the winner there would be no "second" yet. More on this further down.

### The three most frequent uses

<b>1. The best per group.</b> `WHERE` cannot see window functions, so an outer query is needed:

```sql
SELECT * FROM (
  SELECT name, class, minutes, row_number() OVER (PARTITION BY class ORDER BY minutes, name) AS place FROM run
) t WHERE place <= 2 ORDER BY class, place;
```

Output:

```text
 name | class | minutes | place
------+-------+---------+-------
 Asha | A     |      48 |     1
 Ben  | A     |      52 |     2
 Eva  | B     |      45 |     1
 Finn | B     |      55 |     2
```

<b>2. Removing duplicates</b>, keeping the newest:

```sql
CREATE TABLE contact (id int, email text, changed date);
INSERT INTO contact VALUES (1,'a@example.com','2026-01-01'),(2,'a@example.com','2026-03-01'),(3,'b@example.com','2026-02-01');
DELETE FROM contact WHERE id IN (SELECT id FROM (SELECT id, row_number() OVER (PARTITION BY email ORDER BY changed DESC) n FROM contact) t WHERE n > 1);
SELECT * FROM contact ORDER BY id;
```

Output:

```text
 id |     email     |  changed
----+---------------+------------
  2 | a@example.com | 2026-03-01
  3 | b@example.com | 2026-02-01
```

<b>3. Looking at the row before.</b> See the next section.

---

## The neighbour before and after

```sql
CREATE TABLE sales (day date, amount int);
INSERT INTO sales VALUES ('2026-01-01',100),('2026-01-02',120),('2026-01-03',90),('2026-01-04',150);
SELECT day, amount,
       lag(amount)  OVER (ORDER BY day) AS yesterday,
       amount - lag(amount) OVER (ORDER BY day) AS change,
       lead(amount) OVER (ORDER BY day) AS tomorrow
FROM sales ORDER BY day;
```

Output:

```text
    day     | amount | yesterday | change | tomorrow
------------+--------+-----------+--------+----------
 2026-01-01 |    100 |           |        |      120
 2026-01-02 |    120 |       100 |     20 |       90
 2026-01-03 |     90 |       120 |    -30 |      150
 2026-01-04 |    150 |        90 |     60 |
```

`lag` looks back, `lead` forward. `lag(amount, 7, 0)` = seven rows back, and 0 if there is nothing there. Watch out: seven <b>rows</b>, not seven days. If a day is missing, the comparison is wrong.

---

## Running totals and the frame

```sql
CREATE TABLE sales (day date, amount int);
INSERT INTO sales VALUES ('2026-01-01',100),('2026-01-02',120),('2026-01-03',90),('2026-01-04',150),('2026-01-05',80);
SELECT day, amount,
       sum(amount) OVER (ORDER BY day)                                                  AS running_total,
       round(avg(amount) OVER (ORDER BY day ROWS BETWEEN 2 PRECEDING AND CURRENT ROW))  AS average_of_3,
       round(100.0 * amount / sum(amount) OVER (), 1)                                   AS percent
FROM sales ORDER BY day;
```

Output:

```text
    day     | amount | running_total | average_of_3 | percent
------------+--------+---------------+--------------+---------
 2026-01-01 |    100 |           100 |          100 |    18.5
 2026-01-02 |    120 |           220 |          110 |    22.2
 2026-01-03 |     90 |           310 |          103 |    16.7
 2026-01-04 |    150 |           460 |          120 |    27.8
 2026-01-05 |     80 |           540 |          107 |    14.8
```

As soon as there is an `ORDER BY`, a function like `sum` only counts <b>from the beginning up to the current row</b>. That is a silent default, and it is the cause of two famous traps.

<b>Trap 1: `last_value`.</b> "The last value" is the current row itself, because the window ends there.

<b>Trap 2: equal values.</b> The default frame (`RANGE`) takes all rows with the <b>same</b> sort value together.

```sql
CREATE TABLE sales (day int, amount int);
INSERT INTO sales VALUES (1,100),(2,10),(2,20),(3,50);
SELECT day, amount,
       last_value(amount) OVER (ORDER BY day, amount) AS "last, wrong",
       last_value(amount) OVER (ORDER BY day, amount ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING) AS "last, right",
       sum(amount) OVER (ORDER BY day)                AS "total RANGE",
       sum(amount) OVER (ORDER BY day ROWS UNBOUNDED PRECEDING) AS "total ROWS"
FROM sales ORDER BY day, amount;
```

Output:

```text
 day | amount | last, wrong | last, right | total RANGE | total ROWS
-----+--------+-------------+-------------+-------------+------------
   1 |    100 |         100 |          50 |         100 |        100
   2 |     10 |          10 |          50 |         130 |        110
   2 |     20 |          20 |          50 |         130 |        130
   3 |     50 |          50 |          50 |         180 |        180
```

Look at day 2: with `RANGE` both rows show 130, with `ROWS` it goes up step by step. (Within day 2, however, chance decides who comes first with `ROWS`.)

| Frame | Means |
|---|---|
| `ROWS BETWEEN 6 PRECEDING AND CURRENT ROW` | These and the six rows before |
| `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` | From the beginning up to here |
| `RANGE BETWEEN INTERVAL '7 days' PRECEDING AND CURRENT ROW` | By time, not by number of rows |
| `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING` | The whole group |

---

## Worked example: days in a row

A favourite in interviews: "Who was active on the most days in a row?" (<i>gaps and islands</i>)

The trick: subtract the running number from the date. As long as the days follow on from one another, the difference stays <b>the same</b>.

```sql
CREATE TABLE visit (name text, day date);
INSERT INTO visit VALUES ('Asha','2026-01-01'),('Asha','2026-01-02'),('Asha','2026-01-03'),('Asha','2026-01-07'),('Ben','2026-01-02'),('Ben','2026-01-04'),('Ben','2026-01-05');

SELECT name, day, day - (row_number() OVER (PARTITION BY name ORDER BY day))::int AS island FROM visit ORDER BY name, day;

SELECT name, min(day) AS start, count(*) AS days FROM (
  SELECT name, day, day - (row_number() OVER (PARTITION BY name ORDER BY day))::int AS island FROM visit
) t GROUP BY name, island HAVING count(*) > 1 ORDER BY days DESC;
```

Output:

```text
 name |    day     |   island
------+------------+------------
 Asha | 2026-01-01 | 2025-12-31
 Asha | 2026-01-02 | 2025-12-31
 Asha | 2026-01-03 | 2025-12-31
 Asha | 2026-01-07 | 2026-01-03
 Ben  | 2026-01-02 | 2026-01-01
 Ben  | 2026-01-04 | 2026-01-02
 Ben  | 2026-01-05 | 2026-01-02

 name |   start    | days
------+------------+------
 Asha | 2026-01-01 |    3
 Ben  | 2026-01-04 |    2
```

---

## Where in the sequence?

FROM → WHERE → GROUP BY → HAVING → <b>window</b> → SELECT → ORDER BY → LIMIT

From this follow two rules:

- In `WHERE` and `HAVING` you cannot use a window function. Some systems (Snowflake, BigQuery, Databricks, DuckDB) have `QUALIFY` for it.
- You <b>can</b> use a group result inside a window: `rank() OVER (ORDER BY sum(amount) DESC)`.

<b>Speed:</b> the database sorts by `PARTITION BY` + `ORDER BY`. An index on exactly these columns saves the sorting: [Indexes from the Query's Side](/wiki/computer-science/indexes-from-the-querys-side).

---

## A word with many meanings

`PARTITION BY` in a window has nothing to do with <b>partitioning</b> a table. The latter divides the table into pieces on the disk: [Database Partitioning](/wiki/system-design/database-partitioning). And a <b>segment</b> is yet another thing: in Oracle, for example, the storage space of a table or an index.

---

## Common mistakes

- <b>Forgetting `ORDER BY` in `row_number()`.</b> Then the numbering is random.
- <b>`last_value` without a frame.</b>
- <b>`lag(…, 7)` for "one week ago"</b> although days are missing.
- <b>Window functions in `WHERE`.</b>
- <b>`DISTINCT` together with a window</b> where a `GROUP BY` would do.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between GROUP BY and a window function?

GROUP BY reduces each group to one row. A window function keeps all rows and calculates an additional value for each.
</toggle>

<toggle>
What is the difference between ROW_NUMBER, RANK and DENSE_RANK?

With equal values: ROW_NUMBER counts on, RANK gives the same place and leaves gaps, DENSE_RANK gives the same place without gaps.
</toggle>

<toggle>
How do you find the top N per group?

Number with ROW_NUMBER() OVER (PARTITION BY group ORDER BY value DESC) in an inner query and filter outside on the number.
</toggle>

<toggle>
Why does LAST_VALUE usually give the current row?

Because the default frame ends at the current row (or its peers). You need UNBOUNDED FOLLOWING.
</toggle>

<toggle>
What is the difference between ROWS and RANGE?

ROWS counts physical rows. RANGE takes all rows with the same or nearby sort value together.
</toggle>

---

## Interview cheatsheet

- OVER (PARTITION BY ... ORDER BY ... frame).
- 1234 / 1224 / 1223.
- lag back, lead forward.
- ORDER BY → running total by default.
- Date − row number = island.

## Where this leads

- [CTEs and Recursive Queries](/wiki/computer-science/ctes-and-recursive-queries): making the inner query readable
- [Backfills in Practice](/wiki/system-design/backfills-in-practice): duplicates and late data in practice
- [Stream Processing](/wiki/system-design/stream-processing): windows over data that never end

Sources: [PostgreSQL on window functions](https://www.postgresql.org/docs/current/functions-window.html). The examples were run in PostgreSQL 16.
