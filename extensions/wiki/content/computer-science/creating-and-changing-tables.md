---
title: "Creating and Changing Tables"
slug: "creating-and-changing-tables"
section: "Databases & SQL"
group: "SQL"
order: 4010
icon: "🧾"
cover: "https://images.unsplash.com/photo-1575364289437-fb1479d52732"
coverPosition: "50%"
---

<callout icon="🧾" color="blue_bg">
<b>A table is a promise about what may be in it. The more precise the promise, the fewer bugs you will have to look for later.</b>

- <b>Types</b> are the first rule: money is not a <code>float</code>, a date is not a text
- <b>Schema</b> is a folder for tables. <b>Database</b> is a cupboard full of folders
- <b>Changing</b> a large table is dangerous not because of the change but because of the <b>lock</b> it needs
</callout>


<table-of-contents />

---

## In plain words

You set up a filing cabinet.

- The <b>cabinet</b> is the database. You can only work in one at a time.
- The <b>drawers</b> are the schemas: "sales", "staff". You can give out keys for each drawer.
- The <b>forms</b> are the tables. Each form has printed boxes: name, date, amount.

If you print `Date: __/__/____` on the form, nobody writes "sometime in spring". That is exactly what a column type does.

And if you want an additional box on the form next year? Then you have to deal with a million forms that are already filled in. That is `ALTER TABLE`.

Where the comparison stops: you can write on paper what you like. The database refuses the form if the date is not a date.

---

## Creating a table

```sql
CREATE TABLE product (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,   -- counts by itself
  name       text NOT NULL,
  price      numeric(10,2) NOT NULL CHECK (price >= 0),
  tags       text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (name)
);
INSERT INTO product (name, price) VALUES ('Tea', 3.50), ('Cake', 4.20);
SELECT id, name, price, tags FROM product;
INSERT INTO product (name, price) VALUES ('Tea', 3.90);
INSERT INTO product (name, price) VALUES ('Water', 'cheap');
```

Output:

```text
 id | name | price | tags
----+------+-------+------
  1 | Tea  |  3.50 | {}
  2 | Cake |  4.20 | {}

ERROR:  duplicate key value violates unique constraint "product_name_key"
ERROR:  invalid input syntax for type numeric: "cheap"
```

The keys and rules (`PRIMARY KEY`, `CHECK`, `REFERENCES`) have their own page: [The Relational Model: Tables, Keys and Constraints](/wiki/computer-science/the-relational-model-tables-keys-and-constraints).

---

## Choosing the right type

| For | Take | Not | Why |
|---|---|---|---|
| Whole numbers | `int` (to 2.1 billion), `bigint` | | For ids of large tables use `bigint` straight away |
| <b>Money</b> | `numeric(12,2)`, or cents as `bigint` | `float` | See below |
| Measurements | `double precision` | `numeric` | Fast. Tiny inaccuracy does not matter |
| Text | `text` or `varchar(n)` | `char(n)` | `char` fills up with spaces |
| <b>Point in time</b> | `timestamptz` | `timestamp`, text | Otherwise nobody knows which time zone |
| Day | `date` | text | Otherwise "31/02" is possible |
| Yes or no | `boolean` | 'Y', 'N', 'yes' | |
| Free form | `jsonb` | text | Searchable |
| Unique across systems | `uuid` | | [Unique ID Generators](/wiki/system-design/unique-id-generators) |

```sql
CREATE TABLE a (f double precision, n numeric(10,2));
INSERT INTO a SELECT 0.10, 0.10 FROM generate_series(1, 1000);
SELECT sum(f) AS "with float", sum(n) AS "with numeric", sum(f) = 100 AS "float is 100?", sum(n) = 100 AS "numeric is 100?" FROM a;

SELECT * FROM (VALUES ('9'), ('10'), ('2')) t(number_as_text) ORDER BY number_as_text;
SELECT '2026-02-31'::date;
```

Output:

```text
    with float    | with numeric | float is 100? | numeric is 100?
------------------+--------------+---------------+-----------------
 99.9999999999986 |       100.00 | f             | t

 number_as_text
----------------
 10
 2
 9

ERROR:  date/time field value out of range: "2026-02-31"
```

A thousand times 10 cents is not 100 with `float`: [Binary, Bits and Bytes](/wiki/computer-science/binary-bits-and-bytes). And numbers stored as text sort as in a dictionary: 10 comes before 2.

---

## Database, schema, table

![Three boxes, one inside the other](cs-db-schema-table.svg)

```sql
CREATE SCHEMA sales;
CREATE SCHEMA staff;
CREATE TABLE sales.orders (id int, total int);
CREATE TABLE staff.orders (id int, instruction text);           -- same name, other folder: no problem
INSERT INTO sales.orders VALUES (1, 300);

SET search_path TO sales, public;                               -- where to look if no folder is given
SELECT * FROM orders;
SELECT table_schema, table_name FROM information_schema.tables WHERE table_schema IN ('sales','staff') ORDER BY 1;

ALTER TABLE staff.orders SET SCHEMA sales;                      -- move: fails, because the name is already there
DROP SCHEMA sales;                                              -- not empty: refused
DROP SCHEMA sales CASCADE;                                      -- with everything in it
DROP SCHEMA staff CASCADE;
```

