---
title: "SQL Operators and Filtering"
slug: "sql-operators-and-filtering"
section: "Databases & SQL"
group: "SQL"
order: 4011
icon: "🎛️"
cover: "https://images.unsplash.com/photo-1700085663918-1b773b5542c9"
coverPosition: "50%"
---

<callout icon="🎛️" color="purple_bg">
<b>Operators are the small words of SQL: plus, greater than, and, in, like. They look harmless. Most wrong results come from exactly here.</b>

- <b>AND binds more tightly than OR.</b> So use brackets
- <b>NULL</b> makes every comparison "unknown", and "unknown" is not kept
- <b>UNION</b> removes duplicates and costs time. <b>UNION ALL</b> simply appends
</callout>


<table-of-contents />

---

## In plain words

You ask a shop assistant: "Show me shoes that are red or blue and cost under 50."

A person understands: colour red or blue, and in both cases under 50. A database understands: <b>all</b> red ones, no matter how expensive, plus the blue ones under 50. Because "and" is tied more tightly than "or", just as × comes before +.

And if there is no price tag on a shoe? A person asks. The database says: "Is it under 50? I don't know", and leaves it out. Silently.

Where the comparison stops: the assistant notices from your face that he has misunderstood you. The database gives you a result that looks perfectly in order.

---

## Calculating

| Sign | Example | Watch out |
|---|---|---|
| `+` `-` `*` | `price * pieces` | |
| `/` | `7 / 2` | With whole numbers the rest is cut off! In MySQL not |
| `%` | `id % 2 = 0` | Remainder |
| `\|\|` | `first \|\| ' ' \|\| last` | Joining texts. In MySQL that means OR, take `concat()` there |

```sql
SELECT 7 / 2 AS "whole", 7 / 2.0 AS "with decimal", 7 % 2 AS "rest", 3 * 100 / 7 AS "first times", 3 / 7 * 100 AS "first divided";
SELECT 'Asha' || ' ' || 'Rao' AS name, 'Asha' || ' ' || NULL AS "with NULL", concat('Asha', ' ', NULL, 'Rao') AS "concat";
```

Output:

```text
 whole |    with decimal    | rest | first times | first divided
-------+--------------------+------+-------------+---------------
     3 | 3.5000000000000000 |    1 |          42 |             0

   name   | with NULL |  concat
----------+-----------+----------
 Asha Rao |           | Asha Rao
```

`3 / 7 * 100` gives 0. For percentages therefore: multiply first, or make one of them a decimal number.

---

## Comparing and combining

`=`, `<>` (or `!=`), `<`, `>`, `<=`, `>=`, and `AND`, `OR`, `NOT`.

```sql
CREATE TABLE shoe (name text, colour text, price int);
INSERT INTO shoe VALUES ('Runner','red',120),('Walker','blue',40),('Slipper','red',20),('Boot','blue',90),('Clog','green',30),('Sample','blue',NULL);

SELECT name, colour, price FROM shoe WHERE colour = 'red' OR colour = 'blue' AND price < 50;     -- wrong
SELECT name, colour, price FROM shoe WHERE (colour = 'red' OR colour = 'blue') AND price < 50;   -- right
```

Output:

```text
  name   | colour | price
---------+--------+-------
 Runner  | red    |   120
 Walker  | blue   |    40
 Slipper | red    |    20

  name   | colour | price
---------+--------+-------
 Walker  | blue   |    40
 Slipper | red    |    20
```

The first query offers a pair of shoes for 120. The order is: first `NOT`, then `AND`, then `OR`.

### Shorter forms

```sql
SELECT name FROM shoe WHERE colour IN ('red', 'blue') AND price < 50 ORDER BY name;
SELECT name, price FROM shoe WHERE price BETWEEN 30 AND 90 ORDER BY price;        -- both ends included
```

Output:

```text
  name
---------
 Slipper
 Walker

  name  | price
--------+-------
 Clog   |    30
 Walker |    40
 Boot   |    90
```

A trap with `BETWEEN` and times: `BETWEEN '2026-01-01' AND '2026-01-31'` loses nearly the whole of 31 January, because that means midnight at the beginning of the day. Better: `>= '2026-01-01' AND < '2026-02-01'`.

