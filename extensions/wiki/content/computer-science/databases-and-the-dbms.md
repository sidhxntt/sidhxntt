---
title: "Databases and the DBMS"
slug: "databases-and-the-dbms"
section: "Databases & SQL"
group: "Database Theory"
order: 4001
icon: "🗃️"
cover: "https://images.unsplash.com/photo-1596633313465-1256feb1c6d9"
coverPosition: "50%"
---

<callout icon="🗃️" color="blue_bg">
<b>A database is an organised collection of data. A DBMS is the program that looks after it and answers questions about it.</b>

- You say <b>what</b> you want. The DBMS works out <b>how</b> to find it
- It keeps the data safe when many people work at once and when the power fails
- Files and spreadsheets are fine until one of those two things happens
</callout>


<table-of-contents />

---

## In plain words

A library without a librarian: visitors walk in, take books and put them back wherever they like. With ten books that works. With a hundred thousand it is chaos, and two people quarrel over the last copy.

Now a librarian sits at the desk. You do not walk to the shelves any more. You say "the newest book about tea, please", and she brings it. She knows the shelves, keeps a catalogue, notes who has borrowed what, and does not let you into the staff archive.

- The books are the <b>database</b>.
- The librarian is the <b>DBMS</b>, the database management system: PostgreSQL, MySQL, Oracle, SQLite.
- Your request is a <b>query</b>.

Where the comparison stops: a librarian serves one person at a time. A DBMS serves thousands together and still has to make sure that nobody sees a half-finished change.

In everyday speech people say "database" for both.

---

## Why not just use files?

Let us try. Two cash desks write to the same file: read the stock, subtract one, write it back.

```py
import json, os, sqlite3, tempfile, threading, time
d = tempfile.mkdtemp(); f = d + "/stock.json"; json.dump({"tea": 100}, open(f, "w"))
def sell_file():
    for _ in range(20):
        stock = json.load(open(f)); time.sleep(0.0005)         # somebody else reads the same number now
        stock["tea"] -= 1
        tmp = f"{f}.{threading.get_ident()}"; json.dump(stock, open(tmp, "w")); os.replace(tmp, f)
def run(job):
    ts = [threading.Thread(target=job) for _ in range(2)]; [t.start() for t in ts]; [t.join() for t in ts]
run(sell_file); print("file:     sold 40, left", json.load(open(f))["tea"], "(should be 60)")

db = d + "/shop.db"; c = sqlite3.connect(db); c.execute("CREATE TABLE stock(item TEXT PRIMARY KEY, n INT CHECK (n >= 0))"); c.execute("INSERT INTO stock VALUES ('tea', 100)"); c.commit()
def sell_db():
    c = sqlite3.connect(db, timeout=10)
    for _ in range(20): c.execute("UPDATE stock SET n = n - 1 WHERE item = 'tea'"); c.commit()
run(sell_db); print("database: sold 40, left", c.execute("SELECT n FROM stock").fetchone()[0])
try: c.execute("UPDATE stock SET n = n - 500")
except sqlite3.IntegrityError as e: print("selling 500 more:", e)
```

Output:

```text
file:     sold 40, left 80 (should be 60)
database: sold 40, left 60
selling 500 more: CHECK constraint failed: n >= 0
```

The file lost sales, because two desks read the same number. That is a race condition: [Race Conditions, Locks and Atomic Operations](/wiki/computer-science/race-conditions-locks-and-atomic-operations). The database handled it and also refused a stock below zero.

### What a DBMS gives you

| Service | Without it you would have to |
| --- | --- |
| A query language | Write a program for each question |
| Many users at once | Build locks yourself |
| Safety on a crash | Invent your own log: [Making Writes Survive: fsync and Append-Only Logs](/wiki/computer-science/making-writes-survive-fsync-and-append-only-logs) |
| Rules for the data | Check every value in every program |
| Quick search | Build indexes yourself |
| Access control | Trust everybody |
| One source of truth | Keep five copies of a customer's address in step |

The promises about changes have a famous short name, <b>ACID</b>: all or nothing, rules are kept, users do not disturb each other, and what is confirmed stays. The System Design Wiki explains it in [Database Transactions](/wiki/system-design/database-transactions).

---

## Who works with it?

- <b>Administrators</b> (DBA) install it, give out rights, make backups, watch the load.
- <b>Designers</b> decide on tables, relationships and rules.
- <b>Developers</b> write programs that ask questions.
- <b>End users</b> usually never notice it. They see a shop or an app.

