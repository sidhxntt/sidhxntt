---
title: "DBSCAN: Clusters of Any Shape"
slug: "dbscan-clusters-of-any-shape"
section: "Machine Learning & AI"
group: "Unsupervised Learning"
order: 7026
icon: "🏝️"
cover: "https://images.unsplash.com/photo-1763236686027-471a8ba5fa05"
coverPosition: "50%"
---

<callout icon="🏝️" color="purple_bg">
<b>DBSCAN looks for crowds. Where many points lie close together is a group. Whoever stands alone belongs to nobody.</b>

- Finds any shape, and by itself how many groups there are
- Marks <b>outliers</b> instead of forcing them into a group
- Two knobs: how near is "near" (<b>eps</b>), and how many make a crowd (<b>min_samples</b>)
</callout>


<table-of-contents />

---

## In plain words

You look at a city at night from an aeroplane. You see patches of light: towns and villages. A town may be long and thin along a river, no matter. Where one light follows another, it is the same town. In between lies dark country, and here and there a single farm.

You did not have to know how many towns there are, and nobody would count the farm as part of a town.

Where the comparison stops: from the plane you see density at once. The program has to go from light to light and ask each time: "How many others are near you?"

---

## Three kinds of points

Two numbers are given:

- <b>eps</b> (ε): the radius within which somebody counts as a neighbour
- <b>min_samples</b>: how many (including oneself) must lie in there

![Core, border, noise](cs-dbscan-points.svg)

| Kind | Condition |
| --- | --- |
| <b>Core</b> | At least min_samples points within the radius |
| <b>Border</b> | Too few itself, but in the radius of a core point |
| <b>Noise</b> | Neither. Belongs to no group |

A group grows like this: take a core point, add all its neighbours. If one of them is a core point too, add its neighbours as well. Go on until nothing new is added. (This is a breadth-first search: [Graphs: BFS and DFS](/wiki/computer-science/graphs-bfs-and-dfs).)

```py
import numpy as np
def dbscan(X, eps, m):
    near = [np.flatnonzero(np.linalg.norm(X - p, axis=1) <= eps) for p in X]; core = [len(n) >= m for n in near]; label = np.full(len(X), -1); g = 0
    for i in range(len(X)):
        if label[i] != -1 or not core[i]: continue
        todo = [i]; label[i] = g
        while todo:
            for j in near[todo.pop()]:
                if label[j] == -1:
                    label[j] = g
                    if core[j]: todo.append(j)
        g += 1
    return label
rng = np.random.default_rng(0); t = np.linspace(0, 6, 80); snake = np.column_stack([t, np.sin(t * 1.5)]) + rng.normal(0, .06, (80, 2)); blob = rng.normal((8, 0), .2, (40, 2)); alone = np.array([[3, 3], [7, 3], [0, -2.5]]); X = np.vstack([snake, blob, alone]); l = dbscan(X, .4, 5)
print("groups:", {int(g): int((l == g).sum()) for g in set(l) if g >= 0}, "| noise:", int((l == -1).sum()), "points"); from sklearn.cluster import DBSCAN; print("same result as scikit-learn:", np.array_equal(l, DBSCAN(eps=.4, min_samples=5).fit_predict(X)))
```

Output:

```text
groups: {0: 80, 1: 40} | noise: 3 points
same result as scikit-learn: True
```

Fifteen lines, and the snake is <b>one</b> group.

---

## Compared with k-means

```py
from sklearn.cluster import DBSCAN, KMeans
from sklearn.datasets import make_moons, make_circles, make_blobs
from sklearn.metrics import adjusted_rand_score as ari
import numpy as np
sets = {"two crescents": make_moons(500, noise=.06, random_state=0), "two rings": make_circles(500, noise=.04, factor=.5, random_state=0), "round groups": make_blobs(500, centers=[[0, 0], [2, 0], [1, 2]], cluster_std=.25, random_state=0), "round, but touching": make_blobs(500, centers=[[0, 0], [2, 0], [1, 2]], cluster_std=.55, random_state=0)}
for n, (X, y) in sets.items(): l = DBSCAN(eps=.2, min_samples=5).fit_predict(X); print(f"{n:<20} k-means {ari(y, KMeans(len(set(y)), n_init=10, random_state=0).fit_predict(X)):.2f} | DBSCAN {ari(y, l):.2f} ({len(set(l) - {-1})} groups, {np.mean(l == -1):.0%} noise)")
for e in (.2, .3, .4): l = DBSCAN(eps=e, min_samples=5).fit_predict(X); print(f"  touching groups with eps {e}: {len(set(l) - {-1})} groups, largest has {np.bincount(l[l >= 0]).max()} of 500 points")
```

Output:

```text
two crescents        k-means 0.25 | DBSCAN 1.00 (2 groups, 0% noise)
two rings            k-means -0.00 | DBSCAN 1.00 (2 groups, 0% noise)
round groups         k-means 1.00 | DBSCAN 0.97 (3 groups, 2% noise)
round, but touching  k-means 0.83 | DBSCAN 0.41 (8 groups, 23% noise)
  touching groups with eps 0.2: 8 groups, largest has 125 of 500 points
  touching groups with eps 0.3: 1 groups, largest has 483 of 500 points
  touching groups with eps 0.4: 1 groups, largest has 493 of 500 points
```

The last rows show the limit: if groups touch each other, there is no dark country between them. With a small radius DBSCAN breaks them into fragments and noise, with a larger one everything runs together into one group. No radius gives the right three.

---

## How do you find eps?

Too small: everything is noise. Too large: everything is one group.

A tried and tested aid is the <b>k-distance plot</b>: for each point measure the distance to its k-th neighbour, sort, and look for the bend. Points in crowds have short distances, loners long ones.

