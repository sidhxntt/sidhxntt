---
title: "Clusters and MapReduce"
slug: "clusters-and-mapreduce"
section: "Data Mining & Spark"
group: "Big Data Basics"
order: 8002
icon: "🐜"
cover: "https://images.unsplash.com/photo-1712173300932-f1586426471f"
coverPosition: "50%"
---

<callout icon="🐜" color="green_bg">
<b>When one machine is too small, use many. MapReduce is the recipe: do the work where the data lies, sort the results into groups, then add up.</b>

- A <b>cluster</b> is a group of computers that work on one job
- <b>Map</b> handles each piece alone. <b>Shuffle</b> brings together what belongs together. <b>Reduce</b> sums up
- The expensive part is nearly always the shuffle, because data has to travel over the network
</callout>


<table-of-contents />

---

## In plain words

An election. You could bring all ballot papers of the country into one hall and have one very quick person count. She would need years.

What really happens:

1. Every polling station counts its <b>own</b> papers. Thousands of stations, all at the same time. (<b>Map</b>)
2. Each station sends not the papers, but a small note: "Party A: 412, Party B: 388". The notes for each party go to one table. (<b>Shuffle</b>)
3. At each table somebody adds up the notes for one party. (<b>Reduce</b>)

The trick is in step 2: the heavy papers stay where they are, and only light results travel.

And if a station burns down? Another one counts the same papers again, because there is a copy.

Where the comparison stops: people at polling stations think for themselves. The machines need a <b>coordinator</b> that hands out work and notices when one of them goes silent.

---

## A cluster

![One coordinator, many workers](cs-cluster-layout.svg)

- <b>Coordinator</b> (driver, master): knows the plan, hands out tasks, watches.
- <b>Workers</b> (nodes): have processors, memory and disks. They do the work.
- <b>Network:</b> connects them. It is the bottleneck, since reading from the machine next door is slower than reading from your own memory.

### How a file is spread

A distributed file system such as <b>HDFS</b> cuts a large file into <b>blocks</b> (typically 128 MB) and stores each one three times on different machines: one copy on the machine that writes, two on machines in another rack. So one machine, or even one rack, may fail.

Its coordinator is called <b>NameNode</b> and holds the list: which block lies where. The <b>DataNodes</b> hold the blocks and report regularly that they are alive. If one stays silent for too long, its blocks are copied again from the remaining ones.

In the cloud, an object store such as Amazon S3 usually takes over this role. Then storage and computing are separate and can grow independently.

---

## Why not simply buy a bigger machine?

First you should. A single server today can have hundreds of cores and terabytes of memory. Many "big data" problems fit into it, and everything stays simple. The rule: <b>if it fits on one machine, leave it there.</b>

A cluster becomes worthwhile when the data does not fit, when one machine would take too long, or when a failure must not stop the work.

```py
def hours(tb, disks): return tb * 1e6 / (200 * disks) / 3600                 # one disk reads about 200 MB per second
for disks in (1, 10, 1000): print(f"reading 100 TB with {disks:>5} disks: {hours(100, disks):8.1f} hours")
def speedup(parallel, n): return 1 / ((1 - parallel) + parallel / n)         # Amdahl's law
print("95% can be shared out:", {n: round(speedup(.95, n), 1) for n in (10, 100, 1000)}, "times faster, never more than 20")
```

Output:

```text
reading 100 TB with     1 disks:    138.9 hours
reading 100 TB with    10 disks:     13.9 hours
reading 100 TB with  1000 disks:      0.1 hours
95% can be shared out: {10: 6.9, 100: 16.8, 1000: 19.6} times faster, never more than 20
```

The second result is <b>Amdahl's law</b>: the part that cannot be shared out sets the limit. With 5% of it, a thousand machines give you a factor of 20 at best.

---

## MapReduce, step by step

![Counting words with three machines](cs-mapreduce-flow.svg)

| Step | Who | Does |
| --- | --- | --- |
| Split | Coordinator | Cuts the input into pieces |
| <b>Map</b> | Each worker on its piece | Turns records into pairs (key, value) |
| Combine | Same worker | Adds up locally. Optional, saves network |
| <b>Shuffle</b> | All | Pairs with the same key go to the same machine |
| Sort | Receiving worker | Orders by key |
| <b>Reduce</b> | One worker per group of keys | Makes one result per key |

Your part is only two small functions. Everything else (sharing out, sending, repeating after a failure) is done by the framework. That was the big idea of the paper that Google published in 2004. Hadoop is the open version of it.

### Worked example: really with several processes

```py
import collections, multiprocessing as mp, random, re, zlib
random.seed(1); vocabulary = "tea milk rice eggs jam bread salt sugar oil fish".split()
text = " ".join(random.choices(vocabulary, weights=range(10, 0, -1), k=300_000))
def map_task(piece):                                             # runs in its own process and sees only its piece
    return [(w, 1) for w in re.findall(r"\w+", piece)]
def combine(pairs):
    c = collections.Counter(); [c.update({k: v}) for k, v in pairs]; return list(c.items())
def map_and_combine(piece): return combine(map_task(piece))
def reduce_task(bucket):
    groups = collections.defaultdict(list); [groups[k].append(v) for k, v in bucket]
    return {k: sum(v) for k, v in groups.items()}
def shuffle(outputs, reducers):                                  # the same key always goes to the same reducer
    buckets = [[] for _ in range(reducers)]
    for out in outputs:
        for k, v in out: buckets[zlib.crc32(k.encode()) % reducers].append((k, v))
    return buckets
if __name__ == "__main__":
    words = text.split(); size = len(words) // 4; pieces = [" ".join(words[i:i + size]) for i in range(0, len(words), size)]
    with mp.Pool(4) as pool:
        plain, combined = pool.map(map_task, pieces), pool.map(map_and_combine, pieces)
        result = {}; [result.update(r) for r in pool.map(reduce_task, shuffle(combined, 3))]
    print("pairs sent over the network without combining:", sum(map(len, plain)), "| with:", sum(map(len, combined)))
    print("top 3:", sorted(result.items(), key=lambda x: -x[1])[:3], "| correct:", result == dict(collections.Counter(words)))
```

