---
title: "Stream Processing"
slug: "stream-processing"
section: "Fundamentals"
group: "Big Data"
order: 2046
icon: "🎏"
cover: "https://images.unsplash.com/photo-1634828221818-503587f33d02"
coverPosition: "50%"
---

<callout icon="🌊" color="purple_bg">
**A stream never ends, so you count the river in pieces and decide how long to wait for latecomers.**

- Windows cut the endless into pieces
- What counts is when something happened, not when it arrived
- At least once, plus harmless repetition, is the usual way
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [Clocks and Time in Computers](/wiki/computer-science/clocks-and-time-in-computers)

## In plain words

**Batch** is counting the fish in a bucket. You count, and then you are finished.

**Stream** is standing on a bridge and counting the fish in the river. You are never finished. You can only say things like "in the last hour there were 40". And sometimes a fish comes that has been hiding behind a stone, and should have been counted ten minutes ago.

This page deals with the four questions that this brings up:

1. How does the river get to me?
2. "In the last hour": how do I cut an endless stream?
3. What about late fish?
4. What if I fall asleep for a moment? Do I count some twice or not at all?

---

## 1) How it works

![Flow diagram: Apps, Log Kafka, Processor remembers a little, Dashboard, Alarm, Next log](diagram:flow-81b2a50e0176.svg)

Events are written into a log and stay there for days. A program reads them one after another, calculates, and passes the result on. If it stops, it later continues where it was. The log is explained in [Kafka](/wiki/system-design/kafka).

**The interesting part is the memory.** "Payment above 1,000?" needs none. But "five payments in one minute?" needs to remember the last minute, for every card. This memory is called **state**, and it can become many gigabytes.

---

## 2) Windows: cutting the endless

![The same clicks, cut in three ways](sd-stream-windows.svg)

### Tumbling

One minute, the next minute, the next. Each event belongs to exactly **one** window. For "clicks per minute".

**Weakness:** the boundary. 90 requests at 10:00:59 and 90 at 10:01:01 look like 90 per minute, although 180 came within two seconds.

### Sliding

"The last 60 seconds", calculated again every 10 seconds. The windows overlap, and an event belongs to several. For alarms and moving averages. Costs more memory.

### Session

No fixed length. A window lasts as long as something happens, and ends after, say, 30 minutes of silence. For "how long was the visit?".

The three in a few lines:

```python
from collections import Counter

clicks = [1, 4, 8, 12, 13, 27, 28, 29]          # seconds


def tumbling(size):
    return dict(Counter(t // size * size for t in clicks))


def sliding(size, step):
    return {s: n for s in range(0, max(clicks) + 1, step) if (n := sum(s <= t < s + size for t in clicks))}


def sessions(gap):
    groups = [[clicks[0]]]
    for t in clicks[1:]:
        if t - groups[-1][-1] > gap:
            groups.append([])
        groups[-1].append(t)
    return [(g[0], g[-1], len(g)) for g in groups]


print("tumbling, 10 s     {start: clicks}:", tumbling(10))
print("sliding, 10 s / 5 s {start: clicks}:", sliding(10, 5))
print("sessions, 6 s gap  (first, last, clicks):", sessions(6))
```

```txt
tumbling, 10 s     {start: clicks}: {0: 3, 10: 2, 20: 3}
sliding, 10 s / 5 s {start: clicks}: {0: 3, 5: 3, 10: 2, 20: 3, 25: 3}
sessions, 6 s gap  (first, last, clicks): [(1, 13, 5), (27, 29, 3)]
```

---

## 3) Late events

Every event has **two** times:

- **When it happened** (*event time*): 10:00:55, Asha taps on her phone in a tunnel
- **When it arrived** (*processing time*): 10:07, out of the tunnel

Which one counts? Nearly always the **first**. With the second, the result depends on how busy your servers were. And if you calculate the day again tomorrow, something different comes out.

But then: when may you announce "10:00 to 10:01 had 40 clicks"? At 10:01:00 surely not everything has arrived.

### Watermarks

A **watermark** is a statement: "I believe that everything up to 10:01 has arrived." Usually very simple: *the newest time I have seen, minus a few seconds*. When it passes the end of a window, the window is closed and announced.

It remains an estimate. For those who come even later, there are four possibilities:

| | |
| --- | --- |
| **Throw away** | Simple. Count how many it is |
| **Leave the window open a while** | Correct the result within, say, 5 minutes |
| **Correct it at any time** | Whoever reads the result must be able to cope with it |
| **Put aside** | Into a separate list, and add it at night |

