---
title: "Ensemble Learning: Bagging, Boosting and Stacking"
slug: "ensemble-learning-bagging-boosting-and-stacking"
section: "Machine Learning & AI"
group: "Supervised Learning"
order: 7017
icon: "🎻"
cover: "https://images.unsplash.com/photo-1603736087997-5daec6092347"
coverPosition: "50%"
---

<callout icon="👥" color="blue_bg">
<b>Many mediocre models together are often better than one good one, provided they make different mistakes.</b>

- <b>Bagging:</b> many at the same time, each on slightly different data, then a vote. Calms things down
- <b>Boosting:</b> one after another, each repairs the mistakes of the previous ones. Sharpens
- <b>Stacking:</b> different kinds of models, and one more that learns whom to believe
</callout>


<table-of-contents />

---

## In plain words

At a fair people guess the weight of an ox. Single guesses are far off, but the <b>average</b> of 800 is nearly exact (this really was observed by Francis Galton in 1906). The one guesses too high, the other too low, and that cancels out.

- <b>Bagging:</b> ask 800 people independently and take the average.
- <b>Boosting:</b> ask one person. Tell the second where the first was wrong. Tell the third what is still wrong.
- <b>Stacking:</b> ask a butcher, a vet and a farmer. And have somebody who knows from experience when to believe whom.

Where the comparison stops: if all 800 have copied from the same newspaper, the average is as wrong as the newspaper. It is the <b>differences</b> that help.

---

## Why it works, and when it does not

```py
import numpy as np
rng = np.random.default_rng(0); n = 20000
def vote(models, p, same):                                                    # same = share of cases in which all of them follow the same common hunch
    common = rng.random((n, 1)) < p; own = rng.random((n, models)) < p; follow = rng.random((n, 1)) < same; return (np.where(follow, common, own).mean(1) > .5).mean()
print("each model alone is right in 65% of cases"); print("models   independent   half shared   all the same")
for m in (1, 5, 25, 101): print(f"{m:>6} {vote(m, .65, 0):>13.0%} {vote(m, .65, .5):>13.0%} {vote(m, .65, 1):>14.0%}")
```

Output:

```text
each model alone is right in 65% of cases
models   independent   half shared   all the same
     1           65%           65%            65%
     5           76%           71%            65%
    25           94%           79%            65%
   101          100%           82%            65%
```

A hundred copies of the same model are worth just as much as one.

---

## The simple way: voting and averaging

- <b>Majority:</b> A, A, B → A.
- <b>Average:</b> 10, 12, 14 → 12.
- <b>Weighted:</b> better models count more: 10 × 0.2 + 12 × 0.5 + 14 × 0.3 = 12.2.
- If the models give probabilities, average <b>these</b> (soft voting). More information remains than with bare votes.

---

## Bagging and the random forest

<b>Bagging</b> (bootstrap aggregating): draw a sample <b>with replacement</b> from the data, train a model on it, repeat a few hundred times, vote.

![Side by side or one after another](cs-bagging-boosting.svg)

A <b>random forest</b> adds a second trick: at every question a tree may look at only a random selection of columns. Otherwise all trees would begin with the same strong column and be similar.

```py
import numpy as np
from sklearn.tree import DecisionTreeClassifier
from sklearn.ensemble import BaggingClassifier, RandomForestClassifier
from sklearn.model_selection import train_test_split
rng = np.random.default_rng(0); X = rng.normal(0, 1, (2000, 8)); y = X[:, 0] + X[:, 1] * X[:, 2] + .5 * X[:, 3] + rng.normal(0, .7, 2000) > 0; a, b, c, d = train_test_split(X, y, random_state=0)
for name, m in (("one tree", DecisionTreeClassifier(random_state=0)), ("300 trees, bagging", BaggingClassifier(n_estimators=300, random_state=0, n_jobs=-1)), ("300 trees, forest", RandomForestClassifier(300, oob_score=True, random_state=0, n_jobs=-1))): m.fit(a, c); print(f"{name:<20} known {m.score(a, c):.0%}, new {m.score(b, d):.1%}")
print(f"estimated without a test set (out-of-bag): {m.oob_score_:.1%} | share of rows a tree never sees: {(1 - 1 / 1500) ** 1500:.0%}")
```

