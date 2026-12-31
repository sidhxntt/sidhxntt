---
title: "SQL: The Language and Its Commands"
slug: "sql-the-language-and-its-commands"
section: "Databases & SQL"
group: "SQL"
order: 4009
icon: "🗣️"
cover: "https://images.unsplash.com/photo-1661793422829-e1f648ab4a15"
coverPosition: "50%"
---

<callout icon="🗣️" color="blue_bg">
<b>SQL is the language for talking to relational databases. You describe the result you want, not the steps to get there.</b>

- Its commands fall into five families: define, change, ask, permit, confirm
- A query is written in one order and carried out in another. Knowing that explains most beginner errors
- One <code>UPDATE</code> without <code>WHERE</code> changes the whole table. Look first, then change
</callout>


<table-of-contents />

---

## In plain words

In a restaurant you say: "Two dosas, no onions, the hot ones first." You do not say: "Go to the kitchen, take the flour from the second shelf, light the stove." You describe the <b>result</b>. The kitchen knows the way.

SQL works like that. "Give me the names of customers in Pune, sorted." Whether the database reads the whole table or uses an index is its own business. Such languages are called <b>declarative</b>.

Where the comparison stops: a waiter asks if something seems odd. SQL does precisely what you wrote. "Delete all orders" is carried out without a question.

---

## Five families of commands

| Family | Purpose | Commands |
| --- | --- | --- |
| <b>DDL</b> (definition) | Build and change the structure | <code>CREATE</code>, <code>ALTER</code>, <code>DROP</code>, <code>TRUNCATE</code> |
| <b>DML</b> (manipulation) | Change the content | <code>INSERT</code>, <code>UPDATE</code>, <code>DELETE</code>, <code>MERGE</code> |
| <b>DQL</b> (query) | Ask | <code>SELECT</code> |
| <b>DCL</b> (control) | Who may do what | <code>GRANT</code>, <code>REVOKE</code> |
| <b>TCL</b> (transactions) | Confirm or undo | <code>BEGIN</code>, <code>COMMIT</code>, <code>ROLLBACK</code>, <code>SAVEPOINT</code> |

Some books count <code>SELECT</code> as DML. Nothing depends on it.

SQL is an international standard, but each product speaks a dialect. The examples here are PostgreSQL. Where other systems differ in a way that will trip you up, it is noted.

---

## Asking: SELECT

```sql
CREATE TABLE customer (id int PRIMARY KEY, name text, city text, joined date);
INSERT INTO customer VALUES (1,'Asha','Pune','2024-02-10'),(2,'Ben','Delhi','2024-05-01'),(3,'Chen','Pune','2025-01-20'),(4,'Dev','Mumbai','2025-03-03'),(5,'Esha','Pune','2025-06-15');
SELECT name, joined FROM customer WHERE city = 'Pune' ORDER BY joined DESC LIMIT 2;
```

Output:

```text
 name |   joined
------+------------
 Esha | 2025-06-15
 Chen | 2025-01-20
```

Read aloud: "The name and date from customers whose city is Pune, newest first, only two."

| Word | Does |
| --- | --- |
| <code>SELECT</code> | Which columns. <code>*</code> means all |
| <code>FROM</code> | Which table |
| <code>WHERE</code> | Which rows |
| <code>GROUP BY</code> | Put rows together: [SQL Functions and GROUP BY](/wiki/computer-science/sql-functions-and-group-by) |
| <code>HAVING</code> | Which groups |
| <code>ORDER BY</code> | In which order. Without it there is none |
| <code>LIMIT</code> | How many. SQL Server says <code>TOP</code>, the standard <code>FETCH FIRST 2 ROWS ONLY</code> |
| <code>DISTINCT</code> | Without duplicates |
| <code>AS</code> | Give it another name in the result |

```sql
SELECT DISTINCT city FROM customer ORDER BY city;
SELECT city, count(*) AS people FROM customer GROUP BY city HAVING count(*) > 1;
```

Output:

