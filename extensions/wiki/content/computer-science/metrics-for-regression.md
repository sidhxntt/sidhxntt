---
title: "Metrics for Regression"
slug: "metrics-for-regression"
section: "Machine Learning & AI"
group: "Judging & Tuning Models"
order: 7018
icon: "🎯"
cover: "https://images.unsplash.com/photo-1772812474654-a94307e5df20"
coverPosition: "50%"
---

<callout icon="📏" color="blue_bg">
<b>How far off is a prediction? There are several honest answers, and each hides something different.</b>

- <b>MAE:</b> the average miss. Easy to explain
- <b>RMSE:</b> large misses count more. Same unit as the target
- <b>R²:</b> how much better than "always the average"? 1 is perfect, 0 is no better, and below 0 is <b>worse</b>
</callout>


<table-of-contents />

---

## In plain words

A weather presenter forecasts the temperature for a month. You want to know how good she is.

- "On average she was 1.8 degrees off." That is the <b>MAE</b>. Everybody understands it.
- "On three days she was completely wrong." The MAE hides this. The <b>RMSE</b> goes up noticeably.
- "Is that any good? In this town it is always between 24 and 26 degrees anyway." Then 1.8 is poor. Somebody who always says 25 would do better. That is what <b>R²</b> asks.

Where the comparison stops: with the weather you see next day who was right. With house prices or life expectancy you wait for years.

---

## The four most important ones

![What each measure looks at](cs-metric-squares.svg)

| Name | Formula in words | Unit | Good is |
| --- | --- | --- | --- |
| <b>MAE</b> | Average of the absolute misses | Like the target | Small |
| <b>MSE</b> | Average of the squared misses | Squared (euros²) | Small |
| <b>RMSE</b> | Square root of the MSE | Like the target | Small |
| <b>R²</b> | 1 − (sum of squared misses ÷ sum of squared distances from the mean) | None | Near 1 |

```py
import numpy as np
def show(name, y, p): e = y - p; r2 = 1 - (e ** 2).sum() / ((y - y.mean()) ** 2).sum(); print(f"{name:<30} MAE {np.abs(e).mean():5.1f}   RMSE {np.sqrt((e ** 2).mean()):5.1f}   R² {r2:6.2f}")
y = np.array([200, 250, 300, 220, 410, 350, 280, 330.0])                                  # house prices in thousands
show("always 20 off", y, y + np.array([20, -20, 20, -20, 20, -20, 20, -20])); show("seven perfect, one 160 off", y, y + np.array([0, 0, 0, 0, -160, 0, 0, 0])); show("always the average", y, np.full(8, y.mean())); show("nonsense", y, y[::-1].copy())
```

Output:

```text
always 20 off                  MAE  20.0   RMSE  20.0   R²   0.91
seven perfect, one 160 off     MAE  20.0   RMSE  56.6   R²   0.25
always the average             MAE  55.0   RMSE  65.5   R²   0.00
nonsense                       MAE 100.0   RMSE 118.7   R²  -2.28
```

Compare the first two lines. The same MAE, quite different forecasts. The RMSE sees the difference: it is never smaller than the MAE, and the further apart they are, the more unequal the misses.

---

## R² understood properly

<b>TSS</b> (total): how much do the values vary around their mean? <b>RSS</b> (residual): how much is still unexplained with the model? <b>R² = 1 − RSS ÷ TSS</b>.

0.8 means: 80% of the variation is gone.

Three misunderstandings:

1. <b>"R² lies between 0 and 1."</b> Only on the data used for training a line with an intercept. On <b>new</b> data it can be negative. That means: worse than always saying the average. See "nonsense" above.
2. <b>"0.9 is good, 0.3 is bad."</b> It depends. In physics 0.9 is poor. When predicting human behaviour, 0.3 may be a lot.
3. <b>"High R² = right model."</b> A curve can have 0.95 and still be systematically wrong: [Regression: Predicting a Number](/wiki/computer-science/regression-predicting-a-number).

### Adjusted R²

Add any column at all, and the R² on the <b>training</b> data never falls. It stays the same or rises, even if the column contains random numbers. The <b>adjusted</b> R² charges a fee for each column:

<b>adjusted R² = 1 − (1 − R²) × (n − 1) ÷ (n − k − 1)</b>, with n rows and k columns

```py
import numpy as np
from sklearn.linear_model import LinearRegression
rng = np.random.default_rng(0); n = 60; x = rng.normal(0, 1, (n, 1)); y = 2 * x[:, 0] + rng.normal(0, 2, n); xn = rng.normal(0, 1, (5000, 1)); yn = 2 * xn[:, 0] + rng.normal(0, 2, 5000); junk, junk_n = rng.normal(0, 1, (n, 40)), rng.normal(0, 1, (5000, 40))
print("useless columns   R²     adjusted   on new data")
for k in (0, 5, 20, 40): X, N = np.hstack([x, junk[:, :k]]), np.hstack([xn, junk_n[:, :k]]); m = LinearRegression().fit(X, y); r = m.score(X, y); print(f"{k:>15}   {r:.2f} {1 - (1 - r) * (n - 1) / (n - X.shape[1] - 1):>10.2f} {m.score(N, yn):>12.2f}")
```