```py
import numpy as np
from sklearn.neighbors import NearestNeighbors
from sklearn.cluster import DBSCAN
rng = np.random.default_rng(0); X = np.vstack([rng.normal(c, .3, (150, 2)) for c in ((0, 0), (4, 0), (2, 3))] + [rng.uniform(-2, 6, (30, 2))]); d = np.sort(NearestNeighbors(n_neighbors=5).fit(X).kneighbors(X)[0][:, -1])
for p in (10, 50, 80, 90, 94, 97, 100): print(f"{p:>3}% of points have 5 neighbours within {np.percentile(d, p):.2f}  {'#' * int(np.percentile(d, p) * 25)}")
for e in (.05, .15, .35, .8, 2.0): l = DBSCAN(eps=e, min_samples=5).fit_predict(X); print(f"eps {e:<5} {len(set(l) - {-1}):>2} groups, {np.mean(l == -1):4.0%} noise")
```

Output:

```text
 10% of points have 5 neighbours within 0.06  #
 50% of points have 5 neighbours within 0.10  ##
 80% of points have 5 neighbours within 0.17  ####
 90% of points have 5 neighbours within 0.28  ######
 94% of points have 5 neighbours within 0.41  ##########
 97% of points have 5 neighbours within 1.10  ###########################
100% of points have 5 neighbours within 2.32  #########################################################
eps 0.05   7 groups,  90% noise
eps 0.15   3 groups,  16% noise
eps 0.35   3 groups,   5% noise
eps 0.8    3 groups,   4% noise
eps 2.0    1 groups,   0% noise
```

For <b>min_samples</b>: at least the number of columns + 1, often twice the number of columns. For noisy data more.

And of course: <b>scale</b> first. One radius for all columns only makes sense if they have the same size.

---

## Different densities

One village with houses close together and one with large gardens: a single radius does not fit both. Then take <b>HDBSCAN</b>. It tries all radii at once and keeps the groups that hold together longest. You no longer have to give eps, only the minimum size of a group.

```py
import numpy as np
from sklearn.cluster import DBSCAN, HDBSCAN
from sklearn.metrics import adjusted_rand_score as ari
rng = np.random.default_rng(0); X = np.vstack([rng.normal((0, 0), .15, (200, 2)), rng.normal((1.6, 0), .15, (200, 2)), rng.normal((9, 0), 1.5, (200, 2))]); y = np.repeat([0, 1, 2], 200)
for e in (.15, .5, 1.0): l = DBSCAN(eps=e, min_samples=8).fit_predict(X); print(f"DBSCAN eps {e:<4} {len(set(l) - {-1})} groups, {np.mean(l == -1):4.0%} noise, agreement {ari(y, l):.2f}")
l = HDBSCAN(min_cluster_size=30, copy=True).fit_predict(X); print(f"HDBSCAN         {len(set(l) - {-1})} groups, {np.mean(l == -1):4.0%} noise, agreement {ari(y, l):.2f}")
```

Output:

```text
DBSCAN eps 0.15 3 groups,  32% noise, agreement 0.96
DBSCAN eps 0.5  4 groups,  12% noise, agreement 0.87
DBSCAN eps 1.0  2 groups,   2% noise, agreement 0.54
HDBSCAN         3 groups,   1% noise, agreement 0.99
```

A relative is <b>OPTICS</b>, which orders the points in such a way that groups of any density become visible.

---

## Uses

- <b>Maps:</b> accumulations of accidents, taxis, holiday photos. With the real distance on the globe (haversine) instead of the straight line
- <b>Finding what stands out:</b> payments that belong to no group
- <b>Astronomy:</b> star clusters
- <b>Texts:</b> grouping similar articles after embedding and reducing

| Good | Not so good |
| --- | --- |
| Any shape | Different densities (HDBSCAN helps) |
| No K | eps must be found |
| Recognises noise | With many columns distances lose meaning |
| Outliers do not disturb | New points cannot simply be assigned |

On speed: with a spatial index about n · log n for few columns, without one every point is compared with every other.

---

## Common mistakes

- <b>Not scaling.</b>
- <b>Treating −1 as a group.</b> It is the label for noise.
- <b>eps from an example on the internet.</b> It depends on your units.
- <b>50 columns straight away.</b> Reduce first: [PCA: Fewer Columns, Most of the Story](/wiki/computer-science/pca-fewer-columns-most-of-the-story).

---

## Deep dive (interview Q&A)

<toggle>
How does DBSCAN define a group?

As a set of points connected by core points. A core point has at least min_samples neighbours within the radius eps.
</toggle>

<toggle>
What is the difference from k-means?

DBSCAN needs no K, finds any shape and marks noise. K-means assigns every point and prefers round groups.
</toggle>

<toggle>
How do you choose eps?

With the k-distance plot: sorted distances to the k-th neighbour, eps at the bend.
</toggle>

<toggle>
When does DBSCAN fail?

With groups of very different density, with groups that touch each other, and with many dimensions.
</toggle>

<toggle>
What is better about HDBSCAN?

It copes with different densities and does not need eps.
</toggle>

---

## Interview cheatsheet

- Core, border, noise.
- eps from the bend, min_samples ≥ columns + 1.
- Any shape, no K, −1 = noise.
- Different densities: HDBSCAN.
- Breadth-first search from neighbour to neighbour.

## Where this leads

- [Geospatial Search Introduction](/wiki/system-design/geospatial-search-introduction): finding neighbours quickly on a map
- [QuadTrees](/wiki/system-design/quadtrees): the index behind it
- [Graphs: BFS and DFS](/wiki/computer-science/graphs-bfs-and-dfs): spreading from neighbour to neighbour

Sources: [scikit-learn on clustering](https://scikit-learn.org/stable/modules/clustering.html). The programs were run in Python on made-up data.