Output:

```text
 id | total
----+-------
  1 |   300

 table_schema | table_name
--------------+------------
 sales        | orders
 staff        | orders

ERROR:  relation "orders" already exists in schema "sales"
ERROR:  cannot drop schema sales because other objects depend on it
NOTICE:  drop cascades to table orders
NOTICE:  drop cascades to table staff.orders
```

What are schemas for?

- <b>Order:</b> tables of one subject together
- <b>Rights:</b> one key per drawer
- <b>Several customers</b> in one database, each with a folder: [Multi-Tenant SaaS](/wiki/system-design/multi-tenant-saas)

### The products differ

| Task | PostgreSQL | MySQL | SQL Server |
|---|---|---|---|
| Folder inside a database? | Yes | <b>No.</b> `SCHEMA` and `DATABASE` mean the same | Yes |
| Change database | New connection (`\c name` in psql) | `USE name;` | `USE name;` |
| Rename database | `ALTER DATABASE a RENAME TO b` | No command. Create a new one and move the tables | `ALTER DATABASE a MODIFY NAME = b` |
| Move a table to another folder | `ALTER TABLE t SET SCHEMA new` | `RENAME TABLE a.t TO b.t` | `ALTER SCHEMA new TRANSFER old.t` |
| Default folder of a user | `ALTER ROLE u SET search_path = s` | | `ALTER USER u WITH DEFAULT_SCHEMA = s` |
| Counts by itself | `GENERATED ... AS IDENTITY` | `AUTO_INCREMENT` | `IDENTITY(1,1)` |

A command called `RENAME DATABASE` existed in MySQL for a short while and was removed, because it could lose data.

### Rights for a folder

```sql
CREATE SCHEMA sales; CREATE TABLE sales.orders (id int, total int); INSERT INTO sales.orders VALUES (1, 300);
DROP ROLE IF EXISTS reporter; CREATE ROLE reporter;
GRANT USAGE ON SCHEMA sales TO reporter;                                  -- may open the drawer
GRANT SELECT ON ALL TABLES IN SCHEMA sales TO reporter;                   -- may read what is in it today
ALTER DEFAULT PRIVILEGES IN SCHEMA sales GRANT SELECT ON TABLES TO reporter;   -- and what will be added later

SET ROLE reporter;
SELECT * FROM sales.orders;
DELETE FROM sales.orders;
RESET ROLE;
DROP SCHEMA sales CASCADE; DROP ROLE reporter;
```

Output:

```text
NOTICE:  role "reporter" does not exist, skipping
 id | total
----+-------
  1 |   300

ERROR:  permission denied for table orders
NOTICE:  drop cascades to table sales.orders
```

Three steps, and people regularly forget the third. Then the report fails on the day a new table is added.

---

## Changing a table

```sql
CREATE TABLE customer (id int PRIMARY KEY, name text);
INSERT INTO customer VALUES (1, 'Asha Rao'), (2, 'Ben Lee');

ALTER TABLE customer ADD COLUMN country text NOT NULL DEFAULT 'IN';
ALTER TABLE customer RENAME COLUMN name TO full_name;
ALTER TABLE customer ADD CONSTRAINT country_has_two_letters CHECK (length(country) = 2);
ALTER TABLE customer ALTER COLUMN id TYPE bigint;
SELECT * FROM customer ORDER BY id;
UPDATE customer SET country = 'India' WHERE id = 1;
```

Output:

```text
 id | full_name | country
----+-----------+---------
  1 | Asha Rao  | IN
  2 | Ben Lee   | IN

ERROR:  new row for relation "customer" violates check constraint "country_has_two_letters"
```

### Which changes are dangerous?

Every `ALTER TABLE` needs the table to itself for a moment. If the change only alters the plan, that takes milliseconds. If it has to rewrite <b>every row</b>, everybody waits until it is finished.

```sql
CREATE TABLE big AS SELECT i AS id, 'row ' || i AS t FROM generate_series(1, 200000) i;
CREATE FUNCTION rewritten(before oid) RETURNS text LANGUAGE sql AS $$ SELECT CASE WHEN pg_relation_filenode('big') = before THEN 'only the plan' ELSE 'EVERY ROW REWRITTEN' END $$;
SELECT pg_relation_filenode('big') AS f \gset
ALTER TABLE big ADD COLUMN a int;                          SELECT 'new empty column' AS change, rewritten(:f);
ALTER TABLE big ADD COLUMN b int NOT NULL DEFAULT 5;       SELECT 'new column with fixed default' AS change, rewritten(:f);
ALTER TABLE big ADD COLUMN c float DEFAULT random();       SELECT 'new column with random default' AS change, rewritten(:f);
SELECT pg_relation_filenode('big') AS f \gset
ALTER TABLE big ALTER COLUMN id TYPE bigint;               SELECT 'int becomes bigint' AS change, rewritten(:f);
SELECT pg_relation_filenode('big') AS f \gset
ALTER TABLE big DROP COLUMN a;                             SELECT 'drop a column' AS change, rewritten(:f);
```

