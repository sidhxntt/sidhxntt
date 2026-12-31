---
title: "Data Lineage"
slug: "data-lineage"
section: "Fundamentals"
group: "Big Data"
order: 2066
icon: "🧵"
cover: "https://images.unsplash.com/photo-1634126979488-d117338f5c4d"
coverPosition: "50%"
---

<callout icon="🧬" color="purple_bg">
**A guest has a stomach ache. What was in his dish, and who else ate from the same spinach?**

- Backwards: why is this number wrong?
- Forwards: who is affected if I change something?
- Collected automatically, because hand-drawn maps are out of date after a week
</callout>

<table-of-contents />

---

## In plain words

A guest in a restaurant gets a stomach ache. The kitchen now has two questions:

- **Backwards:** what was in his dish, and where did each ingredient come from? Ah, the spinach from the market on Tuesday
- **Forwards:** what else did we cook with this spinach? Then we have to warn tables 3, 9 and 14

If the kitchen has noted what went into what, both take a minute. If not, a very long night.

**Data lineage** is this notebook, for numbers. It says for each table: made from what, and used where. The two directions are called *upstream* (towards the source) and *downstream* (towards the reader).

---

## A small example

![Backwards for finding the cause, forwards for finding the damage](sd-lin-map.svg)

- **The boss says the revenue on his dashboard is wrong.** Go left: revenue table, cleaned orders, raw orders. Look at each stop where it is still right. Between the last right and the first wrong one is the mistake
- **Somebody wants to change the customers table.** Go right: there hangs not only the dashboard, but also a computer model that predicts who will cancel. Nobody would have thought of that

---

## How exact?

| Level | Answers | Effort |
| --- | --- | --- |
| **Table** | Which tables is this one made from? | Low |
| **Column** | From which columns does `net_amount` come? | Medium. A program has to understand the SQL |
| **Row** | Which receipts are in *this* number? | High |

Table is enough for looking for errors. Column is needed for "may I delete this column?" and for data protection. Row only where auditors require it, for example in banks.

---

## How do you get this map?

Not by drawing it. A hand-drawn map is out of date after a week. There are three automatic ways, each with a gap:

| Way | Shows | Does not see |
| --- | --- | --- |
| **Read the code** (SQL, dbt) | What **should** happen | Programs that assemble their SQL while running |
| **Watch the run** | What **really** happened | What never ran |
| **Read the log of the database** | Also who **looks at** what: people, dashboards | What happens outside the database |

The best is a combination. For the second way there is an open standard, **OpenLineage**. Airflow, Spark, Flink and dbt can already send its messages. Each run reports:

```json
{
  "eventType": "COMPLETE",
  "eventTime": "2026-12-31T02:15:00Z",
  "run": { "runId": "run-812" },
  "job": { "namespace": "finance", "name": "build_revenue" },
  "inputs":  [{ "namespace": "lake", "name": "clean_orders" }],
  "outputs": [{ "namespace": "lake", "name": "revenue" }]
}
```

Three terms are all you need: the **job** (the recipe), the **run** (cooked today at 2:15) and the **dataset** (ingredients and dish). Extras such as columns or number of rows can be attached.

---

## Storing and asking

It is a network: tables are points, "is made from" are arrows. One single database table with two columns is enough for the start. The search runs along the arrows until there are no more:

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE made_from (target TEXT, source TEXT)")
db.executemany("INSERT INTO made_from VALUES (?, ?)", [
    ("clean_orders", "raw_orders"), ("clean_customers", "raw_customers"),
    ("revenue", "clean_orders"), ("revenue", "clean_customers"), ("boss_dashboard", "revenue"),
    ("cancel_features", "clean_customers"), ("cancel_model", "cancel_features"), ("letters", "cancel_model"),
])


def walk(start, step_from, step_to):
    return db.execute(f"""
        WITH RECURSIVE way(name, steps) AS (
            SELECT ?, 0
            UNION
            SELECT m.{step_to}, w.steps + 1 FROM made_from m JOIN way w ON m.{step_from} = w.name WHERE w.steps < 20)
        SELECT name, min(steps) FROM way WHERE steps > 0 GROUP BY name ORDER BY 2, 1""", (start,)).fetchall()


