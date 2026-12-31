---
title: "Apache Spark and Distributed Computing"
slug: "apache-spark-and-distributed-computing"
section: "Data Mining & Spark"
group: "Big Data Basics"
order: 8003
icon: "✨"
cover: "https://images.unsplash.com/photo-1573752435162-382e534fd7db"
coverPosition: "50%"
---

<callout icon="✨" color="orange_bg">
<b>Spark lets you write as if you had one table on one computer. Behind the scenes it cuts the table into pieces, spreads them over many computers and puts the result together again.</b>

- First <b>plan</b>, then <b>calculate</b>: nothing happens until you ask for a result
- The expensive thing is the <b>shuffle</b>, when rows have to travel between computers
- For small data Spark is <b>slower</b> than an ordinary program. It is worth it when one computer is no longer enough
</callout>


<table-of-contents />

---

## In plain words

A <b>kitchen for a thousand guests</b>.

- The <b>head chef</b> (driver) reads the order and writes a plan. He does not cook himself.
- The <b>cooks</b> (executors) each get a crate of onions and chop at the same time.
- As long as everyone works on his <b>own crate</b>, it goes quickly.
- "All the red onions to table 1, all the white ones to table 2!" Now everybody runs around with bowls. That is the <b>shuffle</b>.
- A clever head chef reads the <b>whole</b> menu before he starts. If in the end only the salad is wanted, no potatoes are peeled. That is <b>lazy evaluation</b>.

Where the comparison stops: if a cook drops his bowl, it is gone. Spark knows from which crate the contents came and has it prepared again.

Where the idea of cutting up and putting together comes from: [Clusters and MapReduce](/wiki/computer-science/clusters-and-mapreduce).

---

## The team

![One plans, many calculate](cs-spark-team.svg)

| Word | Meaning |
| --- | --- |
| <b>Driver</b> | Your program. Makes the plan, collects the result |
| <b>Executor</b> | A worker on another computer, with several slots |
| <b>Partition</b> | A piece of the table. One slot works on one piece |
| <b>Task</b> | "Do this with this piece" |
| <b>Stage</b> | Everything that is possible without exchanging rows |
| <b>Job</b> | What a question sets off |

All examples here <b>really ran</b>, with Spark 4.3 on one computer with four slots. On a hundred computers the code would be the same.

---

## The first table

```py
rows = [(1, "DE", 20.0), (2, "FR", 35.0), (3, "DE", 15.0), (4, "IN", 50.0), (5, "IN", 5.0), (6, "DE", None)]
orders = spark.createDataFrame(rows, "id INT, country STRING, amount DOUBLE")
(orders.where(F.col("amount").isNotNull())
       .groupBy("country").agg(F.count("*").alias("orders"), F.sum("amount").alias("total"))
       .orderBy(F.desc("total")).show())
```

Output:

```text
+-------+------+-----+
|country|orders|total|
+-------+------+-----+
|     IN|     2| 55.0|
|     DE|     2| 35.0|
|     FR|     1| 35.0|
+-------+------+-----+
```

The same in <b>SQL</b>. It makes no difference to Spark, the same plan comes out:

```py
orders.createOrReplaceTempView("orders")
print(spark.sql("SELECT country, sum(amount) AS total FROM orders WHERE amount IS NOT NULL GROUP BY country ORDER BY total DESC").collect()[0])
```

Output:

```text
Row(country='IN', total=55.0)
```

---

## Lazy, and proud of it

There are two kinds of instructions:

- <b>Transformations</b> (<code>where</code>, <code>select</code>, <code>groupBy</code>, <code>join</code>): are only noted down.
- <b>Actions</b> (<code>show</code>, <code>count</code>, <code>collect</code>, <code>write</code>): now it really starts.

```py
def timed(what, f): t = time.time(); r = f(); print(f"{what:<34}{'at once' if time.time() - t < .3 else 'takes a while'}"); return r
big = timed("describe 50 million rows", lambda: spark.range(50_000_000).withColumn("x", F.sin("id") * F.cos("id")))
few = timed("filter them", lambda: big.where("x > 0.4"))
timed("count: now it has to work", lambda: few.count())
```

Output:

```text
describe 50 million rows          at once
filter them                       at once
count: now it has to work         takes a while
```

What is that good for? Spark sees the whole task before it begins, and tidies it up. Here a table with six columns lies on disk. We want two of them, and only Germany:

```py
q = spark.read.parquet("orders.parquet").select("*").where("country = 'DE'").select("id", "amount")
plan = q._jdf.queryExecution().executedPlan().toString()
print("reads the columns:   ", re.search(r"ReadSchema: struct<(.*?)>", plan)[1]); print("filters while reading:", re.search(r"PushedFilters: \[(.*?)\]", plan)[1])
```

