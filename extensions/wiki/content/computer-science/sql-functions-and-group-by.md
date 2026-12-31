---
title: "SQL Functions and GROUP BY"
slug: "sql-functions-and-group-by"
section: "Databases & SQL"
group: "SQL"
order: 4013
icon: "🧮"
cover: "https://images.unsplash.com/photo-1542395118-9d95347995bc"
coverPosition: "50%"
---

<callout icon="🧮" color="orange_bg">
<b>Some functions work on one value and give one back. Others take many rows and give one number. GROUP BY decides which rows are taken together.</b>

- <b>Scalar</b> functions: <code>upper(name)</code>, one in, one out
- <b>Aggregate</b> functions: <code>sum(total)</code>, many in, one out
- After <code>GROUP BY city</code> there is exactly one row per city. Everything else in the row must be a summary
</callout>


<table-of-contents />

---

## In plain words

You have a shoebox full of till receipts and want to know how much you spent per shop.

You sort the receipts into piles, one per shop. That is <b>GROUP BY</b>. Then you add up each pile and write one line for it. That is an <b>aggregate</b>.

Now someone asks: "And what is the date in the line for the bakery?" The question makes no sense, because the pile has twenty receipts with twenty dates. You can give the first date, the last, or how many there are. That is the whole mystery behind the most common SQL error message.

"Only shops where I spent more than 1,000" is asked <b>after</b> adding up. That is <b>HAVING</b>.

Where the comparison stops: receipts are in the box in some order. Rows are not.

---

## Aggregates: many rows, one answer

```sql
CREATE TABLE sale (id int, shop text, item text, amount numeric, day date);
INSERT INTO sale VALUES (1,'North','tea',120,'2025-03-01'),(2,'North','milk',60,'2025-03-01'),(3,'South','tea',240,'2025-03-02'),
 (4,'South','rice',500,'2025-03-02'),(5,'North','tea',120,'2025-03-03'),(6,'South','tea',NULL,'2025-03-03');
SELECT count(*), count(amount) AS with_amount, count(DISTINCT item) AS items, sum(amount), round(avg(amount), 1) AS avg, min(amount), max(amount) FROM sale;
```

Output:

```text
 count | with_amount | items | sum  |  avg  | min | max
-------+-------------+-------+------+-------+-----+-----
     6 |           5 |     3 | 1040 | 208.0 |  60 | 500
```

Sale 6 has no amount yet. Look at what happened to it:

- <code>count(*)</code> counts rows: 6. <code>count(amount)</code> counts known values: 5.
- <code>avg</code> divides by 5, not by 6. Unknown values are left out, not treated as zero. If they should count as zero, say so: <code>avg(coalesce(amount, 0))</code>.

---

## GROUP BY

```sql
SELECT shop, count(*) AS sales, sum(amount) AS total FROM sale GROUP BY shop ORDER BY total DESC;
SELECT shop, item, sum(amount) FROM sale GROUP BY shop, item ORDER BY 1, 2;
SELECT shop, item FROM sale GROUP BY shop;
```

Output:

```text
 shop  | sales | total
-------+-------+-------
 South |     3 |   740
 North |     3 |   300

 shop  | item | sum
-------+------+-----
 North | milk |  60
 North | tea  | 240
 South | rice | 500
 South | tea  | 240

ERROR:  column "sale.item" must appear in the GROUP BY clause or be used in an aggregate function
```

The last one fails, and now you know why: which of the items in the pile should be shown?

<b>Rule:</b> every column in <code>SELECT</code> must either be in <code>GROUP BY</code> or inside an aggregate. Old versions of MySQL picked any value without a word, and many wrong reports came from that.

![Sort into piles, then one line per pile](cs-group-by.svg)

### WHERE before, HAVING after

```sql
SELECT item, sum(amount) AS total FROM sale
WHERE day >= '2025-03-02'          -- throws out rows, before the piles are made
GROUP BY item
HAVING sum(amount) > 300           -- throws out piles, after adding up
ORDER BY item;
```

Output:

```text
 item | total
------+-------
 rice |   500
 tea  |   360
```

Filter as early as you can. What <code>WHERE</code> removes does not have to be grouped.

### Several questions in one go

