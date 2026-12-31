---
title: "Self-Organising Maps"
slug: "self-organising-maps"
section: "Machine Learning & AI"
group: "Deep Learning"
order: 7037
icon: "🗺️"
cover: "https://images.unsplash.com/photo-1781676287826-98ec7fcbc19d"
coverPosition: "50%"
---

<callout icon="🗺️" color="yellow_bg">
<b>A self-organising map spreads out data with many columns on a flat grid, so that similar things end up next to each other. A map that draws itself.</b>

- Each square of the grid has a <b>sample</b>. New data go to the square with the most similar sample
- The <b>winner</b> learns, and its <b>neighbours</b> learn a little too. That is what makes the map orderly
- No labels, no backpropagation. Good for looking at things
</callout>


<table-of-contents />

---

## In plain words

A new library, all the shelves empty. Someone takes a random book from the pile, puts it on the shelf where it fits best, and pushes the shelf's label a little in the direction of this book. The labels of the neighbouring shelves are pushed a bit too.

After thousands of books an order has come about that nobody planned: cookery books here, next to them gardening, next to that botany, and quite at the other end, tax law. Whoever stands in front of an unfamiliar book will find related ones to the left and right.

- The shelf that fits best is the <b>best matching unit</b> (BMU).
- The label is the <b>weight vector</b>.
- Pushing the neighbours as well is the <b>neighbourhood</b>.

Where the comparison stops: at the start the labels are nonsense (random numbers). And nobody tells the map what "similar" means. It only measures distances between numbers, as in [K-Nearest Neighbours](/wiki/computer-science/k-nearest-neighbours).

---

## The structure

A grid, for example 10 × 10. Each square has as many numbers as your data have columns. If you have 13 columns, each square has 13 numbers. That is all. There are no hidden layers.

![The winner moves a lot, the neighbours a little, the far ones not at all](cs-som-neighbourhood.svg)

## The procedure

1. <b>Start:</b> random numbers in all the squares.
2. <b>Draw</b> a random example.
3. <b>Look for the winner:</b> the square whose numbers are closest.
4. <b>Learn:</b> move the winner towards the example, and the neighbours less, depending on the distance <b>on the grid</b>.
5. <b>Shrink:</b> make the step length and the radius of the neighbourhood a little smaller.
6. Repeat from 2.

<b>w ← w + α · closeness · (x − w)</b>

- <b>α:</b> learning rate, falling from 0.5 to 0.01 or so
- <b>closeness:</b> 1 for the winner, tending to 0 further away

Why does the radius shrink? At first large areas are moved: "north is for red, south is for blue". Later only fine work is done. As in tidying up: first sort into rooms, then into drawers.

---

## Worked example 1: a map of colours

Every colour is three numbers (red, green, blue). The map gets 1,500 random colours and is to put them on a flat grid.

```py
import numpy as np

def train(X, size=10, steps=5000, seed=0, neighbours=True):
    r = np.random.default_rng(seed)
    grid = np.array([(i, j) for i in range(size) for j in range(size)])
    w = r.random((size * size, X.shape[1]))
    for t in range(steps):
        rest = 1 - t / steps                                   # falls from 1 to 0
        alpha, radius = .01 + .5 * rest, .5 + size / 2 * rest
        x = X[r.integers(len(X))]
        winner = ((w - x) ** 2).sum(1).argmin()
        far = ((grid - grid[winner]) ** 2).sum(1)              # distance on the grid, not in the data
        close = np.exp(-far / (2 * radius ** 2)) if neighbours else (far == 0) * 1.0
        w += alpha * close[:, None] * (x - w)
    return w

def report(w, X, size=10):
    d = ((X[:, None] - w[None]) ** 2).sum(2) ** .5
    g = w.reshape(size, size, -1)
    step = np.linalg.norm(np.diff(g, axis=0), axis=2).mean()
    return f"distance to the winner {d.min(1).mean():.3f}, difference between neighbouring squares {step:.3f}"

colours = np.random.default_rng(5).random((1500, 3))
print("untrained:         ", report(np.random.default_rng(0).random((100, 3)), colours))
print("without neighbours:", report(train(colours, neighbours=False), colours))
print("with neighbours:   ", report(train(colours), colours))
```

Output:

```text
untrained:          distance to the winner 0.132, difference between neighbouring squares 0.720
without neighbours: distance to the winner 0.098, difference between neighbouring squares 0.681
with neighbours:    distance to the winner 0.146, difference between neighbouring squares 0.132
```

![The same grid before and after training. These are the squares calculated by the program](cs-som-colours.svg)

The middle line is instructive: without neighbours the squares match the data even a bit better. But the map is a jumble. Without the neighbourhood it is practically [K-Means Clustering](/wiki/computer-science/k-means-clustering). Only the neighbours make it a map.

---

## Worked example 2: wines

178 Italian wines, each with 13 measurements from the laboratory. They come from three grape varieties, but we <b>do not</b> tell the map. Afterwards we look at which variety ended up where.

