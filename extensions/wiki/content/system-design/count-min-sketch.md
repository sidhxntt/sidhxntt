---
title: "Count-Min Sketch"
slug: "count-min-sketch"
section: "Domain Knowledge"
group: "Probabilistic Data Structures"
order: 3027
icon: "☁️"
cover: "/wiki/covers/nasa-new-york-city-grid.jpg"
coverPosition: "50%"
---

<callout icon="🍺" color="purple_bg">
**Make one stroke on several small boards, and later believe the smallest number.** So you count how often things happen, with fixed memory.

- Never too few, sometimes a little too many
- Very good for the most frequent things, bad for the rare ones
- Tables from many machines are simply added up
</callout>

<table-of-contents />

---

## In plain words

A festival with 100,000 visitors. You want to know who bought beer particularly often, but you only have a few boards with 10 lines each.

So: board 1 sorts by first letter, board 2 by month of birth, board 3 by shoe size. For each beer you make **one stroke on every board**.

How many did Asha have? On board 1 it says 40, but that is everyone with A. On board 2: 12. On board 3: 25. **The smallest number is closest to the truth,** because there the fewest others have mixed in. So: at most 12.

That is the **Count-Min Sketch**: *count* on all, take the *min*.

---

## How it works

![One stroke per row, and the smallest number counts](sd-cms-grid.svg)

A table with **d rows** and **w columns**, all 0. Each row has its own hash function.

- **It happened:** in every row, calculate the column and add 1
- **How often?** Look at all d places and take the **smallest**

The answer can be **too large** (others have made strokes in the same place) but **never too small** (its own strokes are all there).

```python
import hashlib
import heapq
import random
from collections import Counter


class CountMin:
    def __init__(self, width, depth):
        self.w, self.rows = width, [[0] * width for _ in range(depth)]

    def _places(self, item):
        h = hashlib.sha256(item.encode()).digest()
        return [int.from_bytes(h[4 * i:4 * i + 4], "big") % self.w for i in range(len(self.rows))]

    def add(self, item, n=1):
        for row, c in zip(self.rows, self._places(item)):
            row[c] += n

    def count(self, item):
        return min(row[c] for row, c in zip(self.rows, self._places(item)))

    def merge(self, other):
        self.rows = [[a + b for a, b in zip(x, y)] for x, y in zip(self.rows, other.rows)]


random.seed(6)
clicks = random.choices([f"/page/{i}" for i in range(50_000)], weights=[1 / (i + 1) for i in range(50_000)], k=500_000)
truth = Counter(clicks)

left, right = CountMin(2000, 5), CountMin(2000, 5)               # two machines, half of the clicks each
for i, page in enumerate(clicks):
    (left if i % 2 else right).add(page)
left.merge(right)

print("page          really  estimate")
for page in ("/page/0", "/page/9", "/page/99", "/page/40000"):
    print(f"{page:<12} {truth[page]:>7,} {left.count(page):>9,}")
print("ever too small?", any(left.count(p) < n for p, n in truth.items()))
print("ten most frequent right:", len(set(heapq.nlargest(10, truth, key=left.count)) &
                                       {p for p, _ in truth.most_common(10)}), "of 10")
print(f"{2000 * 5:,} counters instead of {len(truth):,} entries")
```

```txt
page          really  estimate
/page/0       43,484    43,531
/page/9        4,353     4,399
/page/99         418       579
/page/40000        0       102
ever too small? False
ten most frequent right: 10 of 10
10,000 counters instead of 41,190 entries
```

**Good for the large ones, bad for the small ones.** For the most popular page the error is tiny. For a page with 0 or 1 clicks, the estimate is far off. So: "who is at the top?" yes, "how often exactly was page 40,000 seen?" no.

---

## How large?

- **Width** decides how far off it can be: error up to about 2.7 / w of **all** strokes
- **Depth** decides how certain that is: with d rows, it is exceeded in about e^(-d) of cases

| Wish | w | d | With 4 bytes each |
| --- | --- | --- | --- |
| Error under 1% of the total, 99% certain | 272 | 5 | 5 KB |
| Under 0.1% | 2,719 | 5 | 54 KB |
| Under 0.01% | 27,183 | 5 | 544 KB |

**Note "of all strokes":** with a billion events, 0.1% are up to a million. If you are looking for things that make up more than 1%, that is excellent. For everything else it is useless.

---

## The ten most frequent (heavy hitters)

The table alone does not know any names. So beside it you keep a small list of the best so far:

![Flow diagram: Event: #cricket, Table: + 1, Estimate larger than the smallest in the list?, Into the list of the top 100, Next event](diagram:flow-04271b7f4b79.svg)

And because of the error, collect 100 when you want 10, and check them exactly at the end if necessary. A complete design: [Design Spotify Top-K Songs](/wiki/system-design/design-spotify-top-k-songs).

**"At the moment" instead of "ever":** one table per minute. For the last hour add up 60. Older ones are thrown away.

---

## What it is used for

- **Trends:** hashtags, songs, search words
- **Attacks:** which address sends an unusual number of requests?
- **Caches:** is this new entry requested more often than the one that would have to go for it? (The TinyLFU method in the Caffeine library decides this way)
- **Databases:** estimate how many rows a question will bring

**For a limit per customer** ("100 requests a minute"), be careful: too high an estimate means that a customer is blocked who did nothing. As a first suspicion good, then count exactly.

---

## A small improvement with a great effect

When adding, do **not** raise all d places, but only those that are at the **smallest** value (*conservative update*). The others are too high anyway. The error becomes clearly smaller. But then you can no longer simply add two tables, and no longer subtract.

---

## Compared

| | Answers | Error |
| --- | --- | --- |
| [Bloom Filters](/wiki/system-design/bloom-filters) | Seen before? | Sometimes a wrong yes |
| **Count-Min** | How often? | Too high |
| [HyperLogLog](/wiki/system-design/hyperloglog) | How many different ones? | Both directions |
| Normal dictionary | All of this exactly | None, but grows |

---

## Common mistakes

- Using it for rare things
- Forgetting the total number: the same table gets worse with every day if you never clear it
- Joining tables of different sizes
- Taking it for 10,000 different keys. A dictionary is exact and small enough

---

## Deep dive (interview Q&A)

<toggle>
Why the smallest and not the average?

Because the error only goes in **one** direction. Every place contains the truth plus something foreign. The smallest has the least foreign in it. An average would always mix in the errors of the others. (There is a variant that estimates and subtracts the foreign part. It is called Count Sketch and can then be off in both directions.)
</toggle>

<toggle>
Can you also subtract?

Yes, as long as nothing ever becomes negative: minus 1 in every row. So you could let the oldest minute drop out of a running total. But separate tables per minute are more robust.
</toggle>

<toggle>
How do you do this with a million events a second?

Several machines, each with its own table, all events at random to any of them. Every ten seconds they are added up. Adding is simple and always gives the same as one large machine. Locks are hardly needed, because a lost stroke does not matter here.
</toggle>

---

## Interview cheatsheet

- Table: rows are hash functions, all plus 1, take the smallest
- Never too small
- Good for the frequent ones, not for the rare ones
- Error relates to **all** events, so one table per time window
- With a small list beside it: top 10
- Can be added up across machines
