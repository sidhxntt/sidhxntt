---
title: "Decision Trees"
slug: "decision-trees"
section: "Machine Learning & AI"
group: "Supervised Learning"
order: 7016
icon: "🌲"
cover: "https://images.unsplash.com/photo-1648115866578-3ed59b5ff950"
coverPosition: "50%"
---

<callout icon="🌳" color="green_bg">
<b>A decision tree is a game of questions: with every yes or no the case is narrowed down, until the answer is clear.</b>

- When learning it always looks for the question that <b>separates best</b>
- Everyone can read it. That is its great strength
- Left alone, it learns everything by heart. So it has to be stopped or pruned
</callout>


<table-of-contents />

---

## In plain words

You know the game "Who am I?". A good first question is "Am I alive?", because it splits the possibilities roughly in half. A bad one is "Am I Napoleon?", because it is nearly always answered with no, and then you are hardly any wiser.

A decision tree does the same. It tries out all questions and takes the one after which the two heaps are <b>purest</b>. Then it does the same in each heap.

Where the comparison stops: a person asks with experience and a plan. The tree always takes the question that is best <b>right now</b> and never thinks two moves ahead.

---

## What it is made of

![Root, branches, leaves](cs-tree-parts.svg)

- <b>Root:</b> the first question, for all cases
- <b>Inner nodes:</b> further questions
- <b>Leaves:</b> the answer
- <b>Depth:</b> how many questions at most
- <b>Subtree:</b> a branch with everything hanging from it

```py
import numpy as np
from sklearn.tree import DecisionTreeClassifier, export_text
rng = np.random.default_rng(0); n = 1000; income, debt, years = rng.uniform(10, 100, n), rng.uniform(0, 50, n), rng.integers(0, 20, n)
repaid = ((income > 45) & (debt < 30)) | ((income <= 45) & (years > 8) & (debt < 20)); repaid = repaid ^ (rng.random(n) < .03)
t = DecisionTreeClassifier(max_depth=4, min_samples_leaf=25, random_state=0).fit(np.column_stack([income, debt, years]), repaid); print(export_text(t, feature_names=["income", "debt", "years in job"], decimals=0))
```

Output:

```text
|--- debt <= 30
|   |--- income <= 45
|   |   |--- years in job <= 8
|   |   |   |--- debt <= 7
|   |   |   |   |--- class: False
|   |   |   |--- debt >  7
|   |   |   |   |--- class: False
|   |   |--- years in job >  8
|   |   |   |--- debt <= 20
|   |   |   |   |--- class: True
|   |   |   |--- debt >  20
|   |   |   |   |--- class: False
|   |--- income >  45
|   |   |--- income <= 88
|   |   |   |--- income <= 78
|   |   |   |   |--- class: True
|   |   |   |--- income >  78
|   |   |   |   |--- class: True
|   |   |--- income >  88
|   |   |   |--- class: True
|--- debt >  30
|   |--- income <= 86
|   |   |--- income <= 20
|   |   |   |--- class: False
|   |   |--- income >  20
|   |   |   |--- years in job <= 6
|   |   |   |   |--- class: False
|   |   |   |--- years in job >  6
|   |   |   |   |--- class: False
|   |--- income >  86
|   |   |--- years in job <= 8
|   |   |   |--- class: False
|   |   |--- years in job >  8
|   |   |   |--- class: False
```

The hidden rule was: income over 45 and debt below 30, or a low income, but long in the job and hardly any debt. The tree has found nearly exactly that, and you can read it aloud to a customer. (Some neighbouring leaves give the same answer. The tree split them because the certainty differs a little.)

---

## Which question is the best?

You need a measure of how <b>mixed</b> a heap is.

| Measure | Pure heap | 50:50 | Formula |
| --- | --- | --- | --- |
| <b>Gini</b> | 0 | 0.5 | 1 − Σ p² |
| <b>Entropy</b> | 0 | 1 bit | −Σ p · log₂ p |

Gini means: take two cases at random. How probable is it that they belong to different classes? Entropy means: how many yes-no questions do you still need on average to know the answer?

