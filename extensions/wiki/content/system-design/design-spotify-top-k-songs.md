---
title: "Design Spotify Top-K Songs"
slug: "design-spotify-top-k-songs"
section: "Real Use Cases"
group: ""
order: 4009
icon: "🏉"
cover: "https://images.unsplash.com/photo-1635776062127-d379bfcba9f8"
coverPosition: "50%"
---

<callout icon="🎵" color="blue_bg">
**The hundred most played songs out of 10 billion plays a day, always up to date.**

- Divide by song, otherwise the real winner can be overlooked
- For "the last hour" the oldest minute must drop out
- Live roughly, for the money exactly
</callout>

<table-of-contents />

---

## In plain words

Which are the hundred most played songs? With a class of 30 children you make a tally list. With **10 billion plays a day** you need many lists, on many machines. And then you notice something surprising:

- If every machine makes a list of its own best ten, and you put the lists together, **the result can be wrong**
- "Of today" is easy. "Of the **last hour**, always up to date" is much harder, because you must also **take away** what is more than an hour old

These two traps are what this task is about.

---

## What we are building

<columns>
<column>
### It must

1. The K most played songs of all time
2. Of one day ("Top 50 today")
3. Of the last X minutes, always up to date
</column>
<column>
### And it should be

- **Nearly live:** a minute behind at most
- **Correct,** at least for the first places
- **Not lose anything** if a machine fails
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> personal charts, bots that play a song a million times, which countries may hear what.
</callout>

---

## Rough numbers

- 10 billion / 86,400 = **115,000 plays a second**, 300,000 at peak
- 100 million songs. A counter for each: song number 8 bytes + count 8 bytes, with administration about 50 bytes: **5 GB**

Interesting: **all counters fit into the memory of one machine!** What does not fit is the number of events per second. So we divide because of the **work**, not because of the memory.

---

## Step 1: one machine

A dictionary "song -> count". And for the best 100? Sorting 100 million each time would be nonsense. So a small **heap** with only 100 places, in which the worst is at the top: is the new count larger than that? Then swap.

```python
import heapq
from collections import Counter

plays = Counter({"song A": 900, "song B": 850, "song C": 300, "song D": 870, "song E": 20})
print(heapq.nlargest(3, plays.items(), key=lambda kv: kv[1]))        # goes through once, keeps only 3
```

```txt
[('song A', 900), ('song D', 870), ('song B', 850)]
```

---

## Step 2: many machines, and the first trap

Ten machines share the plays. How do you divide?

![Divided at random the winner can be overlooked](sd-topk-split.svg)

**Trap: divide at random.** A song that is in 4th place everywhere is on nobody's top 3 list. But added up, it would be first:

```python
import random
import zlib
from collections import Counter

random.seed(11)
K, MACHINES = 10, 20
plays = random.choices([f"song {i}" for i in range(20_000)], weights=[1 / (i + 60) for i in range(20_000)], k=1_000_000)
truth = Counter(plays).most_common(K)


def charts(divide, send):
    parts = [Counter() for _ in range(MACHINES)]
    for p in plays:
        parts[divide(p)][p] += 1
    total = Counter()
    for c in parts:
        total.update(dict(c.most_common(send)))          # each sends only its best
    return total.most_common(K)


at_random = lambda p: random.randrange(MACHINES)
by_song = lambda p: zlib.crc32(p.encode()) % MACHINES
right = lambda result: sum(a == b for a, b in zip(result, truth))
print("by song, each sends its best 10:     ", right(charts(by_song, K)), "of 10 places exactly right")
print("at random, each sends its best 10:   ", right(charts(at_random, K)), "of 10")
print("at random, each sends its best 200:  ", right(charts(at_random, 200)), "of 10")
```

```txt
by song, each sends its best 10:      10 of 10 places exactly right
at random, each sends its best 10:    0 of 10
at random, each sends its best 200:   10 of 10
```

**So divide by song.** Then each song is counted completely in one place, and whoever is in the overall top 10 is certainly in the top 10 of its machine. The best 10 of each are enough, provably.

**And if one song is so popular** that its machine cannot cope? First add up for a second in front of it ("+ 5,000"), and send only the sums. That turns 100,000 events into one. See [Distributed Counters](/wiki/system-design/distributed-counters).

