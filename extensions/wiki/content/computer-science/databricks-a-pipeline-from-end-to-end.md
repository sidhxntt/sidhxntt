---
title: "Databricks: A Pipeline from End to End"
slug: "databricks-a-pipeline-from-end-to-end"
section: "Data Mining & Spark"
group: "Big Data Basics"
order: 8004
icon: "🧱"
cover: "https://images.unsplash.com/photo-1772920909185-05b854e3858f"
coverPosition: "50%"
---

<callout icon="🧱" color="red_bg">
<b>Databricks is a workshop for data: storage, Spark, tables, timetable and dashboards in one place, on top of the cloud you already have.</b>

- The way is always: <b>fetch → clean → summarise → use</b>
- Tables are <b>Delta Lake</b>: files that behave like a database, with a way back
- Many names have changed. <i>Delta Live Tables</i> is now <b>Lakeflow pipelines</b>, <i>Workflows</i> is <b>Lakeflow Jobs</b>
</callout>


<table-of-contents />

---

## In plain words

A <b>dairy</b>.

1. In the morning the <b>lorries</b> bring milk from many farms. It goes into the tank exactly as it comes. (Fetch)
2. It is <b>filtered and tested</b>. Spoilt milk is taken out. (Clean)
3. From it <b>cheese and yoghurt</b> are made, in portions people want. (Summarise)
4. The shop <b>sells</b> it. (Use)
5. A <b>foreman</b> takes care that step 2 does not begin before step 1 is finished, and rings the bell if a machine stops. (Orchestrate)

You could buy each machine separately and connect them yourself. Databricks supplies the whole dairy.

Where the comparison stops: milk that has been made into cheese is gone. Here the raw data stay in the tank, and you can make everything again from them.

What is <b>behind</b> it, that is, why one stores in stages (bronze, silver, gold) and what a lakehouse is: [Data Lakehouse: Iceberg, Delta & Parquet](/wiki/system-design/data-lakehouse-iceberg-delta-parquet). How the calculating works: [Apache Spark and Distributed Computing](/wiki/computer-science/apache-spark-and-distributed-computing). This page is about the workshop.

---

## What is where?

![The dairy with its names](cs-databricks-map.svg)

| Task | Name in Databricks | Formerly |
| --- | --- | --- |
| Look after tables, files, rights | <b>Unity Catalog</b> | Hive metastore |
| Put files somewhere | <b>Volumes</b>, <code>/Volumes/…</code> | Mounts, <code>/mnt/…</code> |
| Fetch from other systems | <b>Lakeflow Connect</b> | Partner tools |
| Notice new files | <b>Auto Loader</b> (<code>cloudFiles</code>, <code>read_files</code>) | |
| Describe tables, it works out the rest | <b>Lakeflow pipelines</b> | Delta Live Tables, DLT |
| Timetable and order | <b>Lakeflow Jobs</b> | Workflows, Jobs |
| Questions and dashboards | <b>SQL warehouse</b>, AI/BI dashboards | |
| Models | <b>MLflow</b>, AutoML, Model Serving | |

Everything has a name in three parts: <code>catalog.schema.table</code>, for example <code>prod.sales.orders</code>.

A <b>notebook</b> is where you try things out. The computers behind it come either <b>serverless</b> (there at once) or as a cluster that you configure.

(The Databricks steps were not run here, that takes an account. They were checked against the documentation in December 2026. To make sure that the <b>idea</b> is right, the same way was built in small below, with real Spark and real Delta tables.)

---

## The way, with Databricks

Orders arrive as JSON files. At the end the sales department wants to know who its best customers are.

### 1. Fetch

```sql
CREATE OR REFRESH STREAMING TABLE orders_bronze AS
SELECT *, _metadata.file_path AS source_file, current_timestamp() AS loaded_at
FROM STREAM read_files('/Volumes/prod/sales/incoming/', format => 'json');
```

<code>STREAM read_files</code> is the Auto Loader. It remembers which files it already knows, and only takes the new ones.

### 2. Clean

```sql
CREATE OR REFRESH STREAMING TABLE orders_silver (
  CONSTRAINT has_customer  EXPECT (customer_id IS NOT NULL) ON VIOLATION DROP ROW,
  CONSTRAINT amount_ok     EXPECT (amount > 0)              ON VIOLATION DROP ROW,
  CONSTRAINT recent_enough EXPECT (ordered_at > '2020-01-01')
) AS
SELECT CAST(order_id AS BIGINT) AS order_id, customer_id, CAST(amount AS DECIMAL(10,2)) AS amount, CAST(ordered_at AS TIMESTAMP) AS ordered_at
FROM STREAM orders_bronze;
```

<b>Expectations</b> are checks. Three reactions: only count, throw the row away, or stop everything. You see on a chart how many rows broke which rule. What makes good checks: [Data Quality & Data Contracts](/wiki/system-design/data-quality-data-contracts).

### 3. Summarise