<code>FILTER</code> counts only some of the rows. <code>ROLLUP</code> adds subtotals:

```sql
SELECT shop, count(*) AS all_sales, count(*) FILTER (WHERE item = 'tea') AS tea, sum(amount) FILTER (WHERE day = '2025-03-02') AS on_2nd FROM sale GROUP BY shop ORDER BY shop;
SELECT coalesce(shop, 'all shops') AS shop, coalesce(item, 'everything') AS item, sum(amount) FROM sale GROUP BY ROLLUP (shop, item) ORDER BY grouping(shop), shop, grouping(item), item;
```

Output:

```text
 shop  | all_sales | tea | on_2nd
-------+-----------+-----+--------
 North |         3 |   2 |
 South |         3 |   2 |    740

   shop    |    item    | sum
-----------+------------+------
 North     | milk       |   60
 North     | tea        |  240
 North     | everything |  300
 South     | rice       |  500
 South     | tea        |  240
 South     | everything |  740
 all shops | everything | 1040
```

If your database has no <code>FILTER</code>, use <code>sum(CASE WHEN item = 'tea' THEN 1 ELSE 0 END)</code>.

---

## Scalar functions: one value in, one out

Names differ from system to system. These are PostgreSQL, with the usual alternatives.

### Text

```sql
SELECT upper('Asha') AS upper, length('Pune') AS length, concat('Asha', ' ', NULL, 'Rao') AS concat, 'Asha ' || NULL AS pipes,
       substring('INV-2025-17' FROM 5 FOR 4) AS part, split_part('INV-2025-17', '-', 3) AS last, trim('  hi  ') AS trim, replace('a-b-c', '-', '/') AS replace;
```

Output:

```text
 upper | length |  concat  | pipes | part | last | trim | replace
-------+--------+----------+-------+------+------+------+---------
 ASHA  |      4 | Asha Rao |       | 2025 | 17   | hi   | a/b/c
```

Look at the difference: <code>concat</code> skips NULL, while <code>||</code> turns the whole text into NULL. SQL Server uses <code>LEN</code> and <code>+</code>.

### Numbers

```sql
SELECT round(2.345, 2) AS round, ceil(2.1) AS ceil, floor(2.9) AS floor, abs(-7) AS abs, mod(17, 5) AS mod, power(2, 10) AS power, sqrt(144) AS sqrt;
SELECT 7 / 2 AS whole, 7 / 2.0 AS exact, 0.1::float8 + 0.2::float8 AS float, 0.1 + 0.2 AS numeric;
```

Output:

```text
 round | ceil | floor | abs | mod | power | sqrt
-------+------+-------+-----+-----+-------+------
  2.35 |    3 |     2 |   7 |   2 |  1024 |   12

 whole |       exact        |        float        | numeric
-------+--------------------+---------------------+---------
     3 | 3.5000000000000000 | 0.30000000000000004 |     0.3
```

Two whole numbers divided give a whole number in PostgreSQL and SQL Server, so 7 / 2 is 3. MySQL gives 3.5. And for money use <code>numeric</code>, not <code>float</code>: [Binary, Bits and Bytes](/wiki/computer-science/binary-bits-and-bytes).

### Dates

```sql
SELECT date '2025-01-31' + interval '1 month' AS plus_month, date '2025-03-01' - date '2025-02-01' AS days,
       extract(dow FROM date '2025-06-15') AS weekday, to_char(date '2025-06-15', 'DD Mon YYYY') AS text;
SELECT date_trunc('month', d)::date AS month, count(*) FROM (VALUES (date '2025-01-05'), ('2025-01-20'), ('2025-02-02')) AS v(d) GROUP BY 1 ORDER BY 1;
```

Output:

```text
     plus_month      | days | weekday |    text
---------------------+------+---------+-------------
 2025-02-28 00:00:00 |   28 |       0 | 15 Jun 2025

   month    | count
------------+-------
 2025-01-01 |     2
 2025-02-01 |     1
```

<code>date_trunc</code> is the workhorse of reports: it cuts a date down to its month, week or hour, so that you can group by it. Current time is <code>now()</code> or <code>CURRENT_TIMESTAMP</code>. MySQL has <code>YEAR(d)</code> and <code>DATEDIFF</code>, SQL Server <code>GETDATE()</code> and <code>DATEADD</code>.

