---
title: "Hierarchical Clustering"
slug: "hierarchical-clustering"
section: "Machine Learning & AI"
group: "Unsupervised Learning"
order: 7025
icon: "🌿"
cover: "https://images.unsplash.com/photo-1627874459820-4868e9cdcbca"
coverPosition: "50%"
---

<callout icon="🌿" color="green_bg">
<b>Hierarchical clustering builds a family tree: the most similar two are joined first, then the next, until everybody belongs to one large family.</b>

- You do not have to know the number of groups beforehand. You <b>cut</b> the tree wherever you like
- How the distance between two <b>groups</b> is measured (<b>linkage</b>) decides the result
- Compares everything with everything. Good for hundreds or thousands of rows, not for millions
</callout>


<table-of-contents />

---

## In plain words

At a wedding you are to seat 40 guests. You begin with the two who know each other best and put them side by side. Then the next closest pair. At some point you join pairs into groups of four, then into tables. If you go on long enough, everyone sits at one table.

If the landlord says "I have five tables", you stop at five. If he says "eight", you go back a little. You do not have to begin again.

Where the comparison stops: at a wedding you can move Uncle Hans later. Here every join is <b>final</b>. An early mistake is carried along to the end.

---

## Two directions

- <b>Agglomerative</b> (from the bottom up): everyone begins alone, and groups are joined. The usual way.
- <b>Divisive</b> (from the top down): begin with one large group and split it. Rare, because there are so many ways to split.

![The higher the join, the less similar](cs-dendrogram.svg)

This drawing is called a <b>dendrogram</b>. The height of a crossbar shows how far apart the two groups were when they were joined.

```py
import numpy as np
from scipy.cluster.hierarchy import linkage, fcluster
name = ["Asha", "Ben", "Chen", "Dev", "Eve", "Finn"]; age = np.array([22, 24, 23, 41, 44, 70.0])[:, None]; Z = linkage(age, "average"); groups = {i: [n] for i, n in enumerate(name)}
for i, (a, b, d, _) in enumerate(Z): groups[6 + i] = groups[int(a)] + groups[int(b)]; print(f"distance {d:4.1f}: {' + '.join(['/'.join(groups[int(a)]), '/'.join(groups[int(b)])])}")
for k in (2, 3): c = fcluster(Z, k, "maxclust"); print(f"cut into {k} groups:", ["/".join(n for n, q in zip(name, c) if q == g) for g in sorted(set(c))])
```

Output:

```text
distance  1.0: Asha + Chen
distance  1.5: Ben + Asha/Chen
distance  3.0: Dev + Eve
distance 19.5: Ben/Asha/Chen + Dev/Eve
distance 39.2: Finn + Ben/Asha/Chen/Dev/Eve
cut into 2 groups: ['Asha/Ben/Chen/Dev/Eve', 'Finn']
cut into 3 groups: ['Asha/Ben/Chen', 'Dev/Eve', 'Finn']
```

---

## How far apart are two groups?

For two points it is clear. For two groups there are several answers:

| Linkage | Distance = | Tends towards |
| --- | --- | --- |
| <b>Single</b> | The two <b>nearest</b> points | Long chains. Finds snakes, but one bridge of stray points joins everything |
| <b>Complete</b> | The two <b>farthest</b> points | Compact, similarly large groups |
| <b>Average</b> | Average over all pairs | A compromise |
| <b>Ward</b> | How much does the spread within grow when joining? | Round groups, similar to k-means. The usual default |

```py
import numpy as np
from sklearn.cluster import AgglomerativeClustering
from sklearn.datasets import make_blobs, make_moons
from sklearn.metrics import adjusted_rand_score
rng = np.random.default_rng(0); blobs = make_blobs(400, centers=[[0, 0], [6, 0], [3, 5]], random_state=0); moons = make_moons(400, noise=.05, random_state=0); X, y = make_blobs(400, centers=[[0, 0], [7, 0]], random_state=0); bridge = (np.vstack([X, np.column_stack([np.linspace(1, 6, 15), rng.normal(0, .15, 15)])]), np.r_[y, np.zeros(15)])
print(f"{'':<10}{'round groups':>14}{'crescents':>12}{'bridge between two':>21}")
for l in ("single", "complete", "average", "ward"): print(f"{l:<10}" + "".join(f"{adjusted_rand_score(t, AgglomerativeClustering(len(set(t)), linkage=l).fit_predict(D)):>{w}.2f}" for (D, t), w in ((blobs, 14), (moons, 12), (bridge, 21))))
```

Output:

```text
            round groups   crescents   bridge between two
single              0.00        1.00                -0.00
complete            0.83        0.28                 0.91
average             0.96        0.24                 0.91
ward                0.96        0.25                 0.91
```

No linkage wins everywhere. Single masters the crescents and fails as soon as groups lie close together or a bridge joins them. Ward is the other way round.

---

## Where do you cut?