Output:

```text
pairs sent over the network without combining: 300000 | with: 40
top 3: [('tea', 54715), ('milk', 48828), ('rice', 43503)] | correct: True
```

300,000 pairs against 40. Combining is allowed whenever partial results can be put together: sums, counts, maxima. For an average, send sum <b>and</b> count, never averages of averages.

---

## The two enemies

### The shuffle

Every machine sends something to every other one. Data is written to disk, sent, and sorted. If a job is slow, look here first:

- Filter and combine <b>before</b> the shuffle.
- Join a small table by sending it to everybody. Then the large one does not have to move.

### Skew: one key gets everything

If half of all sales belong to one shop, then one machine has half of the work, and the other 99 wait.

```py
import random, zlib, collections
random.seed(3); keys = ["mega-shop"] * 50_000 + [f"shop-{random.randrange(2000)}" for _ in range(50_000)]
def load(ks): c = collections.Counter(zlib.crc32(k.encode()) % 10 for k in ks); return [c[i] for i in range(10)]
plain = load(keys); salted = load([k + f"#{random.randrange(10)}" if k == "mega-shop" else k for k in keys])
print("fullest machine:", max(plain), "rows, emptiest:", min(plain), "-> the job takes as long as the fullest")
print("with a random number added to the big key:", max(salted), "and", min(salted))
```

Output:

```text
fullest machine: 55415 rows, emptiest: 4045 -> the job takes as long as the fullest
with a random number added to the big key: 20409 and 4252
```

The second trick is called <b>salting</b>: split the giant key into ten, add up the parts, then add up the ten results. It is not perfectly even, because two or three of the ten parts happen to land on the same machine, but the job now finishes in well under half the time.

---

## When something breaks

In a cluster of a thousand machines, something is always broken: [Probability and Bayes' Theorem](/wiki/computer-science/probability-and-bayes-theorem).

- <b>A worker dies.</b> The coordinator gives its task to another one. This works because a task only reads its input and has no side effects. Doing it twice does no harm.
- <b>A worker is just slow.</b> Near the end the same task is started a second time elsewhere, and the first result counts (<b>speculative execution</b>).
- <b>The coordinator dies.</b> It is a weak point and therefore has a standby.

---

## What came after

MapReduce writes everything to disk after each step. For jobs with many steps, or for calculations that go round in circles such as machine learning, that is slow. <b>Spark</b> keeps intermediate results in memory and offers many more operations than map and reduce: [Apache Spark and Distributed Computing](/wiki/computer-science/apache-spark-and-distributed-computing). Today hardly anybody writes MapReduce by hand. But every one of these tools still does map, shuffle and reduce inside, and their error messages speak of it.

---

## Common mistakes

- <b>A cluster for 5 GB.</b> The coordination costs more than the work.
- <b>Bringing everything to one machine at the end</b> (<code>collect</code>). It will not fit.
- <b>Thousands of tiny files.</b> The coordinator is busy with lists: [Data File Formats: Rows, Columns and Compression](/wiki/computer-science/data-file-formats-rows-columns-and-compression).
- <b>Tasks with side effects</b>, such as sending emails. After a repetition they go out twice.

---

## Deep dive (interview Q&A)

<toggle>
Explain MapReduce in a few sentences.

Map turns each piece of the input into key and value pairs, on many machines at once. The shuffle brings equal keys to the same machine. Reduce makes one result per key.
</toggle>

<toggle>
Why is the shuffle expensive?

It writes to disk, sends data between all machines and sorts it.
</toggle>

<toggle>
What does a combiner do, and when may you use one?

It adds up on the mapper before anything is sent. It is allowed when partial results can be combined in any order, such as sums or maxima.
</toggle>

<toggle>
What is data skew, and what can you do about it?

A few keys have most of the data, so one worker does most of the work. Salt the large keys, treat them separately, or combine beforehand.
</toggle>

<toggle>
How does the system survive the failure of a machine?

Data exists several times, and tasks can be repeated, because they only read their input.
</toggle>

<toggle>
What does "move the computation to the data" mean?

The program is small and the data is large. So the program is sent to the machine that already holds the block.
</toggle>

---

## Interview cheatsheet

- Split → map → combine → shuffle → sort → reduce.
- Two small functions, the framework does the rest.
- Shuffle is the price, skew is the trap.
- Tasks must be repeatable.
- One big machine first, cluster second.

## Where this leads

- [Batch Processing](/wiki/system-design/batch-processing): these jobs as part of a daily pipeline
- [Introduction to Distributed Systems](/wiki/system-design/introduction-to-distributed-systems): what else changes when many machines work together
- [Fan-Out/Fan-In Pattern](/wiki/system-design/fan-out-fan-in-pattern): the same pattern inside a web service
- [Apache Spark and Distributed Computing](/wiki/computer-science/apache-spark-and-distributed-computing): the modern tool

Sources: [Hadoop MapReduce tutorial](https://hadoop.apache.org/docs/stable/hadoop-mapreduce-client/hadoop-mapreduce-client-core/MapReduceTutorial.html), [HDFS design](https://hadoop.apache.org/docs/stable/hadoop-project-dist/hadoop-hdfs/HdfsDesign.html). The programs were run in Python on one machine, with processes in the role of workers.
