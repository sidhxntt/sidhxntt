---
title: "Data Models, Schemas and Data Independence"
slug: "data-models-schemas-and-data-independence"
section: "Databases & SQL"
group: "Database Theory"
order: 4002
icon: "🏗️"
cover: "https://images.unsplash.com/photo-1681913616739-4236c46ff18b"
coverPosition: "50%"
---

<callout icon="🏗️" color="blue_bg">
<b>A data model is the way you think about data. A schema is the plan for one particular database. An instance is what is in it right now.</b>

- <b>Three levels:</b> what the user sees, what the tables look like, how it lies on the disk
- <b>Data independence:</b> change one level without the others noticing
- That is why a query from ten years ago still runs, although the disk, the index and half the columns are new
</callout>


<table-of-contents />

---

## In plain words

You want to build a house.

- First you decide <b>what kind</b> of house: made of wood, of brick, or a tent. That is the <b>data model</b>.
- Then the architect draws the <b>plan</b> for this one house: three rooms, one bath. That is the <b>schema</b>.
- Then people move in, buy furniture, throw some out. What stands in it today is the <b>instance</b>. It changes every day, the plan hardly ever.

And there are three views of the same house. The guest sees the living room. The architect sees the floor plan. The electrician sees the cables in the wall. The electrician can lay new cables, and the guest notices nothing. That is <b>data independence</b>.

Where the comparison stops: you can rebuild a real house only with noise and dust. A good database lets you change the cables while the guests are sitting on the sofa.

---

## Data models: ways of thinking

| Model | Idea | Example | Weakness |
|---|---|---|---|
| <b>Flat</b> | One single long list | A CSV file, a spreadsheet | Everything is written many times |
| <b>Hierarchical</b> | A tree: each child has one parent | IBM IMS (1960s), XML, folders | A child with two parents does not fit |
| <b>Network</b> | Records with pointers, several parents allowed | CODASYL databases (1970s) | You must know the paths |
| <b>Relational</b> | Tables. Connections through equal values | PostgreSQL, MySQL, Oracle | Nested things need several tables |
| <b>Entity-relationship</b> | Things, and relationships between them | Used for planning, not for storing: [ER Modelling](/wiki/computer-science/er-modelling) | |
| <b>Document</b> | One nested object per thing | MongoDB, JSON | The same fact in many documents |
| <b>Graph</b> | Dots and lines | Neo4j | Sums over everything are not its strength |

The relational model won because you ask <b>what</b> you want and not <b>how</b> to get there: [The Relational Model: Tables, Keys and Constraints](/wiki/computer-science/the-relational-model-tables-keys-and-constraints). Which model suits which system is a question of its own: [Types Of Databases](/wiki/system-design/types-of-databases).

### The same facts in three models

```py
flat = [("Asha", "Pune", "tea", 3), ("Asha", "Pune", "cake", 5), ("Ben", "Delhi", "tea", 3)]

customers = {1: ("Asha", "Pune"), 2: ("Ben", "Delhi")}                # relational: each fact once
orders = [(1, "tea", 3), (1, "cake", 5), (2, "tea", 3)]

documents = [{"name": "Asha", "city": "Pune", "orders": [{"item": "tea", "price": 3}, {"item": "cake", "price": 5}]},
             {"name": "Ben", "city": "Delhi", "orders": [{"item": "tea", "price": 3}]}]

print("Asha moves to Goa. Places that have to be changed:")
print("  flat:      ", sum(row[0] == "Asha" for row in flat))
print("  relational:", sum(c[0] == "Asha" for c in customers.values()))
print("  document:  ", sum(d["name"] == "Asha" for d in documents))
print("Tea now costs 4. Places that have to be changed:")
print("  flat:      ", sum(row[2] == "tea" for row in flat))
print("  relational:", sum(o[1] == "tea" for o in orders), "(a table of its own for the prices would make it 1)")
print("  document:  ", sum(o["item"] == "tea" for d in documents for o in d["orders"]))
```

Output:

```text
Asha moves to Goa. Places that have to be changed:
  flat:       2
  relational: 1
  document:   1
Tea now costs 4. Places that have to be changed:
  flat:       2
  relational: 2 (a table of its own for the prices would make it 1)
  document:   2
```

The more places, the greater the risk that one is forgotten. How to get to "each fact once": [Normalisation](/wiki/computer-science/normalisation).

---

## Three levels

![Each level only knows the one below it](cs-three-levels.svg)

| Level | Question | Who | Example |
|---|---|---|---|
| <b>External</b> (view) | What does this user see? | Users, programs | A view "my orders", without the purchase price |
| <b>Conceptual</b> (logical) | Which tables, columns, rules? | Designers, developers | `customer(id, name, city)` |
| <b>Internal</b> (physical) | How does it lie on the disk? | Database, administrator | Pages, indexes, compression |

This division comes from an American committee (ANSI/SPARC, 1970s) and is still the usual way of explaining it.

---

## Data independence

### Physical: change below, nobody notices above

Other disks, a new index, a different order on the disk. The query stays exactly the same, word for word:

```sql
CREATE TABLE customer (id int, name text, city text);
INSERT INTO customer SELECT i, 'person ' || i, 'city ' || i % 500 FROM generate_series(1, 50000) i;
ANALYZE customer;
EXPLAIN (COSTS OFF) SELECT name FROM customer WHERE id = 777;
CREATE INDEX ON customer (id);
EXPLAIN (COSTS OFF) SELECT name FROM customer WHERE id = 777;
```

Output:

