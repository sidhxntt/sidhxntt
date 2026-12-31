---
title: "Support Vector Machines"
slug: "support-vector-machines"
section: "Machine Learning & AI"
group: "Supervised Learning"
order: 7015
icon: "🛣️"
cover: "https://images.unsplash.com/photo-1636391594524-9afc2bbeedf2"
coverPosition: "50%"
---

<callout icon="🛣️" color="purple_bg">
<b>A support vector machine looks for the widest possible road between two groups. The middle of the road is the boundary.</b>

- Only the points at the <b>edge of the road</b> count. They are the support vectors
- If no straight road is possible, a <b>kernel</b> lets it run in a curve
- Strong with small and medium amounts of data. With hundreds of thousands of rows it gets slow
</callout>


<table-of-contents />

---

## In plain words

Two villages are quarrelling. You are to put up a fence between them. There are many possible places. The fairest is where the distance to the nearest house on both sides is as <b>large</b> as possible. Then there is still room if someone builds an extension.

- The fence is the <b>decision boundary</b> (with many columns: <b>hyperplane</b>).
- The strip of free land is the <b>margin</b>.
- The houses right at the edge of the strip are the <b>support vectors</b>. If you pull down a house in the middle of the village, the fence stays where it is.

Where the comparison stops: villages lie on a map. Data can have 10,000 columns. The idea remains the same, only nobody can draw it.

![The widest road, held by three points](cs-svm-margin.svg)

---

## The widest road

```py
import numpy as np
from sklearn.svm import SVC
rng = np.random.default_rng(3); X = np.vstack([rng.normal([0, 0], .8, (40, 2)), rng.normal([4, 4], .8, (40, 2))]); y = np.repeat([0, 1], 40)
m = SVC(kernel="linear", C=1000).fit(X, y); w = m.coef_[0]; print(f"{len(X)} points, support vectors: {len(m.support_)}, width of the road {2 / np.linalg.norm(w):.2f}")
only = SVC(kernel="linear", C=1000).fit(X[m.support_], y[m.support_]); print("trained with the support vectors only, same boundary:", np.allclose(w, only.coef_[0], atol=.01))
far = np.setdiff1d(np.arange(80), m.support_)[:30]; keep = np.setdiff1d(np.arange(80), far); print("30 other points deleted, same boundary:          ", np.allclose(w, SVC(kernel="linear", C=1000).fit(X[keep], y[keep]).coef_[0], atol=.01))
```

Output:

```text
80 points, support vectors: 3, width of the road 2.74
trained with the support vectors only, same boundary: True
30 other points deleted, same boundary:           True
```

The whole model consists of a handful of points. You could delete all the others.

### When it does not come out clean

In real life there is always somebody living on the wrong side. So one allows exceptions and charges for them. The price is called <b>C</b>:

- <b>C large:</b> every violation is expensive. Narrow road, few errors in training, danger of learning by heart.
- <b>C small:</b> violations are cheap. Wide, calm road, a few more errors.

```py
import numpy as np
from sklearn.svm import SVC
from sklearn.model_selection import cross_val_score
rng = np.random.default_rng(1); X = np.vstack([rng.normal([0, 0], 1.3, (150, 2)), rng.normal([2.5, 2.5], 1.3, (150, 2))]); y = np.repeat([0, 1], 150)
for C in (.001, .1, 10, 1000): m = SVC(kernel="linear", C=C).fit(X, y); print(f"C = {C:<6} road width {2 / np.linalg.norm(m.coef_):5.2f}, support vectors {len(m.support_):>3}, new points right {cross_val_score(m, X, y, cv=5).mean():.0%}")
```

Output:

```text
C = 0.001  road width  5.73, support vectors 238, new points right 94%
C = 0.1    road width  1.62, support vectors  60, new points right 95%
C = 10     road width  1.08, support vectors  45, new points right 95%
C = 1000   road width  1.08, support vectors  45, new points right 95%
```

---

## The kernel trick

Red points in the middle, blue ones in a ring around them. No straight line separates them. But suppose you lay the points on a cloth and push up the middle from below. Now the reds are on top of a hill and the blues at the foot. A horizontal sheet of glass separates them. Seen from above, this cut is a <b>circle</b>.

![One more dimension, and a flat cut is enough](cs-kernel-lift.svg)

"Pushing up" means: calculate additional columns, for example x² + y². With many columns there would be millions of these.

The trick: the method never needs the new coordinates themselves, only the <b>similarity</b> of two points in the new space. And that can be calculated directly from the old values. This function is the <b>kernel</b>.

```py
import numpy as np
a, b = np.array([1.0, 2.0, 3.0]), np.array([4.0, 5.0, 6.0])
lift = lambda v: np.array([v[i] * v[j] for i in range(3) for j in range(3)])             # all products: 3 columns become 9
print("the long way, 9 new columns:", lift(a) @ lift(b), "| kernel (a·b)²:", (a @ b) ** 2); print("with 1,000 columns the long way would need", f"{1000 ** 2:,}", "new columns, the kernel still only one dot product")
```

Output:

```text
the long way, 9 new columns: 1024.0 | kernel (a·b)²: 1024.0
with 1,000 columns the long way would need 1,000,000 new columns, the kernel still only one dot product
```

| Kernel | Boundary | For |
| --- | --- | --- |
| Linear | Straight | Texts, many columns |
| Polynomial | Gently curved | Combinations of columns |
| <b>RBF</b> (radial) | Any shape | The usual first choice |