Output:

```text
one tree             known 100%, new 67.2%
300 trees, bagging   known 100%, new 78.8%
300 trees, forest    known 100%, new 79.8%
estimated without a test set (out-of-bag): 80.1% | share of rows a tree never sees: 37%
```

A gift on the side: every tree has never seen about 37% of the rows. You can test it with those, the <b>out-of-bag</b> estimate.

The number of trees cannot be too large, only too slow. More of them do <b>not</b> lead to overfitting.

---

## Boosting

One small tree after another. Each concentrates on what is still wrong.

- <b>AdaBoost</b> (1995): rows that were wrong get more weight in the next round.
- <b>Gradient boosting:</b> the next tree predicts the <b>remaining error</b> of the sum so far.

```py
import numpy as np
from sklearn.tree import DecisionTreeRegressor
rng = np.random.default_rng(0); x = np.sort(rng.uniform(0, 6, 300))[:, None]; y = np.sin(x[:, 0]) * 3 + rng.normal(0, .3, 300); new = np.linspace(0, 6, 500)[:, None]; truth = np.sin(new[:, 0]) * 3
sofar, forecast, rate = np.zeros(300), np.zeros(500), .3
for i in range(1, 101):
    t = DecisionTreeRegressor(max_depth=2).fit(x, y - sofar); sofar += rate * t.predict(x); forecast += rate * t.predict(new)            # learn what is still missing
    if i in (1, 3, 10, 30, 100): print(f"after {i:>3} tiny trees: remaining error {np.abs(y - sofar).mean():.2f}, distance from the truth {np.abs(truth - forecast).mean():.2f}")
```

Output:

```text
after   1 tiny trees: remaining error 1.39, distance from the truth 1.44
after   3 tiny trees: remaining error 0.77, distance from the truth 0.79
after  10 tiny trees: remaining error 0.25, distance from the truth 0.20
after  30 tiny trees: remaining error 0.19, distance from the truth 0.10
after 100 tiny trees: remaining error 0.15, distance from the truth 0.12
```

That is gradient boosting in one line. The <b>learning rate</b> (here 0.3) means: only take a small part of each correction. Smaller steps, more trees, usually a better result.

Unlike with the forest, too many trees <b>do</b> harm here: at some point it repairs the noise. So one watches a validation set and stops when it stops getting better (<b>early stopping</b>).

```py
import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.model_selection import train_test_split
rng = np.random.default_rng(2); X = rng.normal(0, 1, (3000, 10)); y = (X[:, 0] + X[:, 1] * X[:, 2] + np.sin(2 * X[:, 3]) + rng.normal(0, .8, 3000) > 0); a, b, c, d = train_test_split(X, y, random_state=0)
for n in (10, 50, 200, 2000): m = HistGradientBoostingClassifier(max_iter=n, early_stopping=False, random_state=0).fit(a, c); print(f"boosting with {n:>4} trees: known {m.score(a, c):4.0%}, new {m.score(b, d):.1%}")
m = HistGradientBoostingClassifier(max_iter=2000, early_stopping=True, random_state=0).fit(a, c); print(f"stopped by itself after {m.n_iter_} trees: new {m.score(b, d):.1%} | forest for comparison {RandomForestClassifier(300, random_state=0).fit(a, c).score(b, d):.1%}")
```

Output:

```text
boosting with   10 trees: known  86%, new 74.7%
boosting with   50 trees: known  95%, new 77.7%
boosting with  200 trees: known 100%, new 78.5%
boosting with 2000 trees: known 100%, new 77.5%
stopped by itself after 72 trees: new 77.3% | forest for comparison 74.9%
```

Early stopping gave up a little too soon here, but it needed only a fraction of the trees and avoided the decline at the end.

### The well-known libraries

| | Characteristic |
| --- | --- |
| <b>XGBoost</b> | Penalty for complexity, handles gaps. Made boosting famous |
| <b>LightGBM</b> | Sorts values into bins, grows the leaf with the greatest gain first. Very quick |
| <b>CatBoost</b> | Good with categories, sensible without much tuning |
| <code>HistGradientBoosting</code> | Built into scikit-learn, similar to LightGBM |

