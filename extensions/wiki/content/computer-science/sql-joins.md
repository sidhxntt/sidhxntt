---
title: "SQL Joins"
slug: "sql-joins"
section: "Databases & SQL"
group: "SQL"
order: 4012
icon: "🤝"
cover: "https://images.unsplash.com/photo-1662539090599-b80030d26a32"
coverPosition: "50%"
---

<callout icon="🤝" color="green_bg">
<b>A join puts the rows of two tables side by side wherever they belong together.</b>

- The kind of join decides one thing only: what happens to rows <b>without</b> a partner
- <code>INNER</code> drops them. <code>LEFT</code> keeps those of the first table. <code>FULL</code> keeps all
- The most common mistake is not a missing row but too many: a row with three partners appears three times
</callout>


<table-of-contents />

---

## In plain words

You have two lists for a party: a list of guests, and a list of who brings which dish. You want one list: guest and dish.

You go through the guests and look up each one in the dish list.

- Only those who bring something: <b>inner join</b>.
- All guests, with an empty space for those who bring nothing: <b>left join</b>.
- All dishes, even the one where nobody wrote a name: <b>right join</b>.
- Everything from both lists: <b>full join</b>.
- And if Asha brings two dishes, she appears <b>twice</b>. That surprises people every time.

Where the comparison stops: you match by the name in your head and forgive a spelling mistake. The database compares exactly.

---

## All kinds at one glance

![Same two tables, four kinds of join](cs-join-kinds.svg)

Here are the tables:

```sql
CREATE TABLE customer (id int PRIMARY KEY, name text);
CREATE TABLE orders (id int PRIMARY KEY, customer_id int, total int);
INSERT INTO customer VALUES (1,'Asha'),(2,'Ben'),(3,'Chen');
INSERT INTO orders VALUES (10,1,300),(11,1,120),(12,2,80),(13,NULL,45);
SELECT c.name, o.id AS "order", o.total FROM customer c JOIN orders o ON o.customer_id = c.id ORDER BY o.id;
```

Output:

```text
 name | order | total
------+-------+-------
 Asha |    10 |   300
 Asha |    11 |   120
 Ben  |    12 |    80
```

Asha appears twice, because she has two orders. Chen has none and is missing. Order 13 (paid in cash, no customer) is missing too. Now all kinds:

```sql
SELECT c.name, o.id AS "order" FROM customer c LEFT JOIN orders o ON o.customer_id = c.id ORDER BY c.id, o.id;
SELECT c.name, o.id AS "order" FROM customer c RIGHT JOIN orders o ON o.customer_id = c.id ORDER BY o.id;
SELECT c.name, o.id AS "order" FROM customer c FULL JOIN orders o ON o.customer_id = c.id ORDER BY c.id, o.id;
```

Output:

```text
 name | order
------+-------
 Asha |    10
 Asha |    11
 Ben  |    12
 Chen |

 name | order
------+-------
 Asha |    10
 Asha |    11
 Ben  |    12
      |    13

 name | order
------+-------
 Asha |    10
 Asha |    11
 Ben  |    12
 Chen |
      |    13
```

| Kind | Rows without a partner on the left | On the right |
| --- | --- | --- |
| <code>[INNER] JOIN</code> | Dropped | Dropped |
| <code>LEFT [OUTER] JOIN</code> | Kept, filled with NULL | Dropped |
| <code>RIGHT [OUTER] JOIN</code> | Dropped | Kept |
| <code>FULL [OUTER] JOIN</code> | Kept | Kept |
| <code>CROSS JOIN</code> | Everyone with everyone, no condition | |

In practice you need <code>INNER</code> and <code>LEFT</code> 95% of the time. A <code>RIGHT JOIN</code> is a <code>LEFT JOIN</code> with the tables swapped, and most people find the left version easier to read. MySQL has no <code>FULL JOIN</code>.

---

## Useful patterns

### Who has none?

Keep everyone, then pick those whose partner is empty. This is called an <b>anti join</b>:

```sql
SELECT c.name FROM customer c LEFT JOIN orders o ON o.customer_id = c.id WHERE o.id IS NULL;
SELECT c.name FROM customer c WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id);
SELECT c.name FROM customer c WHERE c.id NOT IN (SELECT customer_id FROM orders);
```

Output:

```text
 name
------
 Chen

 name
------
 Chen

 name
------
```

