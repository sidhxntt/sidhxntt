---
title: "Data Lakehouse: Iceberg, Delta & Parquet"
slug: "data-lakehouse-iceberg-delta-parquet"
section: "Fundamentals"
group: "Big Data"
order: 2063
icon: "🏞️"
cover: "/wiki/covers/hudsonriverschool-rockymountainslanderspeak.jpg"
coverPosition: "50%"
---

<callout icon="🏡" color="yellow_bg">
**A cheap barn with a good catalogue at the door. Whoever goes by the catalogue experiences the barn as a library.**

- Files are never changed, only the list of valid files
- So you can look at yesterday, and undo mistakes
- It needs a caretaker against crumbs and old versions
</callout>

<table-of-contents />

---

## In plain words

You have two ways of storing things.

A **library:** every book is registered, has its place, a librarian watches over it. You find everything at once. But it is expensive, and only books are accepted.

A **barn:** throw everything in, books, furniture, boxes without labels. Dirt cheap, there is always room. But after two years nobody knows what is in there.

In the data world, the library is called **data warehouse** and the barn **data lake**. For a long time you needed both, and copied back and forth between them.

A **lakehouse** is the idea: leave everything in the cheap barn, but put a **good catalogue** at the door. It says exactly which boxes belong together, what is in them, and which ones are valid at the moment. Whoever only goes by the catalogue experiences the barn as a library.

---

## The three compared

| | Warehouse | Lake | Lakehouse |
| --- | --- | --- | --- |
| Where | In the provider's own system | Any files in cheap storage | Open files + catalogue |
| Several changes as one step | Yes | No | Yes, per table |
| When is the form checked? | **When writing** | **When reading**, so late | When writing |
| Who can read it? | This one system | All | All |
| The danger | Expensive, hard to leave | Becomes a swamp | You have to tidy up yourself |

The third line deserves two technical terms, because they often come up: *schema on write* (first sort, then put away) and *schema on read* (first throw in, sort when needed).

---

## Three building blocks

![Files hold the data, the table format says what is valid, the catalogue holds the pointer](sd-lh-stack.svg)

1. **The files:** Parquet. Contain the data
2. **The table format:** Iceberg, Delta or Hudi. Says which files belong to the table right now
3. **The catalogue:** says which state is the current one

On top, any program can compute: Spark, Trino, Flink, DuckDB. They all see the same table.

---

## Block 1: files that can be skipped

Parquet stores **by columns**, not by rows, and compresses very well. That is explained on [Data File Formats: Rows, Columns and Compression](/wiki/computer-science/data-file-formats-rows-columns-and-compression). Here a different feature is important: the file is divided into sections, and for each section **the smallest and largest value** is noted.

If you look for customer 4711 and a section says "from 90,000 to 98,000", you do not even need to open it. But this only helps **if the data is sorted**:

I measured it, 10 million rows, looking for one customer:

| | Size | Sections to open | Time |
| --- | --- | --- | --- |
| Rows in random order | 76 MB | 82 of 82 | 12.0 ms |
| Sorted by customer | **47 MB** | **1 of 82** | **2.1 ms** |

![If the rows lie jumbled, every section contains everything from small to large](sd-lh-skip.svg)

And as a bonus, the sorted file is smaller, because similar things next to each other compress better. On my small machine it is a matter of milliseconds. With 10 TB in the cloud, it is the difference between "opens 80 files" and "opens 80,000 files".

---

## Block 2: the catalogue of valid files

Parquet files cannot be changed, only written anew. So how do you delete a row? And what does somebody see who is reading at this moment?

The answer: files are never changed. Instead there is a **list** "these files are the table". A change writes new files and a **new list**. At the end only one pointer is moved from the old list to the new one.

![Flow diagram: Catalogue: orders → version 8, Version 8: list of files, Version 7: list of files](diagram:flow-9de2afac7ff6.svg)

It is like a shop window that is redecorated behind a curtain. Passers-by see the old one or the new one, never half of it.

And because the old list is still there, you can **look into the past**. Try it out with Iceberg:

```python
import os
import shutil

import pyarrow as pa
from pyiceberg.catalog.sql import SqlCatalog
from pyiceberg.expressions import EqualTo

shutil.rmtree("/tmp/barn", ignore_errors=True)
os.makedirs("/tmp/barn")
catalog = SqlCatalog("c", uri="sqlite:////tmp/barn/catalog.db", warehouse="file:///tmp/barn")
catalog.create_namespace("shop")

first = pa.table({"id": [1, 2, 3], "city": ["Pune", "Delhi", "Pune"], "amount": [100, 250, 80]})
orders = catalog.create_table("shop.orders", schema=first.schema)
orders.append(first)
yesterday = orders.current_snapshot().snapshot_id

orders.append(pa.table({"id": [4], "city": ["Kochi"], "amount": [999]}))
orders.delete(EqualTo("id", 2))

ids = lambda scan: sorted(scan.to_arrow()["id"].to_pylist())
print("today:    ", ids(orders.scan()))
print("yesterday:", ids(orders.scan(snapshot_id=yesterday)))
print("versions in the catalogue:", len(orders.metadata.snapshots))
```

