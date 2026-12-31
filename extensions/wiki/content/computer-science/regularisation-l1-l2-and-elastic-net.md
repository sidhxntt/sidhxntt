---
title: "Regularisation: L1, L2 and Elastic Net"
slug: "regularisation-l1-l2-and-elastic-net"
section: "Machine Learning & AI"
group: "Judging & Tuning Models"
order: 7021
icon: "🪢"
cover: "https://images.unsplash.com/photo-1644365977946-080e62b25bc5"
coverPosition: "50%"
---

<callout icon="🪢" color="green_bg">
<b>Regularisation charges the model for large weights. So it uses only what is really worth it.</b>

- <b>L2 (Ridge):</b> all weights get smaller, none disappears
- <b>L1 (Lasso):</b> unimportant weights become exactly zero
- <b>Elastic Net:</b> both mixed, good when columns resemble each other
</callout>


<table-of-contents />

---

## In plain words

Two managers get a bonus for the best forecast. The first may hire as many consultants as she likes. In the end she has 50, among them an astrologer who by chance was right three times. The second has to <b>pay</b> for each consultant out of her own bonus. She keeps the four who really contribute something.

- The consultants are the columns, their influence the <b>weights</b>.
- The payment is the <b>penalty</b>. How expensive it is, you decide with a number, <b>λ</b> (lambda, in scikit-learn <code>alpha</code>).

The two kinds of payment:

- <b>L2:</b> the fee rises with the <b>square</b> of the influence. Little influence costs next to nothing. So everybody is allowed to say something, but quietly.
- <b>L1:</b> each unit of influence costs the same, even the first. If you bring little, you are not worth it and go.

Where the comparison stops: consultants would complain. Columns say nothing if you drop the wrong one.

---

## The formula

<b>What is minimised = error + λ × penalty</b>

| | Penalty | Effect |
| --- | --- | --- |
| L1, Lasso | Σ \|weight\| | Some become exactly 0 |
| L2, Ridge | Σ weight² | All become smaller |
| Elastic Net | a · L1 + (1 − a) · L2 | Both |

λ = 0: no brake at all. λ huge: all weights 0, the model always says the average.

![Why L1 hits corners](cs-l1-l2-shapes.svg)

Why does L1 lead to exact zeros? Imagine that the weights may only move inside a fence. With L2 the fence is a <b>circle</b>, with L1 a <b>diamond</b>. You look for the best point on the fence. On a diamond that is very often a <b>corner</b>, and at a corner one weight is zero.

---

## Seeing it at work

Thirty columns, of which only three matter, and just sixty rows:

```py
import numpy as np
from sklearn.linear_model import LinearRegression, Ridge, Lasso, ElasticNet
rng = np.random.default_rng(0); n, k = 60, 30; w = np.zeros(k); w[:3] = [4, -3, 2]; X, N = rng.normal(0, 1, (n, k)), rng.normal(0, 1, (5000, k)); y, yn = X @ w + rng.normal(0, 2, n), N @ w + rng.normal(0, 2, 5000)
print("true weights:                 4.0 -3.0  2.0  then 27 times 0")
for name, m in (("no brake", LinearRegression()), ("Ridge (L2)", Ridge(10)), ("Lasso (L1)", Lasso(.3)), ("Elastic Net", ElasticNet(.3, l1_ratio=.7))): m.fit(X, y); c = m.coef_; print(f"{name:<12} first three {c[0]:5.1f} {c[1]:4.1f} {c[2]:4.1f} | exactly zero {np.sum(c == 0):>2} | largest useless {np.abs(c[3:]).max():.2f} | error on new data {np.sqrt(np.mean((m.predict(N) - yn) ** 2)):.2f}")
```

Output:

```text
true weights:                 4.0 -3.0  2.0  then 27 times 0
no brake     first three   3.7 -3.4  1.6 | exactly zero  0 | largest useless 1.07 | error on new data 3.04
Ridge (L2)   first three   3.0 -2.6  1.0 | exactly zero  0 | largest useless 0.98 | error on new data 3.08
Lasso (L1)   first three   3.6 -3.0  1.1 | exactly zero 20 | largest useless 0.61 | error on new data 2.31
Elastic Net  first three   3.3 -2.8  1.0 | exactly zero 16 | largest useless 0.72 | error on new data 2.52
```

Three observations. Lasso helps clearly with new data, because only three columns matter here and it throws out most of the others. Ridge does <b>not</b> help in this example: it has to keep all 27 useless columns and makes the three good ones smaller as well. And Lasso also makes the <b>right</b> weights a little too small: that is the price. If you want to read the weights, you can afterwards train again without a brake, using only the columns that remain.

### Turning λ

```py
import numpy as np
from sklearn.linear_model import Lasso, LassoCV
rng = np.random.default_rng(0); n, k = 60, 30; w = np.zeros(k); w[:3] = [4, -3, 2]; X, N = rng.normal(0, 1, (n, k)), rng.normal(0, 1, (5000, k)); y, yn = X @ w + rng.normal(0, 2, n), N @ w + rng.normal(0, 2, 5000); e = lambda m, a, b: np.sqrt(np.mean((m.predict(a) - b) ** 2))
print("lambda   columns left   known   new")
for a in (.001, .03, .1, .3, 1, 3, 6): m = Lasso(a, max_iter=100_000).fit(X, y); print(f"{a:>6} {np.sum(m.coef_ != 0):>14} {e(m, X, y):>7.2f} {e(m, N, yn):>5.2f}")
print(f"found by cross-validation: {LassoCV(cv=5, max_iter=100_000).fit(X, y).alpha_:.2f}")
```

