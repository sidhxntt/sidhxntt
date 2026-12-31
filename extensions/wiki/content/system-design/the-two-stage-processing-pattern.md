---
title: "The Two-Stage Processing Pattern"
slug: "the-two-stage-processing-pattern"
section: "Fundamentals"
group: "Patterns & Templates"
order: 2056
icon: "📌"
cover: "https://images.unsplash.com/photo-1515041219749-89347f83291a"
coverPosition: "50%"
---

<callout icon="🔍" color="blue_bg">
**Look briefly at 10,000 applications, then have a real talk with 50.** Find roughly, then rank exactly.

- Stage 1 must not lose anything good
- Stage 2 may be slow, because only few are left
- The one screw: how many get through
</callout>

<table-of-contents />

---

## In plain words

A company is looking for one new colleague and receives 10,000 applications.

Nobody conducts 10,000 interviews of one hour. That would be five years. So:

1. **First a quick look:** ten seconds each. Does the profession fit? The city? 50 remain
2. **Then a thorough one:** a real interview with these 50. One gets the job

The quick look is rough and sometimes unfair, but it does not have to be perfect. It only must not **throw out the best**. The thorough look is expensive, but with 50 that does not matter.

Computers do exactly the same, wherever "the best" is to be found among very many: **find roughly, then rank exactly.**

---

## The numbers

A search with 10 million documents. The good calculation (a trained model) takes 1 ms per document.

- **All of them:** 10,000 seconds. Nearly three hours
- **Two stages:** the index finds 1,000 candidates in 10 ms. 1,000 times 1 ms, on ten processors: 100 ms

![Each stage sees fewer items and spends more time on each](sd-twostage-funnel.svg)

---

## Try it

```python
import heapq
import random

random.seed(3)
N = 100_000
taste = [random.gauss(0, 1) for _ in range(16)]                         # what Asha likes
films = [[random.gauss(0, 1) for _ in range(16)] for _ in range(N)]


def exact(f):                                                           # expensive
    exact.calls += 1
    return sum(a * b for a, b in zip(taste, f))


strong = sorted(range(16), key=lambda i: -abs(taste[i]))[:3]            # the 3 strongest tastes


def rough(f):                                                           # cheap, a little wrong
    return sum(taste[i] * f[i] for i in strong)


exact.calls = 0
best = set(heapq.nlargest(10, range(N), key=lambda i: exact(films[i])))
print(f"everything exactly: {exact.calls:>7,} expensive calculations, 10 of 10 right")

for keep in (10, 100, 1000, 5000):
    exact.calls = 0
    candidates = heapq.nlargest(keep, range(N), key=lambda i: rough(films[i]))
    found = heapq.nlargest(10, candidates, key=lambda i: exact(films[i]))
    print(f"keep {keep:>5,}:         {exact.calls:>7,} expensive calculations, {len(best & set(found)):>2} of 10 right")
```

```txt
everything exactly: 100,000 expensive calculations, 10 of 10 right
keep    10:              10 expensive calculations,  3 of 10 right
keep   100:             100 expensive calculations,  7 of 10 right
keep 1,000:           1,000 expensive calculations,  9 of 10 right
keep 5,000:           5,000 expensive calculations, 10 of 10 right
```

You see the one screw you can turn: **how many get through the first stage?** Too few, and good ones are lost for ever, because the second stage never sees them. Too many, and it gets expensive.

---

## Where you find it

| | Stage 1: rough | Stage 2: exact |
| --- | --- | --- |
| **Search** | Which documents contain the words? | A model with hundreds of properties |
| **Suggestions** | Similar people liked..., popular now, new from friends | Probability that Asha will click |
| **Similar pictures** | Approximate search for neighbours | Exact distance |
| **Questions to an AI about documents** | 50 passages by similarity | A second model reads question **and** passage |
| **Fraud** | Simple rules: amount, country | A model, then a human |
| **"Cafés near me"** | All in the neighbouring squares of the map | Real distance by road |
| **"Does this exist?"** | [Bloom Filters](/wiki/system-design/bloom-filters): surely not, or perhaps | Look on the disk |

More: [Advanced Search Patterns](/wiki/system-design/advanced-search-patterns), [Geospatial Search Introduction](/wiki/system-design/geospatial-search-introduction), [Embeddings & Vector Search](/wiki/system-design/embeddings-vector-search).

---

## What matters

### 1) Stage 1 must not lose anything good

Two words that you should be able to tell apart:

- **Recall:** of the really good ones, how many are among the candidates? **Most important for stage 1**
- **Precision:** of those shown, how many are good? **Most important for stage 2**

What was missed at the front cannot be repaired by the best model at the back.

### 2) Several sources at the front

One source is always blind in one eye. "Similar people" never finds new films. So ask four sources for 250 each, remove doubles, and rank them together.

### 3) Only pass on numbers

From stage 1 to stage 2 go only the id and a few values. The title, picture and text are fetched for the ten that are really shown.

### 4) Often there is a third stage

At the end come rules that have nothing to do with quality: not five films by the same director in a row, nothing already seen, nothing that is not allowed in this country.

### 5) Watch each stage on its own

How many go in, how many come out, how long does it take, and what was missed? For the last one, calculate a small sample completely, at night, and compare.

---

## When not

- With 500 entries. Just calculate everything
- When nothing may be missed: "find **all** transactions of this customer" for the tax office is no ranking, it is a filter

---

## Common mistakes

- Improving the model for months, while the good results are lost at the front
- Filtering **after** ranking: ten results, eight of them not available in this country, two remain. Simple exclusions belong at the front
- Training the second stage only on what was shown earlier. It then never learns about the rest

---

## Deep dive (interview Q&A)

<toggle>
How many candidates should I choose?

Calculate backwards. The answer may take 200 ms. 50 are gone for network and index, 50 for the rest. 100 ms remain, and the model does 10 per ms: 1,000. Then measure whether 2,000 would bring noticeably better results. If not, keep 1,000 or fewer.
</toggle>

<toggle>
Stage 2 is overloaded at peak times. What do you do?

Send fewer candidates for a while: 300 instead of 1,000. The results become a little worse, but everybody gets some. That is better than an error, and it is a simple screw that can be turned automatically.
</toggle>

---

## Interview cheatsheet

- "Ranking all is too expensive, so first candidates, then exactly"
- Stage 1: recall. Stage 2: precision
- Say the numbers: 10 million, 1,000, 10
- Several sources, only ids in between, rules at the end
- The screw: how many get through
