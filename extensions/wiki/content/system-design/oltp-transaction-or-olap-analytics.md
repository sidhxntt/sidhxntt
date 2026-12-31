---
title: "OLTP (Transaction) or OLAP (Analytics)?"
slug: "oltp-transaction-or-olap-analytics"
section: "Fundamentals"
group: "Storage"
order: 2036
icon: "🌁"
cover: "https://images.unsplash.com/photo-1620928572438-075c466c48da"
coverPosition: "50%"
---

<callout icon="🏪" color="yellow_bg">
**The till asks about one receipt, thousands of times an hour. The office asks about all receipts, once a week.** They need different databases.

- OLTP: few rows, at once, stored by row
- OLAP: millions of rows, stored by column
- Keep the office away from the till
</callout>

<table-of-contents />

---

## In plain words

A supermarket has two kinds of questions.

**At the till:** "What does this milk cost?", "One milk less". Thousands an hour, each about **one thing**, and each must be done at once.

**In the office upstairs:** "Did we sell more milk this summer than last summer, by region?" Once a week, about **millions of receipts**, and nobody minds if it takes a minute.

If the office people came down to the till with their question and searched through all receipts there, the queue would reach the car park. So they get their own copy of the receipts, **sorted in their own way**.

- The till is **OLTP** (*online transaction processing*)
- The office is **OLAP** (*online analytical processing*)

---

## Side by side

| | OLTP: the till | OLAP: the office |
| --- | --- | --- |
| Question | "Order 4711" | "Sales per region and month" |
| Rows per question | A few | Millions |
| How many questions | Thousands a second | Some a minute |
| May take | Milliseconds | Seconds, sometimes minutes |
| Writing | Small, all the time | Large deliveries, by the hour or as a stream |
| Tables | Tidy, each fact once | Prepared for asking, facts repeated |
| Stored by | **Row** | **Column** |
| History | The present state | Years |
| Who | Customers, through the app | Analysts, managers, reports |
| Examples | PostgreSQL, MySQL, DynamoDB | BigQuery, Snowflake, Redshift, ClickHouse, DuckDB |

---

## The big trick: columns instead of rows

![For a sum over one column, the right side has to read only that column](sd-oltpolap-layout.svg)

A normal database stores each receipt together: number, customer, product, country, amount, note. Perfect for "show receipt 4711".

For "sum of all amounts per country" it must read **everything**, although it needs two of six fields.

A column store keeps all countries together and all amounts together. It reads only those two. And there is a second gain: a million times "IN, IN, DE, IN" can be **compressed** extremely well.

I tried it with the same 3 million sales:

| Sum per country | Time | Size on disk |
| --- | --- | --- |
| PostgreSQL 16, by row | 282 ms | 335 MB |
| DuckDB, by column | 8 ms | 22 MB |

**35 times faster and 15 times smaller,** on the same small computer. (My test data repeats a lot, so real data will compress less.)

And the other way round? "Change the amount of receipt 4711" is easy for PostgreSQL. A column store has to touch several places and unpack compressed blocks. It hates small changes.

**Why indexes help little here:** an index is good for finding *few* rows. If you need most of them anyway, reading straight through is quicker.

More tricks of these stores: cut the data by date and skip what is not needed, and let many machines calculate at the same time (*MPP*, massively parallel processing).

---

## Why not simply ask the live database?

1. **The till gets slow.** One large question reads the whole table and pushes everything else out of memory
2. **The history is missing.** The live database knows the customer's address today, not two years ago
3. **The form is wrong.** Tidy tables mean ten joins for one report
4. **The data lies in many places:** shop, support, advertising

For a **small** company the honest answer is: yes, do ask it, or better a read copy of it. That is enough up to some millions of rows.

---

## How the data gets upstairs

![Flow diagram: Collect, clean, reshape, Clicks, Reports, Data marts one per department](diagram:flow-183e3154c265.svg)

- **ETL:** reshape first, then store
- **ELT:** store first, then reshape inside the warehouse. More usual today, because the warehouse has enough power
- Once a night, every hour, or as a stream through [Change Data Capture](/wiki/system-design/change-data-capture)

How such a flow is built: [Pipeline Operations](/wiki/system-design/pipeline-operations). How the tables look: [Data Modelling: Star Schema & Slowly Changing Dimensions](/wiki/system-design/data-modelling-star-schema-slowly-changing-dimensions).

---

## What is a data warehouse?

A database for the office. Bill Inmon, one of its fathers, described it with four words:

| Word | In plain language |
| --- | --- |
| **Subject-oriented** | Ordered by themes (customers, sales), not by programs |
| **Integrated** | From all sources, in one form: "Germany" and "DE" become the same |
| **Time-variant** | With history. It knows how things were |
| **Non-volatile** | Mostly added to and read, seldom changed |

### Large first, or small first?

- **Inmon:** first the one large, clean warehouse, then small parts for each department. Everything fits together, but it takes long until the first report
- **Kimball:** first one useful part (*data mart*) for one department, then the next. Quick benefit, but without agreement you get islands: three departments, three different numbers for "sales"

Today people often begin small **and** agree early on the common terms.

### Relatives

- **Data mart:** the part for one department
- **Operational data store:** nearly current data from several systems, for daily work
- **Data lake** and **lakehouse:** all raw data as files, see [Data Lakehouse: Iceberg, Delta & Parquet](/wiki/system-design/data-lakehouse-iceberg-delta-parquet)

**Older words you may hear:** *ROLAP* calculates on normal tables, *MOLAP* on cubes calculated beforehand, *HOLAP* mixes both.

---

## Common mistakes

- Heavy reports on the live database, at noon
- Using a warehouse as the database behind a website. A thousand small questions a second are exactly what it cannot do well
- Loading row by row
- "Real time" because it sounds good. Ask what somebody would do differently with a number from one minute ago

---

## Deep dive (interview Q&A)

<toggle>
Is there one database for both?

Some try it, under the name HTAP: TiDB, SingleStore, AlloyDB, and others keep a row version and a column version. It is convenient for medium sizes. For very large ones, separate systems are still usual, also so that the office can never disturb the till.
</toggle>

<toggle>
A website wants to show "your statistics of the year" to a million users. OLTP or OLAP?

Both. Calculate in the warehouse at night for everyone, and write the finished results into a normal database or cache with the user as the key. Then the page is one quick read. See [Pre-Computing Pattern](/wiki/system-design/pre-computing-pattern).
</toggle>

<toggle>
How does a column store change or delete rows?

It writes small additions and "deleted" marks beside the large blocks, and joins them later in the background. The idea is the same as with LSM trees, see [Data Structures Behind Databases](/wiki/system-design/data-structures-behind-databases).
</toggle>

---

## Interview cheatsheet

- Till: few rows, many questions, at once. Office: many rows, few questions
- Row store against column store, and why
- "The app's database stays free of reports"
- Finished results go back into a quick store
- Small company: a read copy is enough

Source: own measurement with PostgreSQL 16 and DuckDB