```sql
CREATE OR REFRESH MATERIALIZED VIEW customers_gold AS
SELECT customer_id, count(*) AS orders, sum(amount) AS total, max(ordered_at) AS last_order
FROM orders_silver GROUP BY customer_id;
```

These three statements <b>together</b> are a Lakeflow pipeline. You do not say in which order. It recognises for itself that gold needs silver and silver needs bronze.

### 4. Timetable

In <b>Lakeflow Jobs</b> you click or write: "Run the pipeline every hour, or whenever a new file arrives. After that refresh the dashboard. If something goes wrong, try twice, then send a message."

In older instructions one notebook starts the next with <code>dbutils.notebook.run(...)</code>. That works, but you see nothing of it on the outside: no single steps, no repeating from the point of failure. Take Jobs. Independent of Databricks the same is done by Airflow: [Workflow Orchestration with Airflow](/wiki/system-design/workflow-orchestration-with-airflow).

### 5. Use

```sql
SELECT * FROM prod.sales.customers_gold WHERE total > 10000 ORDER BY total DESC;
```

In a dashboard, in Power BI or Tableau, or as input for a model.

---

## The same in small, really run

![What happens in the experiment](cs-databricks-mini.svg)

<b>Fetch, only what is new.</b> Two files are there, later a third arrives. Spark's own file stream works on the same principle as the Auto Loader, with a notebook (<b>checkpoint</b>):

```py
drop("monday", [("1", "anna", "120.00", "2026-12-28"), ("2", "ben", "80.50", "2026-12-28"), ("3", None, "15.00", "2026-12-28")])
drop("tuesday", [("4", "anna", "60.00", "2026-12-29"), ("4", "anna", "60.00", "2026-12-29"), ("5", "carl", "-5.00", "2026-12-29")])
def load():
    q = (spark.readStream.schema("order_id STRING, customer_id STRING, amount STRING, ordered_at STRING").json("incoming")
         .writeStream.format("parquet").option("checkpointLocation", "checkpoint").trigger(availableNow=True).start("bronze")); q.awaitTermination()
    return spark.read.parquet("bronze").count()
print("first run: ", load(), "rows"); print("once again:", load(), "rows, nothing twice"); drop("wednesday", [("6", "ben", "200.00", "2026-12-30")]); print("new file:  ", load(), "rows")
```

Output:

```text
first run:  6 rows
once again: 6 rows, nothing twice
new file:   7 rows
```

<b>Clean and summarise:</b>

```py
typed = bronze.selectExpr("CAST(order_id AS BIGINT) order_id", "customer_id", "CAST(amount AS DECIMAL(10,2)) amount", "CAST(ordered_at AS DATE) ordered_at")
rules = {"has_customer": "customer_id IS NOT NULL", "amount_ok": "amount > 0"}
for name, rule in rules.items(): print(f"{name:<13} broken by {typed.where(f'NOT ({rule})').count()} row(s)")
silver = typed.where(" AND ".join(rules.values())).dropDuplicates(["order_id"]); print("silver:", silver.count(), "of", typed.count(), "rows are left")
silver.groupBy("customer_id").agg(F.count("*").alias("orders"), F.sum("amount").alias("total")).orderBy(F.desc("total")).show()
```

Output:

```text
has_customer  broken by 1 row(s)
amount_ok     broken by 1 row(s)
silver: 4 of 7 rows are left
+-----------+------+------+
|customer_id|orders| total|
+-----------+------+------+
|        ben|     2|280.50|
|       anna|     2|180.00|
+-----------+------+------+
```

Order 4 had arrived twice. <code>SELECT DISTINCT</code>, which many examples use here, only removes rows that are the same in <b>every</b> column. If the second one had been loaded a second later with a new time, both would have stayed. So decide by the <b>number</b> of the order.

---

## Delta Lake: files with a memory

A Delta table is a folder with Parquet files plus a <b>diary</b> (<code>_delta_log</code>) in which every change is entered. This gives you what plain files lack:

```py
import pandas as pd
from deltalake import DeltaTable, write_deltalake
write_deltalake("orders", pd.DataFrame({"id": [1, 2, 3], "status": ["new", "new", "new"]}))
t = DeltaTable("orders")
news = pd.DataFrame({"id": [2, 4], "status": ["paid", "new"]})
r = (t.merge(news, "t.id = n.id", source_alias="n", target_alias="t").when_matched_update_all().when_not_matched_insert_all().execute())
print("merge:", r["num_target_rows_updated"], "changed,", r["num_target_rows_inserted"], "added")
t.delete("id = 1"); show = lambda v=None: DeltaTable("orders", version=v).to_pandas().sort_values("id").to_dict("list")
print("now:      ", show()); print("yesterday:", show(0)); print("diary:    ", [h["operation"] for h in list(t.history())[::-1]])
try: write_deltalake("orders", pd.DataFrame({"id": ["five"], "status": ["new"]}), mode="append")
except Exception as e: print("wrong type:", "rejected")
```

Output:

```text
merge: 1 changed, 1 added
now:       {'id': [2, 3, 4], 'status': ['paid', 'new', 'new']}
yesterday: {'id': [1, 2, 3], 'status': ['new', 'new', 'new']}
diary:     ['WRITE', 'MERGE', 'DELETE']
wrong type: rejected
```

- <b>MERGE:</b> change or add, in one go
- <b>Time travel:</b> the table as it was yesterday. In SQL: <code>SELECT * FROM orders VERSION AS OF 0</code>
- <b>All or nothing:</b> a load that breaks off leaves no half rows behind
- <b>Schema protection:</b> text does not get into a number column

The old versions take up space. <code>VACUUM</code> removes them after a period of time (7 days by default). After that the time travel ends there.

There is a second format with the same purpose, <b>Apache Iceberg</b>. Databricks can use both by now.

---

## A model at the end

A warning about an example that appears in many instructions: a regression that is supposed to predict <code>total_spent</code> is trained on the gold table, in which <code>total_spent</code> has <b>already been calculated</b>. That is not a prediction, that is copying from the answer sheet. A sensible question would be: "How much will the customer buy <b>next</b> month?", learned only from what was known <b>before</b>. More on this trap: [The Machine Learning Life Cycle](/wiki/computer-science/the-machine-learning-life-cycle).

---

## What does it cost?

You pay <b>twice</b>: Databricks for the calculating (counted in <b>DBU</b>) and the cloud provider for computers and storage. (With serverless it is one bill.) The usual leaks:

- A cluster that runs over the weekend. Set <b>auto termination</b>.
- Scheduled work on an "all-purpose" cluster. <b>Job</b> computers cost noticeably less.
- Loading everything again every night instead of only what is new.
- A stream around the clock, although the report is read once a day.

---

## Do I need it?

| Rather yes | Rather no |
| --- | --- |
| Several terabytes, several teams | A few gigabytes: PostgreSQL or DuckDB are enough |
| Data processing <b>and</b> machine learning in one place | Only SQL reports: Snowflake, BigQuery and Redshift also fit |
| Nobody wants to look after Spark clusters | Everything has to run in your own cellar |

For learning there is a <b>Free Edition</b> without a time limit and without a credit card, with daily limits on use. (It replaced the old Community Edition, which was closed at the end of 2025.)

---

## Common mistakes

- <b>Changing the raw data.</b> Then you can never start again from the beginning.
- <b><code>collect()</code> or <code>toPandas()</code></b> on large tables.
- <b>Everything in one notebook with 80 cells.</b>
- <b>New things with <code>/mnt</code> and the Hive metastore.</b> Outdated. Use Volumes and Unity Catalog.
- <b>Notebook without Git.</b>
- <b>No checks</b> between the stages.
- <b>Loading a second time creates duplicates.</b> Every step must be repeatable.

---

## Deep dive (interview Q&A)

<toggle>
What is Databricks?

A managed platform around Spark and Delta Lake, for data engineering, analysis and machine learning, on AWS, Azure and Google Cloud.
</toggle>

<toggle>
What does the Auto Loader do?

It recognises new files in cloud storage, processes each one once and remembers the state in a checkpoint.
</toggle>

<toggle>
What does Delta Lake add to Parquet?

A transaction log: atomic changes, updates and deletes, schema enforcement, time travel.
</toggle>

<toggle>
What became of Delta Live Tables?

It is now called Lakeflow pipelines (Spark Declarative Pipelines). Existing code largely continues to run.
</toggle>

<toggle>
What is Unity Catalog?

The central directory for tables, files, models and their permissions, across all workspaces, with lineage.
</toggle>

<toggle>
What are expectations?

Rules on a table which count, discard or stop when rows break them.
</toggle>

<toggle>
How do you make a pipeline repeatable?

Load only new files with a checkpoint, remove duplicates by a key, write with MERGE instead of appending.
</toggle>

---

## Interview cheatsheet

- Bronze as is, silver checked, gold summarised.
- Auto Loader = only what is new.
- Delta = Parquet + diary.
- Pipelines describe, Jobs time.
- Unity Catalog, three-part names.
- Switch off clusters.

## Where this leads

- [Apache Spark and Distributed Computing](/wiki/computer-science/apache-spark-and-distributed-computing): the engine
- [Data File Formats: Rows, Columns and Compression](/wiki/computer-science/data-file-formats-rows-columns-and-compression): what is in the folder
- [Data Lakehouse: Iceberg, Delta & Parquet](/wiki/system-design/data-lakehouse-iceberg-delta-parquet): the design behind it
- [Pipeline Operations](/wiki/system-design/pipeline-operations): running pipelines day after day

Sources: [Databricks, new and old names](https://docs.databricks.com/aws/en/resources/product-name-changes), [loading data in pipelines](https://docs.databricks.com/aws/en/ldp/load), [what happened to DLT](https://answers.databricks.com/delta-live-tables-evolution-spark-declarative-pipelines), [Delta Lake](https://docs.delta.io/latest/index.html).
