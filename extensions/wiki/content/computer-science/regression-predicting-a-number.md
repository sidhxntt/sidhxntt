---
title: "Regression: Predicting a Number"
slug: "regression-predicting-a-number"
section: "Machine Learning & AI"
group: "Supervised Learning"
order: 7010
icon: "📉"
cover: "https://images.unsplash.com/photo-1550275994-f0ada0c3db31"
coverPosition: "50%"
---

<callout icon="📈" color="blue_bg">
<b>Regression predicts a number. The simplest way: draw the straight line that lies closest to all the points.</b>

- "Closest" means: the <b>squared</b> distances added together are as small as possible
- Several inputs: each gets a weight. A curve: give the line x² as well
- A weight tells you "all else being equal", not "because of"
</callout>


<table-of-contents />

---

## In plain words

You take taxis and note the distance and the price: 2 km for 7, 5 km for 13, 10 km for 23. After a few trips you know: "3 to get in, and then 2 per kilometre." You have just done a linear regression in your head.

- The 3 is the <b>intercept</b>: what is due even at 0 km.
- The 2 is the <b>slope</b>: what each further kilometre costs.

Where the comparison stops: taxi prices follow a real formula. For house prices there is none. The line is then only the best summary, and every single house lies a little beside it.

---

## 1. One input: simple linear regression

<b>y = b₀ + b₁ · x</b>

The distance between a point and the line, measured <b>vertically</b>, is called the <b>residual</b>: real minus predicted.

![The residuals are the vertical distances](cs-regression-line.svg)

Which line is the best? The one for which the <b>sum of the squared residuals</b> is smallest. The method is called <b>least squares</b> (OLS, ordinary least squares).

Why squared?

- Too high and too low must not cancel each other out.
- Large misses should count more than small ones: twice as far costs four times as much.
- The best line can then be calculated directly, without trying.

```py
import numpy as np
km = np.array([2, 5, 10, 3, 8, 12, 6, 4]); price = np.array([7.5, 12.6, 23.4, 9.1, 18.7, 27.5, 14.6, 11.4])
b1 = ((km - km.mean()) * (price - price.mean())).sum() / ((km - km.mean()) ** 2).sum(); b0 = price.mean() - b1 * km.mean()
print(f"price = {b0:.2f} + {b1:.2f} per km"); total = lambda a, b: ((price - (a + b * km)) ** 2).sum()
print(f"sum of squares: best line {total(b0, b1):.2f} | slightly steeper {total(b0, b1 + .1):.2f} | slightly higher {total(b0 + .5, b1):.2f}"); print(f"7 km would cost about {b0 + b1 * 7:.1f}")
```

Output:

```text
price = 3.02 + 2.01 per km
sum of squares: best line 1.15 | slightly steeper 5.13 | slightly higher 3.15
7 km would cost about 17.1
```

---

## 2. Several inputs: multiple regression

<b>y = b₀ + b₁·x₁ + b₂·x₂ + ...</b>

With two inputs the line becomes a sloping plane, with more it can no longer be drawn. The calculation stays the same.

A weight means: "If <b>only</b> this input rises by 1 and everything else stays the same, y changes by this much." That little clause is the reason why weights often look surprising:

```py
import numpy as np
from sklearn.linear_model import LinearRegression
rng = np.random.default_rng(0); n = 2000; area = rng.normal(100, 25, n); rooms = np.round(area / 25 + rng.normal(0, .6, n)); price = 3 * area - 8 * rooms + rng.normal(0, 15, n)
print(f"rooms alone:    {LinearRegression().fit(rooms[:, None], price).coef_[0]:6.1f} per room"); m = LinearRegression().fit(np.column_stack([area, rooms]), price); print(f"rooms and area: {m.coef_[1]:6.1f} per room, {m.coef_[0]:.1f} per square metre")
```

Output:

```text
rooms alone:      43.7 per room
rooms and area:   -8.6 per room, 3.0 per square metre
```

On its own a further room seems to add a great deal, because more rooms usually mean more area. With the <b>same</b> area an extra room merely makes the others smaller.

### Inputs that say almost the same thing

If area in square metres and area in square feet are both included, the model cannot decide which one deserves the credit. The weights become wild and change with every little bit of new data. This is called <b>multicollinearity</b>. The prediction remains good, but the weights are worthless. Remedy: remove one of them or use Ridge ([Regularisation: L1, L2 and Elastic Net](/wiki/computer-science/regularisation-l1-l2-and-elastic-net)).

It is a matter of <b>several</b> inputs. With a single one it cannot occur.

---

## 3. A curve: polynomial regression

The relationship is bent? Then add x² as another column. The method is still "linear", because it only adds up weighted columns. Only one of the columns is curved.

```py
import numpy as np
from sklearn.linear_model import LinearRegression
from sklearn.preprocessing import PolynomialFeatures, StandardScaler
from sklearn.pipeline import make_pipeline
rng = np.random.default_rng(4); x = np.sort(rng.uniform(0, 10, 20)); truth = lambda x: 10 + 4 * x - .4 * x ** 2; y = truth(x) + rng.normal(0, 1.2, 20); new = rng.uniform(0, 10, 500); ynew = truth(new) + rng.normal(0, 1.2, 500)
for d in (1, 2, 3, 9, 15):
    m = make_pipeline(StandardScaler(), PolynomialFeatures(d), LinearRegression()).fit(x[:, None], y); e = lambda a, b: np.sqrt(((m.predict(a[:, None]) - b) ** 2).mean()); print(f"degree {d:>2}: error on the known points {e(x, y):5.2f}, on new ones {e(new, ynew):10.2f}, forecast for x = 12: {m.predict([[12]])[0]:14.1f} (true {truth(12):.1f})")
```