```python
WINDOW, WAIT = 10, 5                            # seconds

# (when it happened) in the order of arrival; 8 and 3 come late
arrivals = [1, 4, 12, 13, 8, 16, 3, 22, 27, 36]

open_windows, closed, watermark = {}, set(), -1
for t in arrivals:
    start = t // WINDOW * WINDOW
    if start in closed:
        print(f"event {t:>2}: TOO LATE, window {start}-{start + WINDOW} is already announced")
        continue
    open_windows[start] = open_windows.get(start, 0) + 1
    watermark = max(watermark, t - WAIT)        # "everything up to here has arrived"
    for s in sorted(w for w in open_windows if w + WINDOW <= watermark):
        print(f"event {t:>2}: watermark {watermark}, announce window {s}-{s + WINDOW}: {open_windows.pop(s)} clicks")
        closed.add(s)
```

```txt
event 16: watermark 11, announce window 0-10: 3 clicks
event  3: TOO LATE, window 0-10 is already announced
event 27: watermark 22, announce window 10-20: 3 clicks
event 36: watermark 31, announce window 20-30: 2 clicks
```

Event 8 came after 13 and was still counted, because the window waited. Event 3 came too late.

**How long should you wait?** That is the whole art: a long wait gives complete but slow results. For an alarm two seconds, for an invoice an hour, and then batch checks it again at night.

(With several sources, the **slowest** decides. If one falls silent completely, everything waits. So a silent source must be excluded after a while.)

---

## 4) Do I count twice?

The program reads an event, calculates, and crashes. Was it already counted?

![It depends on what is done first: ticking off or doing the work](sd-stream-guarantee.svg)

| Promise | Order | In a crash | Good for |
| --- | --- | --- | --- |
| **At most once** | Tick off, then work | It can be lost | Measured values, where a gap does not matter |
| **At least once** | Work, then tick off | It can be done twice | **Most things**, if doing twice does no harm |
| **Exactly once** | Both together, inseparable | Neither | Counting, money. More effort |

### How "exactly once" works

Work and tick **in one step**. For example, both in the same database transaction. Flink regularly takes a picture of everything: "read up to number 5,000, and this is my memory at that moment". After a crash it returns to the picture and reads again from 5,000. The memory then has forgotten what came after it, so nothing counts twice.

**But only inside the system.** An email already sent cannot be taken back. As soon as something leaves the system, the receiver must cooperate.

### The practical way

At least once, and make repeating harmless (*idempotent*):

- "Set the balance to 100" instead of "add 10"
- Give each event a number, and remember which ones you have done
- Overwrite by key instead of adding a new line

More on this: [Timeout, Retries, Circuit Breaker, Fallbacks & Service Discovery](/wiki/system-design/timeout-retries-circuit-breaker-fallbacks-service-discovery).

---

## Joining streams

- **With a table:** a payment arrives, add the customer's name. Do not ask the database for every single event, but keep a copy of the table in the processor, kept fresh by [Change Data Capture](/wiki/system-design/change-data-capture)
- **Two streams:** ad was shown, ad was clicked. Both sides must wait for each other, so you need a limit: "clicked within one hour"

---

## Which tool?

| | Kind | Choose it when |
| --- | --- | --- |
| **Flink** | Its own cluster | Large state, complicated times, many sources, milliseconds |
| **Kafka Streams** | A library in your program | Everything is in Kafka anyway, and you want no additional cluster |
| **Spark Structured Streaming** | Small batches, one after another | You already have Spark, and seconds are good enough |
| **Your own program** | A loop | No windows, no memory: "read, change, write" |

---

## Common mistakes

- Using the time of arrival because it is simpler
- Assuming that events arrive in order
- State without an expiry date. After three months memory is full
- "Exactly once" and then sending emails
- Nobody watches **how far behind** the processor is

---

## Deep dive (interview Q&A)

<toggle>
The processor cannot keep up. What now?

First of all nothing is lost, because the log keeps it. Then: more instances, up to the number of partitions. Look whether one key gets everything. Check whether it waits for a slow database, and write in groups. And consider whether you may skip old events, for a live display for example.
</toggle>

<toggle>
There was an error in the calculation for three days. How do you repair it?

Start a second, corrected version that reads from three days ago and writes to a new place. When it has caught up, switch the readers over. This only works if the log is kept long enough, or the raw events also lie in object storage.
</toggle>

<toggle>
Where does the state live?

On the processor's own disk, usually in RocksDB, because asking over the network for each event would be too slow. In addition, it is regularly saved to object storage or to a Kafka topic, so that another machine can take over.
</toggle>

---

## Interview cheatsheet

- Windows: tumbling, sliding, session
- Time of the event, not of arrival
- Watermark: "up to here everything has arrived", an estimate
- At least once + harmless repetition is the usual way
- Say how long you wait, and what happens to those who come later
- Watch the lag
