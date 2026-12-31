---
title: "Types Of Databases"
slug: "types-of-databases"
section: "Fundamentals"
group: "Storage"
order: 2039
icon: "☀️"
cover: "https://images.unsplash.com/photo-1612036781697-175d3edab7ce"
coverPosition: "50%"
---

<callout icon="🧰" color="yellow_bg">
**Every kind of database was invented because somebody had a problem the others solved badly.** Know the problem, and the choice is easy.

- SQL: nothing may be half done, and the rules always hold
- NoSQL: one simple question, more traffic than one machine can take
- Search: find words anywhere, best result first
</callout>

<table-of-contents />

---

## In plain words

In a workshop there is a hammer, a saw and a drill. Nobody asks which one is *best*. They ask: what do you want to do?

Databases are the same. Each kind was made because somebody had a problem that the existing ones solved badly. If you know **which problem**, you know when to take it. So this page tells the problem first, each time.

---

## 1) SQL databases

### The problem

A bank transfer: take 100 from Asha, give 100 to Ravi. In between, the power goes out. Now 100 are gone.

Three such accidents happen whenever people keep important data in simple files:

1. **Two at the same time** overwrite each other's change
2. **Stopping halfway** leaves nonsense
3. **Disorder:** one writes the date as `31.12.26`, another as `2026-12-31`, and a third leaves it empty

### The solution

Tables with fixed columns, rules, and **transactions**:

```python
import sqlite3

db = sqlite3.connect(":memory:", isolation_level=None)
db.executescript("""
    PRAGMA foreign_keys = ON;
    CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE,
                            balance INTEGER NOT NULL CHECK (balance >= 0));
    CREATE TABLE orders (id INTEGER PRIMARY KEY, amount INTEGER,
                         customer INTEGER NOT NULL REFERENCES customers(id));
    INSERT INTO customers VALUES (1, 'Asha', 'asha@example.com', 150), (2, 'Ravi', 'ravi@example.com', 20);
""")


def transfer(sender, receiver, amount):
    db.execute("BEGIN")
    try:
        db.execute("UPDATE customers SET balance = balance + ? WHERE id = ?", (amount, receiver))
        db.execute("UPDATE customers SET balance = balance - ? WHERE id = ?", (amount, sender))
        db.execute("COMMIT")
        return "done"
    except sqlite3.IntegrityError as e:
        db.execute("ROLLBACK")
        return f"nothing changed ({e})"


print(transfer(1, 2, 100), db.execute("SELECT name, balance FROM customers").fetchall())
print(transfer(1, 2, 100), db.execute("SELECT name, balance FROM customers").fetchall())
try:
    db.execute("INSERT INTO orders VALUES (1, 50, 99)")
except sqlite3.IntegrityError as e:
    print("order for customer 99:", e)
```

```txt
done [('Asha', 50), ('Ravi', 120)]
nothing changed (CHECK constraint failed: balance >= 0) [('Asha', 50), ('Ravi', 120)]
order for customer 99: FOREIGN KEY constraint failed
```

In the second transfer, Ravi had already received the money when Asha's balance turned out to be too small. The database took everything back. **You did not have to write any code for that.**

The four promises have a name, **ACID:**

| Letter | Promise |
| --- | --- |
| **A**tomicity | All or nothing |
| **C**onsistency | The rules always hold |
| **I**solation | People working at the same time do not disturb each other |
| **D**urability | What is confirmed survives a power cut |

The last one works through a log: every change is first written at the end of a file, and after a crash the database reads it again. More in [Database Transactions](/wiki/system-design/database-transactions).

### When, and what is hard

**Take it for** money, orders, bookings, and when you do not yet know all questions.

**Hard:** growing beyond one machine. Reading can be shared with copies, but writing goes to one place. Cutting the data into pieces is possible and laborious. Changing a table with a billion rows needs a plan, or it stands still meanwhile.

---

## 2) NoSQL databases

### The problem

Around 2005, a few companies had more users than any single machine could serve. Cutting SQL databases into a hundred pieces by hand was painful: no joins between pieces, no transactions, and moving data all the time. They were ready to give up some comfort for a database that **grows by adding machines**.

Others had a different problem: their data changed its form every week, and each time they had to change the tables.

### The solution

