---
title: "Normalisation"
slug: "normalisation"
section: "Databases & SQL"
group: "Database Theory"
order: 4007
icon: "🧹"
cover: "https://images.unsplash.com/photo-1644365978673-4854e5634ca1"
coverPosition: "50%"
---

<callout icon="🧹" color="purple_bg">
<b>Normalisation means storing every fact exactly once.</b>

- If a fact is written in ten places, one day it will be changed in nine
- The normal forms are steps: no lists in a cell, nothing that depends on half a key, nothing that depends on a non-key
- Third normal form is the usual goal. Going back on purpose, for speed, is called denormalising
</callout>


<table-of-contents />

---

## In plain words

You write your friend's phone number in your diary, on a note on the fridge, in your phone and in the back of a book. She gets a new number. You change it in two places. Next year you call the old one and wonder.

The cure: write it in <b>one</b> place, and everywhere else just write "Meera".

That is the whole idea of normalisation. The rest is only a method for spotting where a fact has been written down twice.

Where the comparison stops: looking up "Meera" costs you nothing. A database has to fetch the other row, which costs a little time. So there are moments when a copy is a sensible choice, as long as you know that you are making one.

---

## The problem, live

A shop writes everything in one wide table:

```sql
CREATE TABLE orders_wide (order_id int, customer text, city text, pin text, item text, price int, qty int);
INSERT INTO orders_wide VALUES
 (1, 'Asha', 'Pune',  '411001', 'Tea',    120, 2),
 (1, 'Asha', 'Pune',  '411001', 'Milk',    60, 1),
 (2, 'Ben',  'Delhi', '110001', 'Tea',    120, 1),
 (3, 'Asha', 'Pune',  '411001', 'Coffee', 300, 1);
UPDATE orders_wide SET city = 'Mumbai', pin = '400001' WHERE order_id = 3;
SELECT DISTINCT customer, city FROM orders_wide ORDER BY 1, 2;
```

Output:

```text
 customer |  city
----------+--------
 Asha     | Mumbai
 Asha     | Pune
 Ben      | Delhi
```

Where does Asha live now? The database does not know either. Three kinds of trouble have names:

- <b>Update anomaly:</b> one fact, several copies, one forgotten. Just seen.
- <b>Insert anomaly:</b> you want to add a new item to the price list, and cannot, because nobody has ordered it yet.
- <b>Delete anomaly:</b> Ben's order is cancelled, you delete the line, and Ben himself is gone.

---

## The tool: "determines"

If you know X, do you always know Y? Then <b>X determines Y</b>, written X → Y. This is a <b>functional dependency</b>.

- customer → city (in this shop, each customer has one address)
- item → price
- pin → city
- (order, item) → quantity

And not: city → customer, because many people live in Pune.

Dependencies come from the <b>meaning</b> of the data, not from the rows that happen to be there. You have to ask the people who know the business. But a program can at least tell you which ones the data contradicts:

```py
rows = [(1, "Asha", "Pune", "411001", "Tea", 120, 2), (1, "Asha", "Pune", "411001", "Milk", 60, 1),
        (2, "Ben", "Delhi", "110001", "Tea", 120, 1), (3, "Asha", "Pune", "411001", "Coffee", 300, 1), (3, "Asha", "Pune", "411001", "Tea", 120, 5)]
cols = ["order", "customer", "city", "pin", "item", "price", "qty"]
def determines(x, y):
    seen = {}
    return all(seen.setdefault(tuple(r[cols.index(c)] for c in x), r[cols.index(y)]) == r[cols.index(y)] for r in rows)
for x, y in ((["customer"], "city"), (["item"], "price"), (["order"], "customer"), (["order"], "qty"), (["item"], "qty"), (["order", "item"], "qty")):
    print(f"{' + '.join(x):<14} -> {y:<9}", "possible" if determines(x, y) else "NO, the data contradicts it")
```

Output:

```text
customer       -> city      possible
item           -> price     possible
order          -> customer  possible
order          -> qty       NO, the data contradicts it
item           -> qty       NO, the data contradicts it
order + item   -> qty       possible
```

---

## Step by step

### First normal form: one value per cell

No lists, no numbered columns such as <code>item1, item2, item3</code>, and every row can be identified by a key.

| Bad | Good |
| --- | --- |
| Order 1: "Tea x2, Milk x1" | Two rows, one for Tea and one for Milk |

### Second normal form: depend on the whole key

The key of our table is <b>(order, item)</b>. Quantity needs both. But the price depends on the item <b>alone</b>, and the customer on the order <b>alone</b>. Half a key is enough for them, so they do not belong here.

Take them out: a table of items, a table of orders.

If a key has only one column, second normal form is automatic.

### Third normal form: depend on nothing but the key

In the orders table we now have: order → customer → city. The city depends on the order only <b>by way of</b> the customer. Such a detour is called a <b>transitive</b> dependency. So customers get their own table.

There is a sentence that sums it up, well known among database people: each fact must be about the key, the whole key, and nothing but the key.

![From one wide table to four tidy ones](cs-normalise-steps.svg)

### Boyce-Codd normal form (BCNF): the strict version

For <b>every</b> dependency X → Y, X must be a key. Third normal form allows one small exception, when Y is itself part of some key.