<b>Information gain</b> = mixture before − average mixture afterwards. The question with the greatest gain wins.

```py
from math import log2
gini = lambda *c: 1 - sum((x / sum(c)) ** 2 for x in c); entropy = lambda *c: -sum(x / sum(c) * log2(x / sum(c)) for x in c if x)
def gain(m, *kids): tot = [sum(v) for v in zip(*kids)]; n = sum(tot); return m(*tot) - sum(sum(k) / n * m(*k) for k in kids)
print(f"14 days, 9 with play and 5 without: entropy {entropy(9, 5):.3f}, Gini {gini(9, 5):.3f}")
for q, kids in {"outlook (sunny, overcast, rain)": [(2, 3), (4, 0), (3, 2)], "humidity (high, normal)": [(3, 4), (6, 1)], "wind (weak, strong)": [(6, 2), (3, 3)], "date (14 different values)": [(1, 0)] * 9 + [(0, 1)] * 5}.items(): split = entropy(*map(sum, kids)); print(f"{q:<33} gain {gain(entropy, *kids):.3f}, gain ratio {gain(entropy, *kids) / split:.3f}")
```

Output:

```text
14 days, 9 with play and 5 without: entropy 0.940, Gini 0.459
outlook (sunny, overcast, rain)   gain 0.247, gain ratio 0.156
humidity (high, normal)           gain 0.152, gain ratio 0.152
wind (weak, strong)               gain 0.048, gain ratio 0.049
date (14 different values)        gain 0.940, gain ratio 0.247
```

(The days are those from [Naive Bayes](/wiki/computer-science/naive-bayes).)

Look at the last line. The <b>date</b> separates perfectly: one heap per day, each pure. And it is utterly useless for tomorrow. Information gain is fond of columns with many different values. The <b>gain ratio</b> divides by how finely a column cuts things up. This softens the effect. Here the date is still in front, so throw out such columns yourself.

Most programs (scikit-learn too) use Gini or entropy with <b>two-way</b> questions only ("income ≤ 45?"). The difference between the two measures is usually negligible.

---

## Learning by heart, and how to prevent it

If it is allowed to grow without limit, it goes on asking until there is one case in every leaf.

```py
import numpy as np
from sklearn.tree import DecisionTreeClassifier
from sklearn.model_selection import train_test_split
rng = np.random.default_rng(0); X = rng.normal(0, 1, (1500, 6)); y = (X[:, 0] + X[:, 1] * X[:, 2] + rng.normal(0, .7, 1500) > 0); a, b, c, d = train_test_split(X, y, random_state=0)
for name, t in [(f"depth {k}", DecisionTreeClassifier(max_depth=k, random_state=0)) for k in (1, 3, 5, 10)] + [("no limit", DecisionTreeClassifier(random_state=0)), ("at least 20 per leaf", DecisionTreeClassifier(min_samples_leaf=20, random_state=0)), ("pruned afterwards", DecisionTreeClassifier(ccp_alpha=.004, random_state=0))]: t.fit(a, c); print(f"{name:<21} {t.get_n_leaves():>3} leaves, known {t.score(a, c):4.0%}, new {t.score(b, d):.0%}")
```

Output:

```text
depth 1                 2 leaves, known  75%, new 74%
depth 3                 8 leaves, known  76%, new 74%
depth 5                28 leaves, known  84%, new 79%
depth 10              145 leaves, known  98%, new 77%
no limit              170 leaves, known 100%, new 77%
at least 20 per leaf   36 leaves, known  83%, new 76%
pruned afterwards      22 leaves, known  86%, new 81%
```

- <b>Pre-pruning:</b> stop early. Maximum depth, minimum number per leaf, minimum gain. Quick. Danger: a question that looks poor now might have paid off one level later.
- <b>Post-pruning:</b> let it grow fully, then cut off branches that bring hardly anything (<b>cost-complexity pruning</b>, <code>ccp_alpha</code>). More thorough.

---

## Predicting numbers

The same, only the leaf gives the <b>average</b> of its cases, and instead of the mixture you minimise the spread. The result is a staircase. And it can never go beyond the largest value it has seen:

```py
import numpy as np
from sklearn.tree import DecisionTreeRegressor
x = np.arange(0, 10, .1)[:, None]; t = DecisionTreeRegressor(max_depth=4).fit(x, 3 * x[:, 0])
print("at 5:", round(t.predict([[5]])[0], 1), "(true 15) | at 20:", round(t.predict([[20]])[0], 1), "(true 60) - it cannot continue a trend")
```

Output:

```text
at 5: 15.8 (true 15) | at 20: 28.8 (true 60) - it cannot continue a trend
```

---

## Unstable

Change a few rows, and the first question may turn out differently. Then the <b>whole</b> tree looks different.

```py
import numpy as np
from sklearn.tree import DecisionTreeClassifier
from collections import Counter
rng = np.random.default_rng(1); X = rng.normal(0, 1, (300, 5)); X[:, 1] = X[:, 0] + rng.normal(0, .4, 300); y = X[:, 0] + X[:, 1] + rng.normal(0, 1, 300) > 0
first = Counter()
for s in range(200): i = np.random.default_rng(s).integers(0, 300, 300); first[f"column {DecisionTreeClassifier(max_depth=3).fit(X[i], y[i]).tree_.feature[0]}"] += 1
print("first question in 200 slightly different samples:", dict(first))
```

Output:

```text
first question in 200 slightly different samples: {'column 1': 120, 'column 0': 80}
```

It is just this weakness that forests turn into a strength: many different trees vote. See [Ensemble Learning: Bagging, Boosting and Stacking](/wiki/computer-science/ensemble-learning-bagging-boosting-and-stacking).

---

## Strengths and limits

| Good | Not so good |
| --- | --- |
| Readable for everyone | A single tree is seldom the most accurate |
| No scaling needed, outliers in the inputs do no harm | Boundaries only parallel to the axes, slanted ones become stairs |
| Numbers and categories, finds combinations by itself | Unstable |
| Some versions cope with gaps by themselves | Cannot continue trends |

Its built-in prejudice (<b>inductive bias</b>): it prefers short trees with the most informative questions at the top. Too short means too coarse, too long means learned by heart.

---

## Common mistakes

- <b>No limit on growth.</b>
- <b>IDs and dates as inputs.</b>
- <b>Reading the first question as "the most important cause".</b>
- <b>Rare classes.</b> The tree ignores them. Weight them: [Imbalanced Data and Resampling](/wiki/computer-science/imbalanced-data-and-resampling).

---

## Deep dive (interview Q&A)

<toggle>
How does a tree choose its questions?

At each node it tries all columns and cut points and takes the one that reduces impurity (Gini or entropy) most.
</toggle>

<toggle>
What is the difference between Gini and entropy?

Two measures of mixture with very similar results. Gini is a little quicker to calculate.
</toggle>

<toggle>
What is wrong with information gain?

It favours columns with many values. Remedy: gain ratio, or only two-way splits.
</toggle>

<toggle>
Pre-pruning or post-pruning?

Pre-pruning stops growth early, post-pruning cuts back a fully grown tree. The latter does not miss late but useful splits.
</toggle>

<toggle>
Why do trees not need scaling?

They only ask whether a value lies above or below a boundary. The unit does not matter.
</toggle>

---

## Interview cheatsheet

- Best question now, then again in each heap.
- Gini 1 − Σp², entropy −Σp log₂p.
- Gain likes many values.
- Limit the depth, minimum per leaf, prune.
- Readable, unstable.

## Where this leads

- [Ensemble Learning: Bagging, Boosting and Stacking](/wiki/computer-science/ensemble-learning-bagging-boosting-and-stacking): many trees together
- [Trees, Search Trees and B-Trees](/wiki/computer-science/trees-search-trees-and-b-trees): the data structure of the same name
- [Design Patterns for LLD Interviews](/wiki/system-design/design-patterns-for-lld-interviews): rules as a tree in ordinary programs

Sources: [scikit-learn on decision trees](https://scikit-learn.org/stable/modules/tree.html). The programs were run in Python.