print("dashboard is wrong, look at: ", walk("boss_dashboard", "target", "source"))
print("if I change raw_customers:   ", walk("raw_customers", "source", "target"))
unused = db.execute("SELECT DISTINCT target FROM made_from WHERE target NOT IN (SELECT source FROM made_from)").fetchall()
print("ends of the chain:           ", [u[0] for u in unused])
```

```txt
dashboard is wrong, look at:  [('revenue', 1), ('clean_customers', 2), ('clean_orders', 2), ('raw_customers', 3), ('raw_orders', 3)]
if I change raw_customers:    [('clean_customers', 1), ('cancel_features', 2), ('revenue', 2), ('boss_dashboard', 3), ('cancel_model', 3), ('letters', 4)]
ends of the chain:            ['boss_dashboard', 'letters']
```

The limit of 20 steps protects against going round in circles forever. In practice, also store **since when and until when** an arrow existed. Otherwise you cannot say what the map looked like last March, when the wrong report was made.

The last line is useful for tidying up: if something is at the end of the chain and nobody looks at it either, it can go.

---

## What you use it for

1. **Finding errors:** the first broken stop, instead of the last
2. **Warning:** "Attention, these five dashboards show wrong numbers today"
3. **Before a change:** the review automatically says who is affected
4. **Data protection:** where has the e-mail address wandered to everywhere?
5. **Audit:** prove how a reported number came about
6. **Saving money:** find tables that nobody reads
7. **Recalculating:** what, and in which order? → [Backfills in Practice](/wiki/system-design/backfills-in-practice)

---

## Every row with a label

Tracing single rows sounds expensive. A cheap trick gets you most of the way there: stick four labels on each raw row and pass them on.

| Label | For example |
| --- | --- |
| `source_file` | `orders-2026-12-31.csv` |
| `source_line` | `4711` |
| `run_id` | `run-812` |
| `loaded_at` | `2026-12-31 02:15` |

With the number of the run, you find out exactly **which version of the code** worked with which ingredients. That is enough for nearly all detective work.

---

## Common mistakes

- **Drawing by hand**
- **Collecting everything and using it for nothing.** Begin with the ten most important dashboards
- **Forgetting the edges.** The Excel file that Ravi downloads every Monday and sends to the bank is on no map. Precisely there, things go wrong
- **The pipeline stops because the map cannot be written**

---

## Deep dive (interview Q&A)

<toggle>
Lineage, catalogue, provenance: what is the difference?

**Catalogue:** what is there, who does it belong to, what does it mean? The list of ingredients in the kitchen.

**Lineage:** what is made from what? The recipes.

**Provenance:** where does exactly *this* piece come from, and what has happened to it? The label on this one bunch of spinach.
</toggle>

<toggle>
Where does automatic collection break off?

At the borders: downloads, spreadsheets, scripts on somebody's laptop, data from partners. Either enter these places by hand, or, better, bring the step into the common system.
</toggle>

<toggle>
Should a pipeline stop if the map cannot be written?

No. Send it separately and give an alarm if messages are missing. Notes about the data must not hold up the data. Exception: a law demands it.
</toggle>

<toggle>
How do you find out the columns?

A program takes the SQL apart into a tree and follows each output column down to its inputs. With `SELECT *` it needs to know the columns of the tables as well. That is why many teams forbid `SELECT *` in pipelines.
</toggle>

---

## Interview cheatsheet

- Backwards: why is it wrong? Forwards: who is affected?
- Collect automatically: code, runs, logs
- Table for errors, column for changes and data protection
- Four labels on every raw row
- Failed check + map = list of people to be warned ([Data Quality & Data Contracts](/wiki/system-design/data-quality-data-contracts))

Source: [OpenLineage, documentation](https://openlineage.io/docs/)