```text
      QUERY PLAN
----------------------
 Seq Scan on customer
   Filter: (id = 777)

                  QUERY PLAN
----------------------------------------------
 Index Scan using customer_id_idx on customer
   Index Cond: (id = 777)
```

Same question, a completely different way to the answer. Nobody had to change a program.

### Logical: change the tables, programs keep running

This is harder. The means for it is the <b>view</b>: a table that is really a stored query: [Views and Materialised Views](/wiki/computer-science/views-and-materialised-views).

```sql
CREATE TABLE customer (id int PRIMARY KEY, name text, city text);
INSERT INTO customer VALUES (1, 'Asha', 'Pune'), (2, 'Ben', 'Delhi'), (3, 'Chen', 'Pune');

-- Later: towns get a table of their own. Old programs still ask for customer(id, name, city)
CREATE TABLE town (id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text UNIQUE);
INSERT INTO town (name) SELECT DISTINCT city FROM customer ORDER BY city;
ALTER TABLE customer RENAME TO person;
ALTER TABLE person ADD COLUMN town_id int REFERENCES town;
UPDATE person SET town_id = town.id FROM town WHERE town.name = person.city;
ALTER TABLE person DROP COLUMN city;
CREATE VIEW customer AS SELECT p.id, p.name, t.name AS city FROM person p JOIN town t ON t.id = p.town_id;

SELECT * FROM customer WHERE city = 'Pune' ORDER BY id;
```

Output:

```text
 id | name | city
----+------+------
  1 | Asha | Pune
  3 | Chen | Pune
```

The old query works, although there is no longer a table called `customer`. Adding a column does not disturb anyone either, <b>provided</b> the programs list their columns instead of writing `SELECT *`.

| | Physical independence | Logical independence |
|---|---|---|
| What changes? | Storage, indexes | Tables and columns |
| Who stays undisturbed? | Tables, queries, programs | Programs |
| How well does it work? | Almost always | Only partly: a deleted column stays deleted |

---

## Schema or instance

```sql
CREATE TABLE stock (item text PRIMARY KEY, pieces int CHECK (pieces >= 0));
SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'stock';
SELECT count(*) AS "instance at 9:00" FROM stock;
INSERT INTO stock VALUES ('tea', 10), ('cake', 4);
SELECT count(*) AS "instance at 10:00" FROM stock;
INSERT INTO stock VALUES ('coffee', -3);
```

Output:

```text
 column_name | data_type
-------------+-----------
 item        | text
 pieces      | integer

 instance at 9:00
------------------
                0

 instance at 10:00
-------------------
                 2

ERROR:  new row for relation "stock" violates check constraint "stock_pieces_check"
```

The schema has stayed the same, the instance has changed. The last line shows the connection between them: the schema decides which instances are <b>allowed</b>.

Note that the plan itself is stored in tables too (`information_schema`). Data about data are called <b>metadata</b>.

One word, two meanings: "schema" is the plan in general. In PostgreSQL and SQL Server a `SCHEMA` is also a kind of folder for tables: [Creating and Changing Tables](/wiki/computer-science/creating-and-changing-tables).

---

## From idea to disk

1. <b>Conceptual design:</b> which things exist, and how are they connected? → ER diagram
2. <b>Logical design:</b> which tables, keys, rules? → [Normalisation](/wiki/computer-science/normalisation)
3. <b>Physical design:</b> which types, indexes, partitions? → [Indexes from the Query's Side](/wiki/computer-science/indexes-from-the-querys-side)

Beginners often start with step 3. It is cheaper to move a line on paper than a column with a billion rows.

---

## Common mistakes

- <b>Mixing up model and schema.</b> "Relational" is a model. "Customer with name and city" is a schema.
- <b>`SELECT *` in programs.</b> Then every new column is a surprise.
- <b>Letting programs depend on physical things</b>, for example on the order in which rows come out without `ORDER BY`.
- <b>Thinking the schema never changes.</b> It does. So plan for it, with small steps that can be undone.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between a data model and a schema?

The model gives the concepts (tables, trees, documents). The schema uses them to describe one specific database.
</toggle>

<toggle>
What is the difference between a schema and an instance?

The schema is the structure and changes rarely. The instance is the content at one moment and changes all the time.
</toggle>

<toggle>
What are the three levels of a database architecture?

External (views for users), conceptual (all tables and rules), internal (storage).
</toggle>

<toggle>
What is data independence?

The ability to change one level without changing the next higher one. Physical: storage changes, tables stay. Logical: tables change, programs stay.
</toggle>

<toggle>
Which is harder to achieve and why?

Logical independence, because programs depend directly on tables and columns. Views only help as long as the information still exists.
</toggle>

---

## Interview cheatsheet

- Model = way of thinking, schema = plan, instance = content.
- External, conceptual, internal.
- Physical independence easy, logical hard.
- Views are the buffer.
- Conceptual → logical → physical design.

## Where this leads

- [ER Modelling](/wiki/computer-science/er-modelling): drawing the first plan
- [The Relational Model: Tables, Keys and Constraints](/wiki/computer-science/the-relational-model-tables-keys-and-constraints): the model behind SQL
- [Types Of Databases](/wiki/system-design/types-of-databases): which kind for which system
- [Data Modelling: Star Schema & Slowly Changing Dimensions](/wiki/system-design/data-modelling-star-schema-slowly-changing-dimensions): plans for analysis instead of daily business

Sources: [PostgreSQL manual](https://www.postgresql.org/docs/current/). The SQL examples were run in PostgreSQL 16.
