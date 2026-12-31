---
title: "Introduction to Probabilistic Data Structures"
slug: "introduction-to-probabilistic-data-structures"
section: "Domain Knowledge"
group: "Probabilistic Data Structures"
order: 3025
icon: "🗿"
cover: "/wiki/covers/nasa-space-shuttle-challenger.jpg"
coverPosition: "0%"
---

<callout icon="🎲" color="purple_bg">
**Count one block at the concert and multiply: a little wrong, but on one sheet of paper.**

- Fixed size, however much passes by
- You know how large the error is, and in which direction
- Sheets from many machines can be put together
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [Probability and Bayes' Theorem](/wiki/computer-science/probability-and-bayes-theorem), [Hash Tables and Hash Functions](/wiki/computer-science/hash-tables-and-hash-functions)

## In plain words

How many people are at the concert?

- **Exactly:** everyone gets a number, and you write down each name so that nobody is counted twice. For 50,000 people you need a thick book
- **Estimated:** you count one block and multiply. "About 50,000." One sheet of paper

If you want to order toilets, the second is quite enough. Nobody decides differently because it was 49,871.

**Probabilistic data structures** are clever sheets of paper: tiny, quick, and **a little wrong**. But, and this is the point, you know **how** wrong they can be, and in which direction.

---

## Why the exact way fails

"How many different people were on the page today?" To count nobody twice, you must remember everyone. Really measured in Python:

| Different people | Exact (a set) | HyperLogLog |
| --- | --- | --- |
| 1 million | 85 MB | 16 KB |
| 1 billion | about 85 GB (calculated) | **16 KB** |

And now that for 10,000 pages, for each day.

(The exact set measured with short texts as ids. With plain numbers it would be less, but it would still grow with every person. The little sheet does not grow.)

---

## The three most important

| Question | Structure | Error |
| --- | --- | --- |
| **"Have I seen this before?"** | [Bloom Filters](/wiki/system-design/bloom-filters) | "Surely not" is always right. "Yes" is sometimes wrong |
| **"How often did this come?"** | [Count-Min Sketch](/wiki/system-design/count-min-sketch) | Never too few, sometimes a little too many |
| **"How many different ones?"** | [HyperLogLog](/wiki/system-design/hyperloglog) | About 1% up or down |

![Three questions, three little sheets](sd-probintro-three.svg)

Two more that you may meet:

- **t-digest, HDR histogram:** "How slow are the slowest 1%?" without storing all times
- **Reservoir sampling:** 1,000 entries drawn fairly from an endless stream, without knowing how long it is

---

## The common idea

All three use a **hash function**: it turns "asha@example.com" into a number that looks random but is always the same for the same input. If you have many random-looking numbers, you can calculate with chance. And chance is very reliable in large quantities.

Four properties they share:

1. **Fixed size.** It does not matter whether a thousand or a billion things come
2. **Each entry is only looked at once,** and always equally quickly
3. **You choose the accuracy.** More memory, less error
4. **They can be put together.** Each of 100 machines keeps its own sheet, and at the end one is made from all of them. The result is the same as if one had seen everything

The fourth is worth gold. Exact sets can be joined too, but for that you would have to send 85 GB through the network. Here it is 16 KB each.

---

## Small, so that you believe it

```python
import random

random.seed(9)


def reservoir(stream, k):
    """A fair sample of k from a stream of unknown length, with memory for only k."""
    keep = []
    for n, x in enumerate(stream, start=1):
        if n <= k:
            keep.append(x)
        elif random.random() < k / n:                 # the n-th gets in with probability k/n
            keep[random.randrange(k)] = x
    return keep


ages = lambda: (random.gauss(38, 12) for _ in range(1_000_000))      # a million visitors, one by one
sample = reservoir(ages(), 1000)
print(f"average age from {len(sample):,} of 1,000,000: {sum(sample) / len(sample):.1f}  (really 38)")
```

```txt
average age from 1,000 of 1,000,000: 38.1  (really 38)
```

A thousandth of the data, and the answer is right to within half a year.

---

## When is "a little wrong" allowed?

One question decides: **would anybody act differently?**

| Fine | Not fine |
| --- | --- |
| Views, visitors, trends | Account balance, stock |
| "Is it perhaps in the cache?" | "May he come in?" |
| Finding attackers by many requests | Invoices |
| Shortlist for an exact check | The exact check itself |

**The best use is as a doorman:** the little sheet throws out 99% quickly, and what remains is checked exactly. Then the final result is **exactly right** and nevertheless quick. That is how databases use Bloom filters.

---

## Where you use them without knowing

- **Redis:** `PFADD`, `PFCOUNT` (HyperLogLog), and Bloom and others built in or as a module
- **Cassandra, RocksDB, HBase:** a Bloom filter for each file
- **BigQuery, Snowflake, Presto:** `APPROX_COUNT_DISTINCT`
- **Browsers and CDNs:** "surely not dangerous", "surely not stored"

---

## Common mistakes

- Using them for small data. 10,000 entries fit into a set, and that is exact
- Not knowing the direction of the error. With Bloom it matters a great deal which way round you ask
- Two sheets with different sizes or hash functions. They cannot be put together
- Showing "49,873 visitors" when the error is 500. Write "about 50,000"

---

## Deep dive (interview Q&A)

<toggle>
Why not simply take a sample for "how many different ones"?

Because it fails exactly there. In a sample of 1% you see people who come often, and hardly ever those who come once. How many of those there are cannot be concluded from it. HyperLogLog looks at **every** entry, it just remembers little about each.
</toggle>

<toggle>
Does it help with privacy?

A little: the sheet contains no names. But with a Bloom filter you can still ask "is asha@example.com in it?". So it is not real anonymity. For that you additionally need random noise and rules.
</toggle>

---

## Interview cheatsheet

- Fixed memory, one look, known error, can be merged
- Seen? Bloom. How often? Count-Min. How many different? HyperLogLog
- Say the direction of the error
- "Would anybody decide differently?"
- As a doorman in front of an exact check