Output:

```text
degree  1: error on the known points  2.98, on new ones       3.57, forecast for x = 12:           12.4 (true 0.4)
degree  2: error on the known points  1.14, on new ones       1.26, forecast for x = 12:            0.9 (true 0.4)
degree  3: error on the known points  1.14, on new ones       1.27, forecast for x = 12:            2.3 (true 0.4)
degree  9: error on the known points  0.85, on new ones      69.97, forecast for x = 12:        -1143.9 (true 0.4)
degree 15: error on the known points  0.67, on new ones    2511.98, forecast for x = 12:      1270146.9 (true 0.4)
```

A higher degree always fits the <b>known</b> points better. For new ones it is a catastrophe, and outside the known range complete nonsense: [Overfitting, Underfitting, Bias and Variance](/wiki/computer-science/overfitting-underfitting-bias-and-variance).

---

## What has to be true for this to work?

| Assumption | Means | How do you notice? |
| --- | --- | --- |
| Straight | The relationship is linear | Residuals show a pattern, for example a curve |
| Independent | One error says nothing about the next | Problem with data over time |
| Equal spread | Errors equally large everywhere (<b>homoscedastic</b>) | Residuals open up like a funnel |
| Normal errors | The <b>residuals</b> are roughly normally distributed | Histogram of the residuals |
| No twins | Inputs do not say the same | Weights jump |

For good <b>predictions</b> the first two matter most. The others you need above all if you want to state how <b>certain</b> the weights are.

Always draw the residuals. A picture shows in a second what no number reveals:

```py
import numpy as np
x = np.arange(1, 11); y = .5 * x ** 2; b1, b0 = np.polyfit(x, y, 1); r = y - (b0 + b1 * x); r2 = 1 - (r ** 2).sum() / ((y - y.mean()) ** 2).sum()
print(f"R² = {r2:.2f}, looks great. But the residuals:"); print(" ".join("+" if v > 0 else "-" for v in r), "  first too low, then too high, then too low again: it is a curve")
```

Output:

```text
R² = 0.95, looks great. But the residuals:
+ + - - - - - - + +   first too low, then too high, then too low again: it is a curve
```

---

## Outliers

Because misses are squared, a single wild point can drag the line along. Remedies: check whether it is an error, measure absolute instead of squared distances, or use a method that weakens large misses (<b>Huber</b>).

```py
import numpy as np
from sklearn.linear_model import LinearRegression, HuberRegressor
x = np.arange(20.0)[:, None]; y = 2 * x[:, 0] + 1; y[19] = 200
print(f"true slope 2.00 | least squares {LinearRegression().fit(x, y).coef_[0]:.2f} | Huber {HuberRegressor(max_iter=1000).fit(x, y).coef_[0]:.2f}")
```

Output:

```text
true slope 2.00 | least squares 4.30 | Huber 2.00
```

---

## Connection is not cause

"Each firefighter on site increases the damage by 5,000." A regression will happily tell you that. The reason, of course, is the size of the fire. If you want to know what happens if you <b>change</b> something, you need an experiment, or a very careful analysis.

---

## Other methods for numbers

Trees, forests and boosting also predict numbers, with corners and jumps ([Decision Trees](/wiki/computer-science/decision-trees), [Ensemble Learning: Bagging, Boosting and Stacking](/wiki/computer-science/ensemble-learning-bagging-boosting-and-stacking)). Neighbours average ([K-Nearest Neighbours](/wiki/computer-science/k-nearest-neighbours)). Ridge and Lasso keep the weights small ([Regularisation: L1, L2 and Elastic Net](/wiki/computer-science/regularisation-l1-l2-and-elastic-net)). But always begin with the line: it is quick, understandable, and surprisingly often hard to beat.

---

## Common mistakes

- <b>Predicting outside the known range.</b>
- <b>Reading the size of a weight as importance</b>, without scaling the inputs first.
- <b>Judging by R² alone.</b> See [Metrics for Regression](/wiki/computer-science/metrics-for-regression).
- <b>Requiring normally distributed inputs.</b> It is about the residuals.

---

## Deep dive (interview Q&A)

<toggle>
What does least squares minimise?

The sum of the squared vertical distances between the real and the predicted values.
</toggle>

<toggle>
How do you interpret a weight in multiple regression?

As the change of the target if this input rises by one unit and all others stay the same.
</toggle>

<toggle>
Why is polynomial regression still called linear?

Because the target is a weighted sum of the columns. The columns themselves may be curved.
</toggle>

<toggle>
What is multicollinearity, and what does it do?

Inputs are strongly correlated. Predictions suffer little, but the individual weights become unstable and cannot be interpreted.
</toggle>

<toggle>
What do you see in a residual plot?

Patterns such as curves show missing terms, a funnel shows unequal spread, single points show outliers.
</toggle>

---

## Interview cheatsheet

- y = b₀ + b₁x. Residual = real − predicted.
- Smallest sum of squares.
- "All else being equal."
- x² as a column makes a curve. High degree: dangerous.
- Draw the residuals.

## Where this leads

- [Loss Functions and Cost Functions](/wiki/computer-science/loss-functions-and-cost-functions): other ways of measuring misses
- [Metrics for Regression](/wiki/computer-science/metrics-for-regression): how good is it?
- [Resource Estimation](/wiki/system-design/resource-estimation): rough estimates in system design, often a straight line too

Sources: [scikit-learn on linear models](https://scikit-learn.org/stable/modules/linear_model.html). The programs were run in Python on made-up data.
