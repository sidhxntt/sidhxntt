---
title: "K-Nearest Neighbours"
slug: "k-nearest-neighbours"
section: "Machine Learning & AI"
group: "Supervised Learning"
order: 7013
icon: "🏘️"
cover: "https://images.unsplash.com/photo-1708808795877-bb93eb5ef935"
coverPosition: "50%"
---

<callout icon="🏘️" color="green_bg">
<b>Tell me who your neighbours are, and I will tell you who you are. KNN looks for the most similar known cases and lets them vote.</b>

- There is no training. All the work is done when you ask
- <b>K</b> decides how many are asked. Small: nervous. Large: sluggish
- What "similar" means is up to you, so <b>scale</b> your columns
</callout>


<table-of-contents />

---

## In plain words

You move to a new town and want to know whether your street is quiet. You ask the five people living nearest. Four say "quiet", one says "loud". So: quiet.

- If you ask only <b>one</b>, you may catch the one who is deaf.
- If you ask the whole town, you will hear what is usual in the town, but nothing about your street.

And if you want to know what a flat costs, you take the <b>average</b> of the five nearest instead of a vote.

Where the comparison stops: with neighbours you know what "near" means. With customers, what is nearer: ten years of age, or 1,000 of income?

---

## How it works

1. Choose K, for example 5.
2. Calculate the distance from the new point to <b>all</b> known ones.
3. Take the K nearest.
4. Category: majority. Number: average.

![The same point, two answers](cs-knn-circle.svg)

```py
import numpy as np
from collections import Counter
known = np.array([[1, 1], [2, 1], [1, 2], [6, 6], [7, 6], [6, 7], [3, 3.2]]); kind = ["blue"] * 3 + ["red"] * 3 + ["red"]; new = np.array([2.6, 2.6])
d = np.linalg.norm(known - new, axis=1); order = d.argsort()
for k in (1, 3, 5): near = [kind[i] for i in order[:k]]; print(f"K = {k}: neighbours {near} -> {Counter(near).most_common(1)[0][0]}")
print("the three nearest distances:", d[order[:3]].round(2))
```

Output:

```text
K = 1: neighbours ['red'] -> red
K = 3: neighbours ['red', 'blue', 'blue'] -> blue
K = 5: neighbours ['red', 'blue', 'blue', 'blue', 'red'] -> blue
the three nearest distances: [0.72 1.71 1.71]
```

The single red one nearby decides alone at K = 1. At K = 3 it is outvoted.

---

## Which K?

There is no formula. Try several and measure on data that was put aside ([Cross-Validation](/wiki/computer-science/cross-validation)):

```py
import numpy as np
from sklearn.neighbors import KNeighborsClassifier
from sklearn.datasets import make_moons
from sklearn.model_selection import cross_val_score
X, y = make_moons(600, noise=.35, random_state=0)
for k in (1, 3, 7, 15, 31, 101, 401): m = KNeighborsClassifier(k); print(f"K = {k:>3}: known points {m.fit(X, y).score(X, y):4.0%}, new ones {cross_val_score(m, X, y, cv=5).mean():.1%}")
```

Output:

```text
K =   1: known points 100%, new ones 84.8%
K =   3: known points  92%, new ones 85.8%
K =   7: known points  89%, new ones 86.7%
K =  15: known points  88%, new ones 87.7%
K =  31: known points  88%, new ones 87.7%
K = 101: known points  88%, new ones 87.2%
K = 401: known points  78%, new ones 74.7%
```

- <b>K = 1</b> gets 100% on the known points, because every point is its own nearest neighbour. That says nothing. It learns every coincidence by heart.
- <b>Very large K</b> smooths everything away. If K equals the number of all points, the answer is always the most frequent class.
- In between there is a broad plateau. A common starting point is the square root of the number of rows.
- With two classes take an <b>odd</b> K, so that there is no tie.

You can also let near neighbours count more than distant ones (<code>weights="distance"</code>). Then K is less critical.

---

## What does "near" mean?

| Distance | Idea | For |
| --- | --- | --- |
| Euclidean | As the crow flies | Lengths, coordinates |
| Manhattan | Along the streets, block by block | Many columns, some outliers |
| Cosine | Only the direction, not the length | Texts, embeddings |
| Hamming | In how many places do they differ? | Categories, codes |

