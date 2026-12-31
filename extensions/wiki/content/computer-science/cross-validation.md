---
title: "Cross-Validation"
slug: "cross-validation"
section: "Machine Learning & AI"
group: "Judging & Tuning Models"
order: 7022
icon: "🔁"
cover: "https://images.unsplash.com/photo-1526270100824-f033a2377d62"
coverPosition: "50%"
---

<callout icon="🔁" color="blue_bg">
<b>One test can be luck. So divide the data into five parts, and let each part be the test once.</b>

- <b>K-fold</b> with 5 or 10 parts is the standard
- <b>Stratified</b> if classes are unequal, <b>grouped</b> if rows belong together, <b>in order of time</b> if it is about time
- For choosing you need a different part from the one for the final judgement
</callout>


<table-of-contents />

---

## In plain words

You are choosing a cook. One evening, five guests. By chance there are three among them who love garlic, and the cook likes garlic. He gets top marks.

Fairer: five evenings, each time with different guests, and at the end the average. Now you even see whether he is <b>consistent</b> or whether his marks swing between 3 and 10.

Where the comparison stops: a cook remains the same person on all five evenings. In cross-validation you train a <b>new</b> model each time. What is being judged is not a single model but the recipe for making one.

---

## Hold-out: one single split

70 or 80% for training, the rest for testing. Quick, and enough for a million rows. With little data the result depends on who happened to end up in the test:

```py
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split, cross_val_score, KFold
rng = np.random.default_rng(0); X = rng.normal(0, 1, (150, 5)); y = (X[:, 0] + X[:, 1] + rng.normal(0, 1.2, 150) > 0).astype(int); m = LogisticRegression()
one = [m.fit(a, c).score(b, d) for a, b, c, d in (train_test_split(X, y, test_size=.2, random_state=s) for s in range(200))]; five = [cross_val_score(m, X, y, cv=KFold(5, shuffle=True, random_state=s)).mean() for s in range(200)]
for n, v in (("one split", one), ("5-fold", five)): print(f"{n:<10} with 200 different divisions: from {min(v):.0%} to {max(v):.0%}, typical spread ±{np.std(v):.1%}")
```

Output:

```text
one split  with 200 different divisions: from 57% to 93%, typical spread ±7.2%
5-fold     with 200 different divisions: from 75% to 83%, typical spread ±1.3%
```

The same data, the same recipe. With one single split you could report nearly anything.

---

## K-fold

![Every row is tested exactly once](cs-kfold-grid.svg)

1. Shuffle and divide into k equal parts (<b>folds</b>).
2. Train on k − 1 parts, test on the remaining one.
3. Repeat until every part has been the test.
4. Average <b>and</b> spread.

| k | Trained with | Models | Remark |
| --- | --- | --- | --- |
| 2 | 50% of the data | 2 | Judges too pessimistically |
| 5 | 80% | 5 | Standard |
| 10 | 90% | 10 | Standard with little data |
| n (<b>leave-one-out</b>) | All but one row | n | Practically no pessimism, expensive, and the results are not independent of each other |

The training part in k-fold is <b>smaller</b> than in leave-one-out and usually larger than in hold-out.

---

## The division must resemble reality

This is where the really expensive mistakes happen.

### Unequal classes: stratified

With 2% fraud, one fold might contain not a single case. <b>Stratified</b> means that every fold has the same mixture. For classification, scikit-learn does this automatically.

### Rows that belong together: grouped

Ten X-rays per patient. If five of them are in the training and five in the test, the model recognises the <b>patient</b> and not the illness.

```py
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import cross_val_score, GroupKFold, KFold
rng = np.random.default_rng(0); person = np.repeat(np.arange(40), 10); ill = rng.integers(0, 2, 40)[person]; X = rng.normal(0, 1, (40, 8))[person] + rng.normal(0, .3, (400, 8))       # each has a "face" of his own, but nothing gives away the illness
f = RandomForestClassifier(100, random_state=0); print(f"mixed at random:      {cross_val_score(f, X, ill, cv=KFold(5, shuffle=True, random_state=0)).mean():.0%} right"); print(f"separated by patient: {cross_val_score(f, X, ill, cv=GroupKFold(5), groups=person).mean():.0%} right")
```

Output:

```text
mixed at random:      94% right
separated by patient: 42% right
```

There is <b>nothing</b> to find here. The first result is an illusion from beginning to end.

### Time: only forwards

Whoever shuffles the days predicts Tuesday with the help of Monday <b>and Wednesday</b>. In reality you do not have Wednesday yet. So: train with January to June, test July. Then January to July, test August.

```py
import numpy as np
from sklearn.model_selection import TimeSeriesSplit
for tr, te in TimeSeriesSplit(4).split(np.arange(12)): print("train", "#" * len(tr) + "." * (12 - len(tr)), "| test", "." * te[0] + "#" * len(te) + "." * (11 - te[-1]))
```

Output:

```text
train ####........ | test ....##......
train ######...... | test ......##....
train ########.... | test ........##..
train ##########.. | test ..........##
```

