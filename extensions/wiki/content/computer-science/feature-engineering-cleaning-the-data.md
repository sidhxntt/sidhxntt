---
title: "Feature Engineering: Cleaning the Data"
slug: "feature-engineering-cleaning-the-data"
section: "Machine Learning & AI"
group: "ML Foundations"
order: 7007
icon: "🧽"
cover: "https://images.unsplash.com/photo-1669236767457-e1aa4678eadb"
coverPosition: "50%"
---

<callout icon="🧽" color="blue_bg">
<b>A model believes every number you give it. So before training you deal with three things: gaps, words and outliers.</b>

- <b>Gaps:</b> ask why something is missing first. Then fill it in and note that you did
- <b>Words</b> become numbers: in order (small, medium, large) or as yes-no columns (red, blue)
- <b>Outliers:</b> a typing error gets corrected, a genuine rarity stays
</callout>


<table-of-contents />

---

## In plain words

You inherit your grandmother's recipe collection. On one card the amount of flour is smudged. On another it says "a cup", on the next "250 g". And one demands "20 kg of salt".

- Smudged: a <b>missing value</b>. You could throw the card away, look at similar recipes, or guess and put a question mark next to it.
- "Cup" and "g": <b>words</b> which you have to turn into comparable numbers.
- 20 kg of salt: an <b>outlier</b>. Obviously 20 g were meant. But "20 eggs" may be right, for a wedding cake.

Where the comparison stops: you smile at 20 kg of salt. A program cooks it.

A table for machine learning has one row per case and one column per property. The columns are called <b>features</b>. To improve them is <b>feature engineering</b>.

---

## 1. Missing values

### First ask: why?

| Kind | Example | What follows |
| --- | --- | --- |
| By chance | A sensor failed for a second | Fill it in, no problem |
| Explained by other columns | Younger people state their income less often | Fill it in with the help of these columns |
| <b>Because</b> of the value itself | People with a very high income say nothing | Dangerous. The gap itself is information |

### Then act

1. <b>Delete rows</b>, if there are only a few and by chance.
2. <b>Delete the column</b>, if almost everything is missing. Never because of a handful of gaps: with 10,000 rows and one empty field you would throw away 9,999 good values.
3. <b>Fill in:</b> median for numbers (the mean is spoiled by outliers), the most frequent value or "unknown" for categories.
4. <b>Fill in plus a flag column</b> "was missing". Often the best choice, because the model then knows both.
5. <b>Estimate</b> from the other columns (nearest neighbours, a small model).

```py
import numpy as np
from sklearn.linear_model import LinearRegression
from sklearn.model_selection import cross_val_score
rng = np.random.default_rng(0); n = 4000; income = rng.lognormal(3.5, .5, n); age = rng.uniform(20, 70, n)
spend = .3 * income + .1 * age + rng.normal(0, 3, n); seen = income.copy(); seen[(income > 45) & (rng.random(n) < .7)] = np.nan     # the rich keep quiet
gap = np.isnan(seen); med = np.where(gap, np.nanmedian(seen), seen); score = lambda *c: -cross_val_score(LinearRegression(), np.column_stack(c), spend, cv=5, scoring="neg_mean_absolute_error").mean()
print(f"{gap.mean():.0%} missing | true mean {income.mean():.1f}, mean of what is there {np.nanmean(seen):.1f}")
print(f"column dropped:          wrong by {score(age):.2f}"); print(f"filled with the median:  wrong by {score(med, age):.2f}"); print(f"median + 'was missing':  wrong by {score(med, gap, age):.2f}"); print(f"if nothing were missing: wrong by {score(income, age):.2f}")
```

Output:

```text
18% missing | true mean 37.2, mean of what is there 31.3
column dropped:          wrong by 5.00
filled with the median:  wrong by 3.88
median + 'was missing':  wrong by 2.79
if nothing were missing: wrong by 2.38
```

The flag wins clearly here, because the silence itself says something.

Important: calculate the median <b>only from the training data</b>, and then use the same number for the test and in operation. Otherwise the test set leaks into the training: [The Machine Learning Life Cycle](/wiki/computer-science/the-machine-learning-life-cycle).

---

## 2. Words become numbers

### There is an order: ordinal encoding