And before that: <b>scale</b>. Otherwise income in rupees drowns out age completely. There is an example with 54% against 92% in [Feature Engineering: Scaling and Transforming](/wiki/computer-science/feature-engineering-scaling-and-transforming).

### In many dimensions everybody is far away

```py
import numpy as np
rng = np.random.default_rng(0)
for d in (2, 10, 100, 1000): X, q = rng.random((2000, d)), rng.random(d); r = np.linalg.norm(X - q, axis=1); print(f"{d:>4} columns: the nearest is at {r.min() / r.mean():.0%} of the average distance")
```

Output:

```text
   2 columns: the nearest is at 1% of the average distance
  10 columns: the nearest is at 42% of the average distance
 100 columns: the nearest is at 81% of the average distance
1000 columns: the nearest is at 94% of the average distance
```

With 1,000 random columns the "nearest" neighbour is barely nearer than any other. So reduce first: [Feature Selection](/wiki/computer-science/feature-selection), [PCA: Fewer Columns, Most of the Story](/wiki/computer-science/pca-fewer-columns-most-of-the-story).

---

## Quick to train, slow to answer

KNN is called <b>lazy</b>: when training it only stores the data. When asked, it has to compare with everything. For most methods it is the other way round.

Trees that divide up the space (KD-tree, ball tree) help with few columns. With many columns one uses approximate search: nearly always the right neighbours, a thousand times quicker. That is the basis of vector databases: [Embeddings & Vector Search](/wiki/system-design/embeddings-vector-search).

---

## Where it is used

- <b>Recommendations:</b> "people similar to you also liked..."
- <b>Similar pictures and texts</b>, today by way of embeddings
- <b>Filling gaps:</b> the average of the most similar rows ([Feature Engineering: Cleaning the Data](/wiki/computer-science/feature-engineering-cleaning-the-data))
- <b>What stands out:</b> whoever has no near neighbours is unusual
- <b>Estimating flat prices</b> from comparable ones nearby
- As a first yardstick for a new problem

### Strengths and weaknesses

| Good | Not so good |
| --- | --- |
| No assumption about the shape of the data | All the data must be kept |
| New examples count at once | Slow with a lot of data |
| Easy to justify: "because of these five cases" | Sensitive to useless columns and to scale |
| Any shape of boundary | Rare classes get outvoted |

---

## Common mistakes

- <b>Not scaling.</b>
- <b>Judging K = 1 on the training data.</b>
- <b>Confusing it with k-means.</b> KNN predicts with known answers. [K-Means Clustering](/wiki/computer-science/k-means-clustering) looks for groups without answers. They share only the letter K.
- <b>Numbering categories</b> and then calculating distances with them.

---

## Deep dive (interview Q&A)

<toggle>
How does KNN work?

For a new point the K most similar known points are looked up. They vote on the class, or their values are averaged.
</toggle>

<toggle>
Why is it called lazy?

There is no real training. The calculation only happens with the query.
</toggle>

<toggle>
What does K do to bias and variance?

A small K has low bias and high variance, a large K the reverse.
</toggle>

<toggle>
Why must one scale?

Because the distance would otherwise be dominated by the column with the largest numbers.
</toggle>

<toggle>
How do you make KNN fast?

Index structures such as KD-trees with few dimensions, approximate nearest-neighbour search with many, and fewer columns.
</toggle>

---

## Interview cheatsheet

- Store, measure, vote.
- K small: nervous. K large: sluggish. Odd.
- Scale, choose the distance.
- Many columns: distances lose meaning.
- Lazy: training zero, asking expensive.

## Where this leads

- [Embeddings & Vector Search](/wiki/system-design/embeddings-vector-search): nearest neighbours among millions
- [Geospatial Search Introduction](/wiki/system-design/geospatial-search-introduction): neighbours on a map
- [Overfitting, Underfitting, Bias and Variance](/wiki/computer-science/overfitting-underfitting-bias-and-variance): what K has to do with it

Sources: [scikit-learn on nearest neighbours](https://scikit-learn.org/stable/modules/neighbors.html). The programs were run in Python on made-up data.