A classic case: at a college each teacher teaches one subject, and a student has one teacher per subject. The table (student, subject, teacher) has the key (student, subject), but teacher → subject also holds, and the teacher alone is not a key. So "Mr Rao teaches physics" is repeated for every student. Split it into (teacher, subject) and (student, teacher).

There is a price: the rule "one teacher per subject for each student" can now no longer be checked with a simple key. That is why many people stop at third normal form.

Fourth and fifth normal form exist. They deal with independent lists in the same table, for example a person's languages and hobbies. If you give each list its own table from the start, you will hardly ever need them.

---

## The result

```sql
CREATE TABLE customer (id int PRIMARY KEY, name text, city text, pin text);
CREATE TABLE item     (id int PRIMARY KEY, name text, price int);
CREATE TABLE orders   (id int PRIMARY KEY, customer_id int REFERENCES customer);
CREATE TABLE line     (order_id int REFERENCES orders, item_id int REFERENCES item, qty int, price_paid int, PRIMARY KEY (order_id, item_id));
INSERT INTO customer VALUES (1, 'Asha', 'Pune', '411001'), (2, 'Ben', 'Delhi', '110001');
INSERT INTO item VALUES (1, 'Tea', 120), (2, 'Milk', 60), (3, 'Coffee', 300), (4, 'Cocoa', 250);
INSERT INTO orders VALUES (1, 1), (2, 2), (3, 1);
INSERT INTO line VALUES (1, 1, 2, 120), (1, 2, 1, 60), (2, 1, 1, 120), (3, 3, 1, 300);
UPDATE customer SET city = 'Mumbai', pin = '400001' WHERE id = 1;
SELECT o.id AS "order", c.name, c.city, i.name AS item, l.qty, l.qty * l.price_paid AS total
FROM orders o JOIN customer c ON c.id = o.customer_id JOIN line l ON l.order_id = o.id JOIN item i ON i.id = l.item_id
ORDER BY o.id, i.name;
```

Output:

```text
 order | name |  city  |  item  | qty | total
-------+------+--------+--------+-----+-------
     1 | Asha | Mumbai | Milk   |   1 |    60
     1 | Asha | Mumbai | Tea    |   2 |   240
     2 | Ben  | Delhi  | Tea    |   1 |   120
     3 | Asha | Mumbai | Coffee |   1 |   300
```

Asha moved with one update. Cocoa is in the price list although nobody has bought it. And with a join you get the wide table back whenever you want it: [SQL Joins](/wiki/computer-science/sql-joins).

Two details to think about:

- <code>pin → city</code> is still there. Strictly this calls for a table of postcodes. Most people leave it, because postcodes almost never move. That is a deliberate exception.
- <code>price_paid</code> looks like a copy of the price. It is not. It is a different fact: what the customer paid <b>that day</b>. The price list may change tomorrow, the bill may not.

---

## Going back on purpose

Every split has to be joined again when reading. If a page is read a million times a day and the data hardly changes, a stored copy may be worth it: a counter of likes, the author's name next to a post. This is <b>denormalising</b>.

The order matters: normalise first, measure, and copy only where it hurts. Then decide who keeps the copy up to date.

For analysis the balance is different. Warehouses keep wide tables on purpose, since old facts no longer change: [Data Modelling: Star Schema & Slowly Changing Dimensions](/wiki/system-design/data-modelling-star-schema-slowly-changing-dimensions).

---

## Common mistakes

- <b>Splitting everything into tiny tables.</b> A phone number does not need its own table if each person has exactly one.
- <b>Numbered columns</b> (<code>phone1, phone2</code>). The third phone is on its way.
- <b>Deleting "duplicates" that are different facts</b>, such as the price paid.
- <b>Denormalising from fear.</b> Joins over indexed keys are cheap.

---

## Deep dive (interview Q&A)

<toggle>
What is normalisation, in one sentence?

Splitting tables so that every fact is stored in exactly one place and depends on the key of its table.
</toggle>

<toggle>
Explain 1NF, 2NF and 3NF briefly.

1NF: one value per cell. 2NF: nothing depends on only a part of the key. 3NF: nothing depends on a column that is not a key.
</toggle>

<toggle>
What is the difference between 3NF and BCNF?

BCNF demands that the left side of every dependency is a key. 3NF accepts a dependency if the right side belongs to a candidate key.
</toggle>

<toggle>
When would you denormalise?

When measurements show that reading is too slow, the data is read far more often than changed, and there is a clear way to keep the copy correct.
</toggle>

<toggle>
What are the three anomalies?

Update: copies disagree. Insert: a fact cannot be stored without another one. Delete: removing one fact destroys another.
</toggle>

---

## Interview cheatsheet

- One fact, one place.
- X → Y: whoever knows X knows Y.
- 1 value per cell, 2 whole key, 3 nothing but the key.
- Normalise first, denormalise after measuring.
- History is not a duplicate.

## Where this leads

- [Data Modelling: Star Schema & Slowly Changing Dimensions](/wiki/system-design/data-modelling-star-schema-slowly-changing-dimensions): tables for analysis, deliberately not normalised
- [Pre-Computing Pattern](/wiki/system-design/pre-computing-pattern): keeping ready-made answers, the big version of a copy
- [SQL vs No SQL](/wiki/system-design/sql-vs-no-sql): document databases start from the other end and store together what is read together

Sources: [PostgreSQL on foreign keys](https://www.postgresql.org/docs/current/tutorial-fk.html). All statements were run in PostgreSQL 16.
