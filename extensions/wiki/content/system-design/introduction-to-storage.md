---
title: "Introduction to Storage"
slug: "introduction-to-storage"
section: "Fundamentals"
group: "Storage"
order: 2034
icon: "♦️"
cover: "https://images.unsplash.com/photo-1628426912206-d88e22da5c76"
coverPosition: "50%"
---

<callout icon="🗄️" color="yellow_bg">
**There are three kinds of places for data: folders with rules, drawers arranged for use, and a cellar for large boxes.**

- SQL for things that must be right and can be asked anything
- NoSQL for one question, asked a huge number of times
- Object storage for files, with a list in a database
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [Disks, SSDs and RAID](/wiki/computer-science/disks-ssds-and-raid), [Databases and the DBMS](/wiki/computer-science/databases-and-the-dbms)

## In plain words

Where do you keep things at home?

- **Important papers** in labelled folders, each in its place. You find any contract in seconds, and nothing is mixed up
- **Kitchen things** in drawers, sorted by how you use them. The drawer for breakfast has bowls, spoons and cereal, although cereal is not a dish
- **Large boxes** in the cellar, with a number on each and a list upstairs

Nobody would put a sofa into a folder or a birth certificate in the cellar. Software has the same three kinds of places:

1. **SQL databases:** the folders. Strict order, many ways to search
2. **NoSQL databases:** the drawers. Arranged for the way you use them
3. **Object storage:** the cellar. Any size, cheap, one number per box

Choosing the wrong place is one of the mistakes that are really expensive to repair later. So this decision deserves ten minutes.

---

## What storage has to do

- **Keep it.** After a power cut everything confirmed is still there
- **Find it.** Quickly, even with a billion entries
- **Grow.** Without starting again
- **Survive.** When a disk or a building fails

![Three kinds of places and what belongs in each](sd-storage-three.svg)

---

## 1) SQL: tables with rules

Data stands in tables that refer to each other. You say beforehand which columns exist, and the database watches over the rules: no order without a customer, no negative stock, no email twice.

**Its strength:** several changes belong together, all or none (a *transaction*). And you can ask questions nobody thought of when the tables were built.

**Take it for** orders, customers, money, bookings. For most things, in fact.

**Examples:** PostgreSQL, MySQL, SQL Server, Oracle.

---

## 2) NoSQL: arranged for use

The name only says what it is not. There are four quite different kinds:

| Kind | Picture | Strong at | Examples |
| --- | --- | --- | --- |
| **Key-value** | A cloakroom: number in, coat out | One thing by its key, extremely quick | Redis, DynamoDB |
| **Document** | A file with everything about one customer | Things you always need as a whole | MongoDB, Firestore |
| **Wide-column** | A diary per person, sorted by date | Huge numbers of writes, "the latest 50 of X" | Cassandra, HBase, ScyllaDB |
| **Graph** | A map of friendships | "Friends of friends who like this" | Neo4j |

A document looks like this:

```json
{
  "userId": 2,
  "name": "Ravi",
  "orders": [ { "id": 102, "total": 480, "items": ["mug", "lamp"] } ]
}
```

One read, and everything is there. In SQL it would be three tables. The price: if you suddenly want "all orders that contain a lamp", it was not arranged for that.

**Take it when** you know your questions exactly, and there are more writes or more data than one machine can manage.

---

## 3) Object storage: any file, any size

Pictures, films, PDF files, backups, raw data. You store it under a name and get it back over the web. It is cheap, practically endless, and very hard to lose. But you cannot search inside or change one word in the middle.

**Always together with a database:** the file in the cellar, and the list ("file 77 belongs to Ravi, 3 MB, private") upstairs.

**Examples:** Amazon S3, Google Cloud Storage, Azure Blob Storage. More: [Blob/Object Storage](/wiki/system-design/blob-object-storage).

---

## Side by side

| | SQL | NoSQL | Object storage |
| --- | --- | --- | --- |
| Form of the data | Fixed columns | Free, or by kind | Any file |
| Asking | Nearly any question | The ones you planned for | By name |
| Several changes together | Yes | Often only within one entry | No |
| Growing | Larger machine first, splitting is work | Built for many machines | You do not notice it |
| Cost per GB | High | High | Low |

---

## How to choose

![Flow diagram: Is it a file?, Object storage + entry in a database, Must several changes succeed together, or do you need free questions?, SQL, More writes or data than one large machine can do?, NoSQL, the kind that fits your main question](diagram:flow-7316c60f5ad8.svg)

In case of doubt: **SQL.** It is the choice you regret least often.

### An example: a recipe app

| What | Where | Why |
| --- | --- | --- |
| Users, purchases | PostgreSQL | Rules, money |
| Recipes | PostgreSQL too | 50,000 recipes are nothing. No second system needed |
| Photos, videos | S3 with a CDN | Large files |
| "Pasta without garlic" | At first the search in PostgreSQL, a search engine later | Only when it is no longer good enough |
| Logged-in users, popular recipes | Redis | Quick, may be lost |

It begins with two systems and not with five.

---

## Read on

- The kinds in detail: [Types Of Databases](/wiki/system-design/types-of-databases)
- The decision between both: [SQL vs No SQL](/wiki/system-design/sql-vs-no-sql)
- How they work inside: [Data Structures Behind Databases](/wiki/system-design/data-structures-behind-databases)
- Daily business or evaluation: [OLTP (Transaction) or OLAP (Analytics)?](/wiki/system-design/oltp-transaction-or-olap-analytics)
- When it gets too large: [How to Scale Databases](/wiki/system-design/how-to-scale-databases)

---

## Deep dive (interview Q&A)

<toggle>
Can I put pictures into the database after all?

Small ones, a few thousand, yes, and it is even convenient: one backup, one place for rights. With many or large files the backup becomes slow, memory fills with bytes nobody searches, and each delivery goes through your database.
</toggle>

<toggle>
What is the difference between object storage and a normal disk?

A disk belongs to one server, and you can change bytes in the middle. Object storage belongs to nobody's server, is reached over the web, and whole objects are replaced. There is also *file storage*, a shared folder for several servers, for programs that need real folders.
</toggle>

---

## Interview cheatsheet

- Folders (SQL), drawers (NoSQL), cellar (objects)
- Files in object storage, the list in a database
- Name data form, main question, and growth, then the product
- In doubt SQL, and as few systems as possible
