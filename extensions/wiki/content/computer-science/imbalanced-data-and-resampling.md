---
title: "Imbalanced Data and Resampling"
slug: "imbalanced-data-and-resampling"
section: "Machine Learning & AI"
group: "Judging & Tuning Models"
order: 7023
icon: "🐘"
cover: "https://images.unsplash.com/photo-1592628458142-b3d42acefbf2"
coverPosition: "50%"
---

<callout icon="⚖️" color="red_bg">
<b>If one class is rare, a model can do very well by simply ignoring it. You have to make the rare cases count.</b>

- First the right <b>measure</b>: precision, recall, not accuracy
- Then the <b>threshold</b> and <b>class weights</b>. That is often enough
- Only then <b>resampling</b> (leaving out, doubling, SMOTE), and only in the <b>training</b> part
</callout>


<table-of-contents />

---

## In plain words

You train a dog to find truffles. In 1,000 clods of earth there is one truffle. If you praise it for every "nothing here" that is right, it learns quickly: always sit still and look bored. 99.9% right, no truffles.

You have several options:

- <b>Weight:</b> for a truffle there is a whole sausage, for "nothing" just a crumb.
- <b>Undersample:</b> practise with only 10 empty clods per truffle.
- <b>Oversample:</b> hide the same truffles again and again.
- <b>SMOTE:</b> produce artificial truffles that smell like a mixture of two real ones.

Where the comparison stops: a dog knows what a truffle is. With only 20 real cases of fraud the model perhaps does not, and no trick will replace the missing examples.

---

## First the measure

```py
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, recall_score, precision_score, average_precision_score
rng = np.random.default_rng(0); n = 40_000; X = rng.normal(0, 1, (n, 4)); y = (rng.random(n) < 1 / (1 + np.exp(-(1.6 * X[:, 0] + 1.2 * X[:, 1] - 6.2)))).astype(int); a, b, c, d = train_test_split(X, y, stratify=y, random_state=0)
m = LogisticRegression().fit(a, c); p = m.predict(b); print(f"{y.mean():.1%} are fraud"); print(f"accuracy {accuracy_score(d, p):.1%} (always 'no' would have {1 - d.mean():.1%}), but only {recall_score(d, p):.0%} of frauds found")
s = m.predict_proba(b)[:, 1]
for t in (.5, .1, .05, .02): q = s > t; print(f"threshold {t:<5} finds {recall_score(d, q):4.0%}, precision {precision_score(d, q):4.0%}, {q.sum():>5} alarms")
```

Output:

```text
1.3% are fraud
accuracy 98.8% (always 'no' would have 98.7%), but only 6% of frauds found
threshold 0.5   finds   6%, precision  89%,     9 alarms
threshold 0.1   finds  44%, precision  22%,   257 alarms
threshold 0.05  finds  61%, precision  14%,   573 alarms
threshold 0.02  finds  82%, precision   8%,  1342 alarms
```

The model had learned the difference all along. Only the threshold of 50% did not suit a rare event. Often it is enough to move it. How to choose it: [Logistic Regression](/wiki/computer-science/logistic-regression).

---

## Weights

Nearly every method can count mistakes in the rare class more heavily: <code>class_weight="balanced"</code>. If fraud makes up 1%, a missed one counts as much as 99 false alarms.

No data are thrown away and none invented. For linear models, trees and networks this is the <b>first</b> thing to try.

---

## Resampling

![Leave out, double, or make new ones](cs-resampling-types.svg)

### Undersampling: leave out the many

- <b>Random:</b> quick, less computing time, but throws away knowledge.
- <b>By cluster:</b> group the many first and keep some from each group. So the variety is preserved better.

Makes sense if you have millions of ordinary cases.

### Oversampling: more of the few

- <b>Random duplication:</b> adds no new knowledge. Trees then like to build a box around each copy, and that is learning by heart.
- <b>SMOTE:</b> take a rare case, choose one of its nearest rare neighbours, and set a new point somewhere on the line between the two.
- <b>Borderline-SMOTE:</b> only near the boundary, where it is difficult.
- <b>ADASYN:</b> the more ordinary cases there are around a rare one, the more artificial ones.

