---
title: "HyperLogLog"
slug: "hyperloglog"
section: "Domain Knowledge"
group: "Probabilistic Data Structures"
order: 3028
icon: "🥾"
cover: "/wiki/covers/usda-oranges.jpg"
coverPosition: "35%"
---

<callout icon="🪙" color="purple_bg">
**From the longest run of heads you can tell how many people were tossing coins.** HyperLogLog counts different visitors this way.

- 12 KB, whether a thousand or a billion people come
- Error under 1%
- Days can be merged into months, and nobody counts twice
</callout>

<table-of-contents />

---

## In plain words

Your friends toss coins, each on their own, and tell you: "How many times in a row did heads come at the beginning?"

- Someone says **2**. Nothing special, this happens to every fourth person
- Someone says **10**. That is a chance of 1 in 1,024. So probably about a **thousand** have been tossing

You did not count anybody. **You only remember the record, and from it you conclude how many took part.**

That is **HyperLogLog**. Instead of coins it takes the bits of a hash value. And with it you count a billion different visitors on 16 KB.

---

## What is it for?

"How many **different** people were here today?" That is harder than "how many visits?". If Asha comes ten times, she should count once. For an exact answer you must remember everyone.

With HyperLogLog this solves itself: the same person always gives the same hash, so the same number of heads. **She cannot break the record twice.**

---

## How it works

![The first bits choose the box, the rest is the row of zeros](sd-hll-buckets.svg)

1. Make a **hash** from the entry: a long row of random-looking 0 and 1
2. The **first bits** (14, for example) choose one of 16,384 **boxes**
3. In the rest: at which position is the first 1? "0001..." gives 4
4. In the box only the **largest** value so far remains

**Why boxes?** One single lucky toss would spoil everything. With 16,384 separate records and a clever average, luck evens out. (It is the *harmonic* mean, in which single outliers upwards hardly count.)

```python
import hashlib
import math


class HLL:
    def __init__(self, p=14):
        self.p, self.m = p, 1 << p
        self.box = bytearray(self.m)

    def add(self, item):
        h = int.from_bytes(hashlib.sha256(item.encode()).digest()[:8], "big")
        rest = h & (1 << 64 - self.p) - 1
        zeros = 64 - self.p - rest.bit_length() + 1            # position of the first 1
        i = h >> 64 - self.p                                   # the first bits: which box
        self.box[i] = max(self.box[i], zeros)

    def count(self):
        raw = 0.7213 / (1 + 1.079 / self.m) * self.m ** 2 / sum(2.0 ** -b for b in self.box)
        empty = self.box.count(0)
        return round(self.m * math.log(self.m / empty) if raw <= 2.5 * self.m and empty else raw)

    def merge(self, other):
        self.box = bytearray(max(a, b) for a, b in zip(self.box, other.box))


monday, tuesday = HLL(), HLL()
for i in range(600_000):
    monday.add(f"user:{i}")
for i in range(400_000, 900_000):                              # 200,000 come on both days
    for _ in range(2):                                         # and everyone twice
        tuesday.add(f"user:{i}")


def show(name, h, true):
    print(f"{name:<16} estimate {h.count():>8,}   true {true:>8,}   error {h.count() / true - 1:+.2%}")


show("Monday", monday, 600_000)
show("Tuesday", tuesday, 500_000)
monday.merge(tuesday)
show("both together", monday, 900_000)
print(f"memory: {len(monday.box):,} bytes")
```

```txt
Monday           estimate  595,815   true  600,000   error -0.70%
Tuesday          estimate  495,797   true  500,000   error -0.84%
both together    estimate  888,257   true  900,000   error -1.30%
memory: 16,384 bytes
```

In the third line you see the great strength. **600,000 + 500,000 are not 1,100,000,** because 200,000 came on both days. With normal numbers you cannot know that. Here you take the larger one box by box, and it is right.

---

## How exact?

Error about 1.04 / √(number of boxes):

| Boxes | Typical error | Memory (6 bits each) |
| --- | --- | --- |
| 1,024 | 3.3% | 0.8 KB |
| 4,096 | 1.6% | 3 KB |
| 16,384 | 0.8% | 12 KB |
| 65,536 | 0.4% | 49 KB |

"Typical" means: in two thirds of cases it is within this, and nearly always within three times as much. Four times the memory gives half the error.

The size does **not** depend on how many come. Thousand or billion, always 12 KB.

---

## In real tools

**Redis** has it built in (12 KB, 0.81% error):

```txt
PFADD visitors:2026-12-31 user:42 user:77
PFCOUNT visitors:2026-12-31
PFCOUNT visitors:2026-12-30 visitors:2026-12-31      # both days, nobody twice
```

(PF stands for Philippe Flajolet, who invented it.) BigQuery, Snowflake, Presto, ClickHouse and others have it as `APPROX_COUNT_DISTINCT` or similar.

### A common pattern

One sheet for each page and hour. From this, everything can be put together afterwards: day, week, all pages, without looking at a single event again.

![Flow diagram: Events, One sheet per page and hour, Day = 24 merged, Week = 168 merged, Whole site = all pages merged](diagram:flow-61d6fab5597e.svg)

More about this: [Real-time & Analytics](/wiki/system-design/real-time-analytics).

---

## What it cannot do

- **"Was Asha here?"** No, for that [Bloom Filters](/wiki/system-design/bloom-filters)
- **"How often?"** No, for that [Count-Min Sketch](/wiki/system-design/count-min-sketch)
- **Taking somebody out again**
- **Overlaps:** "who came on both days?" can be calculated (A + B - both together), but the errors add up. If the overlap is small, the result is nonsense
- **Small numbers:** for 50 visitors take an exact set. (Good implementations do so automatically and only change over later)

---

## Common mistakes

- Adding the daily visitors for the monthly visitors
- Showing numbers to the last digit: "1,204,317 visitors"
- Using it for the invoice
- Merging sheets with a different number of boxes or another hash function

---

## Deep dive (interview Q&A)

<toggle>
Where does the name come from?

The largest possible row of zeros for a billion entries is about 30, and to write down 30 you need 5 bits. So the memory per box grows with the logarithm of the logarithm of the number: *log log*. "Hyper" was the improved version of 2007.
</toggle>

<toggle>
Monthly active users for 1,000 customers, and each may choose any period. How?

One sheet per customer and day: 1,000 x 365 x 12 KB = 4.4 GB a year. For any period, merge up to 365 sheets, which takes milliseconds. Small customers need much less, because sheets with few entries are stored in a compact form.
</toggle>

<toggle>
Can someone cheat it?

Yes, if he knows the hash function: with a few cleverly chosen entries that have many zeros, he could pretend millions. If that matters, use a secret additional value when hashing.
</toggle>

---

## Interview cheatsheet

- How many **different** ones, with a fixed 12 KB
- Record of zeros, many boxes, average
- Error 0.8% with 16,384 boxes
- Merging = take the larger. Days become months, nobody twice
- Not "who", not "how often"
