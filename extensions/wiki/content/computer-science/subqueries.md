---
title: "Subqueries"
slug: "subqueries"
section: "Databases & SQL"
group: "SQL"
order: 4015
icon: "🪆"
cover: "https://images.unsplash.com/photo-1593078165899-c7d2ac0d6aea"
coverPosition: "50%"
---

<callout icon="🪆" color="orange_bg">
<b>A subquery is a question inside a question: "Who earns more than the average?" First you need the average.</b>

- <b>Shape decides where it may stand:</b> one value, one column, one row or a whole table
- <b>Correlated</b> means: the inner one looks at the current row of the outer one
- "Subqueries are slow" is only half true today. Look at the plan instead of believing the rule
</callout>


<table-of-contents />

---

## In plain words

You want to know: which of my friends are taller than average?

You cannot answer that at once. First you measure everyone and work out the average: 1.72 m. Write it on a piece of paper. Then you go round once more and compare.

- The piece of paper is an <b>ordinary subquery</b>: calculated once, used many times.
- Now another question: who is taller than the average <b>of their own family</b>? For this you need a separate piece of paper for every friend, depending on whom you are looking at. That is a <b>correlated subquery</b>.

Where the comparison stops: you would really go from friend to friend. The database often recognises that it can work out all the family averages in one go.

---

## Four shapes

![The shape of the inner result decides where it can be used](cs-subquery-shapes.svg)

| Shape | Result | Where |
|---|---|---|
| <b>Scalar</b> | One value | Anywhere a value may stand |
| <b>Column</b> | One column, many rows | `IN`, `ANY`, `ALL` |
| <b>Row</b> | One row, several columns | Comparing in brackets |
| <b>Table</b> | Rows and columns | In `FROM`, with a name |

```sql
CREATE TABLE staff (id int PRIMARY KEY, name text, team text, salary int);
INSERT INTO staff VALUES (1,'Asha','Data',90),(2,'Ben','Data',60),(3,'Chen','Web',70),(4,'Dev','Web',80),(5,'Eva','Web',50);
CREATE TABLE team (name text, city text);
INSERT INTO team VALUES ('Data','Pune'),('Web','Delhi'),('Shop','Pune');

SELECT name, salary, (SELECT round(avg(salary)) FROM staff) AS average                          -- scalar
FROM staff WHERE salary > (SELECT avg(salary) FROM staff) ORDER BY name;

SELECT name FROM staff WHERE team IN (SELECT name FROM team WHERE city = 'Pune') ORDER BY name;  -- column

SELECT name FROM staff WHERE (team, salary) = (SELECT team, max(salary) FROM staff WHERE team = 'Web' GROUP BY team);   -- row

SELECT t.team, t.average FROM (SELECT team, round(avg(salary)) AS average FROM staff GROUP BY team) t WHERE t.average > 70;   -- table

SELECT name, salary = (SELECT salary FROM staff WHERE team = 'Web') FROM staff;                   -- more than one row: error
```

Output:

```text
 name | salary | average
------+--------+---------
 Asha |     90 |      70
 Dev  |     80 |      70

 name
------
 Asha
 Ben

 name
------
 Dev

 team | average
------+---------
 Data |      75

ERROR:  more than one row returned by a subquery used as an expression
```

The last line fails, and unfortunately only when it runs. As long as team Web had one person, everything was fine.

<b>`ANY` and `ALL`:</b> `salary > ALL (...)` = greater than every one of them. `salary > ANY (...)` = greater than at least one. `= ANY` is the same as `IN`.

---

## Correlated subqueries

The inner query uses something from the outer one (`o.team`):

```sql
CREATE TABLE staff (id int PRIMARY KEY, name text, team text, salary int);
INSERT INTO staff VALUES (1,'Asha','Data',90),(2,'Ben','Data',60),(3,'Chen','Web',70),(4,'Dev','Web',80),(5,'Eva','Web',50);

SELECT name, team, salary FROM staff o
WHERE salary > (SELECT avg(i.salary) FROM staff i WHERE i.team = o.team) ORDER BY name;

-- the same as a join with a table subquery
SELECT s.name, s.team, s.salary FROM staff s
JOIN (SELECT team, avg(salary) AS average FROM staff GROUP BY team) t ON t.team = s.team
WHERE s.salary > t.average ORDER BY s.name;

-- the same with a window
SELECT name, team, salary FROM (SELECT *, avg(salary) OVER (PARTITION BY team) AS average FROM staff) t WHERE salary > average ORDER BY name;
```

