---
title: "Pipeline Operations"
slug: "pipeline-operations"
section: "Fundamentals"
group: "Big Data"
order: 2048
icon: "⛳"
cover: "https://images.unsplash.com/photo-1613750651512-d65ce96dff55"
coverPosition: "50%"
---

<callout icon="🚰" color="purple_bg">
**A pipeline is a waterworks: building it takes a week, and running it for years is the real work.**

- Store raw data first, then clean it in steps
- Put broken entries aside, never lose them and never stop for them
- Running something twice must give the same result as once
</callout>

<table-of-contents />

---

## In plain words

Think of a **waterworks**. Water comes from rivers and wells, it is cleaned, and it arrives at the tap. Nobody ever praises the waterworks. But if dirty water comes out of the tap, everyone is ill.

A data pipeline is the same: data from many sources, cleaned, delivered. Building one takes a week. **Running** it for five years is the real task. This page is about that:

1. In which order do we clean and store?
2. What happens to dirty data?
3. How do we do a month again without counting everything twice?
4. How do we notice that something is wrong, **before** the boss does?

---

## 1) ETL or ELT?

Three steps: **E**xtract (fetch), **T**ransform (clean and reshape), **L**oad (store).

![The same three steps in a different order](sd-pipeops-etl.svg)

**ETL, reshape first:** only the clean result gets into the warehouse. It comes from a time when storage was expensive.

**ELT, store first:** everything goes in raw, and is reshaped **inside**, with SQL. It is common today because storage is cheap and warehouses are strong.

**The difference shows when the wishes change.** Marketing wants a new number, which needs a field that nobody has kept:

- ETL: change the fetching, change the cleaning, and the past is lost if the source has already deleted it
- ELT: the field is there, in the raw data. One new SQL statement, and it works for the past, too

**When ETL after all?** When something **must not** be stored raw: card numbers, health data. Then remove or mask it on the way.

The usual tools: Fivetran or Airbyte for fetching, dbt for the SQL steps, Airflow or Dagster for the timetable, and BigQuery, Snowflake, Databricks or Redshift as the store.

### What "cleaning" means

- Typing errors and different spellings: "Germany", "DE", "Deutschland" become `DE`
- Double entries
- Missing or impossible values: a birthday in the year 2090
- Units and time zones
- Rules of the business: an order without a customer is not an order

### Bronze, silver, gold

A simple order that has proved itself:

| Layer | Contains | Rule |
| --- | --- | --- |
| **Bronze** | Everything as it came | Never change it |
| **Silver** | Checked, no duplicates, right types | One row per real thing |
| **Gold** | Finished figures for reports | Easy to understand |

If something is wrong in gold, calculate again from silver. If silver is wrong, from bronze. **Nobody ever repairs by hand.**

### All or only the new?

- **Everything new each time:** simple, always right. Good up to some millions of rows
- **Only what has changed:** quick, but you must reliably know **what** has changed. Beware of deleted rows: they do not appear in "changed since yesterday". [Change Data Capture](/wiki/system-design/change-data-capture) sees them

---

## 2) Dirty data: do not lose it, do not stop

One entry among a million is broken. Three possibilities:

- Throw it away: nobody ever notices that data is missing
- Stop: because of one entry nobody has a report in the morning
- **Put it aside** and continue. The place for it is called a **dead letter queue**

But first distinguish: is the **entry** bad, or is the **database** just not answering? The second passes, so trying again helps. The first does not get better by repeating.

```python
import json


class Busy(Exception):
    """The other side is overloaded. Worth another try."""


attempts = {}


def store(order):
    n = attempts[order["id"]] = attempts.get(order["id"], 0) + 1
    if order["id"] == 3 and n < 3:                       # simulates a short problem
        raise Busy("database timeout")


def process(raw, put_aside, tries=3):
    try:
        order = json.loads(raw)
        if order["amount"] < 0:
            raise ValueError("negative amount")
    except (ValueError, KeyError) as e:                  # will never get better
        put_aside.append({"raw": raw, "reason": repr(e)})
        return "aside"
    for n in range(1, tries + 1):
        try:
            store(order)
            return f"stored (attempt {n})"
        except Busy as e:
            reason = repr(e)                             # real code waits here, longer each time
    put_aside.append({"raw": raw, "reason": reason})
    return "aside"


aside = []
for raw in ['{"id": 1, "amount": 300}', '{"id": 2, "amount": -5}', '{"id": 3, "amount": 80}', '{"id": 4, "amou']:
    print(f"{raw:<26}", process(raw, aside))
print("put aside:", *aside, sep="\n  ")
```

```txt
{"id": 1, "amount": 300}   stored (attempt 1)
{"id": 2, "amount": -5}    aside
{"id": 3, "amount": 80}    stored (attempt 3)
{"id": 4, "amou            aside
put aside:
  {'raw': '{"id": 2, "amount": -5}', 'reason': "ValueError('negative amount')"}
  {'raw': '{"id": 4, "amou', 'reason': "JSONDecodeError('Unterminated string starting at: line 1 column 11 (char 10)')"}
```