```txt
today:     [1, 3, 4]
yesterday: [1, 2, 3]
versions in the catalogue: 3
```

Order 2 is deleted, but in yesterday's version it is still there. That is great for finding mistakes, and **a trap for data protection** (see below).

### What if two write at the same time?

Both prepare their files. Then both say to the catalogue: "Move the pointer from 7 to 8, **if it is still at 7**." One wins. The other one notices, looks at whether the two changes interfere with each other, and tries again with 8 to 9. I tried that too: the second writer reported *concurrent update, retrying*, and in the end both changes were there.

This is called optimistic: work first, check at the end. See [Database Locking & Concurrency](/wiki/system-design/database-locking-concurrency).

---

## What else you get for free

- **Undo:** loaded rubbish? Move the pointer back
- **Rename columns** without touching old files, because each column has a number inside
- **Hidden partitions:** you ask for `time > yesterday`, and the table knows by itself which files that concerns
- **Several programs** on the same data, without copying

---

## Iceberg or Delta?

| | Iceberg | Delta Lake |
| --- | --- | --- |
| Remembers | A tree of lists | A numbered diary, now and then a summary |
| Changing means | Moving the pointer in the catalogue | Writing the diary page with the next number |
| Strong at | Many different programs | Spark and Databricks |

The third one, Hudi, comes from Uber and is strong when many rows change constantly. The ideas are the same everywhere. Take the one your main program handles best.

<callout icon="🆕" color="gray_bg">
<b>Version 3 of Iceberg</b> brings, among other things, a more compact way of marking deleted rows and new data types for places and mixed content. Not every program can read it yet, and you should plan the step as one without a way back. So first check all readers.
</callout>

---

## Which folders?

Divide the table by what is **always filtered by**, and by something with **few** different values. Almost always: by day.

- By day: 365 folders a year. Good
- By customer: a million folders with tiny files. A disaster

A rule of thumb: at least about 1 GB per folder. If it is less, take months instead of days, and sort within them by the second most important column.

---

## The problem with the crumbs

A stream writes every minute, a hundred writers at the same time. That makes 144,000 files a day. Each one has to be listed, opened, closed.

I tried it with exactly the same million rows:

| | Time to add up a column | Size |
| --- | --- | --- |
| 1 file | 3.9 ms | 6.1 MB |
| 2,000 small files | **116.5 ms** | 11.6 MB |

Thirty times slower, for the same data. And that is a local disk. Over the network it gets worse.

So a lakehouse needs a **caretaker** who comes regularly:

| Job | What for |
| --- | --- |
| Sweep up crumbs (*compaction*) | Many small files become a few of 128 to 512 MB |
| Throw away old versions | Otherwise storage only ever grows |
| Remove orphans | Files left behind by crashed programs |
| Tidy up the lists | So that planning stays quick |

A warehouse does this for you, invisibly. Here it is your task. That is the price of cheap storage.

---

## Common mistakes

- **Too many folders,** each with ten rows
- **No caretaker.** The first months are great, then it gets slower and slower
- **Somebody puts a file into the folder by hand.** It is not on the list, so it does not exist. Or he deletes one that is on the list, and the table is broken
- **"Deleted" is not gone.** In old versions the person is still there

---

## Deep dive (interview Q&A)

<toggle>
How do you change one row in a file that cannot be changed?

**Rewrite when writing:** the whole file once more, without or with the changed row. Slow writing, fast reading. Good for one update a night.

**Merge when reading:** only note "row 812 no longer counts". Fast writing, but every reader has to take the note into account, until the caretaker comes. Good for streams of changes.
</toggle>

<toggle>
A person wants to be deleted. When is she really gone?

Three steps: delete the rows, rewrite the files concerned, **and** throw away all versions in which she still exists. Only then are the bytes gone. So limit the past to, for example, 7 or 30 days.
</toggle>

<toggle>
A query reads 4 TB for ten rows. What do you check?

In this order: Does it filter by the folder column? Is it sorted by what is being searched for? Are there thousands of crumbs? Does it fetch all columns although it needs two?
</toggle>

<toggle>
The caretaker and the stream get in each other's way.

Only sweep where nobody is writing any more, so yesterday and older. And in small portions, so that a repeat costs little.
</toggle>

<toggle>
When would you still take a warehouse?

Small team, mostly SQL and dashboards, moderate amounts. You pay more per terabyte and in return have no caretaker to look after. Often that is the cheaper decision, because working hours are the most expensive item.
</toggle>

---

## Interview cheatsheet

- Parquet is the file, Iceberg the table, the catalogue the pointer
- A change = new files, new list, move the pointer once
- Only sorted data can be skipped
- Folders by day, sorted by the next filter
- A caretaker against crumbs and old versions
- Deleted only when the old versions are gone too

Source: [Apache Iceberg, table specification](https://iceberg.apache.org/spec/)
