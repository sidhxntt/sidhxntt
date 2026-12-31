---
title: "Codd's Rules"
slug: "codds-rules"
section: "Databases & SQL"
group: "Database Theory"
order: 4006
icon: "📐"
cover: "https://images.unsplash.com/photo-1586362980607-97e9e8ff8685"
coverPosition: "50%"
---

<callout icon="📐" color="orange_bg">
<b>In 1985 Edgar Codd wrote a checklist: when may a database call itself relational? There are thirteen points, and they are called the twelve rules.</b>

- He counted from <b>0 to 12</b>
- The core: <b>everything</b> is a table, even the plan itself, and nobody gets round the rules by a back door
- Read strictly, no well-known product fulfils all of them. The most difficult are rules 6 and 9
</callout>


<table-of-contents />

---

## In plain words

Around 1980 "relational" was a fashionable word, like "AI" today. Everyone wrote it on the box, even if there was an old product inside. Codd, who had invented the relational model in 1970 at IBM, was annoyed. So he published a test in the magazine Computerworld.

It is like a list for "Is this really wholemeal bread?" Not: does it taste good? But: what is inside, and what is not?

Where the comparison stops: with bread the law checks it. Codd's rules bind nobody. They are a measuring stick, and a very good way to understand what the relational model is actually about.

---

## The rules in four groups

![Thirteen rules, four ideas](cs-codd-groups.svg)

### Everything is a table

| No. | Name | In simple words | Today |
|---|---|---|---|
| <b>0</b> | Foundation | A relational system manages its data <b>entirely</b> by relational means | Basically yes |
| <b>1</b> | Information | Every piece of information is a value in a table. No hidden order, no pointers | Yes |
| <b>2</b> | Guaranteed access | Every value can be reached with <b>table + primary key + column</b> | Yes, if you have set a primary key |
| <b>3</b> | Missing values | `NULL` means "unknown", the same everywhere, different from 0 and from an empty text | Yes. Oracle is an exception: it treats an empty text as NULL |
| <b>4</b> | Catalogue | The description of the tables is itself kept in tables | Yes |

### One language for everything

| No. | Name | In simple words | Today |
|---|---|---|---|
| <b>5</b> | Comprehensive language | At least one language that can do everything: define, ask, change, permit, set rules, transactions | Yes: SQL |
| <b>6</b> | Updating views | Every view that <b>can</b> in theory be updated can be updated | <b>Only partly.</b> Simple views yes |
| <b>7</b> | Whole sets | Insert, change and delete also work for many rows at once | Yes |

### Independence

| No. | Name | In simple words | Today |
|---|---|---|---|
| <b>8</b> | Physical independence | New storage, new index: programs notice nothing | Yes |
| <b>9</b> | Logical independence | Tables restructured without loss: programs notice nothing | <b>Only partly</b>, with views |
| <b>10</b> | Integrity | Rules live in the database, not in the programs | Yes, if you use them |
| <b>11</b> | Distribution | Whether the data are on one computer or on ten, the query stays the same | Depends on the product |

### No back door

| No. | Name | In simple words | Today |
|---|---|---|---|
| <b>12</b> | Non-subversion | If there is a low-level way in, it must not get round the rules | Mostly. Bulk loading with rules switched off is a known hole |

---

## Tried out

```sql
-- Rule 4: the catalogue is a table and can be asked like any other
CREATE TABLE customer (id int PRIMARY KEY, name text NOT NULL, city text);
CREATE TABLE orders (id int PRIMARY KEY, customer_id int REFERENCES customer, total int CHECK (total > 0));
SELECT table_name, count(*) AS columns FROM information_schema.columns WHERE table_schema = 'public' GROUP BY 1 ORDER BY 1;

-- Rule 3: NULL is neither zero nor an empty text, and it is not equal to itself
SELECT NULL = NULL AS "is it equal?", '' IS NULL AS "is empty text null?", 0 IS NULL AS "is zero null?";

-- Rule 7: a thousand rows with one command
INSERT INTO customer SELECT i, 'person ' || i, CASE WHEN i % 2 = 0 THEN 'Pune' END FROM generate_series(1, 1000) i;
WITH changed AS (UPDATE customer SET city = 'Delhi' WHERE city = 'Pune' RETURNING 1) SELECT count(*) AS changed FROM changed;

-- Rule 10: the rule belongs to the table, not to the program
INSERT INTO orders VALUES (1, 1, -5);
```