### Decisions and NULL

```sql
SELECT points, CASE WHEN points >= 85 THEN 'A' WHEN points >= 70 THEN 'B' WHEN points IS NULL THEN 'absent' ELSE 'C' END AS grade,
       coalesce(points, 0) AS or_zero, 100 / nullif(points, 0) AS safe_division
FROM (VALUES (91), (70), (0), (NULL)) AS v(points);
```

Output:

```text
 points | grade  | or_zero | safe_division
--------+--------+---------+---------------
     91 | A      |      91 |             1
     70 | B      |      70 |             1
      0 | C      |       0 |
        | absent |       0 |
```

- <code>CASE</code> takes the first branch that fits, from top to bottom.
- <code>coalesce(a, b, c)</code> gives the first value that is not NULL.
- <code>nullif(x, 0)</code> turns 0 into NULL, so a division by zero becomes "unknown" and not an error.

### Changing the type

```sql
SELECT CAST('42' AS int) + 1 AS cast, '2025-06-15'::date AS short_form, to_date('15/06/2025', 'DD/MM/YYYY') AS with_pattern;
SELECT 'forty-two'::int;
```

Output:

```text
 cast | short_form | with_pattern
------+------------+--------------
   43 | 2025-06-15 | 2025-06-15

ERROR:  invalid input syntax for type integer: "forty-two"
```

A value that does not fit is an error, not a guess. MySQL is more forgiving and makes it 0, which is worse.

---

## Two that look like aggregates and are not

<b>Window functions</b> such as <code>sum(...) OVER (...)</code> calculate over many rows, but keep every row. Running totals and rankings need them: [Window Functions](/wiki/computer-science/window-functions).

---

## Common mistakes

- <b><code>count(column)</code> where <code>count(*)</code> was meant.</b>
- <b>An average of averages.</b> Shops with 3 and 3,000 sales get the same weight. Average the raw values, or add up sums and counts.
- <b>A function around the column in <code>WHERE</code>.</b> <code>WHERE date(created) = '2025-03-01'</code> cannot use the normal index. Write a range: [Indexes from the Query's Side](/wiki/computer-science/indexes-from-the-querys-side).
- <b>Whole-number division</b> in percentages: <code>3 / 4 * 100</code> is 0.
- <b>Forgetting NULL</b> in sums, comparisons and texts.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between count(*) and count(column)?

count(*) counts rows. count(column) counts rows in which that column is not NULL.
</toggle>

<toggle>
Why must a column be in GROUP BY or in an aggregate?

A group is one row in the result. A column with several values in the group would have no single value to show.
</toggle>

<toggle>
WHERE or HAVING?

WHERE filters rows before grouping, HAVING filters groups after it. If a condition needs no aggregate, it belongs in WHERE.
</toggle>

<toggle>
How do aggregates treat NULL?

They skip it. Only count(*) counts such rows. The sum of nothing but NULLs is NULL, not 0.
</toggle>

<toggle>
How do you turn rows into columns, one per category?

With one conditional aggregate per category: sum(amount) FILTER (WHERE item = 'tea'), or sum(CASE WHEN ... THEN amount END).
</toggle>

---

## Interview cheatsheet

- Scalar: 1 → 1. Aggregate: n → 1. Window: n → n.
- In SELECT: grouped or summarised.
- WHERE rows, HAVING groups.
- coalesce = replacement, nullif = make unknown, CASE = decide.
- date_trunc for reports by month.

## Where this leads

- [OLTP (Transaction) or OLAP (Analytics)?](/wiki/system-design/oltp-transaction-or-olap-analytics): databases built only for this kind of question
- [Pre-Computing Pattern](/wiki/system-design/pre-computing-pattern): storing the sums so that nobody has to add up again
- [Batch Processing](/wiki/system-design/batch-processing): GROUP BY over thousands of machines

Sources: [PostgreSQL aggregate functions](https://www.postgresql.org/docs/current/functions-aggregate.html), [table expressions](https://www.postgresql.org/docs/current/queries-table-expressions.html). All statements were run in PostgreSQL 16.