never = 0, rarely = 1, often = 2, always = 3. The numbers respect the order.

### There is no order: one-hot encoding

red, blue, green. If you write 0, 1, 2, you are claiming that green is twice blue. So each colour gets a column of its own with yes or no:

![One column becomes three](cs-one-hot.svg)

```py
import pandas as pd, numpy as np
from sklearn.preprocessing import OneHotEncoder
from sklearn.linear_model import LinearRegression
rng = np.random.default_rng(1); city = rng.choice(["Delhi", "Mumbai", "Pune"], 600); rent = pd.Series(city).map({"Delhi": 30, "Mumbai": 55, "Pune": 25}).to_numpy() + rng.normal(0, 2, 600)
num = pd.Series(city).map({"Delhi": 0, "Mumbai": 1, "Pune": 2}).to_numpy()[:, None]; enc = OneHotEncoder(handle_unknown="ignore", sparse_output=False).fit(city[:, None]); hot = enc.transform(city[:, None])
for name, X in (("0, 1, 2", num), ("one-hot", hot)): print(f"{name:<8} wrong by {np.abs(LinearRegression().fit(X, rent).predict(X) - rent).mean():.1f}")
print("a city never seen before becomes:", enc.transform([["Goa"]])[0])
```

Output:

```text
0, 1, 2  wrong by 12.2
one-hot  wrong by 1.6
a city never seen before becomes: [0. 0. 0.]
```

### Many categories

10,000 postcodes would give 10,000 columns. Alternatives:

- Group rare ones as "other".
- <b>Count encoding:</b> how often does it occur?
- <b>Target encoding:</b> the average result for this category. Effective, and a classic source of leaks: calculate it only from <b>other</b> rows, and pull rare categories towards the overall average.
- Boosted trees such as LightGBM and CatBoost can take categories directly.
- For words and products: embeddings, [Embeddings & Vector Search](/wiki/system-design/embeddings-vector-search).

---

## 3. Outliers

### Finding them

- <b>Z-value:</b> how many standard deviations from the mean? Above 3 is suspicious. Weakness: the outlier inflates the standard deviation and hides itself.
- <b>Box plot rule (IQR):</b> further than 1.5 times the box length outside the box. Harder to fool, because it works with quartiles.
- <b>Isolation Forest:</b> separates points by random cuts. Whoever stands alone is separated after a few cuts. Works for many columns at once.

```py
import numpy as np
from sklearn.ensemble import IsolationForest
v = np.array([48, 50, 51, 52, 49, 53, 47, 50, 400.0]); z = (v - v.mean()) / v.std(); q1, q3 = np.percentile(v, [25, 75]); lo, hi = q1 - 1.5 * (q3 - q1), q3 + 1.5 * (q3 - q1)
print(f"z-value of 400: {z[-1]:.2f}, so by the rule of 3: {'outlier' if z[-1] > 3 else 'NOT FOUND'}"); print(f"box plot: allowed {lo:.0f} to {hi:.0f}, outside: {v[(v < lo) | (v > hi)]}")
rng = np.random.default_rng(0); h = rng.normal(170, 8, 500); X = np.vstack([np.column_stack([h, h - 100 + rng.normal(0, 5, 500)]), [[190, 55]]]); s = IsolationForest(random_state=0).fit(X).score_samples(X)
print(f"190 cm and 55 kg: each normal on its own (z {(190 - X[:, 0].mean()) / X[:, 0].std():.1f} and {(55 - X[:, 1].mean()) / X[:, 1].std():.1f}), together rank {int((s < s[-1]).sum()) + 1} of 501 most conspicuous")
```

Output:

```text
z-value of 400: 2.83, so by the rule of 3: NOT FOUND
box plot: allowed 44 to 56, outside: [400.]
190 cm and 55 kg: each normal on its own (z 2.5 and -1.5), together rank 6 of 501 most conspicuous
```

Two lessons: in a small set the z-value cannot find even a huge outlier. And some are only visible when you look at <b>two</b> columns together.

### And then?

1. <b>Ask first.</b> Is it an error (age 999) or reality (a big customer)?
2. Error: correct it or treat it as missing.
3. Real, but it disturbs: cap it (<b>winsorise</b>), take the logarithm ([Feature Engineering: Scaling and Transforming](/wiki/computer-science/feature-engineering-scaling-and-transforming)), or use a method that does not mind, such as trees.
4. Real and important: keep it. With fraud the outliers are what you are looking for.
5. Two different worlds: two models, for private and for business customers.

