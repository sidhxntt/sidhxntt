---
title: "ER Modelling"
slug: "er-modelling"
section: "Databases & SQL"
group: "Database Theory"
order: 4003
icon: "🧑‍🤝‍🧑"
cover: "https://images.unsplash.com/photo-1659019758082-602807e08519"
coverPosition: "50%"
---

<callout icon="🧑‍🤝‍🧑" color="purple_bg">
<b>An ER diagram answers two questions before the first table exists: which things are there, and what do they have to do with each other?</b>

- <b>Entity:</b> a thing (customer). <b>Attribute:</b> a property (name). <b>Relationship:</b> a verb (orders)
- <b>Cardinality:</b> how many of the one belong to how many of the other? That decides where the foreign key goes
- Read your sentence aloud. Nouns become tables, verbs become relationships
</callout>


<table-of-contents />

---

## In plain words

You explain a school to someone who has never seen one: "<b>Teachers</b> give <b>courses</b>. <b>Pupils</b> attend courses. A course takes place in a <b>room</b>."

That is almost a finished ER model:

- The nouns are the <b>entities</b>.
- What you know about them (name, birthday) are the <b>attributes</b>.
- The verbs are the <b>relationships</b>.

Now come the questions that save you a lot of trouble later. Can a course have two teachers? Can a pupil attend no course at all? Can the same room be used by several courses? Asking costs five minutes. If you find out after a year, it costs a week.

Where the comparison stops: in language "teacher" can mean anything. In the model you must decide: is a teacher who has left the school still one?

---

## Drawing it

![The textbook notation by Peter Chen (1976)](cs-er-chen.svg)

| Symbol | Means |
|---|---|
| Rectangle | Entity |
| Ellipse | Attribute. Underlined = key |
| Double ellipse | Several values possible (phone numbers) |
| Dashed ellipse | Calculated, not stored (age) |
| Diamond | Relationship |
| Double line | Must take part (total participation) |
| Single line | May take part (partial participation) |
| Double rectangle | Weak entity: cannot exist without another one |

At work you nearly always see the <b>crow's foot</b> notation instead, because it takes less space:

![How to read the line ends](cs-er-crow.svg)

And you can write it as text, in Mermaid, directly in Notion or GitHub:

![Flow diagram: 
    int id PK
    string name
    date born
, 
    int id PK
    int customer_id FK
    date placed_on
, 
    int order_id PK
    int product_id PK
    int quantity
, 
    int id PK
    string name
    decimal price
](diagram:flow-7fe0d3a0b236.svg)

Read it aloud: "One customer places zero or more orders. One order contains one or more lines."

---

## Kinds of attributes

| Kind | Example | In the table |
|---|---|---|
| <b>Simple</b> | Postcode | One column |
| <b>Composite</b> | Address = street + town + postcode | Several columns |
| <b>Derived</b> | Age from date of birth | <b>Do not store.</b> Calculate it when needed |
| <b>Single-valued</b> | Date of birth | One column |
| <b>Multi-valued</b> | Phone numbers | A <b>table of its own</b> |

Why not store age? Because it is wrong after the next birthday without anybody having done anything.

---

## How many? Cardinality

| Kind | Example | Where does the foreign key go? |
|---|---|---|
| <b>1:1</b> | Person and passport | On the side that is optional (passport), with `UNIQUE` |
| <b>1:N</b> | Customer and orders | On the <b>N</b> side (order) |
| <b>M:N</b> | Pupils and courses | In a <b>third table</b> of its own |

N:1 is the same as 1:N, read from the other side.

The two questions to ask for each line, always in both directions:

1. For <b>one</b> A, how many B at most? (one or many)
2. For <b>one</b> A, must there be a B? (zero or one at least)

### How many things take part

- <b>Binary</b> (degree 2): the normal case
- <b>Unary</b> (degree 1): an employee has a boss, who is also an employee
- <b>Ternary</b> (degree 3): a doctor prescribes a patient a medicine. You cannot split this into three pairs without losing who prescribed what for whom

---

## Keys in the design

An entity needs something to recognise it by. The words super key, candidate key and primary key are explained on the page [The Relational Model: Tables, Keys and Constraints](/wiki/computer-science/the-relational-model-tables-keys-and-constraints). For the design one decision is important:

- <b>Natural key:</b> a value from real life, for example a country code or ISBN
- <b>Surrogate key:</b> an invented number without any meaning

Natural keys look elegant but have an unpleasant property: real life changes them. An e-mail address, a phone number, even a national ID. So take an invented number as the primary key, and put `UNIQUE` on the natural one.

A key of several columns is called <b>composite</b>. If each of the columns is itself a foreign key (as in `order_line`), some people say <b>compound</b>.

---

## Weak entities

An order line "2 × tea" means nothing without its order. "Room 12" means nothing without a building. Such an entity is <b>weak</b>: it borrows part of its key from the other. If the owner disappears, it disappears too (`ON DELETE CASCADE`).

---

## Similar things: general and special

Pupils and teachers are both people.

- <b>Generalisation:</b> from below. "Both have a name and a birthday, so we make <b>Person</b>."
- <b>Specialisation:</b> from above. "An employee may be a tester or a developer."
- <b>Inheritance:</b> the special thing automatically has everything that the general one has.

Tables have no inheritance. There are three ways of building it:

| Way | Tables | Good | Bad |
|---|---|---|---|
| <b>One for all</b> | person(kind, name, subject, class) | Simple, fast | Many empty columns |
| <b>One each</b> | pupil(...), teacher(...) | No gaps | "All people" needs a UNION. Someone who is both is there twice |
| <b>General + special</b> | person + pupil + teacher, same id | Clean | A join every time |

