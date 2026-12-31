---
title: "Overfitting, Underfitting, Bias and Variance"
slug: "overfitting-underfitting-bias-and-variance"
section: "Machine Learning & AI"
group: "Judging & Tuning Models"
order: 7020
icon: "👗"
cover: "https://images.unsplash.com/photo-1690946975156-ea10eb4aa051"
coverPosition: "50%"
---

<callout icon="👕" color="orange_bg">
<b>A model that is too simple misses the pattern. One that is too flexible learns the accidents along with it. The good one lies in between.</b>

- <b>Underfitting:</b> poor on known data and poor on new data
- <b>Overfitting:</b> excellent on known data, poor on new data
- <b>Bias</b> is a systematic error, <b>variance</b> is nervousness. Lowering one usually raises the other
</callout>


<table-of-contents />

---

## In plain words

Three pupils are preparing for a maths exam.

- The first knows only: "The answer is usually about 10." He is wrong in practice and in the exam. <b>Underfitting.</b>
- The second learns all the old papers by heart, including the printing errors. In practice he gets full marks. In the exam the numbers are different, and he is lost. <b>Overfitting.</b>
- The third has understood the method. She makes little slips, but in the exam as rarely as at home.

Where the comparison stops: you can see from talking to a pupil whether he has understood. With a model you only find out by giving it exercises that it has never seen.

---

## How to recognise it

| | Error in training | Error on new data | Diagnosis |
| --- | --- | --- | --- |
| A | High | High, about the same | Underfitting |
| B | Very low | High, large <b>gap</b> | Overfitting |
| C | Low | Only slightly higher | Good |
| D | High | Lower than in training | Suspicious. Look for a mistake |

![Too stiff, right, too nervous](cs-fit-three.svg)

### Worked example

Thirty points along a wave. We fit curves with more and more bends:

```py
import numpy as np
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import PolynomialFeatures, StandardScaler
from sklearn.linear_model import LinearRegression
rng = np.random.default_rng(1); f = lambda x: np.sin(1.5 * x); x = np.sort(rng.uniform(0, 5, 30)); y = f(x) + rng.normal(0, .25, 30); xn = rng.uniform(.2, 4.8, 2000); yn = f(xn) + rng.normal(0, .25, 2000)
model = lambda d: make_pipeline(StandardScaler(), PolynomialFeatures(d), LinearRegression()); err = lambda m, a, b: np.sqrt(np.mean((m.predict(a[:, None]) - b) ** 2))
print("bends   known points   new points")
for d in (1, 2, 5, 8, 14, 20): m = model(d).fit(x[:, None], y); print(f"{d:>5} {err(m, x, y):>13.2f} {err(m, xn, yn):>12.2f}  {'#' * min(50, int(err(m, xn, yn) * 25))}")
```

Output:

```text
bends   known points   new points
    1          0.69         0.70  #################
    2          0.50         0.53  #############
    5          0.21         0.27  ######
    8          0.20         0.28  #######
   14          0.14         6.25  ##################################################
   20          0.12         9.66  ##################################################
```

The error on the known points only ever falls. The one on new points falls, reaches a bottom, and rises again. That bottom is what you are looking for. The scatter in the data (0.25 here) cannot be beaten by anybody.

---

## Bias and variance

Imagine that you could collect the data a hundred times over and train a model each time.

- <b>Bias:</b> the average of the hundred models lies beside the truth. All of them are wrong in the <b>same</b> way.
- <b>Variance:</b> the hundred models <b>differ</b> greatly from each other. Each has learned its own accidents.

![Four marksmen](cs-bias-targets.svg)

<b>Expected error = bias² + variance + unavoidable noise</b>

We can really do this with a computer:

```py
import numpy as np
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import PolynomialFeatures, StandardScaler
from sklearn.linear_model import LinearRegression
rng = np.random.default_rng(0); f = lambda x: np.sin(1.5 * x); grid = np.linspace(.5, 4.5, 60)
print("bends   bias²   variance   sum + noise")
for d in (1, 3, 5, 8, 12):
    P = []
    for _ in range(300): x = rng.uniform(0, 5, 30); P.append(make_pipeline(StandardScaler(), PolynomialFeatures(d), LinearRegression()).fit(x[:, None], f(x) + rng.normal(0, .25, 30)).predict(grid[:, None]))
    P = np.array(P); b, v = np.mean((P.mean(0) - f(grid)) ** 2), np.mean(P.var(0)); print(f"{d:>5} {b:>7.3f} {v:>10.3f} {b + v + .0625:>13.3f}")
```

Output:

```text
bends   bias²   variance   sum + noise
    1   0.355      0.032         0.450
    3   0.034      0.014         0.111
    5   0.000      0.013         0.076
    8   0.000      0.054         0.116
   12   0.184     66.724        66.970
```

The bias falls, the variance rises. The sum has a lowest point, here at about five bends. (In the last row a few of the 300 models go so wild that even their average is off.)

