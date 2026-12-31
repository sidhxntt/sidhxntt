---
title: "KDD: From Raw Data to Knowledge"
slug: "kdd-from-raw-data-to-knowledge"
section: "Data Mining & Spark"
group: "Data Mining"
order: 8005
icon: "⛏️"
cover: "https://images.unsplash.com/photo-1654784012200-7c28b61ef05b"
coverPosition: "50%"
---

<callout icon="⛏️" color="brown_bg">
<b>KDD is the whole way from a heap of data to a decision. "Data mining" is only one station on it, and by far not the longest.</b>

- Clean → bring together → select → reshape → <b>mine</b> → judge → explain
- It is a <b>loop</b>, not a staircase. Almost always you go back
- The most dangerous station is judging: if you search long enough, you <b>always</b> find something
</callout>


<table-of-contents />

---

## In plain words

<b>Panning for gold.</b>

- You do not wash the whole mountain, you choose a <b>river bend</b>. (Selection)
- You take out branches and rubbish. (Cleaning)
- You shovel sand from several places into one heap. (Integration)
- You sieve it to a fine, even size. (Transformation)
- You <b>pan</b>. (Mining)
- It glitters! Gold or fool's gold? You bite on it. (Evaluation)
- You make a ring of it that somebody wants to wear. (Presentation)

The film only shows the panning. The other six steps are the work.

Where the comparison stops: gold was there before you. A "pattern" can come about by <b>pure chance</b>, only because you looked at so many.

<b>KDD</b> = Knowledge Discovery in Databases. In everyday language people often say "data mining" for the whole.

---

## The seven stations

![The way, and the ways back](cs-kdd-steps.svg)

| Station | Question | Page |
| --- | --- | --- |
| 1. <b>Cleaning</b> | What is wrong or missing? | [Feature Engineering: Cleaning the Data](/wiki/computer-science/feature-engineering-cleaning-the-data) |
| 2. <b>Integration</b> | How do several sources become one? | [Data Wrangling and Web Scraping](/wiki/computer-science/data-wrangling-and-web-scraping) |
| 3. <b>Selection</b> | Which rows and columns matter for the question? | [Feature Selection](/wiki/computer-science/feature-selection) |
| 4. <b>Transformation</b> | Into which form does the method need it? | [Feature Engineering: Scaling and Transforming](/wiki/computer-science/feature-engineering-scaling-and-transforming), [Data Binning](/wiki/computer-science/data-binning) |
| 5. <b>Mining</b> | Which patterns are in there? | below |
| 6. <b>Evaluation</b> | True, new, useful? | below |
| 7. <b>Presentation</b> | Does the boss understand it in one minute? | [Decision Support Systems](/wiki/computer-science/decision-support-systems) |

In many lists it says that for <i>selection</i> one uses neural networks or decision trees. That is a mix-up: those are methods of station 5. Selection first of all means: "for the question about the winter sales I need only the winter."

---

## An example from beginning to end

A bakery with three branches wants to know: <b>does the weather influence what is bought?</b>

```py
import pandas as pd, numpy as np
rng = np.random.default_rng(3); days = pd.date_range("2026-01-01", periods=360)
temp = 11 - 11 * np.cos(np.arange(360) / 365 * 2 * np.pi) + rng.normal(0, 4, 360)
till = pd.DataFrame({"day": np.repeat(days, 3), "branch": ["north", "south", "South "] * 360}); t3 = np.repeat(temp, 3)
till["ice"] = np.clip(rng.poisson(np.clip(t3 * 1.4, 1, None)), 0, None).astype(float); till["bread"] = rng.poisson(60, len(till)).astype(float)
till.loc[rng.choice(len(till), 40, replace=False), "ice"] = np.nan; till.loc[5, "bread"] = 6000
weather = pd.DataFrame({"date": days.strftime("%d.%m.%Y"), "fahrenheit": temp * 9 / 5 + 32})
print("raw:", len(till), "rows, branches:", sorted(till.branch.unique()), "| missing:", int(till.ice.isna().sum()), "| most bread in a day:", int(till.bread.max()))

till["branch"] = till.branch.str.strip().str.lower(); till = till[till.bread < 1000].dropna()                                                # 1 cleaning
weather["day"] = pd.to_datetime(weather.date, format="%d.%m.%Y"); d = till.groupby("day")[["ice", "bread"]].mean().reset_index().merge(weather, on="day")      # 2 integration
d = d[["ice", "bread", "fahrenheit"]]                                                                                                         # 3 selection
d["celsius"] = (d.pop("fahrenheit") - 32) * 5 / 9; d["weather"] = pd.cut(d.celsius, [-50, 8, 18, 50], labels=["cold", "mild", "warm"])        # 4 transformation
print(d.groupby("weather", observed=True)[["ice", "bread"]].mean().round(1).to_string())                                                      # 5 mining
print("connection with temperature: ice", round(d.ice.corr(d.celsius), 2), "| bread", round(d.bread.corr(d.celsius), 2))                       # 6 evaluation
```

Output:

```text
raw: 1080 rows, branches: ['South ', 'north', 'south'] | missing: 40 | most bread in a day: 6000
          ice  bread
weather             
cold      4.0   59.6
mild     18.8   60.0
warm     31.2   59.9
connection with temperature: ice 0.97 | bread 0.02
```

7, presentation: <i>"From about 18 degrees we sell several times as much ice cream. Bread does not care about the weather."</i> One sentence, one consequence: look at the weather forecast when ordering.