Usually begin with the first, and change over when the empty columns annoy you.

<b>Aggregation</b> means: treat a whole relationship as one thing. "A centre offers a course" is a relationship. A visitor asks about exactly <b>this offer</b>. So "offer" gets a table with its own key, and the enquiry points to it.

---

## Worked example: from sentence to tables

"Pupils attend courses. Each course is given by exactly one teacher. For each attendance we note a grade. Pupils may have several phone numbers."

| In the sentence | Becomes |
|---|---|
| Pupil, course, teacher | Three tables |
| "exactly one teacher" (1:N) | `teacher_id NOT NULL` in `course` |
| "attend" (M:N) | Table `attendance` |
| Grade: belongs to the <b>attendance</b>, not to the pupil and not to the course | Column in `attendance` |
| Several phone numbers | Table `phone` |

```sql
CREATE TABLE teacher (id int PRIMARY KEY, name text NOT NULL);
CREATE TABLE pupil   (id int PRIMARY KEY, name text NOT NULL, born date NOT NULL);       -- no age
CREATE TABLE course  (id int PRIMARY KEY, title text NOT NULL, teacher_id int NOT NULL REFERENCES teacher);
CREATE TABLE phone   (pupil_id int REFERENCES pupil ON DELETE CASCADE, number text, PRIMARY KEY (pupil_id, number));
CREATE TABLE attendance (
  pupil_id  int REFERENCES pupil,
  course_id int REFERENCES course,
  grade     int CHECK (grade BETWEEN 1 AND 6),
  PRIMARY KEY (pupil_id, course_id));                                                    -- nobody attends twice

INSERT INTO teacher VALUES (1, 'Ms Rao');
INSERT INTO pupil VALUES (1, 'Asha', '2012-05-01'), (2, 'Ben', '2011-11-20');
INSERT INTO course VALUES (10, 'Maths', 1), (11, 'Music', 1);
INSERT INTO attendance VALUES (1, 10, 2), (1, 11, 1), (2, 10, NULL);

SELECT p.name, c.title, t.name AS teacher, a.grade
FROM attendance a JOIN pupil p ON p.id = a.pupil_id JOIN course c ON c.id = a.course_id JOIN teacher t ON t.id = c.teacher_id
ORDER BY p.name, c.title;

INSERT INTO attendance VALUES (1, 10, 3);      -- a second time in the same course
INSERT INTO course VALUES (12, 'Art', NULL);   -- a course without a teacher
```

Output:

```text
 name | title | teacher | grade
------+-------+---------+-------
 Asha | Maths | Ms Rao  |     2
 Asha | Music | Ms Rao  |     1
 Ben  | Maths | Ms Rao  |

ERROR:  duplicate key value violates unique constraint "attendance_pkey"
ERROR:  null value in column "teacher_id" of relation "course" violates not-null constraint
```

The two last lines are rejected. The rules from the sentence have become rules in the database, and no program can forget them.

---

## Common mistakes

- <b>Two columns `phone1`, `phone2`.</b> The third is bound to come. Make a table.
- <b>Lists in a column</b> ("Maths, Music").
- <b>Putting the property of a relationship on a thing.</b> The grade does not belong to the pupil.
- <b>1:N instead of M:N, because "at the moment" there is only one.</b> Ask what may happen in a year's time.
- <b>Forgetting time.</b> The price at the time of the order belongs in the order line. Otherwise old invoices change along with every price rise.
- <b>A table for each screen in the app.</b> Model the world, not the interface.

---

## Deep dive (interview Q&A)

<toggle>
What are the building blocks of an ER model?

Entities (things), attributes (properties) and relationships (connections), plus cardinality and participation.
</toggle>

<toggle>
How do you turn an M:N relationship into tables?

With a third table that holds the keys of both sides. Together they usually form the primary key. Properties of the relationship go there too.
</toggle>

<toggle>
What is a weak entity?

One that cannot be identified by itself. Its key contains the key of the owner entity.
</toggle>

<toggle>
What is the difference between total and partial participation?

Total: every entity must take part in the relationship. Partial: it may. In the table: `NOT NULL` or not.
</toggle>

<toggle>
What is the difference between generalisation and specialisation?

The same relationship from two directions: generalisation combines special things into a general one, specialisation splits a general one.
</toggle>

<toggle>
Natural or surrogate key?

A surrogate as the primary key, because it never changes, and the natural one with `UNIQUE`.
</toggle>

---

## Interview cheatsheet

- Noun = entity, verb = relationship.
- 1:N → key on the N side. M:N → third table.
- Derived: do not store. Multi-valued: table of its own.
- Ask both directions: at most? at least?
- Price at the time of the order!

## Where this leads

- [The Relational Model: Tables, Keys and Constraints](/wiki/computer-science/the-relational-model-tables-keys-and-constraints): keys and constraints in detail
- [Normalisation](/wiki/computer-science/normalisation): checking the finished design
- [Data Modelling: Star Schema & Slowly Changing Dimensions](/wiki/system-design/data-modelling-star-schema-slowly-changing-dimensions): models for analysis
- [LLD: Parking Lot](/wiki/system-design/lld-parking-lot): the same way of thinking for classes in code

Sources: [Mermaid on ER diagrams](https://mermaid.js.org/syntax/entityRelationshipDiagram.html). The SQL examples were run in PostgreSQL 16.
