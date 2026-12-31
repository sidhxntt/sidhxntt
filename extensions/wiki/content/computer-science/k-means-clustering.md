---
title: "K-Means Clustering"
slug: "k-means-clustering"
section: "Machine Learning & AI"
group: "Unsupervised Learning"
order: 7024
icon: "🎨"
cover: "https://images.unsplash.com/photo-1627874459378-ed53356bc91f"
coverPosition: "50%"
---

<callout icon="🧺" color="blue_bg">
<b>K-means puts similar things into K baskets. Each basket has a centre, and everything goes to the nearest one.</b>

- Two steps in turn: <b>assign</b> each point to the nearest centre, then <b>move</b> each centre to the middle of its points
- <b>You</b> have to say how many groups there are
- It likes round groups of similar size. For snakes and rings it is the wrong tool
</callout>


<table-of-contents />

---

## In plain words

Three ice cream sellers want to divide a beach between them. At first they stand anywhere. Every visitor goes to the nearest van. In the evening each seller moves to the middle of his customers of the day. The next day the borders have shifted, so some visitors go to a different van. After a week nobody moves any more.

That is k-means, from beginning to end.

Where the comparison stops: the sellers know that there are three of them. With your data nobody tells you whether it is three groups or eight, or whether there are any at all.

---

## The method

1. Choose K.
2. Place K centres somewhere.
3. <b>Assign:</b> each point to the nearest centre.
4. <b>Move:</b> each centre to the average of its points.
5. Repeat 3 and 4 until nothing changes.

![Assign, move, repeat](cs-kmeans-steps.svg)

```py
import numpy as np
rng = np.random.default_rng(0); X = np.vstack([rng.normal(c, .7, (60, 2)) for c in ((0, 0), (5, 1), (2, 5))]); C = X[rng.choice(180, 3, replace=False)].copy()
for step in range(1, 20):
    d = np.linalg.norm(X[:, None] - C, axis=2); who = d.argmin(1); total = (d.min(1) ** 2).sum(); new = np.array([X[who == k].mean(0) for k in range(3)])
    print(f"round {step}: sum of squared distances {total:7.1f}, centres {new.round(1).tolist()}")
    if np.allclose(new, C): break
    C = new
```

Output:

```text
round 1: sum of squared distances  1446.1, centres [[0.8, 2.3], [2.7, 5.5], [4.5, 0.9]]
round 2: sum of squared distances   541.5, centres [[0.1, 0.3], [2.0, 5.0], [4.8, 1.0]]
round 3: sum of squared distances   178.4, centres [[-0.0, 0.1], [2.0, 4.9], [4.8, 1.0]]
round 4: sum of squared distances   176.1, centres [[-0.0, 0.1], [2.0, 4.9], [4.8, 1.0]]
```

What is being minimised is the <b>sum of the squared distances</b> to one's own centre (<b>inertia</b>). It falls in every round, so it certainly comes to an end. But not certainly at the best place:

---

## The starting place matters

```py
import numpy as np
from sklearn.cluster import KMeans
rng = np.random.default_rng(1); X = np.vstack([rng.normal((x, y), .4, (50, 2)) for x in (0, 3, 6) for y in (0, 3, 6)])
for name, init in (("random start", "random"), ("k-means++", "k-means++")): v = np.array([KMeans(9, init=init, n_init=1, random_state=s).fit(X).inertia_ for s in range(100)]); print(f"{name:<13} 100 attempts: best {v.min():.0f}, worst {v.max():.0f}, found the best one in {np.mean(v < v.min() * 1.01):.0%}")
print(f"k-means++, best of 10 starts: {KMeans(9, n_init=10, random_state=0).fit(X).inertia_:.0f}")
```

Output:

```text
random start  100 attempts: best 138, worst 594, found the best one in 21%
k-means++     100 attempts: best 138, worst 351, found the best one in 99%
k-means++, best of 10 starts: 138
```

<b>k-means++</b> chooses the first centre at random and each further one preferably <b>far away</b> from those already there. It is the default. Still, start several times and take the best.

---

## How many groups?

The algorithm does not find K for you. Three aids:

- <b>Elbow:</b> calculate the inertia for K = 1, 2, 3, ... It always falls. Where the curve bends, further groups bring little.
- <b>Silhouette:</b> is each point nearer to its own group than to the next one? From −1 to 1, higher is better.
- <b>Purpose:</b> if you have three sales teams, you need three groups. That is a perfectly good reason.

```py
import numpy as np
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score
rng = np.random.default_rng(2); X = np.vstack([rng.normal(c, .8, (80, 2)) for c in ((0, 0), (5, 0), (2.5, 4.5), (8, 5))]); noise = rng.uniform(0, 8, (320, 2))
for name, D in (("four real groups", X), ("no groups at all", noise)):
    print(name)
    for k in (2, 3, 4, 5, 6): m = KMeans(k, n_init=10, random_state=0).fit(D); print(f"  K = {k}: inertia {m.inertia_:6.0f}, silhouette {silhouette_score(D, m.labels_):.2f}  {'#' * int(m.inertia_ / 60)}")
```

Output:

```text
four real groups
  K = 2: inertia   2418, silhouette 0.48  ########################################
  K = 3: inertia   1364, silhouette 0.54  ######################
  K = 4: inertia    411, silhouette 0.70  ######
  K = 5: inertia    361, silhouette 0.62  ######
  K = 6: inertia    321, silhouette 0.53  #####
no groups at all
  K = 2: inertia   2086, silhouette 0.36  ##################################
  K = 3: inertia   1321, silhouette 0.38  ######################
  K = 4: inertia    863, silhouette 0.39  ##############
  K = 5: inertia    699, silhouette 0.40  ###########
  K = 6: inertia    556, silhouette 0.40  #########
```