---

## NULL: true, false, unknown

SQL has three answers. `WHERE` only keeps rows with "true".

![How AND and OR deal with "unknown"](cs-three-valued.svg)

```sql
CREATE TABLE shoe (name text, price int);
INSERT INTO shoe VALUES ('Walker', 40), ('Boot', 90), ('Sample', NULL);
SELECT count(*) AS "all" FROM shoe;
SELECT count(*) AS "under 50" FROM shoe WHERE price < 50;
SELECT count(*) AS "not under 50" FROM shoe WHERE NOT price < 50;
SELECT name FROM shoe WHERE price = NULL;                    -- always empty
SELECT name FROM shoe WHERE price IS NULL;                   -- right
SELECT NULL IS DISTINCT FROM NULL AS "different?", 5 IS DISTINCT FROM NULL AS "5 and nothing different?";
```

Output:

```text
 all
-----
   3

 under 50
----------
        1

 not under 50
--------------
            1

 name
------

  name
--------
 Sample

 different? | 5 and nothing different?
------------+--------------------------
 f          | t
```

1 + 1 is not 3. The sample is neither under 50 nor "not under 50". That is why sums in reports sometimes do not add up. `IS DISTINCT FROM` compares as a person would: nothing and nothing are the same.

More on this, including the famous trap with `NOT IN`: [The Relational Model: Tables, Keys and Constraints](/wiki/computer-science/the-relational-model-tables-keys-and-constraints) and [SQL Joins](/wiki/computer-science/sql-joins).

---

## Searching in text

| Pattern | Finds |
|---|---|
| `LIKE 'Sm%'` | Begins with Sm |
| `LIKE '%son'` | Ends in son |
| `LIKE '_a%'` | Second letter is a |
| `ILIKE 'sm%'` | Like LIKE, upper and lower case do not matter (PostgreSQL) |
| `~ '^[A-Z]{2}[0-9]+$'` | A regular expression (PostgreSQL) |

```sql
CREATE TABLE customer (name text);
INSERT INTO customer VALUES ('Smith'),('smart'),('Mason'),('100% Cotton Ltd'),('Santos');
SELECT string_agg(name, ', ') AS "Sm%"       FROM customer WHERE name LIKE 'Sm%';
SELECT string_agg(name, ', ') AS "ilike sm%" FROM customer WHERE name ILIKE 'sm%';
SELECT string_agg(name, ', ') AS "_a%"       FROM customer WHERE name LIKE '_a%';
SELECT string_agg(name, ', ') AS "a real %"  FROM customer WHERE name LIKE '%\%%';
```

Output:

```text
  Sm%
-------
 Smith

  ilike sm%
--------------
 Smith, smart

      _a%
---------------
 Mason, Santos

    a real %
-----------------
 100% Cotton Ltd
```

Upper and lower case: PostgreSQL distinguishes them, MySQL usually does not. There you can force it with `BINARY` or, better, with a suitable collation (`COLLATE utf8mb4_bin`). `LIKE '%word%'` cannot use a normal index. For real full-text search there is [Inverted Index Fundamentals](/wiki/system-design/inverted-index-fundamentals).

---

## Putting results on top of each other

![Asha and Ben have written books, Ben and Chen articles](cs-set-operators.svg)

| Operator | Result |
|---|---|
| `UNION` | From either one, without duplicates |
| `UNION ALL` | Everything, with duplicates. Faster |
| `INTERSECT` | Only what is in both |
| `EXCEPT` (Oracle also: `MINUS`) | In the first, but not in the second |

```sql
CREATE TABLE book (author text); CREATE TABLE article (author text);
INSERT INTO book VALUES ('Asha'),('Ben'); INSERT INTO article VALUES ('Ben'),('Chen');
SELECT author FROM book UNION     SELECT author FROM article ORDER BY 1;
SELECT author FROM book UNION ALL SELECT author FROM article ORDER BY 1;
SELECT author FROM book INTERSECT SELECT author FROM article;
SELECT author FROM book EXCEPT    SELECT author FROM article;
```

