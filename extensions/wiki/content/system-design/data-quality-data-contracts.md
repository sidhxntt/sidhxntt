---
title: "Data Quality & Data Contracts"
slug: "data-quality-data-contracts"
section: "Fundamentals"
group: "Big Data"
order: 2065
icon: "🧪"
cover: "https://images.unsplash.com/photo-1620928572438-075c466c48da"
coverPosition: "50%"
---

<callout icon="🧂" color="purple_bg">
**A crashed program is loud. Wrong numbers are silent, like salt in the sugar sack.**

- Taste before you sell: write, check, publish
- Yesterday's correct numbers are better than today's wrong ones
- An agreement with the supplier stops the mistake where it begins
</callout>

<table-of-contents />

---

## In plain words

The baker's oven breaks. Everybody notices at once: no bread. Annoying, but by noon it is repaired.

Now imagine that somebody has mixed up salt and sugar. The oven works. The bread looks beautiful. The baker sells 400 loaves. He only hears about it in the evening.

It is the same with data. **A crashed program is loud. Wrong numbers are silent.** The nightly run was green, the dashboard is full, and the boss decides on a budget based on a revenue that was counted twice.

This page is about three things: **tasting before selling**, what to do **when it tastes wrong**, and an **agreement with the supplier** so that salt no longer comes in the sugar sack.

---

## What can be wrong?

| Question | Name | Example of a check |
| --- | --- | --- |
| Is something missing? | Completeness | No order without a customer number |
| Is something there twice? | Uniqueness | Each order number exactly once |
| Does it look the way it should? | Validity | Status is one of five words |
| Is it **true**? | Accuracy | Revenue as at the payment provider |
| Do two places say the same? | Consistency | Number of customers in A and B |
| Is it fresh? | Timeliness | Newest row is less than 2 hours old |
| Is it about as much as usual? | Volume | Tuesday like the last Tuesdays |

The first three a computer can check alone. The fourth is the hardest, because you need a **second source** to compare with.

The last one is the one with the best value. Many disasters show up first in the fact that there are suddenly only half as many rows.

---

## Taste before you sell

![Write where nobody looks, check, and only then exchange](sd-dq-wap.svg)

Three steps:

1. **Write** the new data into a side room
2. **Audit**, check it there
3. **Publish**, and at once: from one moment to the next everybody sees the new

If the check fails, everybody still sees **yesterday's correct** numbers. Not nice, but honest: "as of yesterday". That is always better than today's wrong ones.

Without the side room, people see the wrong data while you are still checking.

---

## What happens when a check fails?

Not every mistake deserves the same treatment.

| Reaction | When | Example |
| --- | --- | --- |
| 🛑 **Stop** | It would make the result wrong | Numbers twice, a whole day missing, sums don't match |
| 📦 **Put aside** | A few bad rows | 12 orders without a date. The rest goes through, the 12 are kept with the reason |
| 🔔 **Mention** | Strange, but possible | 20% more orders than usual |

And combine: "put bad rows aside, **but stop if it is more than 1 in 100**". Otherwise one day the program quietly puts everything aside.

All three in one program:

```python
import statistics

STATES = {"new", "paid", "sent", "arrived", "cancelled"}


def check(rows, same_weekday_before, most_bad=0.01):
    good, aside, messages, seen = [], [], [], set()
    for r in rows:
        why = ("no customer" if not r["customer"] else
               "unknown state" if r["state"] not in STATES else
               "negative amount" if r["amount"] < 0 else
               "number twice" if r["id"] in seen else None)
        seen.add(r["id"])
        (aside if why else good).append(r | {"why": why} if why else r)
    usual = statistics.median(same_weekday_before)          # median: one strange day does no harm
    if abs(len(rows) - usual) > 0.5 * usual:
        return "STOP", f"{len(rows)} rows, usual are about {usual:.0f}", aside
    if len(aside) > most_bad * len(rows):
        return "STOP", f"{len(aside)} of {len(rows)} rows are bad", aside
    if abs(len(rows) - usual) > 0.2 * usual:
        messages.append(f"unusual amount: {len(rows)} instead of {usual:.0f}")
    return "PUBLISH", f"{len(good)} rows, {len(aside)} put aside. {' '.join(messages)}", aside


def day(n, broken=0, state="paid"):
    return [{"id": i, "customer": "" if i < broken else f"C{i % 90}", "state": state, "amount": 100} for i in range(n)]


tuesdays = [1010, 980, 1005, 40, 995]                        # once there was a public holiday
print("normal:        ", *check(day(1000, broken=4), tuesdays)[:2])
print("many orders:   ", *check(day(1300), tuesdays)[:2])
print("half is missing:", *check(day(480), tuesdays)[:2])
print("new state:     ", *check(day(1000, state="returned"), tuesdays)[:2])
```