For ordinary tables, boosted trees are usually the first choice to this day, ahead of neural networks: [Machine Learning vs Deep Learning](/wiki/computer-science/machine-learning-vs-deep-learning).

---

## Stacking and blending

Train three quite different models. Their predictions become the <b>inputs</b> of a small further model, which learns when to believe whom.

Important: the small model must be trained with predictions for rows that the others had <b>not</b> seen. Otherwise it trusts whoever learned best by heart.

- <b>Stacking:</b> takes these predictions from cross-validation. Uses all data.
- <b>Blending:</b> takes a single part put aside. Simpler, wastes data.

```py
import numpy as np
from sklearn.ensemble import StackingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.neighbors import KNeighborsClassifier
from sklearn.svm import SVC
from sklearn.model_selection import cross_val_score
rng = np.random.default_rng(5); X = rng.normal(0, 1, (1200, 6)); y = (1.2 * X[:, 0] + X[:, 1] * X[:, 2] + rng.normal(0, .7, 1200) > 0); base = [("line", LogisticRegression()), ("neighbours", KNeighborsClassifier(15)), ("forest", RandomForestClassifier(200, random_state=0)), ("svm", SVC())]
for n, m in base + [("all stacked", StackingClassifier(base, LogisticRegression()))]: print(f"{n:<12} {cross_val_score(m, X, y, cv=5, n_jobs=-1).mean():.1%}")
```

Output:

```text
line         79.3%
neighbours   82.9%
forest       83.1%
svm          85.5%
all stacked  85.2%
```

Here stacking does not even beat the best single model. Often the gain is one percentage point or less. In a competition that decides, in a company you maintain five models instead of one for it.

---

## Which one when?

| | Bagging, forest | Boosting | Stacking |
| --- | --- | --- | --- |
| Order | At the same time | One after another | In two stages |
| Building blocks | Large trees | Small trees | Different models |
| Mainly reduces | Fluctuation (variance) | Systematic error (bias) | Both a little |
| Too many? | Harmless | Overfitting | Laborious |
| Tuning | Hardly any | Worthwhile | A lot |

A reasonable way: line as a reference, then forest without any settings, then boosting with early stopping.

Why this distinction holds is explained by bias and variance: [Overfitting, Underfitting, Bias and Variance](/wiki/computer-science/overfitting-underfitting-bias-and-variance).

---

## Common mistakes

- <b>Combining five nearly identical models.</b>
- <b>Boosting without early stopping.</b>
- <b>Stacking on training predictions.</b>
- <b>Paying for 0.3 percentage points</b> with ten times the response time.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between bagging and boosting?

Bagging trains many models independently on random samples and averages them, which reduces variance. Boosting trains one after another on the remaining errors, which mainly reduces bias.
</toggle>

<toggle>
What does a random forest do beyond bagging?

At each split it considers only a random subset of the columns. So the trees are less alike.
</toggle>

<toggle>
What is the out-of-bag estimate?

Every tree is tested with the rows it did not see, about 37%. That gives an honest estimate without a test set.
</toggle>

<toggle>
How does gradient boosting work?

Each new small tree predicts the remaining error (the negative gradient of the loss) of the sum so far and is added with a small learning rate.
</toggle>

<toggle>
Why do the predictions have to come from outside the training in stacking?

Otherwise the second model sees results that are too good and trusts the model that overfits most.
</toggle>

---

## Interview cheatsheet

- Different mistakes, otherwise pointless.
- Bagging: parallel, variance. Boosting: in a row, bias.
- Forest = bagging + random columns. OOB 37%.
- Learning rate × number of trees, stop early.
- Tables: boosting first.

## Where this leads

- [Decision Trees](/wiki/computer-science/decision-trees): the building block
- [Fan-Out/Fan-In Pattern](/wiki/system-design/fan-out-fan-in-pattern): many workers in parallel, then combined. The same pattern in systems
- [Design Ad Click Aggregation - Data Engineering](/wiki/system-design/design-ad-click-aggregation-data-engineering): boosting in practice

Sources: [scikit-learn on ensembles](https://scikit-learn.org/stable/modules/ensemble.html). The programs were run in Python on made-up data.