Output:

```text
 table_name | columns
------------+---------
 customer   |       3
 orders     |       3

 is it equal? | is empty text null? | is zero null?
--------------+---------------------+---------------
              | f                   | f

 changed
---------
     500

ERROR:  new row for relation "orders" violates check constraint "orders_total_check"
```

### Rule 6: which views can be updated?

```sql
CREATE TABLE customer (id int PRIMARY KEY, name text, city text);
INSERT INTO customer VALUES (1, 'Asha', 'Pune'), (2, 'Ben', 'Delhi'), (3, 'Chen', 'Pune');
CREATE VIEW pune AS SELECT id, name FROM customer WHERE city = 'Pune';
CREATE VIEW per_city AS SELECT city, count(*) AS people FROM customer GROUP BY city;

UPDATE pune SET name = 'Asha R.' WHERE id = 1;            -- clear which row is meant
SELECT * FROM customer WHERE id = 1;
UPDATE per_city SET people = 5 WHERE city = 'Pune';       -- which three people should be invented?
```

Output:

```text
 id |  name   | city
----+---------+------
  1 | Asha R. | Pune

ERROR:  cannot update view "per_city"
```

With `per_city` an update is impossible <b>in theory</b>: nobody knows what the new customers are called. That does not violate the rule. A view with a join would often be possible in theory, but PostgreSQL refuses it. <b>That</b> does violate it. For such cases there are `INSTEAD OF` triggers: [Triggers and Stored Procedures](/wiki/computer-science/triggers-and-stored-procedures).

---

## What the rules teach you today

- <b>Rule 2:</b> every table needs a primary key.
- <b>Rule 4:</b> do not write lists of tables by hand. Ask the catalogue.
- <b>Rule 7:</b> think in sets. One `UPDATE` instead of a loop over 1,000 rows.
- <b>Rule 9:</b> give other teams views, not your raw tables.
- <b>Rule 10:</b> put rules into the database. Programs come and go, the data stay.
- <b>Rule 12:</b> after bulk loading with rules switched off, check the data again.

And <b>non-relational</b> databases break several of the rules on purpose. A document database stores nested objects (rule 1), often leaves rules to the program (rule 10), and gains flexibility from that. That is no mistake but a trade: [SQL vs No SQL](/wiki/system-design/sql-vs-no-sql).

---

## Common mistakes

- <b>Reciting twelve and forgetting rule 0.</b>
- <b>Swapping 8 and 9.</b> 8 = physical (storage), 9 = logical (tables).
- <b>"Our database fulfils all of Codd's rules."</b> Textbooks disagree on how strictly to read them. Read literally, rules 6 and 9 are fulfilled by none of the usual products.
- <b>Confusing Codd's rules with the normal forms.</b> The rules judge the <b>software</b>, the normal forms judge <b>your tables</b>: [Normalisation](/wiki/computer-science/normalisation).

---

## Deep dive (interview Q&A)

<toggle>
What are Codd's rules for?

They describe what a database management system must be able to do to count as fully relational.
</toggle>

<toggle>
How many are there?

Thirteen, numbered 0 to 12, known as the twelve rules.
</toggle>

<toggle>
What does the information rule say?

All information is represented in exactly one way: as values in tables.
</toggle>

<toggle>
Which rules are fulfilled least well?

Updating all theoretically updatable views (6) and logical data independence (9).
</toggle>

<toggle>
What does the non-subversion rule demand?

A low-level interface must not be able to get round the integrity rules.
</toggle>

---

## Interview cheatsheet

- 0 to 12 = thirteen.
- Values in tables, table + key + column.
- Catalogue is a table too.
- 8 physical, 9 logical, 10 rules in the database, 11 distribution.
- Weak points: 6 and 9.

## Where this leads

- [The Relational Model: Tables, Keys and Constraints](/wiki/computer-science/the-relational-model-tables-keys-and-constraints): the model itself
- [Views and Materialised Views](/wiki/computer-science/views-and-materialised-views): rules 6 and 9 in practice
- [SQL vs No SQL](/wiki/system-design/sql-vs-no-sql): when you give up some of the rules on purpose

Sources: [Codd's 12 rules, Computerworld](https://www.computerworld.com/article/1381158/codd-s-12-rules.html), [Wikipedia on Codd's rules](https://en.wikipedia.org/wiki/Codd%27s_12_rules). The SQL examples were run in PostgreSQL 16.