Four of the six lines of work were preparation. That is the normal ratio.

---

## What can you look for?

| Kind | Question | Method |
| --- | --- | --- |
| <b>Describe</b> | What does a typical customer look like? | Statistics |
| <b>Classify</b> | Which box does it belong in? | [Decision Trees](/wiki/computer-science/decision-trees), [Naive Bayes](/wiki/computer-science/naive-bayes) |
| <b>Predict</b> | How much? | [Regression: Predicting a Number](/wiki/computer-science/regression-predicting-a-number) |
| <b>Group</b> | Which ones are alike? | [K-Means Clustering](/wiki/computer-science/k-means-clustering), [DBSCAN: Clusters of Any Shape](/wiki/computer-science/dbscan-clusters-of-any-shape) |
| <b>Associate</b> | What is bought together? | [The Apriori Algorithm](/wiki/computer-science/the-apriori-algorithm), [The FP-Growth Algorithm](/wiki/computer-science/the-fp-growth-algorithm) |
| <b>Outliers</b> | What does not fit? | [DBSCAN: Clusters of Any Shape](/wiki/computer-science/dbscan-clusters-of-any-shape) |

---

## Fool's gold

A pattern is worth something only if it is <b>true</b> (also in new data), <b>new</b>, <b>understandable</b> and <b>useful</b>. "Customers who buy a cot often have children" is true, but nobody needs it.

And the most important check: how many things did you try? Here we search for connections in <b>pure random numbers</b>:

```py
import numpy as np
rng = np.random.default_rng(1); target = rng.normal(size=60)
for many in (1, 20, 1000):
    x = rng.normal(size=(many, 60)); r = np.array([np.corrcoef(a, target)[0, 1] for a in x]); k = np.abs(r).argmax()
    new = np.corrcoef(rng.normal(size=60), rng.normal(size=60))[0, 1]; print(f"tried {many:>4}: strongest connection {abs(r[k]):.2f}, 'significant' ones: {int((np.abs(r) > .254).sum()):>2} | the same in new data: {abs(new):.2f}")
```

Output:

```text
tried    1: strongest connection 0.08, 'significant' ones:  0 | the same in new data: 0.14
tried   20: strongest connection 0.25, 'significant' ones:  0 | the same in new data: 0.12
tried 1000: strongest connection 0.37, 'significant' ones: 56 | the same in new data: 0.06
```

With a thousand attempts you find dozens of "significant" connections in <b>noise</b>. So:

- Keep some of the data back, and look there whether the pattern <b>still</b> holds.
- Write down beforehand what you are looking for.
- Say how many things you tried.

---

## The better-known sister: CRISP-DM

In companies a second plan is widespread, <b>CRISP-DM</b> (1999). It adds two things that KDD does not name:

1. <b>Understand the business</b> (at the very beginning!)
2. Understand the data
3. Prepare
4. Model
5. Evaluate
6. <b>Put into use</b>

Most projects do not fail because of the method, but at 1 (nobody asked what the decision would be) or at 6 (nobody uses the result). The modern version for machine learning, with operation and monitoring: [The Machine Learning Life Cycle](/wiki/computer-science/the-machine-learning-life-cycle).

---

## Common mistakes

- <b>Beginning with the method.</b> "Let us do something with AI."
- <b>Underestimating the preparation.</b>
- <b>Connection = cause.</b> Ice cream and sunburn rise together. Neither causes the other.
- <b>Keeping quiet about the attempts</b> that found nothing.
- <b>A 60-page report</b> instead of a sentence with a recommendation.
- <b>Digging through personal data</b> without a legal basis. Collected for one purpose does not mean allowed for every purpose.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between KDD and data mining?

KDD is the whole process from raw data to knowledge. Data mining is the step in which patterns are extracted.
</toggle>

<toggle>
What are the steps?

Cleaning, integration, selection, transformation, mining, evaluation, presentation, with ways back.
</toggle>

<toggle>
What makes a pattern interesting?

It is valid for new data, new, useful and understandable.
</toggle>

<toggle>
What is data dredging?

Testing so many hypotheses that some appear significant by chance.
</toggle>

<toggle>
What is the difference between KDD and CRISP-DM?

CRISP-DM begins with the business question and ends with putting it into use. KDD concentrates on the data process.
</toggle>

<toggle>
What is the difference between supervised and unsupervised mining?

Supervised knows the right answers of the past (classification, regression), unsupervised does not (groups, associations).
</toggle>

---

## Interview cheatsheet

- Clean, integrate, select, transform, mine, evaluate, present.
- Mining is one step of seven.
- Loop, not staircase.
- True, new, useful, understandable.
- Many attempts = false finds.

## Where this leads

- [Types of Data You Can Mine](/wiki/computer-science/types-of-data-you-can-mine): where one can dig
- [Data Wrangling and Web Scraping](/wiki/computer-science/data-wrangling-and-web-scraping): stations 1 and 2 by hand
- [The Apriori Algorithm](/wiki/computer-science/the-apriori-algorithm): a real mining method
- [The Machine Learning Life Cycle](/wiki/computer-science/the-machine-learning-life-cycle): the same with models in operation

Sources: [Fayyad, Piatetsky-Shapiro and Smyth, "From Data Mining to Knowledge Discovery in Databases", 1996](https://doi.org/10.1609/aimag.v17i3.1230), [scikit-learn, common pitfalls](https://scikit-learn.org/stable/common_pitfalls.html).
