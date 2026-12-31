---
title: "Real-time & Analytics"
slug: "real-time-analytics"
section: "Fundamentals"
group: "Big Data"
order: 2049
icon: "💼"
cover: "https://images.unsplash.com/photo-1634126979488-d117338f5c4d"
coverPosition: "50%"
---

<callout icon="🏟️" color="purple_bg">
**Count when something arrives, not when somebody looks.** Then a dashboard only reads finished numbers.

- A materialized view is a saved answer
- Minutes become hours, hours become days
- Store sums and counts, never only averages
</callout>

<table-of-contents />

---

## In plain words

A stadium shows the number of visitors on a large board.

**Way 1:** whenever someone looks at the board, a helper runs through all the rows and counts. With 50,000 seats and 50,000 people looking, that will not work.

**Way 2:** there is a counter at every entrance. Someone comes in: plus one. The board only shows the number.

Live dashboards work like way 2: **calculate when something arrives, not when somebody looks.** Looking then costs nothing.

---

## The problem in numbers

A page view table with 3 million entries for one day, in PostgreSQL 16, with an index on time. The dashboard wants page 7:

| Question | From the raw entries | From prepared minutes |
| --- | --- | --- |
| Views per minute, last hour | 12 ms | 0.1 ms |
| Views per hour, whole day | 81 ms | 1 ms |
| Size | 191 MB | 21 MB |

About **100 times** less work. And that is a small table. With 3 billion entries the raw way takes minutes, and the prepared one hardly longer than here.

Why does an index not help enough? It finds the right rows quickly. But then they must still be **counted**, every single one, each time somebody presses reload.

---

## Materialized views

- A **view** is a saved question. It is calculated each time
- A **materialized view** is a saved **answer.** Reading it is just looking it up

![The work is done once, on arrival. Looking is cheap](sd-realtime-flow.svg)

**An example, "views per minute":**

1. The app sends an event for each view: page, time, person
2. A stream processor groups by page and minute, see [Stream Processing](/wiki/system-design/stream-processing)
3. It writes the number into a quick store: `page:7:minute:10:05` is `34`
4. The dashboard gets 60 numbers for one hour

You can do it with a stream processor, with a database that does it itself (ClickHouse, Materialize, TimescaleDB), or, in a small system, with a `REFRESH MATERIALIZED VIEW` every five minutes.

---

## What you pay

**1) You must know the question beforehand.** If you store "per page and minute", nobody can ask for "per country" later. So **always keep the raw data as well.**

**2) Every additional distinction multiplies.** One day has 1,440 minutes:

| Stored per minute and ... | Numbers per day, at most |
| --- | --- |
| page (200) | 288,000 |
| page, country (50) | 14.4 million |
| page, country, device (5) | 72 million |
| page, country, device, **person** | More than the raw data |

The last line is the classic mistake (*cardinality explosion*).

**3) Late events** change a number that was already shown.

**The usual compromise:** prepare the few questions that are asked all day. Everything else is answered from the raw data in a column store, in a few seconds.

---

## Time series: older means coarser

Nobody wants to know how many views there were at 14:07 two years ago. So:

![Fine for today, coarse for last year](sd-realtime-rollup.svg)

| | Keep for | Numbers per page |
| --- | --- | --- |
| Per minute | 1 day | 1,440 |
| Per hour | 30 days | 720 |
| Per day | 2 years | 730 |

Fewer than 3,000 numbers per page instead of more than a million. The parts have names: **buckets** (fixed time boxes), **rollup** (60 minutes become one hour), and **retention** (delete automatically).

### The trap: averages

Two minutes: in the first, 10 requests took 100 ms on average, in the second 990 requests took 900 ms. The average for both?

```python
minutes = [(10, 100), (990, 900)]                    # (requests, average ms)

wrong = sum(avg for _, avg in minutes) / len(minutes)
right = sum(n * avg for n, avg in minutes) / sum(n for n, _ in minutes)
print("average of the averages:", wrong)
print("correct:                ", right)

# so store what can be added up
hour = {"count": sum(n for n, _ in minutes), "sum": sum(n * a for n, a in minutes)}
print("stored:", hour, "-> average", hour["sum"] / hour["count"])
```

```txt
average of the averages: 500.0
correct:                 892.0
stored: {'count': 1000, 'sum': 892000} -> average 892.0
```

**Store the sum and the number,** plus smallest and largest. They can be put together at will. For percentiles ("99% faster than ...") and different visitors that does not work at all. There you store small summaries that can be merged: histograms, or [HyperLogLog](/wiki/system-design/hyperloglog).

---

## Three ways to build it

| | Fresh within | Good for | Example |
| --- | --- | --- | --- |
| **Stream to cache** | A second | Few fixed numbers, many viewers | Processor writes to Redis |
| **Stream to a column store** | A few seconds | People click around and filter | ClickHouse, Druid, Pinot |
| **Small batches** | Minutes | Business figures | SQL in the warehouse every 5 minutes |

The second is the usual choice today: these databases take in events all the time and still calculate billions of rows quickly.

---

## Showing it live

The best number is of no use if the browser does not get it:

- **Ask every 10 seconds.** Completely sufficient for most dashboards
- **Server-sent events or WebSocket** for a second and less, see [Push vs Pull](/wiki/system-design/push-vs-pull)

And one cached answer for all viewers instead of one question each.

---

## Which kind of "real time"?

Ask what is really needed:

- **Milliseconds:** stock trading, fraud
- **Seconds:** server monitoring, live position
- **Minutes:** sales, campaigns
- **Tomorrow:** nearly everything a manager looks at once a day

Each step upward costs a multiple. "Real time" without a number is not a requirement.

---

## Common mistakes

- Averages of averages
- Storing a person's id in every combination
- Throwing away the raw data
- 200 people with an open dashboard, each asking the database every 5 seconds
- Showing the current, unfinished minute. It always looks like a crash

---

## Deep dive (interview Q&A)

<toggle>
How do you count **different** visitors live?

Not by adding up: those who came at 10:05 and at 10:06 would count twice. Keep a HyperLogLog for each minute. That is a few KB of memory, about 1 to 2% error, and you can merge minutes into hours without counting anyone twice.
</toggle>

<toggle>
The number on the dashboard differs from the one in the monthly report. Why?

Usual reasons: late events, a different time zone, robots counted or not, or two definitions of "view". Decide on one place that is right (the batch), and write next to the live number that it is preliminary.
</toggle>

<toggle>
A page suddenly gets a thousand times more views. What happens?

One key gets all the plus-ones. Count in the processor's memory first and write once a second, or split the counter into parts, see [Distributed Counters](/wiki/system-design/distributed-counters).
</toggle>

---

## Interview cheatsheet

- Calculate on arrival, not on looking
- Materialized view: a saved answer
- Know the questions, watch the combinations, keep the raw data
- Minute, hour, day: coarser with age
- Store sum and number, never only averages
- Ask: how fresh, in seconds?

Numbers: own measurement with PostgreSQL 16