The first two agree: Chen. The third finds <b>nobody</b>, because one order has <code>NULL</code> as customer. "Is 3 not in (1, 1, 2, unknown)?" The answer is "unknown". So prefer <code>NOT EXISTS</code>.

### What is missing on either side?

Useful for comparing two lists, for instance after moving data. A full join, then only the rows where one half is empty:

```sql
CREATE TABLE old_list (id INT, name TEXT); CREATE TABLE new_list (id INT, name TEXT);
INSERT INTO old_list VALUES (1, 'Ana'), (2, 'Ben'), (3, 'Cleo'); INSERT INTO new_list VALUES (2, 'Ben'), (3, 'Cleo'), (4, 'Dev');
SELECT o.name AS "only old", n.name AS "only new" FROM old_list o FULL JOIN new_list n ON n.id = o.id WHERE o.id IS NULL OR n.id IS NULL;
```

Output:

```text
 only old | only new
----------+----------
 Ana      |
          | Dev
```

### A table with itself

Employees and their bosses are in the same table. Give it two names:

```sql
CREATE TABLE staff (id int, name text, boss_id int);
INSERT INTO staff VALUES (1,'Esha',NULL),(2,'Asha',1),(3,'Ben',1),(4,'Chen',2);
SELECT s.name, b.name AS boss FROM staff s LEFT JOIN staff b ON b.id = s.boss_id ORDER BY s.id;
SELECT a.name AS first, b.name AS second FROM staff a JOIN staff b ON a.boss_id = b.boss_id AND a.id < b.id;
```

Output:

```text
 name | boss
------+------
 Esha |
 Asha | Esha
 Ben  | Esha
 Chen | Asha

 first | second
-------+--------
 Asha  | Ben
```

This is a <b>self join</b>. The second query finds pairs with the same boss. The condition <code>a.id < b.id</code> avoids "Asha with Asha" and the same pair twice.

### Not only equals

The condition may be anything. A join on equality is called an <b>equi join</b>, one with any comparison a <b>theta join</b>:

```sql
CREATE TABLE exam (name text, points int); INSERT INTO exam VALUES ('Asha',91),('Ben',67),('Chen',78);
CREATE TABLE grade (letter text, low int, high int); INSERT INTO grade VALUES ('A',85,100),('B',70,84),('C',50,69);
SELECT e.name, g.letter FROM exam e JOIN grade g ON e.points BETWEEN g.low AND g.high ORDER BY 1;
```

Output:

```text
 name | letter
------+--------
 Asha | A
 Ben  | C
 Chen | B
```

### All combinations

<code>CROSS JOIN</code> pairs every row with every row: 3 sizes and 4 colours make 12 products. Two tables of 10,000 rows make 100 million, which is what you get by accident when you forget the condition.

A <code>NATURAL JOIN</code> joins by all columns that happen to have the same name. If someone adds a column <code>created_at</code> to both tables next year, your result changes silently. Avoid it. <code>JOIN ... USING (customer_id)</code> is the safe short form.

---

## Two traps that everybody falls into once

### ON or WHERE?

You want all customers, with their orders above 100:

```sql
CREATE TABLE customer (id int PRIMARY KEY, name text); CREATE TABLE orders (id int, customer_id int, total int);
INSERT INTO customer VALUES (1,'Asha'),(2,'Ben'),(3,'Chen'); INSERT INTO orders VALUES (10,1,300),(11,1,120),(12,2,80);
SELECT c.name, o.total FROM customer c LEFT JOIN orders o ON o.customer_id = c.id AND o.total > 100 ORDER BY 1, 2;
SELECT c.name, o.total FROM customer c LEFT JOIN orders o ON o.customer_id = c.id WHERE o.total > 100 ORDER BY 1, 2;
```

Output:

```text
 name | total
------+-------
 Asha |   120
 Asha |   300
 Ben  |
 Chen |

 name | total
------+-------
 Asha |   120
 Asha |   300
```

In the second version <code>WHERE</code> throws out the rows with NULL afterwards. Your <code>LEFT JOIN</code> has become an <code>INNER JOIN</code>.

Rule: conditions on the <b>right</b> table of a left join belong in <code>ON</code>.

### The multiplied sum

A customer has 2 orders and 3 addresses. Join both, and you get 2 × 3 = 6 rows:

