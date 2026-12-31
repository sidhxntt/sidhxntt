---
title: "Feature Engineering: Scaling and Transforming"
slug: "feature-engineering-scaling-and-transforming"
section: "Machine Learning & AI"
group: "ML Foundations"
order: 7008
icon: "⚖️"
cover: "https://images.unsplash.com/photo-1620447789324-fd300c136721"
coverPosition: "50%"
---

<callout icon="📐" color="orange_bg">
<b>Scaling brings columns to the same size. Transforming changes their shape. Those are two different things, and the names are often mixed up.</b>

- <b>Scaling</b> is needed by everything that measures distances or walks downhill. Trees do not care
- <b>Standardising</b> does <b>not</b> make a crooked distribution normal
- Against long tails the <b>logarithm</b> helps
</callout>


<table-of-contents />

---

## In plain words

Two judges award marks. One uses 1 to 10, the other 0 to 1,000. If you simply add them up, the first judge has no say. So you convert both to the same scale. The order within each judge stays, only the size of the numbers changes. That is <b>scaling</b>.

Something quite different: in a village nearly everyone earns 2,000, and one person earns 5 million. On a chart you see one long empty line with a dot at the end. Now you count not in amounts but in <b>digits</b>: 2,000 has four, 5 million seven. Suddenly everybody fits on the page. That is a <b>transformation</b>. It changes the shape.

Where the comparison stops: with judges it is obvious that the scales differ. In a table nobody warns you that one column is in rupees and another in years.

---

## Why scale at all?

```py
import numpy as np
from sklearn.neighbors import KNeighborsClassifier
from sklearn.tree import DecisionTreeClassifier
from sklearn.svm import SVC
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.model_selection import cross_val_score
rng = np.random.default_rng(0); n = 800; age = rng.uniform(20, 70, n); salary = rng.normal(50_000, 15_000, n); y = (age + rng.normal(0, 4, n) > 45).astype(int)          # only age matters
X = np.column_stack([age, salary]); print("distance between (25, 50000) and (65, 50010):", round(float(np.hypot(40, 10)), 1), "| between (25, 50000) and (25, 51000):", 1000)
for name, m in (("nearest neighbours", KNeighborsClassifier(15)), ("support vectors", SVC()), ("decision tree", DecisionTreeClassifier(max_depth=3))): print(f"{name:<19} raw {cross_val_score(m, X, y, cv=5).mean():.0%}, scaled {cross_val_score(make_pipeline(StandardScaler(), m), X, y, cv=5).mean():.0%}")
```

Output:

```text
distance between (25, 50000) and (65, 50010): 41.2 | between (25, 50000) and (25, 51000): 1000
nearest neighbours  raw 54%, scaled 92%
support vectors     raw 52%, scaled 92%
decision tree       raw 91%, scaled 91%
```

For the raw data, 1,000 rupees more salary count far more than 40 years of age. So the neighbours are sought by salary only. The tree does not mind, because it asks only "larger or smaller?" within one column.

| Scaling needed | Not needed |
| --- | --- |
| Nearest neighbours, k-means, SVM, PCA | Decision trees, random forests, boosting |
| Everything with gradient descent: neural networks, logistic regression | Naive Bayes |
| Models with L1 or L2 penalty | Plain linear regression (the prediction stays the same) |

---

## Two ways of scaling

### Standardising (z-score)

<b>new = (value − mean) ÷ standard deviation</b>

Afterwards the mean is 0 and the standard deviation 1. "1.5" then means: one and a half standard deviations above average. There is no fixed upper limit.

### Min-max

<b>new = (value − smallest) ÷ (largest − smallest)</b>

Afterwards everything lies between 0 and 1. Good for pictures and wherever fixed limits are required. Weakness: a single outlier squeezes all the others together.

### With outliers: robust

<b>new = (value − median) ÷ interquartile range</b>

```py
import numpy as np
from sklearn.preprocessing import StandardScaler, MinMaxScaler, RobustScaler
v = np.array([20, 22, 25, 27, 30, 500.0])[:, None]
for S in (StandardScaler, MinMaxScaler, RobustScaler): print(f"{S.__name__:<15}", np.round(S().fit_transform(v).ravel(), 2))
```

Output:

```text
StandardScaler  [-0.47 -0.46 -0.45 -0.43 -0.42  2.24]
MinMaxScaler    [0.   0.   0.01 0.01 0.02 1.  ]
RobustScaler    [-0.92 -0.62 -0.15  0.15  0.62 72.92]
```

In the first two, the five normal values are practically indistinguishable. Only the third leaves them apart.

---

## Scaling does not change the shape

A widespread mistake: "I standardise so that the data are normally distributed." No.

![Same shape, other numbers. Or: other shape](cs-scale-vs-shape.svg)

```py
import numpy as np
from scipy.stats import skew
from sklearn.preprocessing import PowerTransformer, QuantileTransformer
rng = np.random.default_rng(0); income = rng.lognormal(10, .8, 5000); z = (income - income.mean()) / income.std(); mm = (income - income.min()) / np.ptp(income)
print("skewness: 0 = symmetrical, large = long tail to the right"); rows = [("raw", income), ("standardised", z), ("min-max", mm), ("logarithm", np.log(income)), ("square root", np.sqrt(income)), ("Yeo-Johnson", PowerTransformer().fit_transform(income[:, None])[:, 0]), ("quantiles", QuantileTransformer(output_distribution="normal", random_state=0).fit_transform(income[:, None])[:, 0])]
for name, v in rows: print(f"{name:<13} {skew(v):6.2f}")
```

