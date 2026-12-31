---
title: "Design an Analytics Platform (End to End) - Data Engineering"
slug: "design-an-analytics-platform-end-to-end-data-engineering"
section: "Real Use Cases"
group: ""
order: 4031
icon: "📊"
cover: "/wiki/covers/nasa-space-shuttle-challenger.jpg"
coverPosition: "50%"
---

<callout icon="🚰" color="blue_bg">
**Three departments, three different revenues. An analytics platform is the water supply: one source, one purification plant, pipes to everybody.**

- Raw, clean, finished. The raw data is never changed
- The hard part is trust, not technology
- Live only where somebody acts within a minute
</callout>

<table-of-contents />

---

## In plain words

Monday meeting. The head of sales says: "We had 4.1 million in revenue." Finance says: "3.8." The product team says: "On our dashboard it says 4.4." The next hour is spent not on decisions, but on the question of who is right.

All three are right, by the way. One counts orders, one counts after returns, one includes tax. And each has copied his own data together from somewhere.

An **analytics platform** is the water supply for data: one clean source, one purification plant, pipes to everybody. Nobody digs his own well any more. The technology for that is known. The hard part is **trust**: that the number is right, that everybody means the same, that not everybody may see everything, and that the bill does not explode.

---

## What we are building

<columns>
<column>
### It must

1. Collect what happens in app, website and services
2. Copy data from the application databases
3. Provide clean, described tables
4. Feed reports and free SQL queries
5. Live dashboards
</column>
<column>
### And it should be

- Live under a **minute**, the rest within an **hour**
- **Nothing gets lost silently**
- The past can be **recalculated**
- Personal data only for those who may see it
- Costs that can be assigned to a team
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> the program for drawing the charts, training models, sending advertising.
</callout>

---

## Rough numbers

- 50 million people a day x 100 events = 5 billion, 58,000 a second, at peak 200,000
- 1 KB each: 5 TB a day. Compressed in columns: 500 GB
- One year: about 180 TB
- 500 analysts, 50,000 queries a day

---

## The purification plant

![Three basins. In the first, nothing is ever changed](sd-an-layers.svg)

| Basin | What is in it | Rule |
| --- | --- | --- |
| **Bronze** (raw) | Exactly what arrived | Only append. **Never** change |
| **Silver** (clean) | Right types, no doubles, names assigned | One row = one real thing |
| **Gold** (finished) | Stars and key figures ([Data Modelling: Star Schema & Slowly Changing Dimensions](/wiki/system-design/data-modelling-star-schema-slowly-changing-dimensions)) | Every number has an owner |

Why is bronze sacred? Because every mistake in cleaning can be repaired **as long as the raw data is still there**. If you only store the cleaned data, a mistake is final.

---

## The whole path

![Flow diagram: App, website, Collecting point, Kafka, Stream, Reports, SQL, Live dashboards](diagram:flow-d6db74433086.svg)

### 1. Collect

The app reports events, bundled so as to save battery. Without network, it keeps them and delivers later. Each event has a **number of its own** and **two times**:

```json
{
  "event_id": "(unique, made up by the phone)",
  "event_name": "checkout_completed",
  "schema_version": 3,
  "event_time": "2026-12-31T10:00:00Z",
  "received_time": "2026-12-31T10:07:12Z",
  "properties": { "order_id": 812, "amount_minor": 49900 }
}
```

The collecting point checks the form. What is broken goes **into an extra basin**, never in the bin. Otherwise data gets lost, and nobody notices.

### 2. Copy databases

Don't query the shop's database with large queries, that slows down customers. Read its **diary** instead, in which every change is written anyway ([Change Data Capture](/wiki/system-design/change-data-capture)).

### 3. Kafka in the middle

It absorbs rushes, several can read the same thing independently, and after a mistake you can rewind by a few days. ([Kafka](/wiki/system-design/kafka))

### 4. Store

Cheap files with a catalogue: a lakehouse ([Data Lakehouse: Iceberg, Delta & Parquet](/wiki/system-design/data-lakehouse-iceberg-delta-parquet)). Storage and computing power can be enlarged separately.

### 5. Clean and finish

A planner starts the steps in order, checks the results, and only then publishes ([Workflow Orchestration with Airflow](/wiki/system-design/workflow-orchestration-with-airflow), [Data Quality & Data Contracts](/wiki/system-design/data-quality-data-contracts)).

### 6. Hand out

- Reports and SQL from gold
- Live screens from a quick special store
- And in front of it a **dictionary of key figures**: "active user" is defined there **once**. All dashboards ask there. This ends the Monday discussion

---

## Cleaning on a small scale

What bronze → silver really does:

```python
import duckdb

db = duckdb.connect()
db.execute("""
CREATE TABLE bronze AS SELECT * FROM (VALUES
  ('e1', 'order',  'u1', '2026-12-30 23:58', '2026-12-31 00:03', '49900'),
  ('e1', 'order',  'u1', '2026-12-30 23:58', '2026-12-31 00:04', '49900'),   -- sent twice
  ('e2', 'order',  'u2', '2026-12-31 09:00', '2026-12-31 09:00', '19900'),
  ('e3', 'order',  'u3', '2026-12-31 10:00', '2026-12-31 10:00', 'abc'),     -- broken
  ('e4', 'order',  'u1', '2026-12-29 18:00', '2026-12-31 11:00', '5000')     -- two days without network
) t(event_id, name, user_id, event_time, received_time, amount)""")

db.execute("""
CREATE TABLE silver AS
SELECT event_id, user_id, event_time::timestamp AS event_time, amount::int AS amount
FROM bronze WHERE try_cast(amount AS int) IS NOT NULL
QUALIFY row_number() OVER (PARTITION BY event_id ORDER BY received_time) = 1""")
db.execute("CREATE TABLE put_aside AS SELECT *, 'amount is not a number' AS why FROM bronze WHERE try_cast(amount AS int) IS NULL")

print("by arrival (wrong):", db.execute("SELECT received_time[:10] d, sum(try_cast(amount AS int)) / 100 FROM bronze GROUP BY 1 ORDER BY 1").fetchall())
print("by event (right):  ", [(str(d), s) for d, s in db.execute("SELECT event_time::date, sum(amount) / 100 FROM silver GROUP BY 1 ORDER BY 1").fetchall()])
print("put aside:         ", db.execute("SELECT event_id, why FROM put_aside").fetchall())
b, s, p = (db.execute(q).fetchone()[0] for q in ("SELECT count(DISTINCT event_id) FROM bronze", "SELECT count(*) FROM silver", "SELECT count(DISTINCT event_id) FROM put_aside"))
print("does it add up?     ", b, "=", s, "+", p, b == s + p)
```

```txt
by arrival (wrong): [('2026-12-31', 1247.0)]
by event (right):   [('2026-12-29', 50.0), ('2026-12-30', 499.0), ('2026-12-31', 199.0)]
put aside:          [('e3', 'amount is not a number')]
does it add up?      4 = 3 + 1 True
```

From the same five rows, one gets a single wrong day, the other three right ones. The last line is a check you should build into every step: **what came in must come out, or have been put aside.**

---

## By which day do you sort?

- **Bronze by arrival.** Then each load only touches today's folder. Simple and safe
- **Silver and gold by the time of the event.** Because that is what people ask for

If something late arrives, an **old** day in silver has to be recalculated. So remember which days have changed, and only do those.

---

## Do we need it live?

Everybody says yes at first. Ask in return: **"Who does something different within a minute because of it?"**

- Fraud detection: yes
- Operations during a sale: yes
- Weekly report for the board: no

Live costs a multiple in construction and care. So: hourly for everything, live only for the few who can answer the question.

---

## When something fails

| Failure | What happens |
| --- | --- |
| Collecting point down | The apps keep the events and deliver later |
| A cleaning step fails | Yesterday's gold remains, marked "as of yesterday" |
| Somebody renames a field | His own test turns red, because the contract is broken |
| Wrong calculation for a week | Calculate silver and gold anew from bronze ([Backfills in Practice](/wiki/system-design/backfills-in-practice)) |
| Live store is down | Reports are not affected |

---

## Deep dive (interview Q&A)

<toggle>
How do you find doubles among 5 billion events?

Not at the collecting point, it would have to know everything. But when building silver: by `event_id`, only within the days concerned. What arrives twice at an interval of weeks is so rare that you catch it with a check.
</toggle>

<toggle>
A person wants to be deleted.

Keep names and addresses in **as few** tables as possible, everywhere else only a pseudonym. Then you delete in one place, and the rest is no longer about anybody. In addition, throw away old versions of the tables, because she is still in there. And don't forget bronze and the backups.
</toggle>

<toggle>
The bill has doubled. Where do you look?

- Queries without a restriction to a day, they read everything
- Dashboards that refresh every minute, and nobody is looking
- Thousands of tiny files
- Tables that are completely rebuilt every night, although only yesterday is new

And in general: stick a team name on each query. As soon as everybody sees his own bill, half of it takes care of itself.
</toggle>

<toggle>
How do you know that a number is right?

Four nets: checks in each basin, a comparison with the source (orders in gold = orders in the shop), an alarm if something is not fresh, and the map back to the origin ([Data Lineage](/wiki/system-design/data-lineage)).
</toggle>

<toggle>
In the company there is already chaos of 40 self-built solutions. How do you begin?

Not with "everything new". Take the **one** number that is argued about the most. Build it properly from beginning to end, with an owner. Then switch off the old version. Then the next one. After five numbers, people come by themselves.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Collecting, warehouse, nightly jobs, dashboards |
| Senior | Copying changes, three basins, latecomers, doubles, checks, recalculating |
| Staff | Contracts, one definition per key figure, data protection, costs per team, way out of the chaos |

---

## Interview cheatsheet

- First ask: how fresh, how exact, who reads it?
- Raw is sacred, so everything else can be rebuilt
- Bronze by arrival, silver and gold by event
- What comes in must come out or be put aside
- Live only where somebody acts within a minute
- One definition per key figure ends the argument
