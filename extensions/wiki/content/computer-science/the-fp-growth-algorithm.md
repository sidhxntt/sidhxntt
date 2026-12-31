---
title: "The FP-Growth Algorithm"
slug: "the-fp-growth-algorithm"
section: "Data Mining & Spark"
group: "Data Mining"
order: 8010
icon: "🌱"
cover: "https://images.unsplash.com/photo-1654783999408-40513027d996"
coverPosition: "50%"
---

<callout icon="🌱" color="purple_bg">
<b>FP-Growth finds the same as Apriori, but folds all the baskets into a tree first. After that it only needs the tree and never looks at the baskets again.</b>

- <b>Two passes</b> through the data, no matter how large the groups become
- Similar baskets share the same branch. That saves space
- No guessing of candidates: you read off what is really there
</callout>


<table-of-contents />

---

## In plain words

You have to describe the way to 1,000 friends' houses. You could write 1,000 separate descriptions. But almost all begin with "motorway, exit 12, then left". So you draw <b>one map</b>: one trunk that branches further and further, and at each junction you write how many turn off there.

This is what FP-Growth does with shopping baskets. The most common products form the trunk, the rare ones the twigs. "FP" stands for <b>frequent pattern</b>.

If you then want to know "how do people get to <b>beer</b>?", you find all the places with "beer" and follow the way <b>back</b> to the trunk.

Where the comparison stops: on a map there is one road for each place. In this tree the same product can hang on many branches.

What support, confidence and lift are: [The Apriori Algorithm](/wiki/computer-science/the-apriori-algorithm).

---

## Building the tree

The four baskets from the example: A B D, B C E, A B C E, A B C. Frequent = at least <b>2</b> times.

1. <b>First pass:</b> count. B 4, A 3, C 3, E 2, D 1. D is out.
2. Sort <b>each</b> basket by frequency: the most common first.
3. <b>Second pass:</b> insert each basket from the top. Where the way already exists, only count up.

```py
from collections import Counter, defaultdict
class Node:
    def __init__(s, item, parent): s.item, s.parent, s.n, s.kids = item, parent, 0, {}
def build(baskets, least):                                              # baskets: list of (items, how often)
    c = Counter()
    for items, n in baskets:
        for i in set(items): c[i] += n
    freq = {i: n for i, n in c.items() if n >= least}; root, header = Node(None, None), defaultdict(list)
    for items, n in baskets:
        at = root
        for i in sorted((i for i in set(items) if i in freq), key=lambda i: (-freq[i], i)):
            if i not in at.kids: at.kids[i] = Node(i, at); header[i].append(at.kids[i])
            at = at.kids[i]; at.n += n
    return root, header, freq
def draw(node, depth=0):
    for k in node.kids.values(): print("   " * depth + f"{k.item}:{k.n}"); draw(k, depth + 1)
baskets = [(list(b), 1) for b in ("ABD", "BCE", "ABCE", "ABC")]
root, header, freq = build(baskets, 2); print("frequent:", dict(sorted(freq.items(), key=lambda x: (-x[1], x[0])))); draw(root)
```

Output:

```text
frequent: {'B': 4, 'A': 3, 'C': 3, 'E': 2}
B:4
   A:3
      C:2
         E:1
   C:1
      E:1
```

![Four baskets, one tree](cs-fp-tree.svg)

Four baskets with 12 frequent items have become a tree with 6 nodes. <b>Sorting</b> is what makes this possible: without it "A B" and "B A" would be two different ways.

In the <b>header table</b> it is noted for every product where it hangs in the tree, so that nobody has to search.

(A misunderstanding found in many texts: "each path from the root to a leaf is a frequent group." No. A path is an <b>inserted basket</b>. What is frequent only emerges in the next step.)

---

## Harvesting

Begin with the <b>rarest</b>, E. Go from each E back to the trunk:

- B → A → C → <b>E</b>, once
- B → C → <b>E</b>, once

These ways are called the <b>conditional pattern base</b> of E. It is a small new list of baskets: "what was there when E was there?" In it B occurs twice, C twice, A once. A is out. So E goes together with B, with C, and with B and C. For this small list you build a small tree again, and so on. That is <b>recursion</b>: [Recursion and Backtracking](/wiki/computer-science/recursion-and-backtracking).

```py
def mine(baskets, least, tail=(), out=None):
    out = {} if out is None else out; root, header, freq = build(baskets, least)
    for i in sorted(freq, key=lambda i: (freq[i], i)):
        out[frozenset((i, *tail))] = freq[i]; base = []
        for node in header[i]:
            way, up = [], node.parent
            while up.item: way.append(up.item); up = up.parent
            if way: base.append((way, node.n))
        if i == "E" and not tail: print("ways to E:", [("".join(reversed(w)), n) for w, n in base])
        mine(base, least, (i, *tail), out)
    return out
found = mine(baskets, 2); print({"".join(sorted(s)): n for s, n in sorted(found.items(), key=lambda x: (len(x[0]), sorted(x[0])))})
```

Output:

```text
ways to E: [('BC', 1), ('BAC', 1)]
{'A': 3, 'B': 4, 'C': 3, 'E': 2, 'AB': 3, 'AC': 2, 'BC': 3, 'BE': 2, 'CE': 2, 'ABC': 2, 'BCE': 2}
```

