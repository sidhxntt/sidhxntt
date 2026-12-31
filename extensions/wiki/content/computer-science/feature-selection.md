---
title: "Feature Selection"
slug: "feature-selection"
section: "Machine Learning & AI"
group: "ML Foundations"
order: 7009
icon: "✂️"
cover: "https://images.unsplash.com/photo-1759680190851-199358b2cd8c"
coverPosition: "50%"
---

<callout icon="🧺" color="green_bg">
<b>More columns are not more knowledge. Superfluous ones make a model slower, harder to explain and more likely to fall for coincidences.</b>

- <b>Filter:</b> judge each column on its own, fast
- <b>Wrapper:</b> try out which combination works, slow
- <b>Embedded:</b> the model throws out columns while learning
</callout>


<table-of-contents />

---

## In plain words

You are packing for a week's hiking. Everything you take has to be carried.

- <b>Filter:</b> you pick up each thing and ask "is this useful in general?" Quick, but you do not notice that you are taking three jackets.
- <b>Wrapper:</b> you pack, walk a day, take something out, walk again, and compare. Exact, and it takes weeks.
- <b>Embedded:</b> you have a rucksack that charges you per gram. You leave things out by yourself.

Where the comparison stops: with luggage you know what rain is. With columns you often only see afterwards which one mattered.

---

## Why fewer can be better

```py
import numpy as np
from sklearn.neighbors import KNeighborsClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import cross_val_score
rng = np.random.default_rng(0); good = rng.normal(0, 1, (400, 3)); y = (good.sum(1) + rng.normal(0, .5, 400) > 0).astype(int)
for junk in (0, 10, 50, 300): X = np.hstack([good, rng.normal(0, 1, (400, junk))]); print(f"3 good + {junk:>3} meaningless columns: neighbours {cross_val_score(KNeighborsClassifier(7), X, y, cv=5).mean():.0%}, forest {cross_val_score(RandomForestClassifier(200, random_state=0), X, y, cv=5).mean():.0%}")
```

Output:

```text
3 good +   0 meaningless columns: neighbours 89%, forest 87%
3 good +  10 meaningless columns: neighbours 80%, forest 87%
3 good +  50 meaningless columns: neighbours 68%, forest 85%
3 good + 300 meaningless columns: neighbours 57%, forest 79%
```

The good columns are always there. They merely get lost in the crowd. In a space with many dimensions, all points are about equally far from each other. This is called the <b>curse of dimensionality</b>.

Further reasons: less data to collect, faster answers, easier to explain, fewer things that can break in operation.

![Three families](cs-feature-methods.svg)

---

## 1. Filters: each column on its own

| Method | Input → target | Measures |
| --- | --- | --- |
| Variance | any | Does the column change at all? |
| Correlation | number → number | Straight-line connection |
| Chi-square | category → category | Do they depend on each other? |
| ANOVA F, Fisher score | number → category | Do the groups differ more between than within? |
| Mutual information (information gain) | any | Any kind of connection, curved too |

```py
import numpy as np
from sklearn.feature_selection import mutual_info_regression
rng = np.random.default_rng(0); n = 3000; a, b, c = rng.uniform(-3, 3, (3, n)); y = 2 * a + b ** 2 * 2 + rng.normal(0, 1, n)
mi = mutual_info_regression(np.column_stack([a, b, c]), y, random_state=0)
for name, v, m in (("straight", a, mi[0]), ("U-shaped", b, mi[1]), ("meaningless", c, mi[2])): print(f"{name:<12} correlation {np.corrcoef(v, y)[0, 1]:5.2f}, mutual information {m:.2f}")
```

Output:

```text
straight     correlation  0.52, mutual information 0.33
U-shaped     correlation -0.00, mutual information 0.60
meaningless  correlation  0.01, mutual information 0.03
```

The correlation overlooks the U shape entirely. Mutual information finds it.

<b>Blind spots:</b> filters look at each column alone. Two that only work <b>together</b> are thrown out, and two that say the <b>same</b> thing are both kept.