Output:

```text
 author
--------
 Asha
 Ben
 Chen

 author
--------
 Asha
 Ben
 Ben
 Chen

 author
--------
 Ben

 author
--------
 Asha
```

Rules: same number of columns, matching types, and a single `ORDER BY` right at the end. A join puts tables <b>side by side</b>, these put them <b>one below the other</b>.

`EXCEPT` is an excellent tool for testing: are two queries the same? `(A EXCEPT B) UNION ALL (B EXCEPT A)` must be empty.

---

## Rows become columns: pivot

You have sales as a long list and want a table with one column per category.

SQL Server and Oracle have the word `PIVOT` for this. PostgreSQL and MySQL do not. But the same thing works everywhere with `CASE` or `FILTER`:

```sql
CREATE TABLE sales (month text, category text, pieces int);
INSERT INTO sales VALUES ('Jan','Books',10),('Jan','Toys',4),('Feb','Books',7),('Feb','Toys',9),('Feb','Books',3);

SELECT month,
       sum(CASE WHEN category = 'Books' THEN pieces ELSE 0 END) AS books,      -- works everywhere
       sum(pieces) FILTER (WHERE category = 'Toys')             AS toys        -- shorter, PostgreSQL and SQLite
FROM sales GROUP BY month ORDER BY month DESC;

-- and back again: columns become rows
CREATE TABLE wide (month text, books int, toys int);
INSERT INTO wide VALUES ('Jan', 10, 4), ('Feb', 10, 9);
SELECT month, x.category, x.pieces FROM wide CROSS JOIN LATERAL (VALUES ('Books', books), ('Toys', toys)) AS x(category, pieces);
```

Output:

```text
 month | books | toys
-------+-------+------
 Jan   |    10 |    4
 Feb   |    10 |    9

 month | category | pieces
-------+----------+--------
 Jan   | Books    |     10
 Jan   | Toys     |      4
 Feb   | Books    |     10
 Feb   | Toys     |      9
```

Note: the column names have to be known <b>beforehand</b>. If new categories may appear at any time, you need [Dynamic SQL](/wiki/computer-science/dynamic-sql), or you leave turning the table to the report program.

---

## Common mistakes

- <b>OR without brackets.</b>
- <b>`= NULL`.</b>
- <b>Dividing whole numbers.</b>
- <b>`UNION` where `UNION ALL` is meant.</b> Costs sorting or hashing, and may swallow real duplicates.
- <b>`BETWEEN` with times.</b>
- <b>Comparing a number with a text column.</b> MySQL converts silently, and the index is of no use.

---

## Deep dive (interview Q&A)

<toggle>
In what order are NOT, AND and OR evaluated?

NOT first, then AND, then OR. Brackets come before everything.
</toggle>

<toggle>
What does a comparison with NULL give?

Unknown. WHERE only keeps rows for which the condition is true. So you need IS NULL or IS DISTINCT FROM.
</toggle>

<toggle>
What is the difference between UNION and UNION ALL?

UNION removes duplicates and therefore has to compare all rows. UNION ALL only appends.
</toggle>

<toggle>
Is BETWEEN inclusive?

Yes, on both sides. That is why it is dangerous for timestamps.
</toggle>

<toggle>
How do you pivot without PIVOT?

With conditional aggregation: SUM(CASE WHEN ... THEN ... END) per target column plus GROUP BY.
</toggle>

---

## Interview cheatsheet

- NOT > AND > OR.
- NULL → unknown → not kept.
- % any number, _ exactly one.
- UNION compares, UNION ALL appends.
- Pivot = SUM(CASE).

## Where this leads

- [SQL Joins](/wiki/computer-science/sql-joins): tables side by side
- [SQL Functions and GROUP BY](/wiki/computer-science/sql-functions-and-group-by): calculating over many rows
- [Inverted Index Fundamentals](/wiki/system-design/inverted-index-fundamentals): real text search

Sources: [PostgreSQL manual](https://www.postgresql.org/docs/current/). The examples were run in PostgreSQL 16. Remarks on MySQL, Oracle and SQL Server were not.