```text
  city
--------
 Delhi
 Mumbai
 Pune

 city | people
------+--------
 Pune |      3
```

---

## The order things really happen in

![Written from top to bottom, carried out differently](cs-sql-order.svg)

This explains two classic errors:

```sql
SELECT name, extract(year FROM joined) AS y FROM customer WHERE y = 2025;
SELECT city, count(*) FROM customer WHERE count(*) > 1 GROUP BY city;
SELECT name, extract(year FROM joined) AS y FROM customer ORDER BY y DESC, name LIMIT 2;
```

Output:

```text
ERROR:  column "y" does not exist
ERROR:  aggregate functions are not allowed in WHERE
 name |  y
------+------
 Chen | 2025
 Dev  | 2025
```

- When <code>WHERE</code> runs, <code>SELECT</code> has not happened yet, so the new name <code>y</code> does not exist.
- Groups do not exist yet either, so <code>count(*)</code> belongs in <code>HAVING</code>.
- <code>ORDER BY</code> comes after <code>SELECT</code>, so there the new name works.

---

## Changing: INSERT, UPDATE, DELETE

```sql
INSERT INTO customer (id, name, city) VALUES (6, 'Farah', 'Goa') RETURNING id, name, joined;
UPDATE customer SET city = 'Pune' WHERE id = 4 RETURNING name, city;
DELETE FROM customer WHERE id = 6 RETURNING name;
```

Output:

```text
 id | name  | joined
----+-------+--------
  6 | Farah |

 name | city
------+------
 Dev  | Pune

 name
-------
 Farah
```

<code>RETURNING</code> shows what was touched. PostgreSQL and SQLite have it. Other systems have their own way or only part of it.

<callout icon="⚠️" color="red_bg">
<b>The most expensive missing word in SQL is WHERE.</b> <code>UPDATE customer SET city = 'Pune'</code> moves everybody to Pune. A safe habit: first write a <code>SELECT</code> with the same <code>WHERE</code>, look at the rows, then turn it into an <code>UPDATE</code>, inside a transaction.
</callout>


### Insert, or change if it is already there

This is called an <b>upsert</b>:

```sql
CREATE TABLE stock (item text PRIMARY KEY, n int);
INSERT INTO stock VALUES ('tea', 10);
INSERT INTO stock VALUES ('tea', 5), ('milk', 7) ON CONFLICT (item) DO UPDATE SET n = stock.n + excluded.n;
MERGE INTO stock s USING (VALUES ('tea', 0), ('cocoa', 3)) AS new(item, n) ON s.item = new.item
  WHEN MATCHED AND new.n = 0 THEN DELETE
  WHEN NOT MATCHED THEN INSERT VALUES (new.item, new.n);
SELECT * FROM stock ORDER BY item;
```

Output:

```text
 item  | n
-------+---
 cocoa | 3
 milk  | 7
```

<code>MERGE</code> is the standard command and can also delete. MySQL writes <code>ON DUPLICATE KEY UPDATE</code>.

### DELETE, TRUNCATE or DROP?

| | Removes | Can be undone in a transaction? | Speed |
| --- | --- | --- | --- |
| <code>DELETE</code> | The rows you choose | Yes | Slow for very many rows |
| <code>TRUNCATE</code> | All rows, the table stays | PostgreSQL yes, MySQL and Oracle no | Very quick |
| <code>DROP</code> | Rows and table | PostgreSQL yes, MySQL and Oracle no | Very quick |

---

## Confirming: transactions

A <b>transaction</b> bundles several changes into one. Either all happen or none.

```sql
CREATE TABLE account (name text PRIMARY KEY, money int CHECK (money >= 0));
INSERT INTO account VALUES ('Asha', 100), ('Ben', 50);
BEGIN;
  UPDATE account SET money = money + 500 WHERE name = 'Ben';
  UPDATE account SET money = money - 500 WHERE name = 'Asha';
ROLLBACK;
SELECT * FROM account ORDER BY name;
BEGIN;
  UPDATE account SET money = money + 30 WHERE name = 'Ben';
  SAVEPOINT halfway;
  UPDATE account SET money = 0;
  ROLLBACK TO SAVEPOINT halfway;
  UPDATE account SET money = money - 30 WHERE name = 'Asha';
COMMIT;
SELECT * FROM account ORDER BY name;
```

