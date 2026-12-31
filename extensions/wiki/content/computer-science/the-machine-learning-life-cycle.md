---
title: "The Machine Learning Life Cycle"
slug: "the-machine-learning-life-cycle"
section: "Machine Learning & AI"
group: "ML Foundations"
order: 7006
icon: "♻️"
cover: "https://images.unsplash.com/photo-1780763581192-29bc48532301"
coverPosition: "50%"
---

<callout icon="🔄" color="purple_bg">
<b>Training a model takes an afternoon. The rest of the project is everything before and after it.</b>

- First the question: <b>which decision</b> is to get better, and how do we notice?
- Most of the work is in the <b>data</b>
- A model is not finished when it is live. The world moves on, and it gets worse
</callout>


<table-of-contents />

---

## In plain words

You want to open a restaurant. Cooking is only one part of it. First you ask what people in the area like to eat. Then you look for suppliers, wash and cut. Only then do you cook. You let friends taste it, open, and from then on check every day whether the plates come back empty. And in winter you change the menu.

- Asking what is wanted: <b>defining the problem</b>
- Shopping, washing, cutting: <b>data</b>
- Cooking: <b>training</b>
- Tasting: <b>evaluation</b>
- Opening: <b>deployment</b>
- Looking at the plates: <b>monitoring</b>

Where the comparison stops: a cook tastes at once that the soup is oversalted. A model gives wrong answers in perfect calm.

---

## The steps as a circle

![Seven steps, and always back again](cs-ml-cycle.svg)

It is not a line. From nearly every step you go back to an earlier one, most often to the data.

---

## 1. Understand the problem

Before you touch any data, answer in writing:

- Which <b>decision</b> will be made differently because of the prediction?
- What does a <b>mistake</b> cost, in each direction?
- What happens <b>today</b>? That is the bar to be beaten.
- Would a simple rule be enough?
- Will the data also be there <b>at the moment of the prediction</b>?

Example: "Predict which customers will leave" is not a goal. "Every Monday the team calls the 100 customers most likely to leave, and we measure whether more of them stay than without calls" is one.

## 2. Collect data

Databases, files, interfaces, sensors, surveys: [Types of Data You Can Mine](/wiki/computer-science/types-of-data-you-can-mine). Check: is it allowed? Does it represent the people it will be used on? How was it recorded, and since when?

## 3. Look and prepare

- <b>Look</b> first (exploratory analysis): distributions, gaps, strange values, connections. [Statistics: Averages, Percentiles and Spread](/wiki/computer-science/statistics-averages-percentiles-and-spread)
- <b>Clean:</b> [Feature Engineering: Cleaning the Data](/wiki/computer-science/feature-engineering-cleaning-the-data)
- <b>Reshape:</b> [Feature Engineering: Scaling and Transforming](/wiki/computer-science/feature-engineering-scaling-and-transforming)
- <b>Choose:</b> [Feature Selection](/wiki/computer-science/feature-selection)

Take it for granted that more than half of the time goes into steps 2 and 3.

## 4. Split

Put a test set aside <b>before</b> you calculate anything. For data over time: train on the past and test on the later period. If the same customer occurs several times, he must be entirely on one side.

## 5. Train

Begin with the simplest thing possible. Predict the average. Then a linear model. Then trees. Each step has to justify its effort.

```py
import numpy as np
from sklearn.dummy import DummyRegressor
from sklearn.linear_model import LinearRegression
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error
rng = np.random.default_rng(0); n = 5000; area, age, dist = rng.uniform(30, 180, n), rng.uniform(0, 80, n), rng.uniform(0, 25, n)
price = 3 * area * (1 - .3 * np.exp(-((age - 40) / 20) ** 2)) * np.exp(-dist / 30) + 20 + rng.normal(0, 15, n)      # in thousands. Nobody knows this formula in real life
X = np.column_stack([area, age, dist]); a, b, c, d = train_test_split(X, price, test_size=.2, random_state=0)
for name, m in (("always the average", DummyRegressor()), ("straight line", LinearRegression()), ("boosted trees", HistGradientBoostingRegressor(random_state=0))): print(f"{name:<20} wrong by {mean_absolute_error(d, m.fit(a, c).predict(b)):5.1f} thousand on average")
```

Output:

```text
always the average   wrong by  78.0 thousand on average
straight line        wrong by  27.4 thousand on average
boosted trees        wrong by  13.0 thousand on average
```

Without the first line the second would look like an achievement in itself. Now you know what it is worth.

## 6. Evaluate

- With the right measure: [Metrics for Classification](/wiki/computer-science/metrics-for-classification), [Metrics for Regression](/wiki/computer-science/metrics-for-regression)
- Broken down by groups: new customers, regions, languages
- Compared with <b>today's</b> method
- Look at the 50 worst mistakes one by one. This often tells you more than any number

## 7. Put into operation and watch

