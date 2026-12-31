---
title: "PCA: Fewer Columns, Most of the Story"
slug: "pca-fewer-columns-most-of-the-story"
section: "Machine Learning & AI"
group: "Unsupervised Learning"
order: 7027
icon: "🔦"
cover: "https://images.unsplash.com/photo-1620428268482-cf1851a36764"
coverPosition: "50%"
---

<callout icon="🔦" color="orange_bg">
<b>PCA turns the data until you look at them from their best side. Then a few new columns are enough to tell most of the story.</b>

- The first new axis goes where the data are <b>spread out most</b>, the second at right angles to it, and so on
- Often 10 of 100 are enough for 95% of the variation
- The price: the new columns are mixtures and have no name
</callout>


<table-of-contents />

---

## In plain words

Hold a teapot in front of a lamp and look at its shadow on the wall. From the front you see a round blob: it could be a ball. From the side you see handle and spout: clearly a teapot. Three dimensions became two, but one direction kept much more than the other.

PCA looks for the direction of the lamp in which the shadow shows as much as possible.

Where the comparison stops: with a teapot you can see which shadow is good. PCA goes by only one rule: the shadow should be as <b>wide</b> as possible. Usually, wide is informative. Not always.

---

## The idea with two columns

Height and arm length of 200 people. The points lie along a slanted line, because tall people have long arms. Instead of two numbers, <b>one</b> would nearly be enough: "how far along this line?" That is roughly "size".

![One new axis catches nearly everything](cs-pca-axis.svg)

```py
import numpy as np
rng = np.random.default_rng(0); size = rng.normal(0, 1, 200); X = np.column_stack([170 + 9 * size + rng.normal(0, 1.5, 200), 75 + 4.5 * size + rng.normal(0, 1, 200)])
M = X - X.mean(0); values, axes = np.linalg.eigh(np.cov(M.T)); values, axes = values[::-1], axes[:, ::-1]; axes *= np.sign(axes.sum(0))
print("direction of axis 1:", axes[:, 0].round(2), "| share of the variation:", (values / values.sum()).round(3))
one = M @ axes[:, :1]; back = one @ axes[:, :1].T + X.mean(0); print("person 1 as two numbers:", X[0].round(1), "-> as one:", one[0].round(1), "-> converted back:", back[0].round(1)); print("average mistake from leaving out axis 2:", np.abs(X - back).mean(0).round(2), "cm")
```

Output:

```text
direction of axis 1: [0.89 0.45] | share of the variation: [0.987 0.013]
person 1 as two numbers: [170.1  75.2] -> as one: [0.2] -> converted back: [170.2  75.2]
average mistake from leaving out axis 2: [0.37 0.74] cm
```

### What happens there

1. Subtract the average from each column.
2. Calculate the <b>covariance matrix</b>: which columns move together?
3. Its <b>eigenvectors</b> are the new axes, its <b>eigenvalues</b> say how much variation lies on each.
4. Keep the first few.

What matrices are and do: [Vectors, Matrices and Similarity](/wiki/computer-science/vectors-matrices-and-similarity).

---

## Scaling first

PCA follows the spread. A column in millimetres has a thousand times the spread of one in metres and becomes axis 1 on its own.

```py
import numpy as np
from sklearn.decomposition import PCA
from sklearn.preprocessing import StandardScaler
rng = np.random.default_rng(1); f = rng.normal(0, 1, 500); X = np.column_stack([f + rng.normal(0, .3, 500), f + rng.normal(0, .3, 500), rng.normal(0, 1000, 500)]); names = ["a", "b (like a)", "money"]
for n, D in (("raw", X), ("scaled", StandardScaler().fit_transform(X))): p = PCA().fit(D); print(f"{n:<7} axis 1 consists of", dict(zip(names, np.abs(p.components_[0]).round(2).tolist())), "| shares", p.explained_variance_ratio_.round(2))
```

Output:

```text
raw     axis 1 consists of {'a': 0.0, 'b (like a)': 0.0, 'money': 1.0} | shares [1. 0. 0.]
scaled  axis 1 consists of {'a': 0.7, 'b (like a)': 0.7, 'money': 0.1} | shares [0.64 0.33 0.03]
```

---

## How many axes do you keep?

Add up the shares until you have, say, 95%. Or look for the bend in the curve. Example: handwritten digits, 8 × 8 pixels, so 64 columns.

```py
import numpy as np, time
from sklearn.datasets import load_digits
from sklearn.decomposition import PCA
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import make_pipeline
from sklearn.model_selection import cross_val_score
X, y = load_digits(return_X_y=True); s = np.cumsum(PCA().fit(X).explained_variance_ratio_)
for k in (2, 5, 10, 20, 30, 64): print(f"{k:>2} of 64 columns: {s[k - 1]:6.1%} of the variation, digits recognised {cross_val_score(make_pipeline(PCA(k), KNeighborsClassifier(3)), X, y, cv=5).mean():.1%}")
print("needed for 95%:", int((s >= .95).argmax()) + 1)
```

Output:

```text
 2 of 64 columns:  28.5% of the variation, digits recognised 57.3%
 5 of 64 columns:  54.5% of the variation, digits recognised 88.2%
10 of 64 columns:  73.8% of the variation, digits recognised 93.6%
20 of 64 columns:  89.4% of the variation, digits recognised 96.1%
30 of 64 columns:  95.9% of the variation, digits recognised 96.5%
64 of 64 columns: 100.0% of the variation, digits recognised 96.6%
needed for 95%: 29
```

With 20 instead of 64 columns almost nothing is lost. The rest was mostly pixels at the edge that are always white, and noise.

---

## What it is good for

- <b>Drawing:</b> 50 columns as a picture with two axes
- <b>Speed</b> and memory for the next step
- <b>Against twins</b> in regression: the new columns are not correlated with each other
- <b>Removing noise:</b> throw away the small axes and convert back
- <b>Finding what stands out:</b> whoever cannot be converted back well is unusual

---

## Where it fails

```py
import numpy as np
from sklearn.decomposition import PCA, KernelPCA
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis
from sklearn.linear_model import LogisticRegression
from sklearn.datasets import make_circles
from sklearn.model_selection import cross_val_score
rng = np.random.default_rng(0); y = rng.integers(0, 2, 600); X = np.column_stack([rng.normal(0, 10, 600), y * 2 + rng.normal(0, .4, 600)]); sc = lambda Z, t: f"{cross_val_score(LogisticRegression(), Z, t, cv=5).mean():.0%}"
print("the difference lies in the narrow direction: PCA to 1 column", sc(PCA(1).fit_transform(X), y), "right, LDA (knows the classes)", sc(LinearDiscriminantAnalysis().fit_transform(X, y), y))
C, t = make_circles(600, noise=.05, factor=.3, random_state=0); print("rings: PCA", sc(PCA(2).fit_transform(C), t), "| kernel PCA", sc(KernelPCA(2, kernel="rbf", gamma=3).fit_transform(C), t))
```

Output:

```text
the difference lies in the narrow direction: PCA to 1 column 54% right, LDA (knows the classes) 99%
rings: PCA 48% | kernel PCA 100%
```

1. <b>Wide is not the same as important.</b> PCA does not know the target. If the difference between the classes lies in a narrow direction, it throws it away. <b>LDA</b> uses the classes and finds it.
2. <b>Only straight axes.</b> It cannot unroll curves. For that there are kernel PCA and [Autoencoders](/wiki/computer-science/autoencoders).
3. <b>No names.</b> "0.4 × income − 0.3 × age + ..." is hard to explain.
4. You still have to <b>collect</b> all the original columns. If you want fewer columns, use [Feature Selection](/wiki/computer-science/feature-selection).

---

## Relatives

| Method | For | Caution |
| --- | --- | --- |
| <b>t-SNE</b>, <b>UMAP</b> | Beautiful pictures, similar things lie together | Distances <b>between</b> the groups and their size mean nothing |
| <b>ICA</b> | Separating mixed signals, two voices in one recording | Number of sources should be known |
| <b>LDA</b> | Separating known classes | Needs labels |
| <b>Truncated SVD</b> | Large, mostly empty tables, such as word counts | |

For drawing, people often take PCA to 50 columns first and then t-SNE or UMAP.

---

## Common mistakes

- <b>Not scaling.</b>
- <b>Learning PCA on all the data</b>, including the test set.
- <b>Interpreting t-SNE pictures as a map.</b>
- <b>PCA against overfitting as a cure-all.</b> Regularisation is usually better: [Regularisation: L1, L2 and Elastic Net](/wiki/computer-science/regularisation-l1-l2-and-elastic-net).
- <b>Judging by 95% alone.</b> What counts is whether the next step still works.

---

## Deep dive (interview Q&A)

<toggle>
What does PCA do?

It finds new axes at right angles to each other, sorted by how much variation lies on them, and describes the data with the first few.
</toggle>

<toggle>
What are eigenvectors and eigenvalues here?

The eigenvectors of the covariance matrix are the new axes, the eigenvalues the amount of variation along them.
</toggle>

<toggle>
Why scale before?

Because otherwise the column with the largest numbers determines the first axis.
</toggle>

<toggle>
How do you choose the number of components?

By the cumulative explained variance, a bend in the curve, or by the quality of the following model.
</toggle>

<toggle>
What is the difference between PCA and feature selection?

PCA builds new mixed columns out of all of them. Selection keeps some of the original ones.
</toggle>

---

## Interview cheatsheet

- Best lamp, widest shadow.
- Centre, covariance, eigenvectors, keep the first ones.
- Scale!
- Wide ≠ important, straight only, no names.
- t-SNE and UMAP: for looking, not for measuring.

## Where this leads

- [Autoencoders](/wiki/computer-science/autoencoders): the curved version
- [Vectors, Matrices and Similarity](/wiki/computer-science/vectors-matrices-and-similarity): projections
- [Embeddings & Vector Search](/wiki/system-design/embeddings-vector-search): smaller vectors, quicker search

Sources: [scikit-learn on decomposition](https://scikit-learn.org/stable/modules/decomposition.html). The programs were run in Python. The digits come with scikit-learn.