---

## The design

![Flow diagram: Apps, Log, divided by song, Counter 1, Counter 2, Counter 3, Merge: best 100, Cache, API](diagram:flow-95a46d4cdfcf.svg)

- The merging runs every few seconds, not at every request. The API only delivers a finished list
- **If a counter fails:** now and then it saves its counts **together with its place in the log**. The new one loads them and reads on from there. Because both are saved together, nothing is counted twice or forgotten

---

## Step 3: "of today"

A tumbling window ([Stream Processing](/wiki/system-design/stream-processing)): a set of counters for each day, and at midnight a new one. (Whose midnight? Usually that of the country, so one list per country.) A song played on an aeroplane arrives later. So keep yesterday open for a few hours.

---

## Step 4: "of the last hour", the second trap

New plays come in, old ones must go out. Three ways:

**a) Read twice.** One reader at the front (+1), and a second one in the same log exactly one hour behind (-1). Exact, elegant, and no additional memory. But twice the reading.

**b) Boxes per minute.** For each song 60 small counters. Every minute: add the new one, subtract the oldest. Slightly rough at the edge (up to one minute), and simple. **This is the usual way.**

![Every minute the oldest box falls out](sd-topk-window.svg)

**c) Estimate.** A [Count-Min Sketch](/wiki/system-design/count-min-sketch) per minute, a few hundred KB each, plus a list of candidates. Very little memory. The first places are right, further down it wobbles.

```python
from collections import Counter, deque


class LastMinutes:
    def __init__(self, minutes):
        self.boxes, self.total, self.n = deque([Counter()]), Counter(), minutes

    def play(self, song, times=1):
        self.boxes[-1][song] += times
        self.total[song] += times

    def next_minute(self):
        self.boxes.append(Counter())
        if len(self.boxes) > self.n:
            self.total -= self.boxes.popleft()                 # what is too old goes out (and zeros disappear)

    def top(self, k):
        return self.total.most_common(k)


w = LastMinutes(3)
for minute, played in enumerate([{"old hit": 500, "new song": 10}, {"new song": 100}, {"new song": 120}, {"new song": 90, "old hit": 5}]):
    if minute:
        w.next_minute()
    for song, n in played.items():
        w.play(song, n)
    print(f"minute {minute}, last 3 minutes:", w.top(2))
```

```txt
minute 0, last 3 minutes: [('old hit', 500), ('new song', 10)]
minute 1, last 3 minutes: [('old hit', 500), ('new song', 110)]
minute 2, last 3 minutes: [('old hit', 500), ('new song', 230)]
minute 3, last 3 minutes: [('new song', 310), ('old hit', 5)]
```

---

## Do I have to build this myself?

Usually not. Flink or Kafka Streams have windows, saving and restarting built in, and a column store such as ClickHouse answers "top 100 of the last hour" from raw data in under a second. In the interview: show that you know what happens inside, and then say that you would take a finished tool.

---

## When exact, when roughly?

- Charts on the start page: roughly is enough. Nobody checks whether it was 4,102,331
- **Money for musicians:** exact. A nightly batch over the raw events ([Batch Processing](/wiki/system-design/batch-processing)), completely separate from this

---

## Deep dive (interview Q&A)

<toggle>
The API should answer for any K and any period.

Keep the best 1,000 for each hour and country, ready calculated. K up to 1,000 is then just cutting off. For any periods, add up hours. Careful, the trap from above comes back: a song that is 1,001st in every hour is missing. So keep more than you show, and call it approximate. Exactly: from the raw data in a column store, in a few seconds.
</toggle>

<toggle>
How do you keep out bots?

Before counting: at most some plays per person, song and hour. Only count from 30 seconds of listening. And suspicious accounts into a second counter, so that they can be subtracted later.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Dictionary plus heap, divide, merge |
| Senior | Why divide by song, saving with the place in the log, boxes per minute |
| Staff | Very popular songs, estimate against exact, separate the money, finished tools |

---

## Interview cheatsheet

- Divide by song, otherwise the top lists do not add up
- Heap with K places
- Save counts and log position together
- Last hour: boxes per minute, the oldest falls out
- Live roughly, invoice exactly