```txt
normal:         PUBLISH 996 rows, 4 put aside. 
many orders:    PUBLISH 1300 rows, 0 put aside. unusual amount: 1300 instead of 995
half is missing: STOP 480 rows, usual are about 995
new state:      STOP 1000 of 1000 rows are bad
```

Look at the last line. Nobody did anything wrong! The shop introduced a new state, "returned", and forgot to tell anybody. That brings us to the next section.

**Why the same weekday?** Because Sunday is never like Monday. And why the middle value instead of the average? Because one public holiday would pull the average down.

---

## An agreement with the supplier

Most data errors do not arise in the pipeline, but **at the source**: somebody renames a field, changes rupees to paise, or introduces a new state. He has no idea that five dashboards depend on it.

A **data contract** makes this visible. The team that produces the data puts in writing what it promises:

```yaml
dataset: orders
owner: checkout-team
version: 2.1.0
schema:
  - name: order_id
    type: string
    required: true
    unique: true
  - name: amount_minor
    type: integer
    description: amount in paise, never negative
    minimum: 0
service_level:
  freshness: 1 hour
  retention: 3 years
changes:
  breaking: announce 30 days before, new main version
```

(Simplified. There is an open standard for the complete form, the *Open Data Contract Standard*.)

<callout icon="✅" color="green_bg">
<b>A contract that nobody checks is a wish.</b> It only works if the check runs <b>automatically at the supplier</b>, before his change goes live. He renames the field, his test turns red, and he sees: "Used by: finance, marketing".
</callout>

**What breaks something, and what doesn't?**

| Change | Dangerous? |
| --- | --- |
| New, optional field | No |
| Rename or remove a field | Yes |
| Different type | Yes |
| **Different unit** (rupees → paise) | Yes, and the nastiest: name and type remain the same. Only the volume of money gives it away |
| New value in a list | Often yes, as we have just seen |

---

## Checking against the source

"Is it true?" can be tested by comparing with the origin. Not every row, that would take forever, but step by step:

1. Per day: number, sum, and a fingerprint over all rows
2. The days are the same? Done, and that is almost always so
3. One day differs? Go down to the hours, then to the individual rows

Allow a little for rows that are still on the way. So don't compare the last hour.

---

## Common mistakes

- **5,000 checks and nobody reads the result.** Fifty with an owner are worth more
- **Only checking the form.** All fields filled, all wrong
- **A check without a person.** Each has an owner, and it is written there what he has to do
- **Bad rows are thrown away silently.** Always keep them, with the reason
- **Fixed limits** such as "at least 1,000 rows", and the company grows

---

## Deep dive (interview Q&A)

<toggle>
You take over 500 tables, none is checked. Where do you begin?

Ask: "On which ten numbers does money depend?" For those: is the key unique, is it empty, is it fresh, is the amount normal? Then go backwards along the origin ([Data Lineage](/wiki/system-design/data-lineage)) and check there as well. The other 490 can wait.
</toggle>

<toggle>
A wrong number was published. What now?

1. **Say it at once.** What, for which days, since when. Whoever hears it from others never trusts you again
2. Stop, and go back to the last correct state
3. Follow the map forwards: what else was built with it?
4. Repair, recalculate, compare ([Backfills in Practice](/wiki/system-design/backfills-in-practice))
5. Add the check that would have caught it
</toggle>

<toggle>
How do you measure quality itself?

Three numbers: How many of the important tables have an owner and checks? How many errors did **we** find, how many did **the users** find? How long from the error to noticing it? The second one is the most honest.
</toggle>

<toggle>
Can a machine learn what is normal?

Yes, for amount, share of empty fields and averages that works well, and there are tools for it. But it does not know that there was a price campaign yesterday. So let it only *mention*, not *stop*. Stopping remains with clear rules.
</toggle>

---

## Interview cheatsheet

- Crashed is loud, wrong is silent
- Write, check, publish. Yesterday's correct beats today's wrong
- Stop, put aside, mention. And a limit for putting aside
- Same weekday, middle value
- Contract, checked at the supplier
- Tools: dbt tests, Great Expectations, Soda. More important is who gets up when it is red
- Failed messages and repeating: [Pipeline Operations](/wiki/system-design/pipeline-operations)