---

## 4. What else belongs to it

- <b>Duplicates</b>, exact and nearly the same ("Mueller", "Müller").
- <b>Units:</b> metres and feet in one column.
- <b>Spellings:</b> "Delhi", "delhi ", "New Delhi".
- <b>Dates</b> as text, in three formats and time zones.
- <b>Impossible things:</b> end before start, negative age.

And you can build <b>new</b> columns that help the model: from the date the weekday, from two addresses the distance, from price and area the price per square metre. A good column often brings more than a better algorithm.

---

## Everything in one pipeline

```py
import numpy as np, pandas as pd
from sklearn.pipeline import make_pipeline
from sklearn.compose import make_column_transformer
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import OneHotEncoder
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_score
rng = np.random.default_rng(0); n = 1500; df = pd.DataFrame({"age": rng.uniform(18, 80, n), "city": rng.choice(["Delhi", "Pune", "Goa"], n)}); y = (df.age / 80 + (df.city == "Goa") * .4 + rng.normal(0, .2, n) > .75).astype(int)
df.loc[rng.random(n) < .1, "age"] = np.nan; df.loc[rng.random(n) < .1, "city"] = np.nan
prep = make_column_transformer((SimpleImputer(strategy="median", add_indicator=True), ["age"]), (make_pipeline(SimpleImputer(strategy="constant", fill_value="unknown"), OneHotEncoder(handle_unknown="ignore")), ["city"]))
model = make_pipeline(prep, LogisticRegression()); print(f"right in {cross_val_score(model, df, y, cv=5).mean():.0%} of cases"); print("one new, incomplete row:", model.fit(df, y).predict(pd.DataFrame({"age": [np.nan], "city": ["Atlantis"]})))
```

Output:

```text
right in 80% of cases
one new, incomplete row: [1]
```

In a <b>pipeline</b> cleaning and model are one thing. In each fold the median is calculated anew from the training part only. No leak, and in operation exactly the same runs as in training.

---

## Common mistakes

- <b>Gaps as 0 or -1</b> without a flag. The model takes that for a genuine value.
- <b>Deleting all incomplete rows</b> and wondering why only a third is left.
- <b>Numbering colours.</b>
- <b>Deleting outliers until the result fits.</b> That is embellishing.
- <b>Cleaning before splitting.</b>

---

## Deep dive (interview Q&A)

<toggle>
How do you handle missing values?

Clarify why they are missing, then depending on the amount and the reason delete, fill in with the median or mode, add a flag, or estimate from other columns. Learn the values only from the training data.
</toggle>

<toggle>
When one-hot and when ordinal encoding?

Ordinal if the categories have a natural order. One-hot if not, and if there are not too many.
</toggle>

<toggle>
What is dangerous about target encoding?

It uses the result. If a row's own result flows into its feature, the model sees the solution.
</toggle>

<toggle>
Why is the IQR more robust than the z-value?

Quartiles hardly react to extreme values. Mean and standard deviation are pulled along by the outlier itself.
</toggle>

<toggle>
Do you always delete outliers?

No. Errors are corrected, genuine extremes are kept, capped or modelled separately.
</toggle>

---

## Interview cheatsheet

- Why is it missing? Fill in + flag.
- Order → numbers. No order → one-hot.
- IQR before z-value. Several columns: Isolation Forest.
- Everything learned from training data only.
- Pipeline.

## Where this leads

- [Feature Engineering: Scaling and Transforming](/wiki/computer-science/feature-engineering-scaling-and-transforming): scaling and reshaping
- [Data Quality & Data Contracts](/wiki/system-design/data-quality-data-contracts): the same questions for whole data pipelines
- [Data Wrangling and Web Scraping](/wiki/computer-science/data-wrangling-and-web-scraping): tidying up large tables

Sources: [scikit-learn on imputation](https://scikit-learn.org/stable/modules/impute.html), [on preprocessing](https://scikit-learn.org/stable/modules/preprocessing.html). The programs were run in Python with scikit-learn on made-up data.