Look at the lower block. K-means divides pure noise into neat groups as well, without a word of warning. The low, even silhouette is the only sign.

---

## Where it goes wrong

![Three shapes that do not suit it](cs-kmeans-fail.svg)

- <b>Not round:</b> rings, crescents, snakes. Take [DBSCAN: Clusters of Any Shape](/wiki/computer-science/dbscan-clusters-of-any-shape).
- <b>Very different sizes or densities:</b> the large group is cut up.
- <b>Outliers:</b> pull the centre towards them or take one for themselves.
- <b>Unscaled columns:</b> the one with the largest numbers decides everything: [Feature Engineering: Scaling and Transforming](/wiki/computer-science/feature-engineering-scaling-and-transforming).
- <b>Categories:</b> there is no average of red and blue. For that there is <b>k-modes</b>.
- <b>Many columns:</b> distances lose their meaning. Reduce first: [PCA: Fewer Columns, Most of the Story](/wiki/computer-science/pca-fewer-columns-most-of-the-story).

```py
import numpy as np
from sklearn.cluster import KMeans
from sklearn.datasets import make_moons, make_blobs
from sklearn.metrics import adjusted_rand_score
def test(name, X, y): print(f"{name:<34} agreement with the true groups {adjusted_rand_score(y, KMeans(len(set(y)), n_init=10, random_state=0).fit_predict(X)):.2f}")
X, y = make_blobs(600, centers=[[0, 0], [6, 0], [3, 5]], random_state=0); test("round and equally large", X, y); test("two crescents", *make_moons(600, noise=.05, random_state=0)); rng = np.random.default_rng(0); test("one large, two small", np.vstack([rng.normal(0, 2.5, (1000, 2)), rng.normal((8, 0), .3, (40, 2)), rng.normal((8, 2.2), .3, (40, 2))]), np.repeat([0, 1, 2], [1000, 40, 40])); Z = X * [1, 1]; test("round, but one column times 1000", np.column_stack([rng.normal(0, 1000, 600), Z]), y)
```

Output:

```text
round and equally large            agreement with the true groups 1.00
two crescents                      agreement with the true groups 0.25
one large, two small               agreement with the true groups 0.07
round, but one column times 1000   agreement with the true groups 0.00
```

(1 = identical, 0 = no better than guessing.)

---

## With a lot of data

Each round compares every point with every centre: n × K × columns. That is quick, and it can be divided among many machines. For very large amounts there is <b>mini-batch k-means</b>: only a small sample per round. Spark has it built in: [Apache Spark and Distributed Computing](/wiki/computer-science/apache-spark-and-distributed-computing).

---

## Uses

- <b>Customer groups</b> for marketing
- <b>Reducing colours</b> in a picture: 16 million colours become 16 centres
- <b>Vector search:</b> first find the nearest centre, then search only there: [Embeddings & Vector Search](/wiki/system-design/embeddings-vector-search)
- <b>Preparing data:</b> "which group?" as a new column for another model
- <b>Finding locations</b> for warehouses

### Afterwards: give them a name

The result is "group 0, 1, 2". Now the work begins: look at the averages of each group, read ten typical cases, and find a name. If nobody can say what makes a group special, it is of no use.

---

## Relatives

| Method | Difference |
| --- | --- |
| K-medoids | The centre is a real point. Less sensitive to outliers |
| Gaussian mixture | Ellipses instead of circles, and each point belongs to several groups by percentage |
| Hierarchical | No K needed beforehand: [Hierarchical Clustering](/wiki/computer-science/hierarchical-clustering) |
| DBSCAN | Any shape, recognises outliers: [DBSCAN: Clusters of Any Shape](/wiki/computer-science/dbscan-clusters-of-any-shape) |

---

## Common mistakes

- <b>Believing that K-means determines K.</b>
- <b>Not scaling.</b>
- <b>Starting only once.</b>
- <b>Taking the groups for a discovery about nature.</b> It is a division, one of many possible ones.
- <b>Confusing it with KNN:</b> [K-Nearest Neighbours](/wiki/computer-science/k-nearest-neighbours).

---

## Deep dive (interview Q&A)

<toggle>
How does k-means work?

Choose K centres, assign every point to the nearest, move the centres to the averages, repeat until nothing changes.
</toggle>

<toggle>
How do you choose K?

With the elbow method, the silhouette and above all the purpose. The algorithm itself does not find it.
</toggle>

<toggle>
What does k-means++ do?

It spreads the starting centres far apart, so that the method ends in a poor solution less often.
</toggle>

<toggle>
What assumptions does k-means make?

Round, similarly large and similarly dense groups, and comparable scales.
</toggle>

<toggle>
Does it always find the best solution?

No, only a local optimum. That is why you start several times.
</toggle>

---

## Interview cheatsheet

- Assign, move, repeat.
- Inertia only ever falls. K by elbow, silhouette, purpose.
- k-means++, several starts.
- Round, equally large, scaled.
- Finds groups in noise too.

## Where this leads

- [Hierarchical Clustering](/wiki/computer-science/hierarchical-clustering) and [DBSCAN: Clusters of Any Shape](/wiki/computer-science/dbscan-clusters-of-any-shape): when the shape does not fit
- [Choosing a Spatial Index](/wiki/system-design/choosing-a-spatial-index): dividing up space on maps
- [PCA: Fewer Columns, Most of the Story](/wiki/computer-science/pca-fewer-columns-most-of-the-story): reducing first

Sources: [scikit-learn on clustering](https://scikit-learn.org/stable/modules/clustering.html). The programs were run in Python on made-up data.
