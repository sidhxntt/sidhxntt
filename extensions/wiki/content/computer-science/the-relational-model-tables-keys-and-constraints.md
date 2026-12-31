---
title: "The Relational Model: Tables, Keys and Constraints"
slug: "the-relational-model-tables-keys-and-constraints"
section: "Databases & SQL"
group: "Database Theory"
order: 4004
icon: "🔑"
cover: "https://images.unsplash.com/photo-1765988128954-354748dca1f6"
coverPosition: "50%"
---

<callout icon="🔑" color="green_bg">
<b>In the relational model all data sits in tables, and tables point to each other by shared values, not by position.</b>

- Each row is one thing, each column one property of it
- A <b>primary key</b> names a row for certain. A <b>foreign key</b> points to a row in another table
- <b>Constraints</b> are rules that the database enforces, whoever is writing
</callout>


<table-of-contents />

---

## In plain words

Three lists hang in a school office: pupils, courses, and who takes which course.

The third list does not repeat Asha's address. It says "pupil 7 takes course 3". If Asha moves house, one line changes, in one list.

- Each list is a <b>table</b>.
- "7" is Asha's <b>primary key</b>: her number, which nobody else has. Names will not do, because there may be two Ashas.
- In the third list, that same 7 is a <b>foreign key</b>.
- The secretary refuses "pupil 99 takes course 3" if there is no pupil 99. That is a <b>constraint</b>.

Where the comparison stops: paper lists have an order. In a table there is no first row. If you need an order, you must ask for it.

---

## The words, old and new

| Everyday word | Word in the theory | Meaning |
| --- | --- | --- |
| Table | Relation | A set of similar things |
| Row | Tuple | One thing |
| Column | Attribute | One property |
| Allowed values | Domain | For example whole numbers from 0 to 120 |
| Table definition | Relation schema | Names and types of the columns |
| Content at this moment | Relation instance | The rows there are now |
| Number of columns | Degree | |
| Number of rows | Cardinality | |

Edgar F. Codd described the model at IBM in 1970. The idea that won: programs should say what data they want by <b>its values</b>, and not know how or where it is stored.

---

## Keys

![Rows point to each other through keys](cs-keys-diagram.svg)

| Key | What it is | In the school |
| --- | --- | --- |
| Superkey | Any set of columns that is unique | (id, name) |
| Candidate key | A superkey with nothing to spare | id. Also email |
| Primary key | The candidate you choose | id |
| Alternate key | The others | email |
| Composite key | A key of several columns | (pupil, course) in the third table |
| Foreign key | Points to a key in another table | pupil_id, course_id |
| Natural key | Has a meaning in real life | email, ISBN |
| Surrogate key | Invented only to be a key | A running number, a UUID |

<callout icon="💡" color="yellow_bg">
<b>Natural or invented?</b> Real-life values have a habit of changing: people get a new email address, and a "unique" number turns out not to be. So most tables use an invented key, plus a <code>UNIQUE</code> rule on the natural one.
</callout>


---

## Constraints: rules that cannot be forgotten

```sql
CREATE TABLE pupil (
  id    int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name  text NOT NULL,
  email text UNIQUE,
  age   int CHECK (age BETWEEN 4 AND 120)
);
CREATE TABLE course (id int PRIMARY KEY, title text NOT NULL, room text DEFAULT 'hall');
CREATE TABLE takes (
  pupil_id  int REFERENCES pupil  ON DELETE CASCADE,
  course_id int REFERENCES course ON DELETE RESTRICT,
  PRIMARY KEY (pupil_id, course_id)
);
INSERT INTO pupil (name, email, age) VALUES ('Asha', 'asha@example.com', 15), ('Ben', NULL, 16);
INSERT INTO course (id, title) VALUES (1, 'Maths'), (2, 'Art');
INSERT INTO takes VALUES (1, 1), (1, 2), (2, 1);
SELECT * FROM pupil;
```

Output:

```text
 id | name |      email       | age
----+------+------------------+-----
  1 | Asha | asha@example.com |  15
  2 | Ben  |                  |  16
```

Now let us try to break it:

```sql
INSERT INTO pupil (name, age) VALUES ('Chen', 300);
INSERT INTO pupil (name, email) VALUES ('Dev', 'asha@example.com');
INSERT INTO pupil (age) VALUES (12);
INSERT INTO takes VALUES (99, 1);
INSERT INTO takes VALUES (1, 1);
DELETE FROM course WHERE id = 1;
```

Output:

```text
ERROR:  new row for relation "pupil" violates check constraint "pupil_age_check"
ERROR:  duplicate key value violates unique constraint "pupil_email_key"
ERROR:  null value in column "name" of relation "pupil" violates not-null constraint
ERROR:  insert or update on table "takes" violates foreign key constraint "takes_pupil_id_fkey"
ERROR:  duplicate key value violates unique constraint "takes_pkey"
ERROR:  update or delete on table "course" violates foreign key constraint "takes_course_id_fkey" on table "takes"
```

Six attempts, six refusals, each with a reason.