```sql
CREATE TABLE address (customer_id int, city text); INSERT INTO address VALUES (1,'Pune'),(1,'Goa'),(1,'Delhi');
SELECT sum(o.total) AS wrong FROM customer c JOIN orders o ON o.customer_id = c.id JOIN address a ON a.customer_id = c.id WHERE c.id = 1;
SELECT o.sum AS right, a.n AS addresses FROM (SELECT customer_id, sum(total) FROM orders GROUP BY 1) o JOIN (SELECT customer_id, count(*) n FROM address GROUP BY 1) a USING (customer_id) WHERE customer_id = 1;
```

Output:

```text
 wrong
-------
  1260

 right | addresses
-------+-----------
   420 |         3
```

1,260 in place of 420. No error, no warning, just a wrong report. Add up first, then join. If a sum looks too high, look for a join that multiplies.

---

## How the database does it

You write the same <code>JOIN</code>, and the database chooses one of three methods:

| Method | Works like | Good when |
| --- | --- | --- |
| <b>Nested loop</b> | For each row on the left, look up the partner on the right | One side is small, the other has an index |
| <b>Hash join</b> | Put the smaller table into a hash table, then run through the larger one | Large tables, no order, equality |
| <b>Merge join</b> | Sort both sides, then walk along them together | Both sides already sorted |

```py
import time, random
random.seed(1); n = 3000
customers = [(i, f"c{i}") for i in range(n)]; orders = [(random.randrange(n), k) for k in range(n)]
def nested(): return sorted((name, k) for i, name in customers for cid, k in orders if cid == i)
def hashed():
    table = dict(customers); return sorted((table[cid], k) for cid, k in orders)
def merged():
    a, b, out, i = sorted(customers), sorted(orders), [], 0
    for cid, k in b:
        while a[i][0] < cid: i += 1
        out.append((a[i][1], k))
    return sorted(out)
res = []
for f in (nested, hashed, merged): t = time.perf_counter(); res.append(f()); print(f"{f.__name__:<7}{(time.perf_counter() - t) * 1000:8.1f} ms")
print("all three agree:", res[0] == res[1] == res[2])
```

Output:

```text
nested    160.3 ms
hashed      1.1 ms
merged      1.1 ms
all three agree: True
```

3,000 rows on each side mean 9 million comparisons for the simple loop without an index. That is why an index on the foreign key matters so much: [Indexes from the Query's Side](/wiki/computer-science/indexes-from-the-querys-side).

---

## Common mistakes

- <b>A condition on the right table in <code>WHERE</code></b> after a <code>LEFT JOIN</code>.
- <b>Joining two "many" tables</b> and then adding up.
- <b><code>DISTINCT</code> as a plaster.</b> If duplicates appear, find out which join produces them.
- <b><code>NOT IN</code> with NULLs.</b>
- <b>No index on the foreign key.</b> PostgreSQL does not make one for you.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between an INNER and a LEFT JOIN?

INNER returns only rows with a partner on both sides. LEFT returns all rows of the first table, with NULL where there is no partner.
</toggle>

<toggle>
How do you find customers without orders?

LEFT JOIN and <code>WHERE o.id IS NULL</code>, or NOT EXISTS. Not NOT IN, if the column can hold NULL.
</toggle>

<toggle>
Can a LEFT JOIN return more rows than the left table has?

Yes. A left row with several partners appears once for each.
</toggle>

<toggle>
Condition in ON or in WHERE: is there a difference?

Not for an inner join. For a left join, yes: ON decides who counts as a partner, WHERE removes finished rows, including the ones filled with NULL.
</toggle>

<toggle>
When does the database choose a hash join?

For large tables joined by equality, when no useful index or order exists and the smaller side fits into memory.
</toggle>

---

## Interview cheatsheet

- Inner: both. Left: all of the first. Full: all. Cross: everyone with everyone.
- Right-hand condition of a left join → ON.
- Without a partner: NOT EXISTS.
- Add up first, then join.
- Nested loop, hash, merge.

## Where this leads

- [Database Partitioning](/wiki/system-design/database-partitioning): joins get expensive when the two rows live on different machines
- [Data Modelling: Star Schema & Slowly Changing Dimensions](/wiki/system-design/data-modelling-star-schema-slowly-changing-dimensions): a layout designed so that joins stay simple
- [Indexes from the Query's Side](/wiki/computer-science/indexes-from-the-querys-side): making joins quick

Sources: [PostgreSQL on table expressions](https://www.postgresql.org/docs/current/queries-table-expressions.html). All statements were run in PostgreSQL 16, the join methods in Python.