Write next to each one that was put aside: the original, the reason, the time, the version of the program. And **somebody has to look there.** A dead letter queue that nobody reads is throwing away with extra steps.

(Waiting between attempts, and why with a little chance: [Timeout, Retries, Circuit Breaker, Fallbacks & Service Discovery](/wiki/system-design/timeout-retries-circuit-breaker-fallbacks-service-discovery).)

---

## 3) Doing it again

It will happen: an error is found, a new number is wanted, the source has corrected something. Then you must calculate the past again (*backfill*).

**The rule that makes everything easy: running it twice gives the same as running it once.**

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
    CREATE TABLE orders (day TEXT, amount INTEGER);
    INSERT INTO orders VALUES ('2026-12-30', 300), ('2026-12-30', 200), ('2026-12-31', 500);
    CREATE TABLE bad  (day TEXT, total INTEGER);
    CREATE TABLE good (day TEXT PRIMARY KEY, total INTEGER);
""")


def run_bad(day):                         # adds another line every time
    db.execute("INSERT INTO bad SELECT day, SUM(amount) FROM orders WHERE day = ? GROUP BY day", (day,))


def run_good(day):                        # replaces the whole day, in one transaction
    with db:
        db.execute("DELETE FROM good WHERE day = ?", (day,))
        db.execute("INSERT INTO good SELECT day, SUM(amount) FROM orders WHERE day = ? GROUP BY day", (day,))


for day in ("2026-12-30", "2026-12-31", "2026-12-31"):          # the last one is run twice
    run_bad(day), run_good(day)

print("bad: ", db.execute("SELECT SUM(total) FROM bad").fetchone()[0])
print("good:", db.execute("SELECT SUM(total) FROM good").fetchone()[0])
```

```txt
bad:  1500
good: 1000
```

Real sales were 1,000. The bad version claims 1,500, and nobody gets an error message.

**Three ways to repeat:**

| | How | For |
| --- | --- | --- |
| **Everything at once** | Empty it, calculate all again | Small data |
| **Day by day** | A list of days, tick off each | Large data. After a break it continues at day 45 |
| **A second table** | Build `sales_v2` beside it, compare, then switch over | When nobody may notice anything, and with a way back |

So that it is possible at all: keep the raw data, divide by day, and pass the **day** into the program instead of asking "what is today?".

---

## 4) Noticing it yourself

The worst failure of a pipeline is not a red light. It is **green lights and wrong numbers**.

| Watch | Question | Example of an alarm |
| --- | --- | --- |
| **Freshness** | How old is the newest entry? | Older than 2 hours |
| **Amount** | As many rows as usual? | 40% fewer than last Tuesday |
| **Content** | Are the values possible? | More than 1% without a customer |
| **Form** | Has a column changed? | `price` is suddenly text |
| **Lag** | How far behind? | Growing for 10 minutes |
| **Aside** | How many were put aside? | Suddenly a thousand |

If a check fails, better **deliver nothing** and keep yesterday's numbers than publish wrong ones.

And agree with the team at the source: "tell us before you rename a column". Written down, this is called a **data contract**, and it can be checked automatically before each change.

Watching systems in general: [Observability](/wiki/system-design/observability).

---

## The order of things

Steps depend on each other: first orders **and** customers, then the joined table, then the report. A tool such as Airflow keeps this as a graph:

![Flow diagram: Fetch orders, Clean orders, Fetch customers, Clean customers, Join, Check, Report](diagram:flow-926b565f913c.svg)

It starts what is ready, repeats what has failed, and shows where it is stuck. The old way, "job 2 starts at 3 because job 1 is usually finished by then", goes wrong on the day when job 1 takes longer.

---

## Common mistakes

- `now()` in the calculation. Then you can never repeat yesterday
- Only adding, never replacing
- Repairing in the finished table by hand
- An alarm for everything. After a week nobody looks
- Raw data with card numbers in a store that 200 people can read

---

## Deep dive (interview Q&A)

<toggle>
An order from Monday arrives on Wednesday. Monday's report is long finished.

Always calculate the last few days again, for example three days, every night. Because each day is replaced as a whole, that is harmless. For even later ones, a weekly run over the last month.
</toggle>

<toggle>
A source adds a new column. What should happen?

New columns: take them into bronze and continue. Missing or renamed columns: stop in silver and raise the alarm, because something downstream depends on them.
</toggle>

<toggle>
How do you repeat two years without disturbing daily work?

On separate machines or with a limit, several days at the same time but not all, and into a second table. Begin with the newest days, because they are needed most. And test it with one week first.
</toggle>

---

## Interview cheatsheet

- ELT is the default, ETL when something must not be stored raw
- Bronze, silver, gold. Repair by calculating again, never by hand
- Bad entry: aside. Bad connection: try again
- Twice gives the same as once: replace the day
- Freshness, amount, content: green lights can lie