---

## What to do about it?

| Underfitting (bias) | Overfitting (variance) |
| --- | --- |
| A more flexible model | <b>More data</b> |
| Better or more columns | Fewer columns: [Feature Selection](/wiki/computer-science/feature-selection) |
| Less regularisation | More regularisation: [Regularisation: L1, L2 and Elastic Net](/wiki/computer-science/regularisation-l1-l2-and-elastic-net) |
| Train for longer | Stop earlier |
| | Average many models: [Ensemble Learning: Bagging, Boosting and Stacking](/wiki/computer-science/ensemble-learning-bagging-boosting-and-stacking) |
| | For networks: dropout, data augmentation |

More data does <b>not</b> help against underfitting. A straight line stays straight, even with a million points.

### The learning curve tells you which it is

```py
import numpy as np
from sklearn.tree import DecisionTreeRegressor
from sklearn.linear_model import LinearRegression
rng = np.random.default_rng(0); f = lambda x: np.sin(1.5 * x); xn = rng.uniform(0, 5, 5000); yn = f(xn) + rng.normal(0, .25, 5000); e = lambda m, a, b: np.sqrt(np.mean((m.predict(a[:, None]) - b) ** 2))
print("rows      straight line: known / new      deep tree: known / new")
for n in (20, 100, 1000, 20000): x = rng.uniform(0, 5, n); y = f(x) + rng.normal(0, .25, n); a, t = LinearRegression().fit(x[:, None], y), DecisionTreeRegressor(min_samples_leaf=max(1, 5 if n > 20 else 1), random_state=0).fit(x[:, None], y); print(f"{n:>6} {e(a, x, y):>15.2f} / {e(a, xn, yn):.2f} {e(t, x, y):>25.2f} / {e(t, xn, yn):.2f}")
```

Output:

```text
rows      straight line: known / new      deep tree: known / new
    20            0.58 / 0.69                      0.00 / 0.38
   100            0.63 / 0.68                      0.21 / 0.31
  1000            0.68 / 0.68                      0.21 / 0.29
 20000            0.68 / 0.68                      0.21 / 0.29
```

- Both curves close together and <b>high</b>: underfitting. More data is wasted money.
- A large <b>gap</b> that is still closing: overfitting. More data helps.

---

## The word behind it: empirical risk

We would like to minimise the error on <b>all</b> cases in the world. We do not have them. So we minimise the error on the ones we do have. This is called <b>empirical risk minimisation</b>. Overfitting is the price of this replacement: the sample is not the world.

---

## An honest footnote: very large models

According to this picture, networks with billions of numbers ought to overfit hopelessly. They often do not. Researchers have observed that the error on new data can fall <b>again</b> if you go on enlarging the model far beyond the point at which it knows everything by heart (<b>double descent</b>). The simple U-shaped curve is right for classic models and small data. It is not the whole truth.

---

## You can overfit the test set too

Whoever tries 200 variants and takes the one that was best on the test set has learned the test set by heart, only by hand. Hence three parts: training, validation for choosing, test <b>once</b> at the end. See [Cross-Validation](/wiki/computer-science/cross-validation).

---

## Common mistakes

- <b>Only looking at the training error.</b>
- <b>More data against a model that is too simple.</b>
- <b>Aiming for a gap of zero.</b> A small gap is normal.
- <b>Confusing bias here with prejudice.</b> The same word, two meanings. The other one is dealt with in [AI Safety Basics](/wiki/computer-science/ai-safety-basics).

---

## Deep dive (interview Q&A)

<toggle>
How do you recognise overfitting?

By a large gap between a low training error and a clearly higher error on validation data.
</toggle>

<toggle>
Explain the bias-variance trade-off.

Simple models have high bias and low variance, flexible ones the other way round. The total error is lowest somewhere in between.
</toggle>

<toggle>
Does more data help against underfitting?

No. The model is too simple to represent the pattern. You need a more flexible one or better features.
</toggle>

<toggle>
How does a random forest reduce variance?

It averages many unstable, differing trees, so that their accidental errors cancel out.
</toggle>

<toggle>
What is irreducible error?

The noise in the data themselves. No model can get below it.
</toggle>

---

## Interview cheatsheet

- Both poor: too simple. Gap: too flexible.
- Error = bias² + variance + noise.
- Variance: more data, regularisation, averaging.
- Bias: more flexible model, better columns.
- Learning curve before you buy data.

## Where this leads

- [Regularisation: L1, L2 and Elastic Net](/wiki/computer-science/regularisation-l1-l2-and-elastic-net): putting on the brakes
- [Cross-Validation](/wiki/computer-science/cross-validation): measuring the gap reliably
- [Backfills in Practice](/wiki/system-design/backfills-in-practice): how more historical data gets into a system

Sources: [scikit-learn on learning curves](https://scikit-learn.org/stable/modules/learning_curve.html). The programs were run in Python on made-up data.