With RBF there is a second knob, <b>gamma</b>: how far does the influence of a single point reach? Large gamma: only directly around it, so islands around each point. Small: far, so nearly straight.

```py
from sklearn.svm import SVC
from sklearn.datasets import make_circles
from sklearn.model_selection import cross_val_score
X, y = make_circles(500, noise=.12, factor=.4, random_state=0)
print(f"straight: {cross_val_score(SVC(kernel='linear'), X, y, cv=5).mean():.0%} right")
for g in (.01, 1, 10, 1000): m = SVC(gamma=g).fit(X, y); print(f"RBF, gamma {g:<5}: known {m.score(X, y):4.0%}, new {cross_val_score(SVC(gamma=g), X, y, cv=5).mean():.0%}, support vectors {len(m.support_)}")
```

Output:

```text
straight: 55% right
RBF, gamma 0.01 : known  70%, new 66%, support vectors 500
RBF, gamma 1    : known  99%, new 99%, support vectors 65
RBF, gamma 10   : known 100%, new 99%, support vectors 74
RBF, gamma 1000 : known 100%, new 87%, support vectors 484
```

At gamma 1000 it knows everything by heart. Nearly every point is a support vector.

Is it the opposite of reducing dimensions? In a way: [PCA: Fewer Columns, Most of the Story](/wiki/computer-science/pca-fewer-columns-most-of-the-story) throws columns away, a kernel acts as if there were more. The calculation is <b>not free</b>, however. Each point has to be compared with every other one, and that grows with the square of the number of rows.

---

## Predicting numbers: support vector regression

Turned round: now you look for a road in which as <b>many</b> points as possible lie. Whoever is inside costs nothing. Only those outside count, by their distance from the edge. The width is called <b>epsilon</b>.

```py
import numpy as np
from sklearn.svm import SVR
x = np.linspace(0, 6, 80)[:, None]; rng = np.random.default_rng(0); y = np.sin(x[:, 0]) + rng.normal(0, .1, 80)
for e in (.01, .1, .3): m = SVR(C=10, epsilon=e).fit(x, y); print(f"road ±{e:<4}: {len(m.support_):>2} of 80 points needed, distance from the true curve {np.abs(m.predict(x) - np.sin(x[:, 0])).mean():.3f}")
```

Output:

```text
road ±0.01: 77 of 80 points needed, distance from the true curve 0.048
road ±0.1 : 29 of 80 points needed, distance from the true curve 0.025
road ±0.3 :  5 of 80 points needed, distance from the true curve 0.111
```

| | Classification (SVC) | Regression (SVR) |
| --- | --- | --- |
| Goal | A road <b>free</b> of points | A road with nearly <b>all</b> points inside |
| Support vectors | On the edge or in the road | On the edge or outside |

---

## When do you take it?

| Good | Not so good |
| --- | --- |
| Many columns, few rows (genes, texts) | From about 100,000 rows on very slow (linear variant excepted) |
| Clear mathematics, exactly one solution | No real probabilities, these have to be calculated afterwards |
| Any shape of boundary with a kernel | With a kernel hard to explain |
| Small finished model | C and gamma must be searched for |

Until about 2012 it was the best there was for many tasks. Today people mostly take boosting for tables ([Ensemble Learning: Bagging, Boosting and Stacking](/wiki/computer-science/ensemble-learning-bagging-boosting-and-stacking)) and networks for pictures. For small data sets it is still an excellent choice.

---

## Common mistakes

- <b>Not scaling.</b> Distances are everything here: [Feature Engineering: Scaling and Transforming](/wiki/computer-science/feature-engineering-scaling-and-transforming).
- <b>Tuning C without gamma.</b> The two belong together.
- <b>RBF for a million rows.</b> Take the linear variant (<code>LinearSVC</code>).
- <b>Taking the distance from the boundary for a probability.</b>

---

## Deep dive (interview Q&A)

<toggle>
What are support vectors?

The training points on the edge of the margin or inside it. They alone determine the boundary.
</toggle>

<toggle>
What does an SVM maximise?

The width of the margin between the classes, minus a penalty for points on the wrong side.
</toggle>

<toggle>
Explain the kernel trick.

A kernel calculates the similarity of two points in a space with more dimensions, without ever calculating the coordinates there. So a linear separation there becomes a curved one here.
</toggle>

<toggle>
What do C and gamma do?

C is the price of violations. Gamma is the reach of a single point in the RBF kernel. Large values of either lead to overfitting.
</toggle>

<toggle>
Why do SVMs scale badly?

The kernel compares all pairs of points. Time and memory grow at least with the square of the number of rows.
</toggle>

---

## Interview cheatsheet

- Widest road. Edge points count.
- C: strict or generous. Gamma: near or far.
- Kernel = similarity in a larger space.
- Scale!
- SVR: as many as possible inside.

## Where this leads

- [Loss Functions and Cost Functions](/wiki/computer-science/loss-functions-and-cost-functions): the hinge loss behind it
- [Cross-Validation](/wiki/computer-science/cross-validation): finding C and gamma
- [Embeddings & Vector Search](/wiki/system-design/embeddings-vector-search): similarity as a basic idea

Sources: [scikit-learn on SVM](https://scikit-learn.org/stable/modules/svm.html). The programs were run in Python on made-up data.