---

## Same result, different speed

```py
random.seed(4); w = [1 / (i + 1) ** .7 for i in range(80)]; bs = [frozenset(random.choices(range(1, 81), w, k=12)) for _ in range(4000)]
for least in (400, 80):
    t = time.time(); x = apriori(bs, least); ta = time.time() - t; t = time.time(); y = mine([(list(b), 1) for b in bs], least); tf = time.time() - t
    print(f"at least {least:>3} times: {len(x):>5} groups, same result: {x == y} | Apriori {passes} passes, FP-Growth 2 | {'FP-Growth is at least 3 times as fast' if ta > 3 * tf else 'little difference'}")
```

Output:

```text
at least 400 times:    76 groups, same result: True | Apriori 3 passes, FP-Growth 2 | little difference
at least  80 times:  1284 groups, same result: True | Apriori 5 passes, FP-Growth 2 | FP-Growth is at least 3 times as fast
```

The lower the threshold, the more Apriori has to try out, and the greater the lead.

| | Apriori | FP-Growth |
| --- | --- | --- |
| Passes through the data | One per group size | <b>Two</b> |
| Candidates | Creates and checks them | None |
| Memory | Many candidates | The tree. With very different baskets it can become large |
| Easy to understand and program | <b>Yes</b> | Less so |
| Several computers | Laborious | Parallel version, built into Spark |

---

## In practice

Nobody writes this himself. For instance with Spark ([Apache Spark and Distributed Computing](/wiki/computer-science/apache-spark-and-distributed-computing)), really run here:

```py
from pyspark.ml.fpm import FPGrowth
df = spark.createDataFrame([(["A", "B", "D"],), (["B", "C", "E"],), (["A", "B", "C", "E"],), (["A", "B", "C"],)], ["items"])
m = FPGrowth(itemsCol="items", minSupport=.5, minConfidence=.6).fit(df); print("groups:", m.freqItemsets.count())
for r in m.associationRules.orderBy(F.desc("lift"), F.desc("confidence"), "antecedent").limit(4).collect(): print(f"{'+'.join(sorted(r.antecedent)):<4} -> {r.consequent[0]}  confidence {r.confidence:.0%}  lift {r.lift:.2f}")
```

Output:

```text
groups: 11
E    -> C  confidence 100%  lift 1.33
B+E  -> C  confidence 100%  lift 1.33
C    -> E  confidence 67%  lift 1.33
B+C  -> E  confidence 67%  lift 1.33
```

In Python also <code>mlxtend</code> with <code>fpgrowth(...)</code>.

![Which one should I take?](cs-fp-which.svg)

---

## Where it is used

- <b>Shops:</b> baskets, bundles.
- <b>Websites:</b> which pages belong together in a visit?
- <b>Biology:</b> which genes are active together?
- <b>Log files:</b> which messages come together before a crash?

---

## Common mistakes

- <b>Not sorting the baskets the same way.</b> Then nothing is shared.
- <b>Sorting by the alphabet</b> instead of by frequency. Correct, but the tree becomes large.
- <b>Reading paths as results.</b>
- <b>Threshold too low.</b> The number of groups explodes with this method too.
- <b>Expecting better rules.</b> They are the <b>same</b> as with Apriori, only faster. Judging remains: lift, and checking with new data.

---

## Deep dive (interview Q&A)

<toggle>
What is an FP-tree?

A prefix tree into which every transaction is inserted, sorted by descending frequency, with a counter in each node.
</toggle>

<toggle>
Why only two passes?

The first counts the items, the second builds the tree. After that only the tree is used.
</toggle>

<toggle>
What is a conditional pattern base?

All the prefix paths that lead to an item, with their counts. From them a smaller tree is built.
</toggle>

<toggle>
Why sort by frequency?

Common items end up near the root and are shared by many transactions. The tree stays small.
</toggle>

<toggle>
When is FP-Growth not better?

If transactions have hardly anything in common, or if the data are small. Then the tree saves nothing.
</toggle>

<toggle>
Do both methods deliver the same result?

Yes, with the same threshold exactly the same frequent itemsets.
</toggle>

---

## Interview cheatsheet

- Count, sort, insert.
- Header table finds the places.
- From the rarest back to the root.
- Small list → small tree → recursion.
- 2 passes, no candidates.
- Same result as Apriori.

## Where this leads

- [The Apriori Algorithm](/wiki/computer-science/the-apriori-algorithm): the measures, and the simpler way
- [Tries and Union-Find](/wiki/computer-science/tries-and-union-find): the same kind of tree for words
- [Recursion and Backtracking](/wiki/computer-science/recursion-and-backtracking): solving small versions of the same task
- [Apache Spark and Distributed Computing](/wiki/computer-science/apache-spark-and-distributed-computing): with a great many baskets

Sources: [Han, Pei and Yin, "Mining Frequent Patterns without Candidate Generation", 2000](https://doi.org/10.1145/342009.335372), [Spark, frequent pattern mining](https://spark.apache.org/docs/latest/ml-frequent-pattern-mining.html).