---

## Everything inside the fold

Scaling, filling gaps, choosing columns: all of it learned anew in each fold from the training part only. A <b>pipeline</b> does this by itself. The example with 85% on pure random numbers is in [Feature Selection](/wiki/computer-science/feature-selection).

---

## Finding the settings

- <b>Parameters</b> are learned by the model (weights).
- <b>Hyperparameters</b> are set by you (K in KNN, depth, λ, learning rate).

The way: for each candidate one cross-validation, take the best.

| Method | Idea |
| --- | --- |
| <b>Grid search</b> | All combinations. 5 × 5 × 5 × 5 folds = 625 models |
| <b>Random search</b> | A fixed number of random combinations. Often better, because it tries more different values of the important knob |
| <b>Bayesian</b> | Learns from the trials so far where it is worth looking (for example Optuna) |
| <b>Successive halving</b> | Many candidates with little data, only the best get more |

```py
import numpy as np
from scipy.stats import loguniform
from sklearn.svm import SVC
from sklearn.datasets import make_moons
from sklearn.model_selection import GridSearchCV, RandomizedSearchCV
X, y = make_moons(400, noise=.3, random_state=0)
g = GridSearchCV(SVC(), {"C": [.01, 1, 100], "gamma": [.001, .1, 10]}, cv=5).fit(X, y); r = RandomizedSearchCV(SVC(), {"C": loguniform(.01, 100), "gamma": loguniform(.001, 10)}, n_iter=9, cv=5, random_state=1).fit(X, y)
print(f"grid,   9 candidates: {g.best_score_:.1%} with {g.best_params_}"); print(f"random, 9 candidates: {r.best_score_:.1%} with C = {r.best_params_['C']:.2f}, gamma = {r.best_params_['gamma']:.2f}")
```

Output:

```text
grid,   9 candidates: 90.0% with {'C': 0.01, 'gamma': 10}
random, 9 candidates: 90.8% with C = 0.07, gamma = 3.25
```

### The winner looks too good

Whoever takes the best of 200 candidates has also taken the luckiest. So the winning score is <b>too high</b>. Two ways out:

- Put a <b>test set</b> aside beforehand and use it once at the very end.
- <b>Nested</b> cross-validation: inside for choosing, outside for judging.

```py
import numpy as np
rng = np.random.default_rng(0); y = rng.integers(0, 2, 100); guesses = rng.integers(0, 2, (200, 100))                         # 200 "models" that only toss coins
s = (guesses == y).mean(1); fresh = rng.integers(0, 2, (200, 100)); print(f"best of 200 coin tossers: {s.max():.0%} right | the same one on new data: {(rng.integers(0, 2, 100000) == rng.integers(0, 2, 100000)).mean():.0%}")
```

Output:

```text
best of 200 coin tossers: 62% right | the same one on new data: 50%
```

---

## And in the end?

Cross-validation gives you a <b>number</b> and the best settings, not a finished model. For operation you train <b>once more</b> with these settings on <b>all</b> the training data.

---

## Common mistakes

- <b>Shuffling time.</b>
- <b>The same person in both parts.</b>
- <b>Preparing the data before splitting.</b>
- <b>Reporting only the average.</b> 80% ± 1 and 80% ± 9 are two different worlds.
- <b>Looking at the test set again and again.</b>

---

## Deep dive (interview Q&A)

<toggle>
What is k-fold cross-validation?

The data are divided into k parts. Each serves once for testing, the others for training. The result is the average over the k runs.
</toggle>

<toggle>
Why not always leave-one-out?

It needs as many models as rows, and the nearly identical training sets give strongly related results. With 5 or 10 folds one is usually better off.
</toggle>

<toggle>
When stratified, when grouped, when by time?

Stratified with unequal classes. Grouped if several rows come from the same source. By time if the future is to be predicted.
</toggle>

<toggle>
What is nested cross-validation?

An inner loop chooses the hyperparameters, an outer one evaluates the whole procedure on data not used for choosing.
</toggle>

<toggle>
Why is random search often better than a grid?

Usually only a few knobs matter. The grid tries only a few different values of each, random search a new one each time.
</toggle>

---

## Interview cheatsheet

- 5 or 10 folds, average and spread.
- Divide as in reality: class, group, time.
- Pipeline inside the fold.
- Choose inside, judge outside.
- At the end train on everything.

## Where this leads

- [Overfitting, Underfitting, Bias and Variance](/wiki/computer-science/overfitting-underfitting-bias-and-variance): what is being measured here
- [The Machine Learning Life Cycle](/wiki/computer-science/the-machine-learning-life-cycle): where the test set comes from
- [Releases: Canary, Blue-Green, Rollback & Live Migrations](/wiki/system-design/releases-canary-blue-green-rollback-live-migrations): the last test always takes place in operation

Sources: [scikit-learn on cross-validation](https://scikit-learn.org/stable/modules/cross_validation.html). The programs were run in Python on made-up data.
