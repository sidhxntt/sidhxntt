---
title: "Batch Processing"
slug: "batch-processing"
section: "Fundamentals"
group: "Big Data"
order: 2045
icon: "🧭"
cover: "https://images.unsplash.com/photo-1587270613304-4cc9ef012b92"
coverPosition: "50%"
---

<callout icon="🗳️" color="purple_bg">
**Batch processing works like counting votes: every village counts its own, the slips are sorted, and the totals are added up.**

- Map, shuffle, reduce, and the shuffle is the slow part
- If a machine fails, only its part is done again
- First check whether one computer is enough
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [Clusters and MapReduce](/wiki/computer-science/clusters-and-mapreduce), [Data File Formats: Rows, Columns and Compression](/wiki/computer-science/data-file-formats-rows-columns-and-compression)

## In plain words

Count all the votes of a country. One person alone would need years. So:

1. Every village **counts its own** ballots
2. The slips "Party A: 312" are **sorted by party** and sent to one table for each party
3. Each table **adds up** its slips

Nobody has seen all ballots, and still the result is exact. If one village makes a mistake or a counter falls ill, only this village counts again.

That is batch processing: a **finished** heap of work, divided, done in parallel, and put together. The three steps have names: **map, shuffle, reduce.**

---

## It begins on one computer

You have the log of a web server and want the most visited pages. Unix has solved this since the 1970s with small tools in a row, each passing its result to the next:

```bash
awk '{print $7}' access.log | sort | uniq -c | sort -rn | head -5
```

1. `awk` takes the seventh field of each line, the address
2. `sort` puts equal ones next to each other
3. `uniq -c` counts equal neighbours
4. `sort -rn` puts the largest first
5. `head -5` keeps five

I ran it on 2 million lines (141 MB):

```txt
 799469 /
 300644 /cart
 240398 /products/7
 200209 /login
 159151 /products/9

0.65 seconds
```

**Two thirds of a second, on one computer.** Remember that before you order a cluster. Many "big data" tasks fit on one laptop.

The idea behind it is still in every large system today:

- The data **flows through** and never has to fit into memory all at once
- Every tool does one thing and can be exchanged
- If something breaks, you repeat it, because the input has not changed

---

## When one computer is no longer enough: MapReduce

The heap is 100 TB. Reading it from one disk alone takes days. So it lies on a thousand machines, and Google described in 2004 how to let them count together:

![Village counts, sorting by word, adding up](sd-batch-mapreduce.svg)

- **Map:** each machine reads **its** part and writes small slips: `(tea, 1)`
- **Shuffle:** all slips with the same word travel to the same machine
- **Reduce:** that machine adds them up

You write only map and reduce. Dividing, sending and repeating after failures is done by the system.

```python
from collections import Counter, defaultdict
from zlib import crc32

parts = [                                       # each part lies on another machine
    "tea milk tea sugar tea",
    "milk tea bread tea",
    "bread bread tea milk",
]


def map_words(part):
    return [(word, 1) for word in part.split()]


def combine(pairs):                             # add up at home, before sending
    return list(Counter(word for word, _ in pairs).items())


def run(parts, use_combiner):
    inbox, sent = [defaultdict(list) for _ in range(2)], 0      # two reducers
    for part in parts:
        pairs = map_words(part)
        for word, n in combine(pairs) if use_combiner else pairs:
            inbox[crc32(word.encode()) % 2][word].append(n)     # same word, same reducer
            sent += 1
    return {w: sum(ns) for box in inbox for w, ns in box.items()}, sent


print(run(parts, use_combiner=False))
print(run(parts, use_combiner=True))
```

```txt
({'tea': 6, 'milk': 3, 'sugar': 1, 'bread': 3}, 13)
({'tea': 6, 'milk': 3, 'sugar': 1, 'bread': 3}, 9)
```

The result is the same, but fewer slips had to travel. Adding up at home first (**combiner**) is the most effective trick there is.

### Why the shuffle is the slow part

Map and reduce work on their own disk. In the shuffle, **everyone sends something to everyone**, through the network. So nearly all tuning is about this:

- Send less (add up at home, drop columns, compress)
- Send evenly. If one word makes up half of all slips, one machine works while 999 wait (**skew**). Then split this one key into ten and add up twice

### A machine breaks

With a thousand machines, one always does. No drama: the input is still there, on a copy. Another machine does **this one part** again. It works because the same input always gives the same result.

There is even a nice trick for machines that are only slow: near the end, the last parts are given to a second machine as well, and whoever finishes first counts.

---

## Where does the data lie? HDFS

A hundred terabytes need a home too. The *Hadoop Distributed File System* cuts each file into blocks of 128 MB and puts each block on three machines.

- A **NameNode** keeps the list: file, blocks, places. The files themselves never go through it
- Many **DataNodes** keep the blocks

**The clever part:** the calculation is sent to the data and not the other way round. The program is 1 MB, and the block is 128 MB. So the machine that already has the block does the work.

Today the data often lies in object storage instead (S3 and others). That is slower to reach but cheaper, and you can switch the computers off when they have nothing to do. See [Blob/Object Storage](/wiki/system-design/blob-object-storage).

---

## Spark: the same without the detours

"Most visited pages" is **two** jobs in MapReduce: count, then sort by count. In between, everything is written to disk and read again. For machine learning, which goes over the same data fifty times, that is painful.

**Spark** changed three things:

1. **It plans the whole way first.** You write down all steps, and nothing happens. Only when you ask for the result does Spark look at the whole plan and join steps that need no shuffle
2. **It keeps things in memory** if you go over them several times
3. **It speaks SQL.** You say what you want, and Spark finds the way

![Steps without a shuffle run together, in one go, on each machine](sd-batch-spark.svg)

```py
# PySpark: the ten most visited pages (not run here, it needs a Spark installation)
(spark.read.text("s3://logs/2026-12-31/")
    .selectExpr("split(value, ' ')[6] AS url")
    .groupBy("url").count()                 # the only large shuffle
    .orderBy("count", ascending=False)
    .limit(10)
    .show())
```

If a machine dies, Spark knows from its plan how the lost part was made, and makes it again.

---

## Three ways to join two large tables

Orders (1 billion) and customers (10 million). Which goes where?

- **Send the small one to everyone** (*broadcast join*): if one table is small, each machine gets all of it. No shuffle of the large one. Always try this first
- **Send both by key** (*shuffle join*): orders and customers with the same number meet on the same machine
- **Already sorted by key:** if both were stored cut by customer number, nothing has to travel

---

## When to use what

| Data | Tool |
| --- | --- |
| Up to some GB | Shell, Python, DuckDB on one machine |
| It is in the warehouse already | SQL there |
| Many TB, complicated steps, machine learning | Spark |
| MapReduce itself | Hardly written by hand any more. But the idea is in all of them |

---

## Common mistakes

- A cluster for 5 GB
- Overwriting the input
- Thousands of tiny files: opening them takes longer than reading. Combine them to 100 MB and more
- Fetching the whole result to one machine to have a look
- Not noticing skew: "99% done" for three hours

---

## Deep dive (interview Q&A)

<toggle>
How do you sort 1 TB with 16 GB of memory?

In pieces: read 10 GB, sort it, write it down, a hundred times. Then open all hundred sorted pieces and always take the smallest of the front ones. The `sort` tool does this too when memory is not enough. On many machines: first divide by range (A to C to machine 1), then each sorts its own.
</toggle>

<toggle>
Why does the result have to be the same each time?

Because parts are repeated after failures. If a step uses the current time or chance, the second attempt gives something else, and the pieces no longer fit together. Pass the date in as a fixed value.
</toggle>

<toggle>
How does a half-finished result not get into the hands of the readers?

Write to a separate place and only rename it when everything is complete, or let a table format such as Iceberg switch over in one step, see [Data Lakehouse: Iceberg, Delta & Parquet](/wiki/system-design/data-lakehouse-iceberg-delta-parquet).
</toggle>

---

## Interview cheatsheet

- Map, shuffle, reduce: count at home, sort by key, add up
- The shuffle is the expensive part. Combine, compress, beware of skew
- Failure: only this part again, because the input never changes
- Spark: plan first, memory, SQL
- Say: "is it really too large for one machine?"
