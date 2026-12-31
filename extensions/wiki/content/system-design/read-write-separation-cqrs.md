---
title: "Read-Write Separation & CQRS"
slug: "read-write-separation-cqrs"
section: "Fundamentals"
group: "Scaling Services"
order: 2021
icon: "🌛"
cover: "https://images.unsplash.com/photo-1670202602615-ec8ee6c2ea7a"
coverPosition: "50%"
---

<callout icon="↔️" color="purple_bg">
**Changing data and reading data want different things, so let each have its own place.**

- Replication: the same data several times, for more readers
- CQRS: a different shape for each question, built from the changes
- The price of both: reading may be a moment behind
</callout>

<table-of-contents />

---

## In plain words

In a library, **returning** a book and **finding** a book are different jobs. Returning needs care: the right book, the right person, one at a time. Finding needs speed: catalogues, shelves by topic, a table with new books. Nobody would do both at the same desk with the same list.

Programs often do. The same table must accept careful changes *and* answer every question quickly. Up to a certain size that works well. Then the two jobs start to disturb each other.

This page shows two ways to separate them:

1. **Copies for reading** (replication): the same data, several times
2. **CQRS:** *different shapes* of the data, one for changing and one for each kind of question

---

## Why separate at all?

- **Different amounts.** In most products there are 10 to 1,000 reads for one write
- **Different wishes.** Writing wants small, tidy tables where each fact stands once. Reading wants everything ready in one place
- **Different growth.** Reading can be spread over many machines. Writing cannot, or only with much more effort

---

## Way 1: copies for reading

One database takes all changes, the *primary*. Copies, the *replicas*, follow it and answer questions.

![Flow diagram: Writing, Reading](diagram:flow-d78226839995.svg)

**Good:** more readers simply by adding copies, and if one copy fails the others go on. The program hardly changes.

**The catch:** a copy is a little behind. You save your address, the page reloads from a copy, and shows the old one. The usual cure: for some seconds after a change, read **this user's** data from the primary.

And somebody must take over when the primary fails. All about this is in [Database Replication](/wiki/system-design/database-replication), and you can try it yourself in [Hands-on Lab: Replication & Partitioning](/wiki/system-design/hands-on-lab-replication-partitioning).

The copies have **the same tables**. A slow question is just as slow on a copy. That is where the second way begins.

---

## Way 2: CQRS

The name is long, *Command Query Responsibility Segregation*, and the idea is short:

- A **command** changes something: "place order", "mark as read". It answers only "done" or "no"
- A **query** asks something and changes nothing
- Both get **their own model** of the data

![Left the tidy tables for changing, right the ready-made page for reading](sd-cqrs-shapes.svg)

Changes flow from left to right as events, usually a moment later.

### An example that runs

Notifications in an app. The writing side stores facts. The reading side keeps a ready-made inbox for each user, with the count already done:

```python
import json, sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
    -- the writing side: small, tidy, one row per fact
    CREATE TABLE notifications (id INTEGER PRIMARY KEY, user TEXT, sender TEXT, kind TEXT, read INT DEFAULT 0);
    CREATE TABLE events (seq INTEGER PRIMARY KEY, body TEXT);
    -- the reading side: one ready-made page per user
    CREATE TABLE inbox (user TEXT PRIMARY KEY, page TEXT);
    CREATE TABLE progress (seq INT);
    INSERT INTO progress VALUES (0);
""")
NAMES = {"u4": "Ravi", "u5": "Meera"}


def notify(user, sender, kind):                          # a command
    with db:                                             # the fact and its event, together
        nid = db.execute("INSERT INTO notifications (user, sender, kind) VALUES (?, ?, ?)",
                         (user, sender, kind)).lastrowid
        db.execute("INSERT INTO events (body) VALUES (?)",
                   (json.dumps({"id": nid, "user": user, "sender": sender, "kind": kind}),))


def project():                                           # runs a moment later, in the background
    done = db.execute("SELECT seq FROM progress").fetchone()[0]
    for seq, body in db.execute("SELECT * FROM events WHERE seq > ? ORDER BY seq", (done,)).fetchall():
        e = json.loads(body)
        row = db.execute("SELECT page FROM inbox WHERE user = ?", (e["user"],)).fetchone()
        page = json.loads(row[0]) if row else {"unread": 0, "items": []}
        page["unread"] += 1
        page["items"].insert(0, f"{NAMES[e['sender']]}: {e['kind']}")
        with db:                                         # view and progress, together
            db.execute("REPLACE INTO inbox VALUES (?, ?)", (e["user"], json.dumps(page)))
            db.execute("UPDATE progress SET seq = ?", (seq,))


def inbox(user):                                         # a query: one read, no joins, no counting
    row = db.execute("SELECT page FROM inbox WHERE user = ?", (user,)).fetchone()
    return json.loads(row[0]) if row else "empty"


notify("asha", "u4", "friend request")
notify("asha", "u5", "liked your photo")
print("right away:   ", inbox("asha"))
project()
print("a moment later:", inbox("asha"))
```