Output:

```text
skewness: 0 = symmetrical, large = long tail to the right
raw             2.65
standardised    2.65
min-max         2.65
logarithm       0.02
square root     1.17
Yeo-Johnson     0.00
quantiles      -0.00
```

The first three have <b>exactly</b> the same skewness.

### Which transformation?

| Method | For | Note |
| --- | --- | --- |
| Logarithm | Incomes, prices, visits: everything with a long tail | Only above 0. With zeros take log(1 + x) |
| Square root | Counts | Milder |
| Box-Cox | Finds the best power by itself | Only above 0 |
| Yeo-Johnson | Like Box-Cox | Also zeros and negative numbers |
| Quantiles | Forces any shape into the desired one | Only the order survives, distances are lost |

### Do the data have to be normally distributed?

Less often than people say. Trees, neighbours and networks do not need it. In linear regression it is the <b>errors</b> that should be roughly normal, not the inputs, and even that is mainly for confidence intervals. The logarithm helps for another reason: a model then no longer has to follow a handful of giants.

If you take the logarithm of the <b>target</b>, you predict in logarithms and have to convert back with exp. The result is then rather a median than a mean.

---

## Learn on the training data only

```py
from sklearn.preprocessing import StandardScaler
import numpy as np
train, test = np.array([[10.0], [20], [30]]), np.array([[40.0], [50]])
s = StandardScaler().fit(train); print("right:", s.transform(test).ravel().round(2), "- above everything seen so far, and it shows"); print("wrong:", StandardScaler().fit_transform(test).ravel().round(2), "- the difference has disappeared")
```

Output:

```text
right: [2.45 3.67] - above everything seen so far, and it shows
wrong: [-1.  1.] - the difference has disappeared
```

<code>fit</code> learns mean and spread, <code>transform</code> applies them. For test data and in operation only <code>transform</code>. A pipeline does this by itself: [Feature Engineering: Cleaning the Data](/wiki/computer-science/feature-engineering-cleaning-the-data).

---

## Changing the shape in other ways

- <b>Polynomials:</b> add x² and x·y so that a straight line can bend: [Regression: Predicting a Number](/wiki/computer-science/regression-predicting-a-number).
- <b>Classes (binning):</b> age becomes "under 18, 18 to 65, over": [Data Binning](/wiki/computer-science/data-binning).
- <b>Circles:</b> 23:00 and 1:00 are close together. So turn the hour into sine and cosine.

```py
import numpy as np
enc = lambda h: np.array([np.sin(2 * np.pi * h / 24), np.cos(2 * np.pi * h / 24)])
for a, b in ((23, 1), (11, 13), (0, 12)): print(f"{a:>2}:00 and {b:>2}:00: as numbers {abs(a - b):>2} apart, on the circle {np.linalg.norm(enc(a) - enc(b)):.2f}")
```

Output:

```text
23:00 and  1:00: as numbers 22 apart, on the circle 0.52
11:00 and 13:00: as numbers  2 apart, on the circle 0.52
 0:00 and 12:00: as numbers 12 apart, on the circle 2.00
```

---

## Common mistakes

- <b>Fitting the scaler to all the data.</b>
- <b>Scaling yes-no columns.</b> Usually unnecessary, and harder to read.
- <b>Taking "normalising" to be clear.</b> Some mean min-max, some z-score, some scaling each <b>row</b> to length 1. Ask.
- <b>Logarithm of 0.</b>

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between standardisation and normalisation?

Standardisation gives mean 0 and standard deviation 1. Normalisation usually means scaling to 0 to 1, but the word is not used uniformly. Neither changes the shape.
</toggle>

<toggle>
Which algorithms need scaled data?

Those based on distances and those trained with gradients, and models with a penalty on the weights. Tree methods do not.
</toggle>

<toggle>
How do you deal with a strongly skewed distribution?

Logarithm or a power transformation such as Yeo-Johnson, or a model that does not mind.
</toggle>

<toggle>
Why does the scaler learn only from the training data?

Because otherwise information from the test set flows in, and the result looks better than it will be.
</toggle>

---

## Interview cheatsheet

- Scaling = size. Transforming = shape.
- z-score, min-max, robust.
- Distance and gradient yes, trees no.
- Long tail → logarithm.
- fit on training, transform everywhere.

## Where this leads

- [Gradient Descent and Optimisers](/wiki/computer-science/gradient-descent-and-optimisers): why unscaled data walks in zigzags
- [Feature Selection](/wiki/computer-science/feature-selection): which columns stay at all
- [Data Modelling: Star Schema & Slowly Changing Dimensions](/wiki/system-design/data-modelling-star-schema-slowly-changing-dimensions): how to provide clean columns for everyone

Sources: [scikit-learn on preprocessing](https://scikit-learn.org/stable/modules/preprocessing.html). The programs were run in Python with scikit-learn on made-up data.