- <b>By number:</b> "I need five groups."
- <b>By height:</b> "Join only what is nearer than 10."
- <b>By the biggest jump:</b> look for the place where the crossbars suddenly get much higher. There, things were joined that do not belong together.

```py
import numpy as np
from scipy.cluster.hierarchy import linkage
from sklearn.datasets import make_blobs
X, _ = make_blobs(300, centers=[[0, 0], [8, 0], [4, 7], [12, 7]], random_state=1); h = linkage(X, "ward")[:, 2][-7:]
for k, a in zip(range(7, 0, -1), h): print(f"from {k + 1} to {k} groups: height {a:6.1f}  {'#' * int(a / 3)}")
j = np.diff(h).argmax(); print("biggest jump after", 7 - j, "groups")
```

Output:

```text
from 8 to 7 groups: height    9.0  ###
from 7 to 6 groups: height    9.7  ###
from 6 to 5 groups: height   10.4  ###
from 5 to 4 groups: height   10.4  ###
from 4 to 3 groups: height   69.1  #######################
from 3 to 2 groups: height   70.0  #######################
from 2 to 1 groups: height   98.9  ################################
biggest jump after 4 groups
```

---

## Any similarity will do

K-means needs averages. Hierarchical clustering needs only <b>distances</b>, and you may define them as you please: number of different letters in two words, share of shared products in two shopping baskets, difference between two genes.

```py
import numpy as np
from scipy.cluster.hierarchy import linkage, fcluster
from scipy.spatial.distance import squareform
def edits(a, b):
    p = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        q = [i]
        for j, y in enumerate(b, 1): q.append(min(p[j] + 1, q[-1] + 1, p[j - 1] + (x != y)))
        p = q
    return p[-1]
W = ["meier", "meyer", "maier", "mayr", "schmidt", "schmitt", "schmid", "kowalski", "kowalsky"]; D = np.array([[edits(a, b) for b in W] for a in W], float); c = fcluster(linkage(squareform(D), "average"), 3.0, "distance")
print([[w for w, k in zip(W, c) if k == g] for g in sorted(set(c))])
```

Output:

```text
[['kowalski', 'kowalsky'], ['schmidt', 'schmitt', 'schmid'], ['meier', 'meyer', 'maier', 'mayr']]
```

Different spellings of the same surname, sorted without a single rule about names. Useful when tidying up customer data: [Feature Engineering: Cleaning the Data](/wiki/computer-science/feature-engineering-cleaning-the-data).

---

## Cost

All pairs have to be compared: with 10,000 rows 50 million, with a million 500 billion. Memory grows with the square of the number, the time at least so.

If you have more: first make 1,000 small groups with [K-Means Clustering](/wiki/computer-science/k-means-clustering), then join <b>their</b> centres hierarchically.

---

## Uses

- <b>Biology:</b> family trees of species and genes
- <b>Texts:</b> topics with subtopics
- <b>Customers:</b> large groups for the management, finer ones for the teams, all from one tree
- <b>Finding doubles</b> in address lists

| Good | Not so good |
| --- | --- |
| No K beforehand | Slow with a lot of data |
| Shows the levels in between | Joins cannot be undone |
| Any distance | Result depends on the linkage |
| Same result every time | Outliers form little groups of their own |

---

## Common mistakes

- <b>Reading the order from left to right.</b> In a dendrogram only the <b>height</b> of the joins counts. Neighbouring leaves may be far apart.
- <b>Ward with distances that are not Euclidean.</b>
- <b>Not scaling.</b>
- <b>Trying it with 500,000 rows</b> and wondering where the memory has gone.

---

## Deep dive (interview Q&A)

<toggle>
How does agglomerative clustering work?

Each point starts as its own group. Repeatedly the two nearest groups are joined until only one is left. The order gives the tree.
</toggle>

<toggle>
What is a dendrogram?

A tree diagram of the joins. The height shows the distance at which two groups were joined.
</toggle>

<toggle>
What does linkage mean?

The rule for measuring the distance between two groups, for example nearest pair, farthest pair, average, or increase in spread (Ward).
</toggle>

<toggle>
When hierarchical instead of k-means?

With few rows, an unknown number of groups, your own distance measure, or if the levels are of interest.
</toggle>

<toggle>
What is the main drawback?

Memory and time grow at least with the square of the number of rows, and early joins are never undone.
</toggle>

---

## Interview cheatsheet

- From the bottom up, nearest first.
- Height = distance. Cut = groups.
- Single: chains. Complete: compact. Ward: round.
- Any distance, no K.
- n² memory.

## Where this leads

- [DBSCAN: Clusters of Any Shape](/wiki/computer-science/dbscan-clusters-of-any-shape): shapes without a tree
- [Trees, Search Trees and B-Trees](/wiki/computer-science/trees-search-trees-and-b-trees): the data structure behind it
- [Data Quality & Data Contracts](/wiki/system-design/data-quality-data-contracts): finding doubles in pipelines

Sources: [scikit-learn on clustering](https://scikit-learn.org/stable/modules/clustering.html). The programs were run in Python.