Output:

```text
useless columns   R²     adjusted   on new data
              0   0.38       0.37         0.49
              5   0.45       0.39         0.41
             20   0.53       0.26         0.31
             40   0.73       0.12        -0.64
```

The last column is the truth. The adjusted value comes closer to it than the plain one, but does not replace a test on new data.

---

## In percentages: MAPE and relatives

"On average 8% off" is easy to understand. <b>MAPE</b> = average of miss ÷ true value. Its pitfalls:

```py
import numpy as np
mape = lambda y, p: np.mean(np.abs(y - p) / y)
print(f"true 100, said 150: {mape(np.array([100.]), np.array([150.])):.0%} | true 150, said 100: {mape(np.array([150.]), np.array([100.])):.0%} | true 1, said 4: {mape(np.array([1.]), np.array([4.])):.0%}")
sales = np.array([2, 5, 1, 40, 8, 3, 60.0]); wape = lambda y, p: np.abs(y - p).sum() / y.sum(); low, fair = np.full(7, 3.0), np.array([3, 4, 2, 36, 9, 4, 55.0])
print(f"always says 3: MAPE {mape(sales, low):.0%}, WAPE {wape(sales, low):.0%} | sensible forecast: MAPE {mape(sales, fair):.0%}, WAPE {wape(sales, fair):.0%}")
```

Output:

```text
true 100, said 150: 50% | true 150, said 100: 33% | true 1, said 4: 300%
always says 3: MAPE 77%, WAPE 87% | sensible forecast: MAPE 33%, WAPE 12%
```

- With true values near 0 it explodes, at 0 it is undefined.
- Saying too little is punished with at most 100%, saying too much without limit. So models learn to forecast too <b>low</b>.
- A remedy is <b>WAPE</b>: sum of all misses ÷ sum of all true values.

---

## The direction of the miss

MAE and RMSE do not tell you whether you are always too high. So look at the <b>average miss with its sign</b> (bias). If it is clearly different from 0, the model errs systematically. That is often easy to repair.

And look at percentiles: "in 90% of cases less than 12 minutes off" is a better promise than any average ([Statistics: Averages, Percentiles and Spread](/wiki/computer-science/statistics-averages-percentiles-and-spread)).

---

## Which one when?

| Situation | Measure |
| --- | --- |
| Explaining to non-specialists | MAE, "in 90% of cases less than..." |
| Large misses are really bad | RMSE |
| A few crazy outliers in the data | MAE, median of the misses |
| Comparing models on the same data | RMSE or MAE, R² says the same |
| Comparing across different targets | R², WAPE |
| Choosing the number of columns | Cross-validation, adjusted R² as a quick guide |

And always put a <b>simple alternative</b> beside it: the average, last week's value, today's method.

---

## Common mistakes

- <b>Comparing RMSE for prices in euros and in thousands.</b>
- <b>Reporting R² from the training data.</b>
- <b>Comparing R² between different data sets.</b> With more varied data it rises by itself.
- <b>Forgetting to convert back</b> if you predicted the logarithm.
- <b>One number for everything.</b> Good on average can mean poor for expensive houses.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between MAE and RMSE?

MAE weights all misses equally, RMSE weights large ones more by squaring. RMSE is always at least as large as MAE.
</toggle>

<toggle>
Can R² be negative?

Yes, on new data or without an intercept. Then the model is worse than predicting the mean.
</toggle>

<toggle>
What is the adjusted R² for?

It takes the number of columns into account and only rises if a new column brings more than chance would.
</toggle>

<toggle>
What are the weaknesses of MAPE?

It is undefined at zero, explodes for small values and favours forecasts that are too low.
</toggle>

<toggle>
Which measure do you report to a manager?

The one with the unit of the business and a percentile, together with a comparison with the present method.
</toggle>

---

## Interview cheatsheet

- MAE average, RMSE punishes large ones, same unit.
- R² = 1 − RSS/TSS. Below 0 is possible.
- More columns never lower the training R².
- Percentages are treacherous near zero.
- Always with a baseline.

## Where this leads

- [Loss Functions and Cost Functions](/wiki/computer-science/loss-functions-and-cost-functions): the same formulas as training goals
- [Cross-Validation](/wiki/computer-science/cross-validation): getting honest numbers
- [Latency](/wiki/system-design/latency): percentiles instead of averages in systems

Sources: [scikit-learn on metrics](https://scikit-learn.org/stable/modules/model_evaluation.html). The programs were run in Python.