Output:

```text
      change      |   rewritten
------------------+---------------
 new empty column | only the plan

            change             |   rewritten
-------------------------------+---------------
 new column with fixed default | only the plan

             change             |      rewritten
--------------------------------+---------------------
 new column with random default | EVERY ROW REWRITTEN

       change       |      rewritten
--------------------+---------------------
 int becomes bigint | EVERY ROW REWRITTEN

    change     |   rewritten
---------------+---------------
 drop a column | only the plan
```

(The trick: if the table is rewritten, it gets a new file.) The change from `int` to `bigint` is the well-known unpleasant one. It hits you exactly when the table has become large.

### Safely, in small steps

Renaming a column while two versions of the program are running at the same time breaks the older one. So you do it in stages, called <b>expand and contract</b>:

![Flow diagram: 1. Add the new column, 2. Program writes to both, 3. Copy old rows in small portions, 4. Program reads the new one, 5. Stop writing the old one, 6. Drop the old column](diagram:flow-903c9c4a6d4a.svg)

Each step can be undone. Every change is kept as a file in Git, with a number, and is carried out by a tool (Flyway, Liquibase, Alembic). These are <b>migrations</b>. How to roll them out in a large system: [Releases: Canary, Blue-Green, Rollback & Live Migrations](/wiki/system-design/releases-canary-blue-green-rollback-live-migrations).

And set a time limit, so that a change that has to wait does not block everybody behind it: `SET lock_timeout = '2s';`.

---

## Copies and temporary tables

```sql
CREATE TABLE orders (id int PRIMARY KEY, total int CHECK (total > 0));
INSERT INTO orders VALUES (1, 300), (2, 80);
CREATE TABLE copy_a AS SELECT * FROM orders;                      -- data yes, rules no
CREATE TABLE copy_b (LIKE orders INCLUDING ALL);                  -- rules yes, data no
CREATE TEMP TABLE only_mine AS SELECT * FROM orders WHERE total > 100;   -- gone when you log out
INSERT INTO copy_a VALUES (1, -5);  SELECT count(*) AS "copy_a takes nonsense" FROM copy_a;
INSERT INTO copy_b VALUES (1, -5);
```

Output:

```text
 copy_a takes nonsense
-----------------------
                     3

ERROR:  new row for relation "copy_b" violates check constraint "orders_total_check"
```

---

## Common mistakes

- <b>`float` for money.</b>
- <b>Dates as text.</b>
- <b>`varchar(255)` everywhere</b>, out of habit. 255 is not a meaningful number. In PostgreSQL `text` is just as fast.
- <b>`timestamp` without time zone.</b>
- <b>Names with capital letters or spaces.</b> Then you need quotation marks for ever: `"Order Date"`.
- <b>Making changes by hand in the running system</b> instead of with a migration.
- <b>`CREATE TABLE AS` and expecting the keys to come along.</b>

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between a database and a schema?

A database is a closed container, normally you work in one per connection. A schema is a namespace for tables inside it. In MySQL both words mean the same.
</toggle>

<toggle>
Why not use float for money?

It stores binary fractions, 0.1 cannot be represented exactly. Errors add up. Use numeric or whole cents.
</toggle>

<toggle>
Why can ALTER TABLE take a running system down?

It needs an exclusive lock. If the table has to be rewritten or the lock has to wait, all following queries queue up behind it.
</toggle>

<toggle>
How do you rename a column without downtime?

Expand and contract: add a new column, write to both, copy old data, switch reading, remove the old one.
</toggle>

<toggle>
What is the difference between CREATE TABLE AS and LIKE?

The first copies the result of a query without constraints. LIKE copies the structure, on request with all rules, but no data.
</toggle>

---

## Interview cheatsheet

- Money: numeric. Time: timestamptz. Id: bigint.
- Database > schema > table.
- USAGE + SELECT + default privileges.
- Cheap: adding a column. Expensive: changing its type.
- Expand and contract.

## Where this leads

- [The Relational Model: Tables, Keys and Constraints](/wiki/computer-science/the-relational-model-tables-keys-and-constraints): keys and rules
- [Indexes from the Query's Side](/wiki/computer-science/indexes-from-the-querys-side): making tables fast
- [Releases: Canary, Blue-Green, Rollback & Live Migrations](/wiki/system-design/releases-canary-blue-green-rollback-live-migrations): changes to the database without downtime
- [Multi-Tenant SaaS](/wiki/system-design/multi-tenant-saas): schemas for many customers

Sources: [PostgreSQL manual](https://www.postgresql.org/docs/current/), [MySQL bug tracker on RENAME DATABASE](https://bugs.mysql.com/bug.php?id=21741). The examples were run in PostgreSQL 16. The commands in the comparison table for MySQL and SQL Server were not.