```py
import numpy as np
from sklearn.feature_selection import mutual_info_classif
from sklearn.tree import DecisionTreeClassifier
from sklearn.model_selection import cross_val_score
rng = np.random.default_rng(0); X = rng.integers(0, 2, (2000, 2)); y = X[:, 0] ^ X[:, 1]                            # yes only if exactly one of them is 1
print("each alone:", mutual_info_classif(X, y, discrete_features=True).round(3), "| together:", f"{cross_val_score(DecisionTreeClassifier(), X, y, cv=5).mean():.0%} right")
```

Output:

```text
each alone: [0.    0.001] | together: 100% right
```

---

## 2. Wrappers: trying out

- <b>Forward:</b> begin with nothing, always add the column that helps most.
- <b>Backward:</b> begin with everything, always remove the one that is missed least. Needs more computing time, since it begins with the large models.
- <b>Recursive elimination</b> (RFE): train, throw out the weakest according to the model, repeat.
- <b>Exhaustive:</b> try <b>all</b> combinations. Guaranteed the best, and hopeless: for 30 columns that is over a billion. (This is the opposite of "greedy". Forward and backward are greedy, because they never reconsider a step.)

```py
import numpy as np, time
from sklearn.linear_model import LinearRegression
from sklearn.feature_selection import SequentialFeatureSelector, RFE
rng = np.random.default_rng(0); X = rng.normal(0, 1, (300, 12)); y = 3 * X[:, 2] - 2 * X[:, 5] + X[:, 9] + rng.normal(0, 1, 300)
for name, s in (("forward", SequentialFeatureSelector(LinearRegression(), n_features_to_select=3)), ("backward", SequentialFeatureSelector(LinearRegression(), n_features_to_select=3, direction="backward")), ("recursive", RFE(LinearRegression(), n_features_to_select=3))): s.fit(X, y); print(f"{name:<10} keeps columns {np.flatnonzero(s.get_support())}")
print("models trained: forward", 5 * (12 + 11 + 10), "| backward", 5 * sum(range(4, 13)), "| all combinations", 5 * (2 ** 12 - 1))
```

Output:

```text
forward    keeps columns [2 5 9]
backward   keeps columns [2 5 9]
recursive  keeps columns [2 5 9]
models trained: forward 165 | backward 360 | all combinations 20475
```

---

## 3. Embedded: the model decides

- <b>Lasso (L1):</b> a penalty presses the weights of useless columns to exactly zero: [Regularisation: L1, L2 and Elastic Net](/wiki/computer-science/regularisation-l1-l2-and-elastic-net).
- <b>Trees and forests:</b> count how much a column helped with splitting.
- <b>Permutation importance:</b> shuffle one column in the test data. If the result gets much worse, it was important. Works with every model.

```py
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.inspection import permutation_importance
from sklearn.linear_model import LassoCV
rng = np.random.default_rng(0); n = 600; a, noise = rng.normal(0, 1, n), rng.normal(0, 1, n); twin = a + rng.normal(0, .05, n); flag = rng.integers(0, 2, n); y = 2 * a + 1.5 * flag + rng.normal(0, .5, n); X = np.column_stack([a, twin, flag, noise]); names = ["a", "twin of a", "yes/no", "noise"]
f = RandomForestRegressor(200, random_state=0).fit(X[:400], y[:400]); p = permutation_importance(f, X[400:], y[400:], n_repeats=10, random_state=0).importances_mean; l = LassoCV(cv=5).fit(X, y).coef_
for i, k in enumerate(names): print(f"{k:<10} forest {f.feature_importances_[i]:.2f}, shuffling {p[i]:.2f}, lasso {l[i]:5.2f}")
```

Output:

```text
a          forest 0.66, shuffling 0.87, lasso  1.99
twin of a  forest 0.23, shuffling 0.17, lasso  0.00
yes/no     forest 0.09, shuffling 0.22, lasso  1.52
noise      forest 0.02, shuffling 0.00, lasso -0.02
```