Three ways: calculate for everyone at night (<b>batch</b>), answer on request (<b>online</b>), or directly on the device. First let it run silently alongside, then for a few users: [Releases: Canary, Blue-Green, Rollback & Live Migrations](/wiki/system-design/releases-canary-blue-green-rollback-live-migrations).

Then watch:

- <b>Technology:</b> does it answer, how fast?
- <b>Input:</b> do the data still look as they did in training?
- <b>Result:</b> are the predictions right, once the truth is known?

---

## Why models go off

<b>Data drift:</b> the inputs change. Suddenly many young customers arrive. <b>Concept drift:</b> the connection itself changes. What was suspicious last year is normal today.

```py
import numpy as np
from sklearn.linear_model import LogisticRegression
rng = np.random.default_rng(3)
def month(m, n=3000): X = rng.normal([m * .15, 0], 1, (n, 2)); edge = X[:, 0] + X[:, 1] * (1 - m * .16) > .3; return X, (edge ^ (rng.random(n) < .05)).astype(int)
def psi(old, new): cuts = np.quantile(old, np.linspace(0, 1, 11)[1:-1]); p, q = (np.bincount(np.digitize(v, cuts), minlength=10) / len(v) + 1e-4 for v in (old, new)); return ((q - p) * np.log(q / p)).sum()
X0, y0 = month(0); model = LogisticRegression().fit(X0, y0)
for m in (0, 3, 6, 9, 12): X, y = month(m); fresh = LogisticRegression().fit(*month(m)); print(f"month {m:>2}: old model {model.score(X, y):.0%} right, freshly trained {fresh.score(X, y):.0%} | input shifted (PSI) {psi(X0[:, 0], X[:, 0]):.2f}")
```

Output:

```text
month  0: old model 95% right, freshly trained 95% | input shifted (PSI) 0.01
month  3: old model 85% right, freshly trained 95% | input shifted (PSI) 0.19
month  6: old model 75% right, freshly trained 94% | input shifted (PSI) 0.71
month  9: old model 71% right, freshly trained 94% | input shifted (PSI) 1.60
month 12: old model 73% right, freshly trained 94% | input shifted (PSI) 2.69
```

PSI is a common measure for a shifted input. As a rule of thumb: up to 0.1 is calm, above 0.25 you should look. It warns you even <b>before</b> you know the true results.

So plan from the start: who trains again, how often, and how do you go back if the new version is worse?

---

## Data leakage: too good to be true

The most expensive mistake in this field. The training data contains something that would not be known at the time of the prediction.

- Predicting who will be admitted to hospital, with the column "ward".
- Filling gaps with the average of <b>all</b> data, including the test set.
- Predicting the past with the help of the future.

If your first model is 99% right, do not celebrate. Look for the leak.

---

## Keep a record

For every trained model: which data (state), which code, which settings, which result. Otherwise in half a year nobody can say why it decided like that. The tools for this (experiment tracking, model store, feature store, automatic pipelines) go under the name of <b>MLOps</b>. The pipelines themselves are explained in [Workflow Orchestration with Airflow](/wiki/system-design/workflow-orchestration-with-airflow).

---

## Common mistakes

- <b>Starting without a baseline.</b>
- <b>A model that nobody uses</b>, because the team was never asked.
- <b>Cleaning differently in training and in operation.</b> Use the same code for both.
- <b>No owner after going live.</b>
- <b>Improving from 91.2 to 91.4%</b> while the data has a gap of a month.

---

## Deep dive (interview Q&A)

<toggle>
What are the steps of an ML project?

Define the problem, collect data, explore and prepare it, split, train, evaluate, deploy, monitor and train again.
</toggle>

<toggle>
What is a baseline, and why do you need one?

The simplest reasonable method, for example always the average or today's rule. It shows whether a model brings anything at all.
</toggle>

<toggle>
What is data leakage?

Information in training that is missing at prediction time or that comes from the test set. The result looks excellent and collapses in operation.
</toggle>

<toggle>
What is the difference between data drift and concept drift?

With data drift the distribution of the inputs changes, with concept drift the relationship between input and result.
</toggle>

<toggle>
How do you notice that a model has become worse if the truth arrives late?

By watching the distribution of inputs and predictions, and by samples checked by hand.
</toggle>

---

## Interview cheatsheet

- Decision → data → model → decision.
- Baseline first.
- Split before calculating, by time if there is time.
- Too good = leak.
- Drift: plan for new training from the start.

## Where this leads

- [Data Quality & Data Contracts](/wiki/system-design/data-quality-data-contracts): checks at the entrance of a pipeline
- [Observability](/wiki/system-design/observability): watching systems in general
- [Feature Engineering: Cleaning the Data](/wiki/computer-science/feature-engineering-cleaning-the-data): the next step in practice

Sources: [scikit-learn on common pitfalls](https://scikit-learn.org/stable/common_pitfalls.html). The programs were run in Python with scikit-learn on made-up data.
