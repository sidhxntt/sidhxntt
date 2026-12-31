---
title: "Design Real-time Monitoring System (APM) - Data Engineering"
slug: "design-real-time-monitoring-system-apm-data-engineering"
section: "Real Use Cases"
group: ""
order: 4015
icon: "☀️"
cover: "https://images.unsplash.com/photo-1614850523011-8f49ffc73908"
coverPosition: "50%"
---

<callout icon="🩺" color="blue_bg">
**The monitor beside every bed in a hospital: light, quick to beep, and quiet when nothing is wrong.**

- The number of different curves decides on everything
- Hold for a while, use two limits, and group, so that people keep listening
- No data is an alarm, too
</callout>

<table-of-contents />

---

## In plain words

In a hospital a small device hangs on every bed: pulse, blood pressure, oxygen. In the nurses' room there is a screen with all of them. If something is wrong, it beeps, and someone runs.

Three things are important: the device must not make the patient ill itself. The beeping must come **quickly**. And it must not beep **all the time**, otherwise after a week nobody listens any more.

A monitoring system does this for 10,000 servers.

---

## What we are building

<columns>
<column>
### It must

1. Collect measured values and logs
2. Rules: "processor over 80% for 5 minutes"
3. Inform someone within a minute
4. Show curves, from now back to last year
</column>
<column>
### And it should be

- **Alive when everything else is dead**
- **Light:** under 1% of the server's power
- **Growing** by 20% a year
- **Quiet** when there is nothing
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> following single requests through many services (see [Observability](/wiki/system-design/observability)), finding causes automatically.
</callout>

---

## Rough numbers

10,000 servers, 6 values, every 10 seconds: **6,000 values a second**. That sounds little, and it is.

**But the real world is different.** A server has not 6 but 500 to 1,000 values (each disk, each network card, each program). Then it is 1,000,000 a second. So always ask: *how many different curves?* That is the number on which everything depends.

| | 6 per server | 1,000 per server |
| --- | --- | --- |
| Curves | 60,000 | 10 million |
| Values a second | 6,000 | 1 million |
| A day at 16 bytes | 8 GB | 1.4 TB |
| A day, well compressed (about 1.5 bytes) | 0.8 GB | 130 GB |

---

## Overview