In a small team one person is all four.

---

## Inside a DBMS

![What happens to your question](cs-dbms-parts.svg)

1. The <b>parser</b> checks grammar: do these tables exist, may you see them?
2. The <b>optimiser</b> compares ways to get the answer and picks the cheapest: [Indexes from the Query's Side](/wiki/computer-science/indexes-from-the-querys-side).
3. The <b>executor</b> carries out that plan.
4. The <b>storage engine</b> reads and writes blocks, keeps often-used ones in memory and writes the log.

---

## Kinds of databases

| Kind | Data looks like | Good for | Examples |
| --- | --- | --- | --- |
| Relational | Tables with links between them | Most business data | PostgreSQL, MySQL, Oracle, SQLite |
| Key-value | A label and a value | Sessions, caches | Redis, DynamoDB |
| Document | Nested records like JSON | Content whose shape varies | MongoDB |
| Wide-column | Rows with very many, changing columns | Huge amounts of writes | Cassandra, HBase |
| Graph | Things and their connections | Friends, fraud, routes | Neo4j |
| Hierarchical | A strict tree, each child one parent | Old mainframe systems, historical | IBM IMS |

The four in the middle are called <b>NoSQL</b>. The name means "not only SQL" more than "no SQL". Which one to choose for which job is a design question: [Types Of Databases](/wiki/system-design/types-of-databases) and [SQL vs No SQL](/wiki/system-design/sql-vs-no-sql).

### Where does it run?

- <b>Centralised:</b> one machine, one place. Simple.
- <b>Distributed:</b> spread over several machines, for size or safety. If all run the same software they are called <b>homogeneous</b>, otherwise <b>heterogeneous</b>.
- <b>Embedded:</b> no server at all, only a library and a file. SQLite works like this and sits in practically every phone.
- <b>Cloud:</b> a provider runs it and takes care of updates and backups, for example Amazon RDS, Google Cloud SQL or Azure SQL: [RDS and Redshift: Managed Databases](/wiki/computer-science/rds-and-redshift-managed-databases).

---

## One, two or three tiers

![How far apart are the user and the data?](cs-db-tiers.svg)

| | One tier | Two tiers | Three tiers |
| --- | --- | --- | --- |
| Set-up | All on one machine | Program talks straight to the database | A server in between |
| Good | Simplest | Quick to build | Users never reach the database. Rules live in one place. Easy to add servers |
| Bad | One user | Every program has the database password, and every client holds a connection | More parts |
| Example | A budget app on your laptop | An old desktop program in an office | Nearly every website |

Programs connect through a <b>driver</b>. ODBC and JDBC are well-known standards for this, so that a program does not depend on one product.

---

## Common mistakes

- <b>Saying the database is slow</b> when the question is badly put. Look at the plan first.
- <b>Letting browsers or phones talk directly to the database</b> with a shared password.
- <b>Taking a spreadsheet for a database.</b> No rules, no links, no proper sharing.
- <b>Choosing a special database on day one.</b> A relational one is a sensible start for most projects.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between a database and a DBMS?

The database is the data. The DBMS is the software that stores it, protects it and answers queries.
</toggle>

<toggle>
What can a DBMS do that files cannot?

Safe work by many users at once, recovery after a crash, rules that data must follow, quick search, and access control.
</toggle>

<toggle>
Why put an application server between the client and the database?

Security, because clients never see the database. Shared rules in one place. And a few pooled connections in place of thousands.
</toggle>

<toggle>
What is an embedded database?

One that runs inside your program as a library, without a server. SQLite is the best-known example.
</toggle>

<toggle>
What does the optimiser do?

It takes the description of what you want and chooses the cheapest way to compute it, using indexes and statistics about the data.
</toggle>

---

## Interview cheatsheet

- Database = data. DBMS = librarian.
- Queries, sharing, recovery, rules, speed, rights.
- Parser → optimiser → executor → storage.
- Relational first, others for a reason.
- Three tiers for anything public.

## Where this leads

- [Types Of Databases](/wiki/system-design/types-of-databases) and [SQL vs No SQL](/wiki/system-design/sql-vs-no-sql): choosing one for a system
- [Introduction to Storage](/wiki/system-design/introduction-to-storage): where data lives in a large design
- [Database Transactions](/wiki/system-design/database-transactions): the ACID promises in detail

Sources: [PostgreSQL documentation](https://www.postgresql.org/docs/current/), [SQLite: when to use it](https://www.sqlite.org/whentouse.html). The program was run in Python with SQLite.
