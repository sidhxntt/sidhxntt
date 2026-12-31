---
title: "The Apriori Algorithm"
slug: "the-apriori-algorithm"
section: "Data Mining & Spark"
group: "Data Mining"
order: 8009
icon: "🛒"
cover: "https://images.unsplash.com/photo-1636314229901-61b1c1da1675"
coverPosition: "50%"
---

<callout icon="🛒" color="green_bg">
<b>Apriori finds out what is bought together. The trick: if a pair is already rare, no group containing it can be frequent. So you do not even have to look.</b>

- <b>Support:</b> how often does it occur? <b>Confidence:</b> how often does B follow A? <b>Lift:</b> is that more than chance?
- High confidence alone means <b>nothing</b>. Always look at lift too
- "Bought together" does not mean "bought <b>because of</b> it"
</callout>


<table-of-contents />

---

## In plain words

You run a small shop and go through the <b>receipts</b> in the evening. You want to know what often lies in the same basket.

With 1,000 products there are half a million pairs and more than 160 million groups of three. You can not go through all of them. But you notice something:

> Saffron was bought only twice all month. Then "saffron + milk" can have been bought at most twice. And "saffron + milk + bread" too. So I cross out <b>everything</b> with saffron and never look at it again.

That is the whole idea of <b>Apriori</b>.

Where the comparison stops: you see on the receipt that it was a barbecue. The algorithm only sees names, not reasons.

---

## Three numbers

In <b>4,000</b> purchases there are <b>400</b> with biscuits, <b>400</b> with chocolate, and <b>200</b> with both:

```py
total, biscuits, chocolate, both = 4000, 400, 400, 200
support = both / total; confidence = both / biscuits; lift = confidence / (chocolate / total)
print(f"support    {both}/{total} = {support:.0%}   of all baskets contain both"); print(f"confidence {both}/{biscuits}  = {confidence:.0%}  of the biscuit buyers take chocolate"); print(f"lift       {confidence:.0%} / {chocolate / total:.0%}  = {lift:.0f}   times as often as customers in general")
```

Output:

```text
support    200/4000 = 5%   of all baskets contain both
confidence 200/400  = 50%  of the biscuit buyers take chocolate
lift       50% / 10%  = 5   times as often as customers in general
```

![Three questions to the same baskets](cs-apriori-measures.svg)

| Lift | Meaning |
| --- | --- |
| About <b>1</b> | Independent. They only lie next to each other by chance |
| <b>Above 1</b> | They attract each other |
| <b>Below 1</b> | They avoid each other (two kinds of coffee) |

### Why confidence deceives

```py
total, tea, milk, both = 1000, 200, 900, 170
print(f"tea -> milk: confidence {both / tea:.0%}. Sounds great!"); print(f"but {milk / total:.0%} of ALL customers buy milk. Lift: {both / tea / (milk / total):.2f}")
```

Output:

```text
tea -> milk: confidence 85%. Sounds great!
but 90% of ALL customers buy milk. Lift: 0.94
```

85% sounds like a strong rule. In truth tea drinkers buy milk <b>less</b> often than others.

---

## Step by step

Nine baskets, and "frequent" means: at least 3 times.

```py
from itertools import combinations
baskets = [set(b.split()) for b in ("bread milk", "bread nappies beer eggs", "milk nappies beer cola", "bread milk nappies beer", "bread milk nappies cola", "beer nappies", "bread milk nappies", "milk beer nappies", "bread saffron")]
def apriori(baskets, least, talk=False):
    count = lambda sets: {s: n for s in sets if (n := sum(s <= b for b in baskets)) >= least}
    items = {frozenset([i]) for b in baskets for i in b}; level = count(items); found = dict(level); k = 1
    if talk: print(f"round 1: {len(items)} single items, frequent: {len(level)}")
    while level:
        k += 1; cand = {a | b for a in level for b in level if len(a | b) == k}
        good = {c for c in cand if all(frozenset(s) in level for s in combinations(c, k - 1))}                  # the trick: all smaller parts must be frequent
        if not cand: break
        level = count(good); found |= level
        if talk: print(f"round {k}: {len(cand)} candidates, {len(cand) - len(good)} crossed out without counting, frequent: {sorted(' + '.join(sorted(s)) for s in level)}")
    return found
f = apriori(baskets, 3, talk=True)
```

Output:

```text
round 1: 7 single items, frequent: 4
round 2: 6 candidates, 0 crossed out without counting, frequent: ['beer + milk', 'beer + nappies', 'bread + milk', 'bread + nappies', 'milk + nappies']
round 3: 4 candidates, 2 crossed out without counting, frequent: ['beer + milk + nappies', 'bread + milk + nappies']
round 4: 1 candidates, 1 crossed out without counting, frequent: []
```

![One rare thing makes everything above it superfluous](cs-apriori-levels.svg)

Each round the groups grow by one, and only what is made up of <b>frequent</b> parts is looked at. In each round all the baskets are gone through once.

### From groups to rules

```py
def rules(found, n, conf):
    for s, c in found.items():
        for k in range(1, len(s)):
            for left in map(frozenset, combinations(sorted(s), k)):
                right = s - left; cf = c / found[left]; yield cf, cf / (found[right] / n), left, right
name = lambda s: " + ".join(sorted(s))
for cf, li, a, b in sorted((r for r in rules(f, len(baskets), 0) if r[0] >= .7), key=lambda r: (-round(r[1], 3), -r[0], name(r[2])))[:6]: print(f"{name(a):<16} -> {name(b):<9} confidence {cf:.0%}  lift {li:.2f}")
```