Data is stored in the way it is **asked for**, and each entry can be on any of many machines.

![Four ways to arrange the same small world](sd-dbtypes-kinds.svg)

- **Key-value** (Redis, DynamoDB): one key, one value. Sessions, baskets, caches
- **Document** (MongoDB, CouchDB, Firestore): a whole object with everything inside. Profiles, catalogues with very different products
- **Wide-column** (Cassandra, HBase, ScyllaDB): many entries per key, sorted. Messages, sensor data, history
- **Graph** (Neo4j): points and connections. "Friends of friends", chains of fraud, suggestions. In SQL, each further step is another join. Here you just walk along the connections

### When, and what is hard

**Take it when** the questions are known and simple, and the amount is very large.

**Hard:**

- Joins are missing or weak, so data is stored several times, and you must keep the copies equal yourself
- Often "a moment later everybody sees the same" and not immediately
- A new question may need a new copy of all the data

"No fixed form" sounds free. In truth the form is then in your program, and in five years nobody knows how many forms exist.

---

## 3) Search engines

### The problem

Find all products with "red running shoes", also if someone writes "runing", and show the best first. In SQL:

```sql
SELECT * FROM products WHERE description LIKE '%running%';
```

A normal index cannot help here, because the word may stand anywhere. So the database reads **every** text. It knows no typing errors and has no idea what "best" means.

### The solution

Turn it round. Like the index at the back of a book: for each word, a list of the places where it occurs.

```txt
cat    -> document 1, 4, 9
red    -> document 2, 4
shoes  -> document 2, 7
```

"red shoes" is then only: which number is in both lists? Document 2. That is an **inverted index**, see [Inverted Index Fundamentals](/wiki/system-design/inverted-index-fundamentals).

**Examples:** Elasticsearch, OpenSearch, Solr, Meilisearch, and Algolia as a service.

**Important:** a search engine is an additional copy, not the truth. It is filled from the main database, for example by [Change Data Capture](/wiki/system-design/change-data-capture).

---

## 4) Three more you will meet

- **Time series** (TimescaleDB, InfluxDB, Prometheus): measured values with a time. Strong at "average per minute" and at throwing away old values
- **Analytics stores** (BigQuery, Snowflake, ClickHouse, Redshift): questions over billions of rows, see [OLTP (Transaction) or OLAP (Analytics)?](/wiki/system-design/oltp-transaction-or-olap-analytics)
- **Vector stores** (pgvector, Milvus, Pinecone): finding things with a similar meaning, for AI, see [Embeddings & Vector Search](/wiki/system-design/embeddings-vector-search)

---

## Several together

| In a shop | Kind | |
| --- | --- | --- |
| Orders, customers | SQL | The truth |
| Sessions, baskets, cache | Key-value | Quick |
| Product search | Search engine | A copy |
| Sales figures | Analytics store | A copy |
| Pictures | Object storage | |

**But:** every additional system must be run, watched, saved and kept up to date. PostgreSQL can also store documents (`jsonb`), search texts, and do vectors. For a small company, one database that does everything well enough is better than four that do it perfectly.

---

## Common mistakes

- NoSQL "because it scales", for 10,000 users
- The search engine as the only place for the data
- Choosing a graph database because the data has connections. All data has connections. The question is whether you walk along them **many steps**

---

## Deep dive (interview Q&A)

<toggle>
Is it true that NoSQL has no transactions?

Not any more. MongoDB and DynamoDB, for example, have transactions over several entries. But they cost more, have limits, and the usual way there is to put what belongs together into **one** entry.
</toggle>

<toggle>
Is there SQL that grows like NoSQL?

Yes: Spanner, CockroachDB, YugabyteDB, TiDB. They divide the data themselves and keep transactions across machines. The price: each write needs an agreement between machines, so it is slower, and running it is more demanding.
</toggle>

<toggle>
How do I recognise a graph problem?

When the number of steps is not fixed: "is there a connection between these two accounts, over any number of people?" For "friends of friends", two steps, SQL with good indexes is enough for a long time.
</toggle>

---

## Interview cheatsheet

- SQL: rules, transactions, free questions
- NoSQL: arranged for one question, grows by machines
- Search: word to documents, a copy and not the truth
- ACID in one sentence each
- Say the problem, then the kind, then perhaps the product