```py
import numpy as np
def smote(P, count, k=5, seed=0):
    rng = np.random.default_rng(seed); D = np.linalg.norm(P[:, None] - P[None], axis=2); np.fill_diagonal(D, np.inf); near = D.argsort(1)[:, :k]
    i = rng.integers(0, len(P), count); j = near[i, rng.integers(0, k, count)]; return P[i] + rng.random((count, 1)) * (P[j] - P[i])
rare = np.array([[1, 1], [1.2, 1.4], [1.6, 1.1], [6, 6.0]]); new = smote(rare, 6, k=2)
print("made from", len(rare), "real ones:"); print(new.round(2)); print("The outlier at (6, 6) produces points in the middle of nowhere:", int(((new[:, 0] > 2) & (new[:, 0] < 5.8)).sum()), "of 6")
```

Output:

```text
made from 4 real ones:
[[3.33 3.03]
 [1.31 1.32]
 [1.38 1.26]
 [1.57 1.12]
 [1.53 1.16]
 [1.   1.  ]]
The outlier at (6, 6) produces points in the middle of nowhere: 1 of 6
```

SMOTE assumes that what lies between two rare cases is also rare. That is often not true. And it does not work with categories: what is halfway between "Delhi" and "Pune"? (There is a variant for that, SMOTE-NC.)

### Both: hybrid

- <b>SMOTE + Tomek links:</b> then remove pairs from different classes that are each other's nearest neighbours. This makes the boundary clearer.
- <b>SMOTE + ENN:</b> remove every point whose neighbours mostly belong to the other class. Cleans up more thoroughly.

For all of this there is the Python library <code>imbalanced-learn</code>.

---

## What does it really bring?

A fair comparison, with resampling only in the training part:

```py
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import average_precision_score, recall_score, precision_score
def smote(P, count, k=5): rng = np.random.default_rng(0); D = np.linalg.norm(P[:, None] - P[None], axis=2); np.fill_diagonal(D, np.inf); near = D.argsort(1)[:, :k]; i = rng.integers(0, len(P), count); return P[i] + rng.random((count, 1)) * (P[near[i, rng.integers(0, k, count)]] - P[i])
rng = np.random.default_rng(0); n = 40_000; X = rng.normal(0, 1, (n, 4)); y = (rng.random(n) < 1 / (1 + np.exp(-(1.6 * X[:, 0] + 1.2 * X[:, 1] + X[:, 2] * X[:, 3] - 6.2)))).astype(int); a, b, c, d = train_test_split(X, y, stratify=y, random_state=0)
P, N = a[c == 1], a[c == 0]; few = N[rng.choice(len(N), len(P) * 5, replace=False)]; new = smote(P, len(N) - len(P)); sets = {"as it is": (a, c, None), "weights": (a, c, "balanced"), "undersampled 1:5": (np.vstack([few, P]), np.r_[np.zeros(len(few)), np.ones(len(P))], None), "SMOTE 1:1": (np.vstack([N, P, new]), np.r_[np.zeros(len(N)), np.ones(len(N))], None)}
print(f"{'':<18} {'line: area under PR':>20} {'found at 0.5':>13} | {'forest: area under PR':>21} {'found at 0.5':>13}")
for k, (A, C, w) in sets.items(): L, F = LogisticRegression(class_weight=w).fit(A, C), RandomForestClassifier(200, min_samples_leaf=3, class_weight=w, random_state=0, n_jobs=-1).fit(A, C); print(f"{k:<18} {average_precision_score(d, L.predict_proba(b)[:, 1]):>20.3f} {recall_score(d, L.predict(b)):>13.0%} | {average_precision_score(d, F.predict_proba(b)[:, 1]):>21.3f} {recall_score(d, F.predict(b)):>13.0%}")
```

Output:

```text
                    line: area under PR  found at 0.5 | forest: area under PR  found at 0.5
as it is                          0.234            3% |                 0.319            6%
weights                           0.235           84% |                 0.265           43%
undersampled 1:5                  0.234           47% |                 0.297           60%
SMOTE 1:1                         0.234           84% |                 0.232           62%
```

