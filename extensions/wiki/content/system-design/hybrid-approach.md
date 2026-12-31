---
title: "Hybrid Approach"
slug: "hybrid-approach"
section: "Fundamentals"
group: "Big Data"
order: 2047
icon: "🎧"
cover: "https://images.unsplash.com/photo-1618058368547-e10c14427722"
coverPosition: "50%"
---

<callout icon="🧮" color="purple_bg">
**Exact numbers are old, and new numbers are rough. Hybrid designs give you both.**

- Lambda: a nightly exact count plus a live estimate, with the rules written twice
- Kappa: one program and one long log, read again to repair
- Today: write the rules once and run them both ways
</callout>

<table-of-contents />

---

## In plain words

How much money is in the till of a kiosk? In the evening the owner counts exactly. During the day he **estimates**: "yesterday evening 5,000, and since then I have sold for about 180, so 5,180".

- The evening count is **exact, but old**
- The estimate since then is **new, but rough**
- Both together answer the question at any time

That is the **Lambda architecture**: batch for the exact part, stream for the newest part, and an addition at the end.

Then somebody asked: "Why two methods? Write down every sale in a book. If you have doubts, add up the book from the beginning." That is the **Kappa architecture**.

---

## The conflict

A shop needs two things from the same orders:

- **Accounts:** the sales of yesterday, exact to the cent
- **Operations:** orders per minute, now, to notice a failure

Batch alone: the display is a day old. Stream alone: late events and corrections make the exact number difficult. (Why: [Batch & Stream Processing: Overview](/wiki/system-design/batch-stream-processing-overview).)

---

## Lambda: both, side by side

![Two ways and an addition, or one way and a long memory](sd-hybrid-both.svg)

1. **Batch layer:** every night, everything is calculated from the complete raw data
2. **Speed layer:** a stream counts only what has arrived **since** the last batch
3. **Serving layer:** adds both when somebody asks

```python
import datetime as dt

T = dt.datetime.fromisoformat
orders = [("2026-12-30 09:00", 300), ("2026-12-30 17:00", 200), ("2026-12-31 08:00", 500), ("2026-12-31 11:30", 50)]


def batch(until):                              # exact, over everything
    return {"until": until, "total": sum(a for t, a in orders if T(t) < until)}


def speed(since):                              # only the newest part
    return sum(a for t, a in orders if T(t) >= since)


night = batch(T("2026-12-31 02:00"))
print("batch until", night["until"], "=", night["total"])
print("since then              =", speed(night["until"]))
print("answer                  =", night["total"] + speed(night["until"]))
```

```txt
batch until 2026-12-31 02:00:00 = 500
since then              = 550
answer                  = 1050
```

The dividing line must be **exactly the same** for both. If the batch says "until 2:00" and the stream begins at 2:05, five minutes are missing.

**The beauty of it:** errors in the stream heal themselves every night.

**The price:** the same rules are written **twice**, in two programs and often in two languages. "Does a cancelled order count?" One team changes it here and forgets it there. From then on, there are two truths. In addition, two systems to run.

---

## Kappa: only one way

Jay Kreps, one of the people behind Kafka, suggested in 2014: leave the batch out. If the log keeps **all** events, "calculate everything again" is simply: **read the log from the beginning.**

**There was an error?**

1. Correct the program
2. Start the new version **beside** the old one. It reads from the beginning and writes into a new table
3. As soon as it has caught up, the readers are switched over
4. Turn off the old one

One program, one truth. And with a way back.

**What it needs:** the log must reach back far enough. Kafka can move old parts to cheap object storage for this. And reading two years of events again must be possible in a reasonable time:

> 10 billion events, 500,000 a second: 20,000 seconds, about five and a half hours. That is fine. With 5 trillion events, it would be 116 days.

---

## Side by side

| | Lambda | Kappa |
| --- | --- | --- |
| Programs | Two | One |
| Repairing | Next batch does it by itself | Read again from the log |
| History | As far back as you like | As far as the log reaches |
| Running | Two systems | One |
| Suits | Existing nightly jobs, exact accounts | New systems built on events |

---

## Today: write once, run both ways

Meanwhile tools have closed the gap. "Sum per category" is the same calculation, whether the data ends or not:

- **Flink:** a stream engine for which batch is just a stream with an end
- **Spark:** a batch engine that handles streams in many small batches. Latency of about a second and more
- **Apache Beam:** a common language that runs on several engines
- **Lakehouse tables** (Iceberg, Delta): stream and batch write into the **same** table. See [Data Lakehouse: Iceberg, Delta & Parquet](/wiki/system-design/data-lakehouse-iceberg-delta-parquet)

So the usual answer today: **one set of rules**, run as a stream for the newest and as a batch over the whole for repairs and checks. The thought of Lambda (check the quick number with an exact one) has remained. The double program has not.

---

## How to choose

![Flow diagram: Does anybody need it fresher than an hour?, Batch only, Must it also be exact later?, Stream only, Are all events in a log or in cheap storage?, One program, replay when needed (Kappa, Stream + nightly batch (Lambda](diagram:flow-68f1dfb31383.svg)

Most companies stop at the first box, and that is good.

---

## Common mistakes

- Two programs without a daily comparison of their results
- Kappa with a log that keeps seven days
- Replaying **with side effects**: two years of confirmation emails are sent again
- Drawing Lambda in an interview because it is famous, although a job every 5 minutes would do

---

## Deep dive (interview Q&A)

<toggle>
Is an ad counter Lambda or Kappa?

Often a mixture: the stream counts clicks for the display and for stopping campaigns whose budget is used up. At night, a batch over the raw events calculates the invoice and removes fraudulent clicks. The invoice is what counts, and that is written on the display.
</toggle>

<toggle>
How do you switch over without a jump in the numbers?

Let both run for a while and compare. Explain each difference: usually late events or an error in the old version. Then point a view or an alias to the new table, in one step, and keep the old one for a few days.
</toggle>

---

## Interview cheatsheet

- Lambda: exact and old + new and rough. Price: rules twice
- Kappa: one log, one program, read again to repair
- Replay needs a long log and time: do the division
- Today: one set of rules, run both ways
- Often batch alone is enough