Output:

```text
reads the columns:    id:bigint,country:string,amount:bigint
filters while reading: IsNotNull(country), EqualTo(country,DE)
```

Although it says <code>select("*")</code> in between, only the necessary columns are read (<code>country</code> is needed for the filter), and the filter is handed right down to the file. This rebuilding is done by the <b>Catalyst</b> optimiser. With <code>df.explain()</code> you see the plan. Why columns can be read individually: [Data File Formats: Rows, Columns and Compression](/wiki/computer-science/data-file-formats-rows-columns-and-compression).

---

## The shuffle

![Without travelling, and with](cs-spark-shuffle.svg)

- <b>Narrow</b> (<code>where</code>, <code>select</code>): each piece alone. Cheap.
- <b>Wide</b> (<code>groupBy</code>, <code>join</code>, <code>orderBy</code>, <code>distinct</code>): what belongs together has to meet. Expensive.

You can recognise it in the plan by the word <b>Exchange</b>. The best remedy with a join: if one of the tables is <b>small</b>, give every cook his own copy instead of sending the big one around:

```py
orders = spark.range(1_000_000).withColumn("country", F.col("id") % 5); names = spark.createDataFrame([(0, "DE"), (1, "FR"), (2, "IN"), (3, "US"), (4, "JP")], "country LONG, name STRING")
def look(what, df):
    p = df._jdf.queryExecution().executedPlan().toString(); print(f"{what:<18}{'BroadcastHashJoin' if 'BroadcastHashJoin' in p else 'SortMergeJoin':<20}tables sent around: {p.count('Exchange hashpartitioning')}")
look("with a copy", orders.join(F.broadcast(names), "country")); spark.conf.set("spark.sql.autoBroadcastJoinThreshold", -1); look("without", orders.join(names, "country"))
```

Output:

```text
with a copy       BroadcastHashJoin   tables sent around: 0
without           SortMergeJoin       tables sent around: 2
```

Up to 10 MB Spark does this <b>by itself</b>. And since version 3 it even looks at the real sizes while running and changes the plan (adaptive execution).

### Unevenly filled crates

If 90% of the orders come from one country, one cook has 90% of the work, and the others wait. This is <b>skew</b>. How one deals with it: [Clusters and MapReduce](/wiki/computer-science/clusters-and-mapreduce).

---

## Your own functions: beware

A function written by you in Python is a black box for Spark. It can not look inside, and every row has to travel to Python and back:

```py
from pyspark.sql.types import DoubleType
df = spark.range(3_000_000); mine = F.udf(lambda i: i * 1.19, DoubleType())
def t(e): s = time.time(); df.select(e.alias("p")).agg(F.sum("p")).collect(); return time.time() - s
t(F.col("id") * 1.19); a, b = min(t(F.col("id") * 1.19) for _ in range(3)), t(mine("id")); print("own Python function is slower by a factor of", "more than 10" if b / a > 10 else "about " + str(round(b / a)))
```

Output:

```text
own Python function is slower by a factor of more than 10
```

So first look whether the function already exists in <code>pyspark.sql.functions</code>. There are several hundred. (Measured with the old way of transferring rows. Newer versions transfer them in batches, which is quicker, but the built-in ones stay ahead.)

---

## Remembering: cache

If you use an intermediate result several times, Spark calculates it <b>every time from the beginning</b>, because it only remembers the recipe:

```py
n = spark.sparkContext.accumulator(0)
def expensive(x): n.add(1); return x * 2
rdd = spark.sparkContext.parallelize(range(1000), 4).map(expensive)
rdd.count(); rdd.sum(); print("without cache, two questions:", n.value, "calculations"); n.value = 0
rdd = spark.sparkContext.parallelize(range(1000), 4).map(expensive).cache()
rdd.count(); rdd.sum(); print("with cache, two questions:   ", n.value, "calculations")
```

Output:

```text
without cache, two questions: 2000 calculations
with cache, two questions:    1000 calculations
```

This recipe (called <b>lineage</b>) is also the insurance: if a computer fails, only the lost pieces are calculated again. (<b>RDD</b> is the older, lower layer. Today one writes DataFrames.)

---

## Is Spark fast?

"100 times faster than Hadoop" is what it says everywhere. That comes from <b>one</b> comparison from the early days: a learning procedure that goes over the same data again and again, and keeps them in memory. For ordinary tasks the lead was more like a few times. And compared with a normal program on small data:

```py
def best(f): return min((lambda s: (f(), time.time() - s)[1])(time.time()) for _ in range(3))
p = best(lambda: pd.read_parquet("small.parquet").groupby("k").v.mean()); s = best(lambda: spark.read.parquet("small.parquet").groupBy("k").avg("v").collect())
print("200,000 rows:", "pandas is faster" if p < s else "Spark is faster", "- and starting Spark takes several seconds on top")
```

Output:

```text
200,000 rows: pandas is faster - and starting Spark takes several seconds on top
```

| Data | Take |
| --- | --- |
| Up to a few gigabytes | pandas, Polars, DuckDB |
| Up to about a hundred gigabytes | DuckDB or Polars on a big computer. Often enough, and much simpler |
| More, or many jobs at the same time, or already on a cluster | Spark |

---

## Spark SQL and an ordinary database

| | Spark SQL | PostgreSQL and the like |
| --- | --- | --- |
| Good for | Going over everything | Finding <b>one</b> row quickly |
| Where are the data? | In files somewhere: S3, Parquet, Kafka, also in databases | In its own storage |
| Changing single rows | Only with table formats such as Delta or Iceberg | Its daily business |
| Answer in | Seconds to hours | Milliseconds |

The difference in general: [OLTP (Transaction) or OLAP (Analytics)?](/wiki/system-design/oltp-transaction-or-olap-analytics).

One change that catches many out: since version 4 Spark is <b>strict</b>. Earlier a mistake became an empty value in silence:

```py
try: print(spark.sql("SELECT CAST('12a' AS INT) AS n").collect())
except Exception as e: print("strict (default since 4.0):", type(e).__name__)
print("on request:", spark.sql("SELECT try_cast('12a' AS INT) AS n").collect()[0].n)
```

Output:

```text
strict (default since 4.0): NumberFormatException
on request: None
```

---

## What else is in the box

- <b>Structured Streaming:</b> the same code, but the table keeps on growing: [Stream Processing](/wiki/system-design/stream-processing).
- <b>MLlib:</b> learning procedures for very large data.
- <b>Declarative pipelines</b> (since 4.1): you describe the tables, Spark works out the order.
- Languages: Python, SQL, Scala, Java. (R is on its way out.)
- Where does it run? On Kubernetes, YARN, or ready-made at Databricks ([Databricks: A Pipeline from End to End](/wiki/computer-science/databricks-a-pipeline-from-end-to-end)), EMR, Glue, Dataproc.

---

## Common mistakes

- <b><code>collect()</code> on a big table.</b> Everything goes to the driver, and it dies.
- <b>Own Python functions</b> instead of the built-in ones.
- <b>Thousands of tiny files</b> as the result.
- <b>Caching everything.</b> Memory is limited.
- <b>Assuming an order.</b> Without <code>orderBy</code> there is none.
- <b>Spark for a 50 MB file.</b>
- <b>Never having looked at the plan.</b>

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between a transformation and an action?

Transformations only extend the plan. An action triggers the calculation.
</toggle>

<toggle>
What is a shuffle, and what triggers it?

Redistributing rows between executors by key, caused by groupBy, join, distinct or orderBy.
</toggle>

<toggle>
What is a broadcast join?

The small table is copied to every executor, so that the large one does not have to be moved.
</toggle>

<toggle>
How does Spark deal with failures?

It knows the lineage of every partition and recalculates lost ones, on another computer if necessary.
</toggle>

<toggle>
What is the difference between repartition and coalesce?

repartition redistributes completely with a shuffle and can increase the number. coalesce only merges existing partitions.
</toggle>

<toggle>
Why are Python UDFs slow?

The rows have to go to a Python process and back, and the optimiser can not look into the function.
</toggle>

<toggle>
What does the Catalyst optimiser do?

It rewrites the plan: filters earlier, leaves out columns, chooses join methods.
</toggle>

---

## Interview cheatsheet

- Driver plans, executors calculate.
- Lazy until the action.
- Exchange = shuffle = expensive.
- Broadcast the small table.
- Built in before your own.
- Small data: no Spark.

## Where this leads

- [Clusters and MapReduce](/wiki/computer-science/clusters-and-mapreduce): the ancestor
- [Databricks: A Pipeline from End to End](/wiki/computer-science/databricks-a-pipeline-from-end-to-end): Spark as a ready-made platform
- [Data File Formats: Rows, Columns and Compression](/wiki/computer-science/data-file-formats-rows-columns-and-compression): Parquet, columns, compression
- [Batch Processing](/wiki/system-design/batch-processing): such jobs in a system

Sources: [Spark 4.3 release notes](https://spark.apache.org/releases/spark-release-4-3-0.html), [SQL performance tuning](https://spark.apache.org/docs/latest/sql-performance-tuning.html), [the original paper on RDDs, 2012](https://www.usenix.org/system/files/conference/nsdi12/nsdi12-final138.pdf).