Output:

```text
lambda   columns left   known   new
 0.001             29    1.26  3.03
  0.03             25    1.28  2.80
   0.1             20    1.43  2.48
   0.3             10    1.78  2.31
     1              3    2.65  2.82
     3              2    4.78  4.83
     6              0    5.79  5.76
found by cross-validation: 0.35
```

You do not guess λ, you look for it with [Cross-Validation](/wiki/computer-science/cross-validation), on a logarithmic scale: 0.001, 0.01, 0.1, ...

---

## Columns that resemble each other

```py
import numpy as np
from sklearn.linear_model import LinearRegression, Ridge, Lasso, ElasticNet
print("two nearly identical columns, together they should have weight 4")
for name, make in (("no brake", LinearRegression), ("Ridge", lambda: Ridge(5)), ("Lasso", lambda: Lasso(.1, max_iter=100_000)), ("Elastic Net", lambda: ElasticNet(.1, l1_ratio=.5))):
    out = []
    for s in range(4): rng = np.random.default_rng(s); a = rng.normal(0, 1, 100); X = np.column_stack([a, a + rng.normal(0, .02, 100)]); c = make().fit(X, 4 * a + rng.normal(0, 1, 100)).coef_; out.append(f"{c[0]:5.1f} {c[1]:5.1f}")
    print(f"{name:<12}", "  |  ".join(out))
```

Output:

```text
two nearly identical columns, together they should have weight 4
no brake       2.1   1.8  |    4.7  -0.7  |    8.2  -4.0  |   -4.1   8.2
Ridge          1.9   1.9  |    1.9   1.9  |    2.0   2.0  |    2.0   2.0
Lasso          2.3   1.5  |    3.8   0.0  |    4.0   0.0  |    0.0   4.0
Elastic Net    1.9   1.9  |    1.9   1.9  |    2.0   2.0  |    2.0   2.0
```

(Four samples side by side, two weights each.)

- <b>Without</b> a brake the weights go wild and cancel each other out.
- <b>Lasso</b> picks one of them, more or less at random, and drops the other.
- <b>Ridge</b> and <b>Elastic Net</b> share it out fairly.

---

## Which one when?

| Situation | Choice |
| --- | --- |
| Most columns contribute a little | Ridge |
| You suspect that only a few matter | Lasso |
| Groups of related columns, more columns than rows | Elastic Net |
| No idea | Elastic Net, search for both numbers |

<b>Always scale first.</b> The penalty compares weights with each other. A column in millimetres would have a tiny weight and be let off, the same one in kilometres would be punished severely: [Feature Engineering: Scaling and Transforming](/wiki/computer-science/feature-engineering-scaling-and-transforming). The intercept is not penalised.

One widespread statement is not right: "L1 is less sensitive to outliers in the data." That applies to the absolute <b>error</b> as a loss function ([Loss Functions and Cost Functions](/wiki/computer-science/loss-functions-and-cost-functions)), not to a penalty on the weights.

---

## Regularisation elsewhere

The idea "make learning by heart more expensive" exists everywhere:

- <b>Weight decay</b> in networks: practically L2
- <b>Dropout:</b> during training random neurons are switched off, so that none relies on another
- <b>Early stopping:</b> stop when validation gets worse
- <b>Data augmentation:</b> turning and cropping pictures so that there are more of them
- <b>Trees:</b> maximum depth, minimum number per leaf, pruning
- <b>SVM and logistic regression:</b> the C there is the <b>reciprocal</b>. Small C = strong brake

### Another way of seeing it

L2 corresponds to the assumption "weights are probably near zero, bell-shaped". L1: "most are zero, a few are large". Regularisation is therefore prior knowledge in the sense of Bayes ([Probability and Bayes' Theorem](/wiki/computer-science/probability-and-bayes-theorem)).

---

## Common mistakes

- <b>Not scaling.</b>
- <b>Confusing C and λ.</b> They run in opposite directions.
- <b>"Lasso has shown that this column does not matter."</b> Perhaps it has only kept its twin.
- <b>Choosing λ on the training data.</b> Then 0 always wins.

---

## Deep dive (interview Q&A)

<toggle>
What is regularisation?

An addition to the objective that makes complexity expensive, usually large weights. It lowers variance at the price of a little bias.
</toggle>

<toggle>
What is the difference between L1 and L2?

L1 penalises the absolute values and sets some weights to exactly zero. L2 penalises the squares and makes all of them smaller.
</toggle>

<toggle>
Why does L1 produce zeros?

The penalty has a corner at zero: even the smallest weight has a fixed price. Geometrically the optimum often lies on a corner of the diamond.
</toggle>

<toggle>
When Elastic Net?

With correlated groups of columns or with more columns than rows. Lasso alone would pick one at random.
</toggle>

<toggle>
Why must one scale before?

Because the size of a weight depends on the unit of its column, and the penalty would otherwise be unfair.
</toggle>

---

## Interview cheatsheet

- Error + λ × penalty.
- L1: diamond, zeros, selects. L2: circle, shrinks, shares.
- Both: Elastic Net.
- Scale, find λ by cross-validation.
- C = 1 ÷ λ.

## Where this leads

- [Overfitting, Underfitting, Bias and Variance](/wiki/computer-science/overfitting-underfitting-bias-and-variance): why the brake helps
- [Feature Selection](/wiki/computer-science/feature-selection): Lasso as a selector
- [Neural Networks](/wiki/computer-science/neural-networks): dropout and weight decay

Sources: [scikit-learn on linear models](https://scikit-learn.org/stable/modules/linear_model.html). The programs were run in Python on made-up data.