Read the "area under PR" columns. They measure how well the model <b>sorts</b>, regardless of the threshold. For the line nothing changes. For the forest every treatment even makes it a little <b>worse</b>, SMOTE most of all. What rises is only how many cases lie above 0.5. You could have got that by moving the threshold.

So do not expect miracles. In practice weights and a well-chosen threshold are often as good as SMOTE and much simpler.

### A side effect that is often forgotten

After resampling the <b>probabilities</b> are wrong. A model trained half and half says "50%" where it should say 1%. If you need the numbers, calibrate afterwards.

---

## The big mistake: resampling before splitting

```py
import numpy as np
from sklearn.neighbors import KNeighborsClassifier
from sklearn.model_selection import cross_val_score, StratifiedKFold
from sklearn.metrics import recall_score
rng = np.random.default_rng(0); X = rng.normal(0, 1, (2000, 5)); y = np.zeros(2000, int); y[:60] = 1                          # pure chance: there is nothing to learn
i = np.r_[np.arange(2000), rng.choice(60, 1880)]; print(f"doubled first, then divided: {cross_val_score(KNeighborsClassifier(1), X[i], y[i], cv=5, scoring='recall').mean():.0%} of the rare ones found")
r = []
for tr, te in StratifiedKFold(5, shuffle=True, random_state=0).split(X, y): j = np.r_[tr, rng.choice(tr[y[tr] == 1], 1500)]; r.append(recall_score(y[te], KNeighborsClassifier(1).fit(X[j], y[j]).predict(X[te])))
print(f"divided first, then doubled: {np.mean(r):.0%} found")
```

Output:

```text
doubled first, then divided: 100% of the rare ones found
divided first, then doubled: 0% found
```

Copies of the same row ended up in both parts. So: <b>split first</b>, then resample only in the training part. The test set keeps its natural mixture.

---

## Other ways

- <b>Collect more rare cases.</b> Nothing helps more.
- <b>Ask differently:</b> not "yes or no?" but "which 100 should we look at first?"
- <b>Detecting anomalies:</b> learn only what is normal, and report everything that deviates. For extremely rare cases.
- <b>Focal loss</b> for networks: [Loss Functions and Cost Functions](/wiki/computer-science/loss-functions-and-cost-functions).

---

## Common mistakes

- <b>Reporting accuracy.</b>
- <b>Resampling the test set.</b>
- <b>SMOTE as a reflex.</b>
- <b>50:50 as a goal.</b> 1:5 or 1:10 is often better.
- <b>Forgetting costs.</b> What does a missed case cost, what does a false alarm?

---

## Deep dive (interview Q&A)

<toggle>
What do you do with 1% positives?

Choose suitable measures, stratify when splitting, look at the threshold, try class weights, and only then resampling within the training folds.
</toggle>

<toggle>
How does SMOTE work?

It takes a rare case and one of its rare nearest neighbours and creates a new point at a random place on the line between them.
</toggle>

<toggle>
Why must one split before resampling?

Otherwise copies or mixtures of test rows end up in the training, and the result is much too good.
</toggle>

<toggle>
What are the disadvantages of undersampling?

Information about the frequent class is thrown away, and the model's probabilities shift.
</toggle>

<toggle>
What do Tomek links do?

They are pairs of nearest neighbours from different classes. Removing the frequent one of each pair clears the boundary.
</toggle>

---

## Interview cheatsheet

- Measure → threshold → weights → resampling.
- Split first.
- SMOTE = on the line between two rare ones.
- The sorting seldom improves, the threshold moves.
- Probabilities are off afterwards.

## Where this leads

- [Metrics for Classification](/wiki/computer-science/metrics-for-classification): precision, recall, PR curve
- [Design a Payment System](/wiki/system-design/design-a-payment-system): fraud detection in a payment system
- [Introduction to Probabilistic Data Structures](/wiki/system-design/introduction-to-probabilistic-data-structures): counting rare things in huge streams

Sources: [scikit-learn on metrics](https://scikit-learn.org/stable/modules/model_evaluation.html). The programs were run in Python on made-up data, with a SMOTE written for this page.