| Constraint | Rule |
| --- | --- |
| <code>PRIMARY KEY</code> | Unique and never empty. This is called <b>entity integrity</b> |
| <code>FOREIGN KEY</code> / <code>REFERENCES</code> | The row pointed to must exist. This is <b>referential integrity</b> |
| <code>UNIQUE</code> | No duplicates |
| <code>NOT NULL</code> | Must be filled in |
| <code>CHECK</code> | Must satisfy a condition (<b>domain</b> rule) |
| <code>DEFAULT</code> | Not a rule, but the value if you say nothing |

### What happens to the pointers when a row goes?

| Option | When the row is deleted |
| --- | --- |
| <code>RESTRICT</code>, <code>NO ACTION</code> | Refuse, as with the course above |
| <code>CASCADE</code> | Delete the rows that point to it as well |
| <code>SET NULL</code> | Empty the pointer |

```sql
DELETE FROM pupil WHERE name = 'Asha';
SELECT * FROM takes;
```

Output:

```text
 pupil_id | course_id
----------+-----------
        2 |         1
```

Asha is gone, and so are her course entries. <code>CASCADE</code> is convenient and dangerous. For orders and invoices take <code>RESTRICT</code>.

---

## Relationships

- <b>One to many:</b> one teacher, many courses. The foreign key goes on the "many" side: <code>course.teacher_id</code>.
- <b>Many to many:</b> pupils and courses. Needs a table in between, here <code>takes</code>. It can hold facts about the pair, for example the grade.
- <b>One to one:</b> pupil and medical record. A foreign key that is also unique. Used to keep sensitive or rarely needed columns apart.

How to get from a drawing of the real world to such tables: [ER Modelling](/wiki/computer-science/er-modelling).

---

## NULL: the value that is not a value

<code>NULL</code> means "unknown" or "does not apply". It is not zero and not an empty text. And it has its own logic: a comparison with something unknown is itself unknown.

```sql
CREATE TABLE p (name text, email text);
INSERT INTO p VALUES ('Asha', 'a@example.com'), ('Ben', NULL), ('Chen', '');
SELECT count(*) AS with_equals FROM p WHERE email = NULL;
SELECT count(*) AS with_is_null FROM p WHERE email IS NULL;
SELECT name FROM p WHERE email <> 'a@example.com';
SELECT count(*) AS all_rows, count(email) AS known_emails FROM p;
```

Output:

```text
 with_equals
-------------
           0

 with_is_null
--------------
            1

 name
------
 Chen

 all_rows | known_emails
----------+--------------
        3 |            2
```

- <code>= NULL</code> never finds anything. Write <code>IS NULL</code>.
- "All who do not have this address" <b>left out Ben</b>, because nobody knows what his is.
- <code>count(column)</code> skips NULLs, <code>count(*)</code> does not.

---

## Common mistakes

- <b>Checking rules only in the application.</b> Then comes a second application, an import, a repair by hand. The database is the last gate.
- <b>Using something changeable as a primary key</b>, such as an email address.
- <b>Leaving out foreign keys "for speed".</b> Orphaned rows appear within months.
- <b>Lists in one column:</b> <code>courses = "1,2,7"</code>. You cannot link, count or check them: [Normalisation](/wiki/computer-science/normalisation).
- <b>Relying on the order of rows</b> without <code>ORDER BY</code>.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between a primary key and a unique constraint?

Both forbid duplicates. A table has one primary key, and it cannot be NULL. It can have several unique constraints, and these allow NULL.
</toggle>

<toggle>
What is a foreign key for?

It guarantees that a pointer leads to an existing row, and it defines what happens when that row is deleted.
</toggle>

<toggle>
How do you store a many-to-many relationship?

With a third table that holds the two foreign keys. Together they are its primary key.
</toggle>

<toggle>
Why does WHERE x = NULL return nothing?

A comparison with NULL gives "unknown", and WHERE keeps only rows for which the condition is true. Use IS NULL.
</toggle>

<toggle>
Running number or UUID as a key?

A number is small, quick and readable, but guessable and hard to hand out on several machines. A UUID can be made anywhere, but is larger. The System Design Wiki compares them in detail: [Unique ID Generators](/wiki/system-design/unique-id-generators).
</toggle>

---

## Interview cheatsheet

- Table = relation, row = tuple, column = attribute.
- Primary key: unique, not NULL, stable. Foreign key: must exist.
- 1:n → key on the many side. n:m → third table.
- NULL is unknown. IS NULL, never = NULL.
- Put the rules into the database.

## Where this leads

- [SQL vs No SQL](/wiki/system-design/sql-vs-no-sql): what you gain and lose without these rules
- [Database Partitioning](/wiki/system-design/database-partitioning): why foreign keys get difficult when a table is split over machines
- [Normalisation](/wiki/computer-science/normalisation) and [SQL Joins](/wiki/computer-science/sql-joins): splitting tables well, and putting them together again

Sources: [PostgreSQL on constraints](https://www.postgresql.org/docs/current/ddl-constraints.html). All statements were run in PostgreSQL 16.
