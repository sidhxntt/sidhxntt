---
title: "Data Binning"
slug: "data-binning"
section: "Data Mining & Spark"
group: "Data Mining"
order: 8008
icon: "🪣"
cover: "https://images.unsplash.com/photo-1784397377164-c74274a97b08"
coverPosition: "50%"
---

<callout icon="🪣" color="blue_bg">
<b>Binning turns exact numbers into a few boxes. 37 becomes "30 to 39". You lose accuracy and gain an overview.</b>

- <b>Equal width:</b> each box covers the same range. <b>Equal frequency:</b> each box contains the same number
- With one outlier, equal width almost always goes wrong
- For trees and forests binning is usually <b>unnecessary</b>, for people it is often a blessing
</callout>


<table-of-contents />

---

## In plain words

Buying <b>T-shirts</b>. Your chest measures 97.4 cm. The shop has S, M, L, XL. Nobody makes a shirt for 97.4.

- You could divide the sizes <b>evenly</b>: every 10 cm a new size. Then perhaps only three people in the country need the smallest.
- Or in such a way that <b>equally many people</b> fall into each size. Then the shelves empty at the same rate.
- Or a tailor sets the boundaries where <b>the fit really changes</b>.

Those are the three ways of forming boxes (<b>bins</b>, also called buckets).

Where the comparison stops: a person between M and L tries both on. A number at the boundary is put into a box without mercy, although 39 and 40 are almost the same.

---

## Two ways, one list

```py
import numpy as np, pandas as pd
x = [5, 10, 11, 13, 15, 35, 50, 55, 72, 92, 204, 215]
w = (max(x) - min(x)) / 3; print(f"width = (largest - smallest) / number = ({max(x)} - {min(x)}) / 3 = {w:.0f}")
def show(name, boxes): print(name); [print(f"   {str(k):<18}{[v for v, b in zip(x, boxes) if b == k]}") for k in boxes.categories]
show("equal width:", pd.cut(x, 3, precision=0))
show("equal frequency:", pd.qcut(x, 3, precision=0))
```

Output:

```text
width = (largest - smallest) / number = (215 - 5) / 3 = 70
equal width:
   (5.0, 75.0]       [5, 10, 11, 13, 15, 35, 50, 55, 72]
   (75.0, 145.0]     [92]
   (145.0, 215.0]    [204, 215]
equal frequency:
   (4.0, 14.0]       [5, 10, 11, 13]
   (14.0, 61.0]      [15, 35, 50, 55]
   (61.0, 215.0]     [72, 92, 204, 215]
```

(<code>(5.0, 75.0]</code> means: up to and including 75. pandas moves the lowest boundary down by a hair, so that the 5 belongs to it.)

![The same twelve numbers](cs-binning-two.svg)

With <b>equal width</b> nine of twelve numbers land in the first box, because two large ones stretch the scale. With <b>equal frequency</b> there are four each, but the last box reaches from 72 to 215. Neither is "wrong". They answer different questions.

And how badly a single outlier acts:

```py
import numpy as np, pandas as pd
rng = np.random.default_rng(0); income = np.append(rng.normal(3000, 600, 999), 1_000_000)
print("equal width:    ", pd.Series(pd.cut(income, 5, labels=False)).value_counts().reindex(range(5), fill_value=0).tolist()); print("equal frequency:", pd.Series(pd.qcut(income, 5, labels=False)).value_counts().sort_index().tolist())
```

Output:

```text
equal width:     [999, 0, 0, 0, 1]
equal frequency: [200, 200, 200, 200, 200]
```

---

## The other ways

| Way | Boundaries | Good for |
| --- | --- | --- |
| <b>Own boundaries</b> | From the subject: under 18, up to 65, over | Whenever there are any. Always the first choice |
| <b>Equal width</b> | Even | Histograms, evenly spread values |
| <b>Equal frequency</b> | At quantiles | Skewed values, "the top 20%" |
| <b>k-means</b> | Between natural clusters | Values that form groups: [K-Means Clustering](/wiki/computer-science/k-means-clustering) |
| <b>With an eye on the target</b> (supervised) | Where the answer changes most | Scorecards, for instance for loans |

The last one uses a small decision tree. We want boxes for age that tell us as much as possible about whether somebody buys:

```py
import numpy as np, pandas as pd
from sklearn.tree import DecisionTreeClassifier
rng = np.random.default_rng(2); age = rng.integers(16, 80, 3000); chance = np.select([age < 27, age < 45], [.1, .6], .25); buys = rng.random(3000) < chance
tree = DecisionTreeClassifier(max_leaf_nodes=3).fit(age[:, None], buys); cuts = sorted(tree.tree_.threshold[tree.tree_.feature >= 0].tolist()); print("the tree cuts at:", [round(c, 1) for c in cuts], "(true boundaries: 27 and 45)")
for name, b in (("equal width", pd.cut(age, 3, precision=0)), ("by the tree", pd.cut(age, [15] + cuts + [80], precision=0))): print(f"{name:<12}", {str(k): f"{v:.0%}" for k, v in pd.Series(buys).groupby(b, observed=True).mean().items()})
```

Output:

```text
the tree cuts at: [26.5, 44.5] (true boundaries: 27 and 45)
equal width  {'(16.0, 37.0]': '36%', '(37.0, 58.0]': '40%', '(58.0, 79.0]': '25%'}
by the tree  {'(15.0, 26.0]': '9%', '(26.0, 44.0]': '62%', '(44.0, 80.0]': '26%'}
```