Output:

```text
beer             -> nappies   confidence 100%  lift 1.29
beer + milk      -> nappies   confidence 100%  lift 1.29
nappies          -> beer      confidence 71%  lift 1.29
bread + nappies  -> milk      confidence 75%  lift 1.12
milk             -> nappies   confidence 83%  lift 1.07
nappies          -> milk      confidence 71%  lift 1.07
```

(There is a famous story about "beer and nappies": young fathers buy both on Friday evening. It is a nice example. As a true story it is poorly documented. The origin was a study in 1992, and nobody is known to have rearranged the shelves because of it.)

---

## What the trick saves

```py
from math import comb
from itertools import combinations
import random; random.seed(1)
items, weight = range(60), [1 / (i + 1) for i in range(60)]; baskets = [frozenset(random.choices(items, weight, k=8)) for _ in range(3000)]
least, looked = 150, 0; level = {frozenset([i]) for i in items if sum(i in b for b in baskets) >= least}; k = 1
while level:
    k += 1; cand = {a | b for a in level for b in level if len(a | b) == k}; cand = {c for c in cand if all(frozenset(s) in level for s in combinations(c, k - 1))}; looked += len(cand); level = {c for c in cand if sum(c <= b for b in baskets) >= least}
print(f"60 items, groups of 2 to {k}: possible {sum(comb(60, i) for i in range(2, k + 1)):,}, looked at {looked:,}")
```

Output:

```text
60 items, groups of 2 to 5: possible 5,985,137, looked at 564
```

---

## Its weak points

1. <b>Very many candidates</b> if the threshold is low. From 1,000 frequent items there are half a million pairs.
2. <b>One pass through all the baskets per round.</b> With baskets on a disk that takes time.

This is exactly what the successor does better: [The FP-Growth Algorithm](/wiki/computer-science/the-fp-growth-algorithm).

### Choosing the threshold

- Too <b>high</b>: you only find "bread and milk", which everyone knows anyway.
- Too <b>low</b>: thousands of rules, most of them chance.

Start with something that occurs at least a few dozen times, and check the result on <b>other</b> weeks. Whoever looks at thousands of rules finds some by pure chance: [KDD: From Raw Data to Knowledge](/wiki/computer-science/kdd-from-raw-data-to-knowledge).

---

## What it is used for

- Shelves, offers, "customers also bought". (For the last one many shops use other methods today, which also take into account who is asking.)
- Medicine: which illnesses occur together?
- Websites: which pages are visited together?
- Security: which steps come together in an attack?

What it can <b>not</b> do: order ("first A, a week later B", for that there is sequence mining), quantities (one or ten?), and numbers. Those must first be put into boxes: [Data Binning](/wiki/computer-science/data-binning).

---

## Common mistakes

- <b>Only looking at confidence.</b>
- <b>Reading a rule as a cause.</b> Making nappies cheaper does not sell more beer.
- <b>Confusing the direction.</b> Biscuits → chocolate and chocolate → biscuits have different confidences, but the same lift.
- <b>Writing the same product in five ways.</b> Unify first: [Data Wrangling and Web Scraping](/wiki/computer-science/data-wrangling-and-web-scraping).
- <b>Too fine or too coarse.</b> "Milk 1.5% 1 l brand X" is too rare, "food" says nothing.
- <b>Lift with tiny numbers.</b> Two purchases with a lift of 50 are chance.

---

## Deep dive (interview Q&A)

<toggle>
What is the Apriori principle?

Every subset of a frequent itemset is frequent. Turned round: if a subset is rare, all its supersets are rare and need not be counted.
</toggle>

<toggle>
What are support, confidence and lift?

Support is the share of transactions with the itemset, confidence the share of A transactions that also contain B, lift the confidence divided by the support of B.
</toggle>

<toggle>
What does a lift of 1 mean?

That A and B occur independently of each other. The rule says nothing.
</toggle>

<toggle>
How are candidates formed?

From the frequent sets of size k − 1 by joining, followed by pruning those with a rare subset.
</toggle>

<toggle>
What are the drawbacks?

Many candidates and one pass through the data per level.
</toggle>

<toggle>
What is the difference between association and correlation, and cause?

Rules show occurring together. They do not say why, and an intervention can have a completely different effect.
</toggle>

---

## Interview cheatsheet

- Rare part = rare whole.
- Support, confidence, lift.
- Lift 1 = chance.
- Join, prune, count, next round.
- k rounds = k passes.
- Together is not because.

## Where this leads

- [The FP-Growth Algorithm](/wiki/computer-science/the-fp-growth-algorithm): the same result with two passes
- [Types of Data You Can Mine](/wiki/computer-science/types-of-data-you-can-mine): where baskets come from
- [Probability and Bayes' Theorem](/wiki/computer-science/probability-and-bayes-theorem): conditional probability behind the confidence
- [KDD: From Raw Data to Knowledge](/wiki/computer-science/kdd-from-raw-data-to-knowledge): judging what was found

Sources: [Agrawal and Srikant, "Fast Algorithms for Mining Association Rules", 1994](https://www.vldb.org/conf/1994/P487.PDF), [mlxtend, association rules](https://rasbt.github.io/mlxtend/user_guide/frequent_patterns/association_rules/).