```py
import numpy as np
from sklearn.datasets import load_wine
from sklearn.preprocessing import StandardScaler

data = load_wine(); X = StandardScaler().fit_transform(data.data)     # scaling is a must
r, size, steps = np.random.default_rng(0), 8, 6000
grid = np.array([(i, j) for i in range(size) for j in range(size)])
w = r.normal(0, .5, (64, 13))
for t in range(steps):
    rest = 1 - t / steps; radius = .6 + size / 2 * rest
    x = X[r.integers(178)]; winner = ((w - x) ** 2).sum(1).argmin()
    w += (.02 + .4 * rest) * np.exp(-((grid - grid[winner]) ** 2).sum(1) / (2 * radius ** 2))[:, None] * (x - w)

place = np.array([((w - x) ** 2).sum(1).argmin() for x in X])
print("most frequent grape variety in each square (. = no wine there):")
for i in range(size):
    print("  " + " ".join("ABC"[np.bincount(data.target[place == i * size + j]).argmax()] if (place == i * size + j).any() else "." for j in range(size)))
pure = sum(np.bincount(data.target[place == k]).max() for k in set(place)) / 178
print(f"wines in a square where their own variety is in the majority: {pure:.0%}")
```

Output:

```text
most frequent grape variety in each square (. = no wine there):
  C C C . A A A A
  C C C B . A A A
  C . C . A A A A
  C C . . B A A A
  C B B B . B . B
  B B . B B B B .
  . B . B B B B A
  B B B B B B B B
wines in a square where their own variety is in the majority: 96%
```

C at the top left, A at the top right, B at the bottom: three connected areas with a few strays, found without ever having heard of grape varieties. The dots are squares where no wine landed. Many of them lie along the borders.

---

## Reading the map

- <b>Hits:</b> how many examples lie in each square?
- <b>One map per column</b> (component planes): colour the grid by alcohol, then by acid. If two look alike, the two columns are related.
- <b>U-matrix:</b> colour each square by how different it is from its neighbours. Light valleys are groups, dark ridges are borders.

Two numbers for the quality:

- <b>Quantisation error:</b> average distance of an example from its winner. Small = the squares match well.
- <b>Topographic error:</b> for how many examples are the first and second winners <b>not</b> next to each other? Small = the map is orderly.

---

## Compared with others

| | SOM | [K-Means Clustering](/wiki/computer-science/k-means-clustering) | [PCA: Fewer Columns, Most of the Story](/wiki/computer-science/pca-fewer-columns-most-of-the-story) | t-SNE, UMAP |
|---|---|---|---|---|
| Result | Grid of samples | Group numbers | Few new columns | Cloud of points |
| Order between groups | Yes, on the grid | No | Yes, straight only | Locally |
| New data | Directly | Directly | Directly | UMAP yes, t-SNE no |
| Today | Rare, in industry and research | Very frequent | Very frequent | The standard for pictures of data |

Honest advice: today you usually begin with UMAP to look at things. The SOM has the advantage that every square has a <b>readable sample</b>: "wines of this kind have about this much alcohol". And it runs on tiny devices.

---

## Common mistakes

- <b>Not scaling.</b> Then the column with the largest numbers decides alone: [Feature Engineering: Scaling and Transforming](/wiki/computer-science/feature-engineering-scaling-and-transforming).
- <b>Radius too small from the beginning.</b> The map gets knots and folds.
- <b>Grid too large.</b> More squares than data makes no sense. A usual rule of thumb is about 5 × √n squares in total.
- <b>Reading too much into the distances on the grid.</b> Two neighbouring squares may lie far apart in the data. For that there is the U-matrix.
- <b>Interpreting up, down, left and right.</b> A second run may turn or mirror the map.

---

## Deep dive (interview Q&A)

<toggle>
What is a self-organising map?

An unsupervised method that arranges data with many dimensions on a mostly two-dimensional grid, so that similar data lie close together.
</toggle>

<toggle>
What is the best matching unit?

The grid square whose weight vector has the smallest distance to the input.
</toggle>

<toggle>
What role does the neighbourhood play?

It makes sure that neighbouring squares become similar. Without it, the order is missing and what remains is a kind of K-means.
</toggle>

<toggle>
Why do the learning rate and radius get smaller?

At first the rough order is created, then the fine detail. If they stayed large, the map would never settle.
</toggle>

<toggle>
How do you judge a SOM?

With the quantisation error for accuracy and the topographic error for order.
</toggle>

---

## Interview cheatsheet

- Draw, winner, pull neighbours along, shrink.
- w ← w + α · closeness · (x − w).
- Competition instead of backpropagation.
- Without neighbours: K-means.
- U-matrix shows borders.

## Where this leads

- [K-Means Clustering](/wiki/computer-science/k-means-clustering): groups without a map
- [PCA: Fewer Columns, Most of the Story](/wiki/computer-science/pca-fewer-columns-most-of-the-story): the straight way to two dimensions
- [Embeddings & Vector Search](/wiki/system-design/embeddings-vector-search): finding similar things among millions

Sources: [Kohonen, Essentials of the self-organizing map](https://hasler.ece.gatech.edu/Courses/MachineLearning/FoundationalPapers/KohonenSOM2013.pdf) (summary), [Wikipedia on self-organising maps](https://en.wikipedia.org/wiki/Self-organizing_map). The programs were run in Python with NumPy and scikit-learn.
