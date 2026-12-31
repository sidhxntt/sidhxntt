---
title: "SQL vs No SQL"
slug: "sql-vs-no-sql"
section: "Fundamentals"
group: "Storage"
order: 2035
icon: "🎳"
cover: "https://images.unsplash.com/photo-1588497859490-85d1c17db96d"
coverPosition: "50%"
---

<callout icon="⚖️" color="yellow_bg">
**SQL is a full pantry, NoSQL is ready-packed boxes.** The better question is not "which one?" but "do I have a reason not to take SQL?"

- For most projects both would work
- Decide by: together or not, questions known or not, how much, how exact
- Large systems use both, and one of them is the truth
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [The Relational Model: Tables, Keys and Constraints](/wiki/computer-science/the-relational-model-tables-keys-and-constraints), [SQL Joins](/wiki/computer-science/sql-joins)

## In plain words

Two ways to run a kitchen:

- **A full pantry.** Every ingredient stands once, in its place. You can cook anything, even a dish nobody has thought of. But each dish needs some collecting
- **Ready-packed boxes.** One box per dish, everything inside. Open it, and cook at once. Very quick, as long as someone orders one of **these** dishes. And if the price of rice changes, it is in fifty boxes

SQL is the pantry, and NoSQL is the boxes. This page helps you choose. What each kind is, is explained in [Types Of Databases](/wiki/system-design/types-of-databases).

---

## First, the honest part

For most projects **both would work.** What usually matters more:

- What does the team know well?
- Who gets up at night when it breaks?
- How many systems do we want to run?

"Just use PostgreSQL" has become a saying, and it is good advice. One good machine manages many thousand queries a second and several terabytes. Most companies never reach that.

So the question is not "SQL or NoSQL?" but: **"Do I have a reason not to take SQL?"**

---

## The same thing, stored both ways

An order with two items:

![In pieces and joined when asked, or together from the beginning](sd-sqlnosql-order.svg)

| Question | SQL | Document |
| --- | --- | --- |
| "Show order 102" | Join three tables | **One read** |
| "How many mugs were sold in May?" | **One query** | Go through all orders, or keep a second list |
| "The customer has a new name" | **Change one row** | Change it in every order, or accept the old one |
| "The price in an old order must stay" | Copy it into the order | Already so |

You see: neither wins. It depends on **which question comes most often**.

---

## Four questions

### 1) Must several changes succeed together?

Money from A to B. Order **and** stock. If yes, that is a strong reason for SQL.

### 2) Do I know my questions?

If the boss will ask something new next month, take SQL. If there is one question, a billion times a day ("the last 50 messages of this chat"), NoSQL can be arranged exactly for it.

### 3) How much, really?

Write down a number.

| Writes per second | Data | |
| --- | --- | --- |
| Up to some thousands | Up to a few TB | SQL on one machine, with copies |
| Tens of thousands and more | Tens of TB | NoSQL, or SQL cut into pieces, or a distributed SQL database |

### 4) How exact must everyone see it?

Seats and balances: exactly, at once. Likes and feeds: a second later is fine. Many NoSQL systems let you choose for each request.

![Flow diagram: Changes that belong together, or open questions?, SQL, Beyond one large machine?, NoSQL for this part](diagram:flow-932d8742152b.svg)

---

## Two arguments that are often wrong

**"NoSQL is faster."** A read by key is quick everywhere. In my test PostgreSQL found one row among 3 million in under a millisecond with an index. NoSQL is faster when it avoids a join, or when many machines share the work.

**"SQL is not flexible."** A new column in PostgreSQL is usually done in a moment. And for the parts that really differ from product to product there is a `jsonb` column: fixed columns for what is always there, free form for the rest.

---

## Both together

Large systems use several, each for its part:

**Online shop**

- PostgreSQL: orders, payments, customers
- Redis: sessions, cache
- A document store, or `jsonb`: a catalogue in which shoes and televisions have quite different properties

**Social network**

- SQL: accounts
- Cassandra or DynamoDB: feeds and messages, because there are so many
- Redis: prepared feeds

**One of them must be the truth,** and the others are filled from it. Two truths are none.

> "I keep orders in SQL, because payment and stock must fit together. The feed goes into Cassandra: a million writes a second, one simple question, and a second of delay harms nobody."

---

## Common mistakes

- Using NoSQL and then building joins in the program
- Using SQL and storing everything in one large JSON column
- Deciding by a company's blog. They have other numbers
- Changing the database when an index was missing

---

## Deep dive (interview Q&A)

<toggle>
How do you design tables for Cassandra or DynamoDB?

The other way round. In SQL you begin with the data and ask later. Here you write down all questions first, and build one table for each. The same message may then stand in two tables. That is not bad style there, but the plan.
</toggle>

<toggle>
Can you change later?

Yes, with effort: write to both, copy the old data, compare, switch reading over, turn off the old one. It takes weeks to months. That is why the simple choice is good at the beginning: it keeps the most doors open.
</toggle>

---

## Interview cheatsheet

- "Do I have a reason not to take SQL?"
- Together or not, questions known or not, how much, how exact
- Write a number next to "a lot"
- Different parts, different databases, one truth
- NoSQL: first the questions, then the tables
