---
title: "Batch & Stream Processing: Overview"
slug: "batch-stream-processing-overview"
section: "Fundamentals"
group: "Storage"
order: 2043
icon: "🏆"
cover: "https://images.unsplash.com/photo-1587554627207-2c2e54584325"
coverPosition: "50%"
---

<callout icon="🧺" color="yellow_bg">
**Batch washes everything up in the evening. Stream washes each plate at once.** Both turn raw data into something useful.

- Batch: complete, cheap, easy to repeat
- Stream: soon, but late data can change old numbers
- Results may be lost, the truth may not
</callout>

<table-of-contents />

---

## In plain words

Two ways to do the washing-up:

- **Once in the evening.** Everything together, quick per plate, and you see at once if something is missing. But at lunchtime nobody knows how many plates are left
- **Each plate at once.** The kitchen is always up to date. But you stand at the sink all day, and if a plate arrives late, you have to begin again

The first is **batch processing**, the second **stream processing**. Both turn raw data into something useful: a report, a search index, a warning. This page is the map for the pages that follow.

---

## Why is there something to process at all?

The app's database knows every single order. But people ask other things: "Which product is popular today?", "Is this payment suspicious?", "What should we suggest to Asha?"

You do not want to calculate that from all orders each time, and certainly not on the app's database (why: [OLTP (Transaction) or OLAP (Analytics)?](/wiki/system-design/oltp-transaction-or-olap-analytics)). So you calculate it **beforehand** and store the result.

Such a result is called **derived data:**

| Truth | Derived from it |
| --- | --- |
| Product table | Search index |
| Orders | Daily sales, "popular today" |
| Clicks | Suggestions |
| Posts | Everyone's prepared feed |

**The important property:** derived data can be lost. Throw it away, calculate it again. So never let anyone change it by hand, and always keep the truth.

![One truth, two ways to process it, many results](sd-bsoverview-map.svg)

---

## The same question, both ways

Orders per hour. One order from 10:50 arrives late, because a phone had no signal:

```python
from collections import defaultdict

# (when it happened, when it reached us, amount)
orders = [("10:05", "10:05", 300), ("10:40", "10:40", 200), ("11:10", "11:10", 500),
          ("10:50", "11:20", 100), ("11:30", "11:30", 50)]


def batch(all_orders):                             # at night, everything is there
    totals = defaultdict(int)
    for happened, _, amount in all_orders:
        totals[happened[:2] + "h"] += amount
    return dict(totals)


def stream(arriving):                              # one by one, as they arrive
    totals = defaultdict(int)
    for happened, arrived, amount in arriving:
        hour = happened[:2] + "h"
        totals[hour] += amount
        late = "  <- late, an old number changes" if arrived[:2] != happened[:2] else ""
        print(f"{arrived}  {hour} = {totals[hour]}{late}")


print("batch, next morning:", batch(orders))
print("stream, all day:")
stream(orders)
```

```txt
batch, next morning: {'10h': 600, '11h': 550}
stream, all day:
10:05  10h = 300
10:40  10h = 500
11:10  11h = 500
11:20  10h = 600  <- late, an old number changes
11:30  11h = 550
```

The end is the same. The stream had a number at once, but at 11:20 it had to **correct** one it had already announced. That is the central difficulty of all stream processing: **you never know whether everything has arrived.**

---

## Side by side

| | Batch | Stream |
| --- | --- | --- |
| Data | A finished heap | Never ends |
| Result after | Minutes to a day | Milliseconds to minutes |
| Late data | Simply there | Needs a rule |
| Error in the calculation | Correct it, run again | Replay from the log, more delicate |
| Runs | Now and then | Always, so it needs watching at 3 a.m. |
| Cost | Computers only while running | Computers all the time |
| Typical tools | Spark, SQL in the warehouse, dbt, Airflow | Flink, Kafka Streams, Spark Structured Streaming |

---

## How to choose

Ask one question: **what would somebody do differently if the number came sooner?**

- Fraud: stop the payment. **Stream**
- A server gets hot: wake somebody up. **Stream**
- Driver's position on the map: **stream**
- The boss reads the sales at 9 in the morning: **batch**
- Monthly invoices: **batch**, and please exactly
- Training a model on two years: **batch**

If the answer is "nothing", take batch. It is cheaper, easier to test, and easier to repair.

Between them lies **a small batch every five minutes**. It solves surprisingly many "we need it in real time" wishes.

**Large systems use both:** the stream for a quick, nearly right number, and the batch for the exact one and for repairs. How this fits together: [Hybrid Appoach](/wiki/system-design/hybrid-approach).

---

## The pages of this section

1. [Batch Processing](/wiki/system-design/batch-processing): how a thousand computers count words together
2. [Stream Processing](/wiki/system-design/stream-processing): windows, late data, and "exactly once"
3. [Hybrid Appoach](/wiki/system-design/hybrid-approach): both together
4. [Pipeline Operations](/wiki/system-design/pipeline-operations): running it every day without fear
5. [Real-time & Analytics](/wiki/system-design/real-time-analytics): live dashboards

---

## Common mistakes

- "Real time" without a reason
- Heavy evaluations on the app's database
- Correcting derived data by hand. The next run overwrites it
- Not keeping the raw data. Then no error can ever be corrected

---

## Deep dive (interview Q&A)

<toggle>
Is batch not just a stream with an end?

Yes, and modern tools see it exactly like that: Flink treats a heap as a stream that happens to end. For the person writing it, the code may look the same. In operation the difference remains: one is finished at some point, the other never.
</toggle>

<toggle>
How does the data get out of the app's database?

For batch: a copy every night, or only the rows changed since yesterday. For streams: events from the program itself, or the database's own log, see [Change Data Capture](/wiki/system-design/change-data-capture).
</toggle>

---

## Interview cheatsheet

- Derived data: calculated beforehand, may be lost, never changed by hand
- Batch: complete and simple. Stream: soon, and late data needs a rule
- "What would somebody do differently?"
- Every five minutes is often enough
- Keep the raw data