Take care with <b>twins</b>: "a" and its double share the credit, or one gets everything and the other nothing. Whoever reads "unimportant" there is misled.

---

## Selecting or squeezing?

<b>Selection</b> keeps some of the original columns. <b>Extraction</b> makes new ones from all of them:

| Method | Idea |
| --- | --- |
| PCA | New axes in the directions of the greatest spread: [PCA: Fewer Columns, Most of the Story](/wiki/computer-science/pca-fewer-columns-most-of-the-story) |
| ICA | Separates mixed signals, like two voices from two microphones |
| Autoencoder | A network that squeezes and unpacks: [Autoencoders](/wiki/computer-science/autoencoders) |

These are often listed under "unsupervised selection". Strictly speaking they do not select anything, because you still have to collect <b>all</b> the original columns. They need no target, however. If you want to select without a target: throw out constant columns and keep only one of each pair of near-twins.

---

## The most important trap

Do the selection <b>inside</b> the cross-validation, never beforehand on all the data:

```py
import numpy as np
from sklearn.feature_selection import SelectKBest, f_classif
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.model_selection import cross_val_score
rng = np.random.default_rng(0); X, y = rng.normal(0, 1, (100, 5000)), rng.integers(0, 2, 100)                         # pure chance, there is nothing to find
pre = SelectKBest(f_classif, k=20).fit_transform(X, y); print(f"chosen beforehand: {cross_val_score(LogisticRegression(), pre, y, cv=5).mean():.0%} right, a sensation"); print(f"chosen inside:     {cross_val_score(make_pipeline(SelectKBest(f_classif, k=20), LogisticRegression()), X, y, cv=5).mean():.0%} right, the truth")
```

Output:

```text
chosen beforehand: 85% right, a sensation
chosen inside:     48% right, the truth
```

Among 5,000 random columns a few always fit by accident. Whoever looks for them with the help of the test data finds them "confirmed" there.

---

## A sensible order

1. Throw out what will not be available at prediction time, what is constant and what is a double.
2. Ask someone who knows the subject.
3. Train a simple model with everything as a reference.
4. Lasso or permutation importance.
5. A wrapper only for the last few dozen, if at all.

---

## Common mistakes

- <b>Selecting on all the data.</b>
- <b>Reading importance as cause.</b>
- <b>Trusting the forest's own importance blindly.</b> It favours columns with many different values.
- <b>Selecting once and never again.</b>

---

## Deep dive (interview Q&A)

<toggle>
What are the three families of feature selection?

Filters evaluate columns by statistics without a model. Wrappers test combinations with a model. Embedded methods select during training, such as Lasso.
</toggle>

<toggle>
Why is a correlation of zero not enough to delete a column?

It only measures straight-line connections of a single column. Curved ones and those that only arise together with another column are missed.
</toggle>

<toggle>
What is the curse of dimensionality?

With many columns the data become sparse, distances lose their meaning, and chance patterns increase.
</toggle>

<toggle>
How does permutation importance work?

You shuffle a column and measure how much worse the finished model becomes.
</toggle>

<toggle>
What is the difference between selection and extraction?

Selection keeps original columns, extraction such as PCA calculates new ones from all of them.
</toggle>

---

## Interview cheatsheet

- Filter fast, wrapper exact, embedded practical.
- Straight → correlation. Any → mutual information.
- Lasso sets to zero.
- Twins share the credit.
- Selection belongs in the pipeline.

## Where this leads

- [PCA: Fewer Columns, Most of the Story](/wiki/computer-science/pca-fewer-columns-most-of-the-story): squeezing instead of selecting
- [Cross-Validation](/wiki/computer-science/cross-validation): testing cleanly
- [Data Lineage](/wiki/system-design/data-lineage): where does this column come from anyway?

Sources: [scikit-learn on feature selection](https://scikit-learn.org/stable/modules/feature_selection.html). The programs were run in Python with scikit-learn on made-up data.