But beware: whoever sets the boundaries by the answer must do so <b>only on the training data</b>. Otherwise the answer is already in the boxes: [The Machine Learning Life Cycle](/wiki/computer-science/the-machine-learning-life-cycle).

---

## Smoothing: calming noisy measurements

An older use from data mining: sort the values, put them into boxes, and replace each by something calmer.

```py
import numpy as np
x = sorted([21, 8, 28, 4, 34, 21, 15, 25, 24]); boxes = np.array(x).reshape(3, 3); print("sorted, in threes:", boxes.tolist())
print("by the mean:      ", [[int(b.mean())] * 3 for b in boxes]); print("by the median:    ", [[int(np.median(b))] * 3 for b in boxes])
print("by the nearest edge:", [[int(min((b[0], b[-1]), key=lambda e: abs(v - e))) for v in b] for b in boxes])
```

Output:

```text
sorted, in threes: [[4, 8, 15], [21, 21, 24], [25, 28, 34]]
by the mean:       [[9, 9, 9], [22, 22, 22], [29, 29, 29]]
by the median:     [[8, 8, 8], [21, 21, 21], [28, 28, 28]]
by the nearest edge: [[4, 4, 15], [21, 21, 24], [25, 25, 34]]
```

---

## What it costs

Everything within one box becomes the same. How much disappears depends on the number of boxes:

```py
import numpy as np, pandas as pd
rng = np.random.default_rng(1); x = rng.uniform(0, 10, 2000); y = np.sin(x) * 3 + rng.normal(0, .5, 2000)
def rest(k): b = pd.cut(x, k, labels=False); m = pd.Series(y).groupby(b).transform("mean"); return 1 - ((y - m) ** 2).sum() / ((y - y.mean()) ** 2).sum()
print({f"{k} boxes": f"{rest(k):.0%} explained" for k in (2, 3, 5, 10, 20, 200)}); print("possible at best: about", f"{1 - .25 / y.var():.0%}")
```

Output:

```text
{'2 boxes': '0% explained', '3 boxes': '61% explained', '5 boxes': '59% explained', '10 boxes': '85% explained', '20 boxes': '92% explained', '200 boxes': '95% explained'}
possible at best: about 94%
```

Too few boxes: the pattern is gone. Very many: each box is almost empty, and you learn the noise by heart. That is why <b>200</b> looks better than it is. (A common rule for a histogram is about the square root of the number of values, then try.)

---

## When yes, when no?

| Yes | No |
| --- | --- |
| Reports and charts for people | Before decision trees, forests, boosting: they look for the best boundaries themselves |
| Protecting privacy: age group instead of date of birth | When the exact value is needed later |
| Simple, explainable scorecards | "Because the values look so untidy" |
| Patterns in baskets need words instead of numbers: [The Apriori Algorithm](/wiki/computer-science/the-apriori-algorithm) | |

The sentence "binning prevents overfitting" is only true under conditions. It removes fine details, the false <b>and</b> the true ones.

Always keep the original column.

---

## Common mistakes

- <b>Equal width with outliers.</b>
- <b>Boundaries unclear.</b> Does 30 belong to "20 to 30" or "30 to 40"?
- <b>Boundaries learned from all the data.</b>
- <b>New values outside.</b> The largest in training was 80, now somebody comes who is 91. Leave the ends open.
- <b>Boxes of different width in a histogram</b> without adjusting the height.
- <b>Shifting boundaries until the desired result appears.</b>

---

## Deep dive (interview Q&A)

<toggle>
What is binning?

Dividing a continuous quantity into intervals and replacing each value by its interval.
</toggle>

<toggle>
What is the difference between equal width and equal frequency?

Equal width divides the range of values, equal frequency divides the number of values at quantiles.
</toggle>

<toggle>
Which one copes better with outliers?

Equal frequency, because the boundaries depend on the rank and not on the size.
</toggle>

<toggle>
What is supervised binning?

Setting the boundaries so that the boxes separate the target variable as well as possible, for example with a decision tree.
</toggle>

<toggle>
What is smoothing by bins?

Replacing sorted values in a box by its mean, median or nearest boundary, to reduce noise.
</toggle>

<toggle>
Should one bin before a random forest?

Usually not. The trees choose their own split points, and binning only takes away information.
</toggle>

---

## Interview cheatsheet

- cut = width, qcut = frequency.
- w = (max − min) / k.
- Boundaries from the subject first.
- Learn on training data, ends open.
- Information is lost. Keep the original.

## Where this leads

- [Feature Engineering: Scaling and Transforming](/wiki/computer-science/feature-engineering-scaling-and-transforming): other ways of changing numbers
- [Statistics: Averages, Percentiles and Spread](/wiki/computer-science/statistics-averages-percentiles-and-spread): quantiles
- [Decision Trees](/wiki/computer-science/decision-trees): boundaries from the data
- [KDD: From Raw Data to Knowledge](/wiki/computer-science/kdd-from-raw-data-to-knowledge): the way as a whole

Sources: [pandas, cut and qcut](https://pandas.pydata.org/docs/user_guide/reshaping.html#cut), [scikit-learn, discretisation](https://scikit-learn.org/stable/modules/preprocessing.html#discretization).