![Flow diagram: Agent on each server, Log (buffer, Rules, Alarm service, Phone, chat, Averages per minute, hour, Screen](diagram:flow-376695f8c0a9.svg)

---

## Collecting

A small program on each server, the **agent.** It must

- use little, and stop at a limit rather than disturb the server
- **collect when the network is away,** and send later
- send in groups, compressed, encrypted

**Bring or fetch?**

| | The agent sends (*push*) | The centre fetches (*pull*) |
| --- | --- | --- |
| Server behind a wall | Works | Difficult |
| Short-lived programs | Works | Are already gone |
| "Is it still alive?" | You notice that nothing comes | **You notice at once** |
| Overload | Everyone sends whenever they like | **The centre decides on the speed** |

Both are used. Prometheus fetches, Datadog sends. For 10,000 servers of many customers I take sending.

**Why a log in between?** If the database is slow for ten minutes, nothing is lost. And rules, storage and evaluation read independently of each other ([Kafka](/wiki/system-design/kafka)).

---

## Storing curves

A curve is a name with labels, `cpu{server="a17"}`, and beneath it pairs of time and value. They compress extremely well if you know their nature:

- **Times:** every 10 seconds. So do not store the time, but the difference of the difference: 0, 0, 0, ...
- **Values:** often equal or similar to the one before. So store only what is different

```python
import random
import struct
import zlib

random.seed(3)
times = [1_798_700_000 + 10 * i + (random.random() < 0.02) for i in range(8640)]            # a day, every 10 s
values, v = [], 35.0
for _ in times:
    v = min(100, max(0, v + random.choice([0, 0, 0, 0, 0.5, -0.5, 1, -1])))                 # processor load
    values.append(v)

raw = b"".join(struct.pack("<qd", t, v) for t, v in zip(times, values))
d1 = [b - a for a, b in zip(times, times[1:])]
d2 = [b - a for a, b in zip(d1, d1[1:])]                                                    # difference of the difference
steps = [int((b - a) * 2) for a, b in zip(values, values[1:])]
packed = zlib.compress(struct.pack("<qqd", times[0], d1[0], values[0]) + struct.pack(f"{len(d2)}b", *d2)
                       + struct.pack(f"{len(steps)}b", *steps), 9)

print(f"raw:                    {len(raw):>7,} bytes = 16.0 per value")
print(f"simply zipped:          {len(zlib.compress(raw, 9)):>7,} bytes = {len(zlib.compress(raw, 9)) / len(times):.1f} per value")
print(f"differences, then zip:  {len(packed):>7,} bytes = {len(packed) / len(times):.1f} per value")
```

```txt
raw:                    138,240 bytes = 16.0 per value
simply zipped:           22,566 bytes = 2.6 per value
differences, then zip:    3,229 bytes = 0.4 per value
```

Thinking first saves far more than simply zipping. Real time series databases use the same idea (known as *Gorilla* encoding) and come to 1 to 2 bytes per value.

**Divided by time:** a block of two hours, then the next. "The last hour" only opens the newest. And deleting means throwing away a whole block.

### Older means coarser

| Age | Detail |
| --- | --- |
| 7 days | Everything |
| 30 days | One value per minute |
| 1 year | One value per hour |

For each interval store **smallest, largest, sum and number**. Only the average would iron out the peak you are looking for. (Why averages are dangerous: [Real-time & Analytics](/wiki/system-design/real-time-analytics).)

**The most expensive mistake:** labels with infinitely many values. `requests{user="..."}` makes a new curve for each user. That is how these databases die. A person's id belongs in the logs.

---

## Rules and alarms

"Average over 5 minutes above 80%": a sliding window ([Stream Processing](/wiki/system-design/stream-processing)).

The art lies in **not disturbing people unnecessarily:**

![Three states and two limits instead of beeping all the time](sd-apm-alarm.svg)

- **Hold for a while:** only when it lasts 5 minutes. A short peak is no emergency
- **Two limits:** on at 80%, off only at 70%. Otherwise it goes on and off every minute at 80 (*hysteresis*)
- **Group:** if a switch fails, 200 servers report. That is **one** message: "200 servers in rack 7"
- **Remember what depends on what:** if the database is down, ten services do not have to beep as well
- **Quiet times** for planned work
- **Nobody reacts?** After 10 minutes the next person

**And "no data" is an alarm, too.** A dead server does not report any processor load. A rule "above 80%" stays silent. So: "nothing heard for 2 minutes".

**Alarm on what hurts people** (page is slow, errors), not on every number. "Processor at 85%" is no reason to wake anybody if everything is running.

---

## Within a minute

Agent collects 10 s + log 1 s + rule calculated every 15 s + holding time (as chosen) + sending 5 s. So about 30 seconds plus the holding time. Say this to the customer: "5 minutes above 80%" cannot be reported after one minute.

---

## Showing curves

- A screen is 1,500 dots wide. So do not send 600,000 values, but per dot the smallest and largest. And choose the coarser table by itself for long periods
- **The past does not change any more.** So it can be cached for long, and only the last piece is fetched anew
- Take a finished tool such as Grafana. Nobody wins customers with a self-made curve display

---

## Logs

Texts are something else: larger, and one searches in them. An own path: search engine for the last days ([Elasticsearch Architecture Essentials](/wiki/system-design/elasticsearch-architecture-essentials)), then compressed in object storage. Set limits, otherwise a program with a mistake writes 2 TB a night.

---

## Who watches the watchman?

The monitoring must **not** depend on what it watches. Different network, different data centre, different way of sending messages. And from outside, a completely different small service asks every minute: "are you alive?" The simplest trick is an alarm that is **always** on. If it stops coming, something is wrong.

---

## When something fails

| Failure | What happens |
| --- | --- |
| Network to one location | Agents collect for up to an hour and send later |
| Database of the curves | Rules continue, because they read from the log. The screen shows gaps for a while |
| Message provider | A second way: SMS instead of push |
| Rule service | A second instance runs along, and the alarm service recognises doubles |

---

## Deep dive (interview Q&A)

<toggle>
How do you keep it from getting as expensive as the servers themselves?

Look at which curves nobody has opened in 90 days, usually more than half. Limit per team. Less detail for unimportant things: every 60 seconds instead of every 10. Average already on the server. And old data into object storage.
</toggle>

<toggle>
How do you find something unusual without a fixed limit?

Compare with the same time last week. "Orders at 10 o'clock on a Tuesday" have a normal range. Good for numbers with a daily rhythm. Complicated methods find many unusual things that nobody cares about, so begin with a simple comparison.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Agent, buffer, time series database, rules, screen |
| Senior | Number of curves, coarser with age, alarm with holding time and grouping, "no data" |
| Staff | Watching the watchman, cost, too many labels, limits per team |

---

## Interview cheatsheet

- How many different curves? This number decides
- Log in between, rules and storage independent
- Differences first, then compress
- Holding time, two limits, grouping
- No data is an alarm, too
- Independent of what it watches
