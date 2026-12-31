---
title: "Backfills in Practice"
slug: "backfills-in-practice"
section: "Fundamentals"
group: "Big Data"
order: 2068
icon: "⏪"
cover: "https://images.unsplash.com/photo-1613750651512-d65ce96dff55"
coverPosition: "50%"
---

<callout icon="🧾" color="purple_bg">
**Going through the old receipts again while the shop is open. Calculating is easy, replacing is dangerous.**

- First ask what goes outside, and switch it off
- Calculate next to the real table, compare, then swap in one go
- Days that were right before must stay exactly the same
</callout>

<table-of-contents />

---

## In plain words

You run a small shop and notice in June: since March the till has been calculating the tax wrongly. All daily totals from March to today are wrong.

So you have to go through the old receipts again and calculate anew. **While the shop is open.** Today's receipts keep coming in, the accountant is working with the old numbers, and on no account may you send all customers a second invoice.

This is a **backfill**: recalculating the past while the present carries on. Calculating is the easy part. The dangerous things are **replacing** the numbers and everything that depends on them.

The basics (which ways exist, why repeating must be harmless) are on [Pipeline Operations](/wiki/system-design/pipeline-operations). Here is the practical guide.

---

## Four words that get mixed up

| Word | Means |
| --- | --- |
| **Retry** | It just failed, immediately once more |
| **Rerun** | One finished day once more |
| **Catch-up** | The planner was off for three days, make up for it |
| **Backfill** | Deliberately recalculate a chosen period of the past |

---

## The safe way

![Never write directly over the live numbers](sd-bf-path.svg)

---

## 1. Six questions beforehand

1. **Which days are really affected?** Look for the publication that brought the mistake. Not "to be safe, everything"
2. **Does the raw data still exist?** Perhaps it is deleted after 90 days
3. **Can today's code read the old form?** In March the field had a different name
4. **What depends on it?** The map from [Data Lineage](/wiki/system-design/data-lineage) tells you
5. **Does anything go outside?** E-mails, payments, files for partners
6. **Who has to know,** and who may approve that published numbers change?

<callout icon="🚨" color="red_bg">
<b>Question 5 causes the famous disasters.</b> Ninety days of "Your parcel is on its way!", sent to everybody on a Tuesday afternoon. That cannot be taken back. Everything that goes outside gets a switch, and in a backfill the switch is <b>off by default</b>.
</callout>

---

## 2. How long, how expensive?

Calculate one normal and the **largest** day, then do the sums:

```python
def estimate(days, minutes_per_day, at_once, rupees_per_hour, share_free=1.0):
    hours = days * minutes_per_day / 60
    return f"{hours / at_once / share_free / 24:5.1f} days, {hours * rupees_per_hour:>9,.0f} rupees"


for at_once in (1, 10, 40):
    print(f"730 days of 20 minutes, {at_once:>2} at the same time: {estimate(730, 20, at_once, 300)}")
print(f"only at night (8 of 24 hours), 10 at once:  {estimate(730, 20, 10, 300, 8 / 24)}")
```

```txt
730 days of 20 minutes,  1 at the same time:  10.1 days,    73,000 rupees
730 days of 20 minutes, 10 at the same time:   1.0 days,    73,000 rupees
730 days of 20 minutes, 40 at the same time:   0.3 days,    73,000 rupees
only at night (8 of 24 hours), 10 at once:    3.0 days,    73,000 rupees
```

The price is always the same, only the duration changes. (300 rupees per machine hour is an assumption.) **Say both numbers aloud before you begin.** Sometimes the answer is: "Oh, then please only this year."

**Not everything can be done at the same time.** If each day builds on the previous one, for example a running account balance, you have to go one after another. Or start from a saved intermediate state.

---

## 3. Calculate without disturbing

- **Own machines** or an own queue, with an upper limit
- **Read from the archive** or from a copy. Never from the live database
- **The newest days first**, if people mostly look at them
- **Keep a list** of which day is finished. After a crash you continue there:

```sql
CREATE TABLE backfill_days (
  backfill    text,
  day         date,
  state       text,      -- waiting, running, done, failed
  code        text,      -- which version calculated it
  rows        bigint,
  finished_at timestamptz,
  PRIMARY KEY (backfill, day)
);
```

And **write into a shadow table**, next to the real one. Nobody notices anything yet.

---

## 4. Compare before you replace