```txt
right away:    empty
a moment later: {'unread': 2, 'items': ['Meera: liked your photo', 'Ravi: friend request']}
```

The two printed lines are the whole story: **reading is one quick step, and it is a little late.**

Two details that keep it correct: the fact and its event are saved in **one** transaction, and the view is saved together with the progress number. So nothing is lost, and nothing is counted twice.

---

## The most common pair: SQL and a search engine

| | Command side: MySQL or PostgreSQL | Query side: Elasticsearch |
| --- | --- | --- |
| Good at | Orders, stock, payments, rules that must hold | "Red shoes, size 38, under 50, sorted by rating" |
| Shape | Many small tables | One complete document per product |
| Truth? | **Yes** | No, can be built again |

Changes come from the database log, see [Change Data Capture](/wiki/system-design/change-data-capture).

It can also be **one database with two tables**. With DynamoDB, for example, a write table with one entry per notification, and a read table with key `user#month` that holds the finished list.

---

## Three sizes

| Size | What it is | Late? |
| --- | --- | --- |
| **Small** | Separate code for changing and asking, one database, both updated in one transaction | No |
| **Medium** | One database, plus prepared tables or materialised views | A little |
| **Large** | Two different databases, connected by events | Yes |

**Start with the small one.** Tidy code is already half of the gain. Many teams never need more. "CQRS" does not mean that you must have two databases.

---

## Living with "a little late"

- Show the user their own change immediately, from the answer to the command
- Or let the page wait until the view has reached the event number of the change
- Say it openly where it matters: "as of 10:15"
- **Never decide on the view.** Whether enough is in stock is checked on the command side

---

## What you gain and what you pay

| Gain | Price |
| --- | --- |
| Each question gets its own perfect table | More code, more parts |
| Reading and writing grow separately | The views are late |
| The right tool for each job | Two systems to run and to pay |
| Teams can change one side without the other | Views must be rebuilt when their shape changes |

**Do not use it** for simple forms and lists, small teams, or when nobody has a problem with reading.

**Often mentioned together:** [Event Sourcing vs CRUD](/wiki/system-design/event-sourcing-vs-crud). They fit well, but one does not need the other.

---

## In the cloud

| | Commands | Transport | Views |
| --- | --- | --- | --- |
| AWS | Lambda or a service, DynamoDB or RDS | DynamoDB Streams, EventBridge, SQS | DynamoDB with a second index, OpenSearch, ElastiCache |
| Azure | Functions or App Service, SQL Database | Service Bus, Event Grid | Cosmos DB |
| Google Cloud | Cloud Run functions, Cloud SQL | Pub/Sub | Firestore, BigQuery for reports |

---

## Deep dive (interview Q&A)

<toggle>
The view is wrong because of a bug. How do you repair it?

Correct the code, build a **new** view next to the old one from all events or from the command side, compare, and switch over. That is why the view must never contain something that exists nowhere else.
</toggle>

<toggle>
An event is processed twice. What happens?

In the example nothing, because the progress number is saved together with the view. In general: remember the last number per view, or write in a way that repeating changes nothing ("set to 5" and not "add 1").
</toggle>

<toggle>
Is a read replica already CQRS?

No. It separates the *machines*, but both sides have the same shape. CQRS separates the *model*. You can use both: a view in a separate database that itself has copies.
</toggle>

<toggle>
How do you know how late a view is?

Compare the time of the newest event with the time of the last one processed, and show it as a number with an alarm. "The search is 4 seconds behind" is normal. "40 minutes behind" is an incident.
</toggle>

---

## Interview cheatsheet

- Copies: same shape, more readers. CQRS: another shape for each question
- Command changes and answers yes or no, query only reads
- The command side is the truth, views can be rebuilt
- Start with separate code in one database
- "The price is that views are late, so I never decide on them"