Output:

```text
ERROR:  new row for relation "account" violates check constraint "account_money_check"
 name | money
------+-------
 Asha |   100
 Ben  |    50

 name | money
------+-------
 Asha |    70
 Ben  |    80
```

First Ben got 500, then the rule "not below zero" stopped Asha's side, and <code>ROLLBACK</code> took Ben's money back too. In the second transaction a <code>SAVEPOINT</code> rescued us from a silly statement.

What happens when many transactions run at the same time is a large topic of its own: [Database Transactions](/wiki/system-design/database-transactions) and [Database Isolation Levels](/wiki/system-design/database-isolation-levels).

---

## Permitting: GRANT and REVOKE

```sql
GRANT SELECT ON customer TO reporting;
GRANT SELECT, INSERT ON orders TO shop_app;
REVOKE INSERT ON orders FROM shop_app;
```

Give each program its own user with only the rights it needs. A reporting tool does not have to be able to delete anything.

---

## Good and less good sides of SQL

- <b>Good:</b> short, very widely known, almost unchanged for decades, and the database does the clever work.
- <b>Less good:</b> the dialects differ, long queries become hard to read, and it is easy to write something correct and terribly slow.

---

## Common mistakes

- <b>UPDATE or DELETE without WHERE.</b>
- <b>SELECT * in programs.</b> It fetches too much, and breaks when someone adds a column.
- <b>Double quotes for text.</b> In standard SQL <code>'Pune'</code> is text, and <code>"Pune"</code> is the name of a column.
- <b>Building SQL by gluing in user input.</b> That is the door for SQL injection: [Common Web Attacks and How to Stop Them](/wiki/computer-science/common-web-attacks-and-how-to-stop-them).
- <b>Expecting an order</b> without <code>ORDER BY</code>.

---

## Deep dive (interview Q&A)

<toggle>
In which order is a query carried out?

FROM and joins, WHERE, GROUP BY, HAVING, SELECT, DISTINCT, ORDER BY, LIMIT. In thought, at least: the optimiser may rearrange things if the result stays the same.
</toggle>

<toggle>
What is the difference between WHERE and HAVING?

WHERE filters rows before grouping. HAVING filters groups afterwards.
</toggle>

<toggle>
What is the difference between DELETE, TRUNCATE and DROP?

DELETE removes chosen rows. TRUNCATE empties the whole table quickly. DROP removes the table itself.
</toggle>

<toggle>
What does declarative mean?

You state what the result should be. The database decides how to compute it.
</toggle>

<toggle>
What is an upsert?

Insert a row, or update it if the key already exists, in one safe step.
</toggle>

---

## Interview cheatsheet

- DDL structure, DML content, DQL questions, DCL rights, TCL transactions.
- FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT.
- SELECT first, then UPDATE with the same WHERE.
- 'text', "name".
- BEGIN … COMMIT or ROLLBACK.

## Where this leads

- [SQL Joins](/wiki/computer-science/sql-joins), [SQL Functions and GROUP BY](/wiki/computer-science/sql-functions-and-group-by), [Indexes from the Query's Side](/wiki/computer-science/indexes-from-the-querys-side): the three next steps
- [Database Transactions](/wiki/system-design/database-transactions): what COMMIT really promises
- [Read Patterns: Fetching Data & Write Patterns: Mutating Data](/wiki/system-design/read-patterns-fetching-data-write-patterns-mutating-data): how these few commands shape a whole system

Sources: [PostgreSQL SELECT](https://www.postgresql.org/docs/current/sql-select.html), [table expressions](https://www.postgresql.org/docs/current/queries-table-expressions.html). All statements except the GRANT examples were run in PostgreSQL 16.