Output:

```text
 name | team | salary
------+------+--------
 Asha | Data |     90
 Chen | Web  |     70
 Dev  | Web  |     80

 name | team | salary
------+------+--------
 Asha | Data |     90
 Chen | Web  |     70
 Dev  | Web  |     80

 name | team | salary
------+------+--------
 Asha | Data |     90
 Chen | Web  |     70
 Dev  | Web  |     80
```

Three ways, one result. How the third works: [Window Functions](/wiki/computer-science/window-functions).

### EXISTS: is there anything at all?

`EXISTS` only asks whether at least one row comes back. What is in the `SELECT` does not matter, that is why people write `SELECT 1`. It can stop at the first hit, and it has no trouble with `NULL`:

```sql
CREATE TABLE customer (id int PRIMARY KEY, name text); CREATE TABLE orders (id int, customer_id int);
INSERT INTO customer VALUES (1,'Asha'),(2,'Ben'),(3,'Chen');
INSERT INTO orders VALUES (10,1),(11,1),(12,2),(13,NULL);
SELECT name FROM customer c WHERE EXISTS     (SELECT 1 FROM orders o WHERE o.customer_id = c.id);
SELECT name FROM customer c WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id);
SELECT count(*) AS "NOT IN finds" FROM customer WHERE id NOT IN (SELECT customer_id FROM orders);
```

Output:

```text
 name
------
 Asha
 Ben

 name
------
 Chen

 NOT IN finds
--------------
            0
```

Asha appears only once, although she has two orders. With a join she would appear twice. And `NOT IN` finds nobody, because of the one order without a customer. Rule: for "not in there" always `NOT EXISTS`.

### LATERAL: a subquery for each row

Normally a subquery in `FROM` cannot see its neighbours. With `LATERAL` it can. Ideal for "the latest two orders of each customer":

```sql
CREATE TABLE customer (id int PRIMARY KEY, name text); CREATE TABLE orders (id int, customer_id int, day date);
INSERT INTO customer VALUES (1,'Asha'),(2,'Ben');
INSERT INTO orders VALUES (10,1,'2026-01-01'),(11,1,'2026-02-01'),(12,1,'2026-03-01'),(13,2,'2026-01-15');
SELECT c.name, o.id, o.day FROM customer c CROSS JOIN LATERAL (SELECT * FROM orders WHERE customer_id = c.id ORDER BY day DESC LIMIT 2) o ORDER BY c.name, o.day DESC;
```

Output:

```text
 name | id |    day
------+----+------------
 Asha | 12 | 2026-03-01
 Asha | 11 | 2026-02-01
 Ben  | 13 | 2026-01-15
```

In SQL Server this is called `CROSS APPLY`.

---

## Is a subquery slow?

You often read: "nested is slower than a join, and correlated is slowest of all." Let us measure instead of believing it:

```sql
CREATE TABLE customer (id int PRIMARY KEY, city text);
CREATE TABLE orders (id int PRIMARY KEY, customer_id int, total int);
INSERT INTO customer SELECT i, 'c' || i % 100 FROM generate_series(1, 20000) i;
INSERT INTO orders SELECT i, i % 15000 + 1, i % 500 FROM generate_series(1, 200000) i;
ANALYZE;
EXPLAIN (COSTS OFF) SELECT id FROM customer WHERE id IN (SELECT customer_id FROM orders);
EXPLAIN (COSTS OFF) SELECT id FROM customer c WHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id);
EXPLAIN (COSTS OFF) SELECT id FROM orders o WHERE total > (SELECT avg(total) FROM orders i WHERE i.customer_id = o.customer_id);
```

Output:

```text
                   QUERY PLAN
-------------------------------------------------
 Hash Join
   Hash Cond: (customer.id = orders.customer_id)
   ->  Seq Scan on customer
   ->  Hash
         ->  HashAggregate
               Group Key: orders.customer_id
               ->  Seq Scan on orders

               QUERY PLAN
----------------------------------------
 Hash Join
   Hash Cond: (c.id = o.customer_id)
   ->  Seq Scan on customer c
   ->  Hash
         ->  HashAggregate
               Group Key: o.customer_id
               ->  Seq Scan on orders o

                      QUERY PLAN
-------------------------------------------------------
 Seq Scan on orders o
   Filter: ((total)::numeric > (SubPlan 1))
   SubPlan 1
     ->  Aggregate
           ->  Seq Scan on orders i
                 Filter: (customer_id = o.customer_id)
```

- The first two get <b>exactly the same plan</b>, a join. The database has rewritten the subquery itself.
- In the third there is `SubPlan`: this one really is carried out <b>anew for each row</b>, 200,000 times, each time over the whole table. That makes 40 billion rows to look at. (So it was only planned here, not carried out.)

So the honest rule is:

| | Behaviour |
|---|---|
| Not correlated | Calculated once. No problem |
| `IN`, `EXISTS` | Usually rewritten into a join |
| Correlated with a sum or average | Often really row by row. Rewrite it with a join or window, or at least have an index on the inner condition |

If you see `SubPlan` in a plan together with many rows, take a closer look.

---

## Subquery or something else?

| You want | Take |
|---|---|
| To compare with one value | Scalar subquery |
| "There is one", "there is none" | `EXISTS`, `NOT EXISTS` |
| Columns from both tables | Join |
| A value per group beside each row | Window function |
| Several steps, readable | [CTEs and Recursive Queries](/wiki/computer-science/ctes-and-recursive-queries) |

More than two levels of nesting is a sign that you want a CTE. You read a nested query from the inside to the outside, a CTE from top to bottom.

---

## Common mistakes

- <b>`=` with a subquery that may return several rows.</b>
- <b>`NOT IN` with possible NULLs.</b>
- <b>Wrong column name inside.</b> `WHERE id IN (SELECT id FROM t)`: if `t` has no column `id`, SQL takes the outer one, without an error, and everything matches. So always write table names in front.
- <b>`ORDER BY` in a subquery and relying on it.</b> The order only counts right at the outside.

The third one deserves a demonstration, because it has already emptied whole tables:

```sql
CREATE TABLE customer (id int, name text); INSERT INTO customer VALUES (1,'Asha'),(2,'Ben'),(3,'Chen');
CREATE TABLE blocked (customer_id int);    INSERT INTO blocked VALUES (2);
SELECT count(*) AS "would be deleted" FROM customer WHERE id IN (SELECT id FROM blocked);              -- blocked has no column id!
SELECT count(*) AS "really meant"     FROM customer c WHERE c.id IN (SELECT b.customer_id FROM blocked b);
```

Output:

```text
 would be deleted
------------------
                3

 really meant
--------------
            1
```

---

## Deep dive (interview Q&A)

<toggle>
What is a correlated subquery?

One that uses columns of the outer query. Logically it is evaluated anew for each outer row.
</toggle>

<toggle>
What is the difference between IN and EXISTS?

IN compares with a list of values, EXISTS checks whether there is any row. Modern databases often produce the same plan. With NOT the difference is important: NOT IN gives nothing if the list contains a NULL.
</toggle>

<toggle>
What does a scalar subquery return if there are no rows?

NULL. With more than one row there is an error.
</toggle>

<toggle>
Are subqueries slower than joins?

Not in general. IN and EXISTS are usually turned into joins. Correlated subqueries with aggregates can be slow.
</toggle>

<toggle>
What is LATERAL?

A subquery in FROM that may refer to the tables in front of it, so it is evaluated for each of their rows.
</toggle>

---

## Interview cheatsheet

- Value, column, row, table.
- Correlated = looks outside.
- NOT EXISTS instead of NOT IN.
- SubPlan + many rows = warning sign.
- LATERAL: top N per row.

## Where this leads

- [CTEs and Recursive Queries](/wiki/computer-science/ctes-and-recursive-queries): the same, readable
- [Window Functions](/wiki/computer-science/window-functions): often the better answer
- [Database Optimization Techniques](/wiki/system-design/database-optimization-techniques): slow queries in large systems

Sources: [PostgreSQL manual](https://www.postgresql.org/docs/current/). The examples were run in PostgreSQL 16.