Now lay old and new next to each other. An example: the mistake was only on 3 and 4 March.

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("CREATE TABLE live (day TEXT, revenue INT); CREATE TABLE shadow (day TEXT, revenue INT);")
db.executemany("INSERT INTO live VALUES (?, ?)", [(f"2026-03-0{d}", 1000 + 10 * d) for d in range(1, 7)])
db.execute("INSERT INTO shadow SELECT day, CASE WHEN day IN ('2026-03-03', '2026-03-04') THEN revenue * 82 / 100 ELSE revenue END FROM live")

for row in db.execute("""SELECT day, l.revenue, s.revenue, s.revenue - l.revenue
                         FROM live l FULL JOIN shadow s USING (day)
                         WHERE l.revenue IS NOT s.revenue ORDER BY day"""):
    print("%s  old %d  new %d  difference %d" % row)
same = db.execute("SELECT count(*) FROM live JOIN shadow USING (day, revenue)").fetchone()[0]
print("unchanged days:", same)
```

```txt
2026-03-03  old 1030  new 844  difference -186
2026-03-04  old 1040  new 852  difference -188
unchanged days: 4
```

| ✅ Good sign | 🚩 Bad sign |
| --- | --- |
| Days outside the period are **exactly** the same | Tiny differences everywhere: something else has changed as well |
| Each difference can be explained by the correction | No difference at all: you have probably run the old code |

The unchanged days are your best test. They cost nothing and prove that you have not broken anything else.

---

## 5. Replace and tell people

1. **Announce it:** which numbers change, from when, why, by how much
2. **Swap in one go**, not day by day over hours
3. **Then what depends on it**, in the order of the map: totals, dashboards, models
4. **Empty caches**
5. **Keep the old version for a week**

---

## Traps in which others have already sat

<toggle>
Old purchases with today's customer data

You recalculate January, and Asha now lives in Delhi. So suddenly her January purchases count for Delhi. You need the version **of that time**: type 2 on [Data Modelling: Star Schema & Slowly Changing Dimensions](/wiki/system-design/data-modelling-star-schema-slowly-changing-dimensions).
</toggle>

<toggle>
The nightly job and the backfill write the same day

Whoever comes last wins, and that may be the old, wrong calculation. So: **first** publish the corrected nightly job, then backfill, and let the backfill stop at yesterday. Each day has exactly one owner.
</toggle>

<toggle>
"Now" is in the code

Then all 730 days get today's date. The day must come from outside.
</toggle>

<toggle>
The source has forgotten the past

The shop database only knows the state of today. If nobody has recorded the changes, March is gone. Say so honestly and mark the period, instead of inventing something. And from today on record it: [Change Data Capture](/wiki/system-design/change-data-capture).
</toggle>

<toggle>
While you are calculating, late data arrives

Then day 1 has calculated with a different state than day 300. Freeze the input at the beginning (a version of the table, see [Data Lakehouse: Iceberg, Delta & Parquet](/wiki/system-design/data-lakehouse-iceberg-delta-parquet)). Process the late ones afterwards in the normal way.
</toggle>

---

## And with streams?

There is no "day" that could be recalculated. Three ways:

| Way | How | Watch out |
| --- | --- | --- |
| **Rewind** | Read the log from an earlier point, with a new reader and into a new table | Often the log only goes back 7 days |
| **First batch, then stream** | Archive up to moment T, from T on the stream | The seam |
| **One program, two sources** | First the files, then the log | Needs a lot of memory for states |

**The seam** is the difficult part. No gap, nothing twice. Trick: let both **overlap** a little, and write in such a way that the same row twice does no harm (fixed key, replace). An overlap is harmless, a gap is not.

And a warning: rewinding runs a hundred times faster than reality. Slow it down, otherwise it floods the database behind it.

---

## With Airflow

```bash
airflow backfill create --dag-id daily_revenue \
  --from-date 2026-03-01 --to-date 2026-06-10 \
  --max-active-runs 5 --reprocess-behavior completed --dry-run
```

`completed` means: also calculate days anew that were successful. That is exactly what we want here, because "successful" was only the program, not the number. `--dry-run` only shows what would happen. `--run-backwards` begins with the newest. (Options taken from the help of version 3.4.1.)

---

## Interview cheatsheet

- First: what goes outside? Switch it off
- Shadow table, compare, swap, then what depends on it
- Unchanged days must be exactly the same
- First the corrected nightly job, then the past
- State duration and price beforehand
- Description of that time, not of today
- With streams: overlap instead of a gap
