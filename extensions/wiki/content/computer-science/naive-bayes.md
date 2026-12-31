---
title: "Naive Bayes"
slug: "naive-bayes"
section: "Machine Learning & AI"
group: "Supervised Learning"
order: 7014
icon: "📬"
cover: "https://images.unsplash.com/photo-1650197642892-888c103e8f20"
coverPosition: "50%"
---

<callout icon="🕵️" color="orange_bg">
<b>Naive Bayes collects clues. Each clue makes one suspicion a little more likely and the other a little less. In the end the likelier one wins.</b>

- It asks: "how often do I see this clue when the answer is yes, and how often when it is no?"
- "Naive", because it pretends the clues have nothing to do with each other
- Trained in one pass through the data. Good for text, spam filters and as a first try
</callout>


<table-of-contents />

---

## In plain words

A detective has two suspects, the gardener and the cook. She finds clues:

- Earth on the shoe: with the gardener on 9 days out of 10, with the cook on 1 out of 10.
- Smell of garlic: with the gardener on 2 out of 10, with the cook on 8.

She also knows that in the past the gardener was the culprit twice as often. So she multiplies: gardener 2 × 0.9 × 0.2 = 0.36, cook 1 × 0.1 × 0.8 = 0.08. The gardener is 4.5 times as suspicious.

That is all. The starting suspicion is called the <b>prior</b>, the effect of the clues the <b>likelihood</b>, the result the <b>posterior</b>.

Where the comparison stops: a good detective notices that two witnesses are married and tell the same story. Naive Bayes counts them twice.

---

## The formula

<b>P(class | clues) = P(class) × P(clues | class) ÷ P(clues)</b>

Bayes' theorem itself is explained in [Probability and Bayes' Theorem](/wiki/computer-science/probability-and-bayes-theorem). The naive part is this: instead of "how likely is this exact combination of clues?" one simply multiplies the individual ones:

<b>P(clues | class) ≈ P(clue 1 | class) × P(clue 2 | class) × ...</b>

You can leave out the denominator P(clues). It is the same for all classes and does not change who wins.

![Starting suspicion times each clue](cs-bayes-clues.svg)

---

## Worked example: shall we play?

Fourteen days with the weather, and whether people played tennis. A classic from textbooks:

```py
from collections import Counter, defaultdict
days = """sunny hot high no;sunny hot high no;overcast hot high yes;rain mild high yes;rain cool normal yes;rain cool normal no;overcast cool normal yes;sunny mild high no;sunny cool normal yes;rain mild normal yes;sunny mild normal yes;overcast mild high yes;overcast hot normal yes;rain mild high no"""
rows = [d.split() for d in days.split(";")]; label = Counter(r[-1] for r in rows); count = defaultdict(Counter)
for *f, y in rows:
    for i, v in enumerate(f): count[i, y][v] += 1
print("overall:", {y: f"{n}/14" for y, n in label.items()}); print("overcast on days with play:", count[0, "yes"]["overcast"], "of 9 | without:", count[0, "no"]["overcast"], "of 5")
def score(f, smooth):
    s = {}
    for y, n in label.items():
        p = n / 14
        for i, v in enumerate(f): kinds = len({r[i] for r in rows}); p *= (count[i, y][v] + smooth) / (n + smooth * kinds)
        s[y] = p
    t = sum(s.values()); return {y: f"{p / t:.0%}" for y, p in s.items()}
print("sunny, cool, high humidity:           ", score(["sunny", "cool", "high"], 0)); print("overcast, hot, high humidity:         ", score(["overcast", "hot", "high"], 0)); print("the same with smoothing:              ", score(["overcast", "hot", "high"], 1))
```

Output:

```text
overall: {'no': '5/14', 'yes': '9/14'}
overcast on days with play: 4 of 9 | without: 0 of 5
sunny, cool, high humidity:            {'no': '68%', 'yes': '32%'}
overcast, hot, high humidity:          {'no': '0%', 'yes': '100%'}
the same with smoothing:               {'no': '33%', 'yes': '67%'}
```

Read it slowly. The probability of play <b>overall</b> is 9/14 = 64%. When it is overcast, they <b>always</b> played (4 of 4). These two numbers are easily mixed up.

---

## The zero trap

"Overcast" never occurred on a day without play. So the factor is 0, and 0 times anything is 0. However strong the other clues are, this single one kills everything. After fourteen days that is a bold claim.

Remedy: act as if you had seen every value once more than you did (<b>Laplace smoothing</b>). That is the last line. "100%" becomes a more sensible number.

### Logarithms instead of products

If you multiply 500 small numbers, the computer arrives at 0, because it runs out of digits. So you add logarithms:

```py
from math import log
p = 1.0
for _ in range(500): p *= .01
print("product of 500 factors of 0.01:", p, "| sum of the logarithms:", round(500 * log(.01), 1))
```

Output:

```text
product of 500 factors of 0.01: 0.0 | sum of the logarithms: -2302.6
```

---

## Three variants

| Variant | For | Assumption | Example |
| --- | --- | --- | --- |
| <b>Gaussian</b> | Measured values | Bell curve per class | Height, temperature |
| <b>Multinomial</b> | Counts | How often does each word occur? | Texts |
| <b>Bernoulli</b> | Yes or no | Does it occur? <b>Missing</b> also counts as a clue | Short texts, check boxes |

And <b>categorical</b> for words such as sunny, rain, overcast, as above.

### Worked example: sorting messages

```py
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import make_pipeline
import numpy as np
text = ["parcel not arrived", "where is my parcel", "delivery is late again", "package lost by courier", "invoice shows wrong amount", "charged twice on my card", "refund the amount please", "wrong price on invoice", "app crashes at login", "cannot login to the app", "error message after update", "app freezes after update"]
kind = ["delivery"] * 4 + ["money"] * 4 + ["technology"] * 4; m = make_pipeline(CountVectorizer(), MultinomialNB()).fit(text, kind)
for t in ("my parcel is late", "invoice for the parcel is wrong", "update broke the app"): p = m.predict_proba([t])[0]; print(f"{t:<34}", ", ".join(f"{c} {q:.0%}" for c, q in zip(m.classes_, p)))
v, nb = m[0], m[1]; w = np.array(v.get_feature_names_out()); print("strongest words for money:", list(w[(nb.feature_log_prob_[1] - np.delete(nb.feature_log_prob_, 1, 0).max(0)).argsort()[-4:]]))
```

Output:

```text
my parcel is late                  delivery 93%, money 4%, technology 2%
invoice for the parcel is wrong    delivery 35%, money 58%, technology 6%
update broke the app               delivery 4%, money 7%, technology 88%
strongest words for money: ['on', 'invoice', 'amount', 'wrong']
```

Twelve sentences are enough for a usable start. And you can look up <b>why</b> it decided as it did. ("on" is among the strongest words for money purely by chance. With so few examples such things happen. More data, or leaving out filler words, helps.)

---

## Is the naive assumption not simply wrong?

Nearly always. "New" and "Delhi" do not occur independently of each other. Surprisingly, the <b>decision</b> is often right all the same: it is enough if the right class gets the larger number, it need not be the right number.

But the <b>probabilities</b> are often too extreme, because clues are counted several times over:

```py
import numpy as np
from sklearn.naive_bayes import GaussianNB
from sklearn.linear_model import LogisticRegression
rng = np.random.default_rng(0); n = 20000; y = rng.integers(0, 2, n); x = y + rng.normal(0, 1, n)
for copies in (1, 5, 20):
    X = np.column_stack([x + rng.normal(0, .05, n) for _ in range(copies)]); p = GaussianNB().fit(X, y).predict_proba(X)[:, 1]; sure = p > .95
    print(f"the same clue {copies:>2} times: right {np.mean((p > .5) == y):.0%}, claims 'over 95% sure' for {sure.mean():.0%} of cases, of which right: {y[sure].mean() if sure.any() else float('nan'):.0%}")
```

Output:

```text
the same clue  1 times: right 69%, claims 'over 95% sure' for 0% of cases, of which right: 95%
the same clue  5 times: right 69%, claims 'over 95% sure' for 30% of cases, of which right: 77%
the same clue 20 times: right 69%, claims 'over 95% sure' for 44% of cases, of which right: 71%
```

The hit rate stays the same, the self-confidence becomes absurd. If you need honest probabilities, take [Logistic Regression](/wiki/computer-science/logistic-regression) or calibrate afterwards.

---

## Generative or discriminative?

- <b>Naive Bayes</b> learns what a typical spam mail and a typical normal mail <b>look like</b>. It could even produce examples. That is called <b>generative</b>.
- <b>Logistic regression</b> learns only where the <b>boundary</b> lies: <b>discriminative</b>.

With little data the first is often better, with a lot the second.

---

## Strengths and limits

| Good | Not so good |
| --- | --- |
| Trained in one pass, new data simply added | Ignores combinations of clues |
| Copes with thousands of words and few examples | Probabilities too extreme |
| Any number of classes | Only for categories, not for predicting numbers |
| Easy to explain | Doubled columns distort it |

Typical uses: spam, sorting support messages, mood of reviews, a first rough medical assessment, simple recommendations.

---

## Common mistakes

- <b>No smoothing.</b>
- <b>Believing "99.9%".</b>
- <b>Gaussian for counts of words.</b>
- <b>Negative numbers in the multinomial variant.</b> It expects counts.
- <b>Mixing up P(yes | overcast) and P(overcast | yes).</b>

---

## Deep dive (interview Q&A)

<toggle>
Why is Naive Bayes called naive?

It assumes that the features are independent of each other within a class. That is seldom true, but makes the calculation very simple.
</toggle>

<toggle>
What is Laplace smoothing?

You add a small number to every count, so that a value never seen before does not set the entire probability to zero.
</toggle>

<toggle>
Which variants are there?

Gaussian for continuous values, multinomial for counts, Bernoulli for yes-no features.
</toggle>

<toggle>
Why does it work well although the assumption is wrong?

For the decision only the order of the classes counts. Errors often act on all of them in a similar way.
</toggle>

<toggle>
Generative or discriminative?

Generative: it models how the features arise in each class.
</toggle>

---

## Interview cheatsheet

- Prior × clue × clue × ...
- Naive = independent.
- +1 against the zero. Logarithms against tiny numbers.
- Gaussian, multinomial, Bernoulli.
- Trust the order, not the percentage.

## Where this leads

- [Probability and Bayes' Theorem](/wiki/computer-science/probability-and-bayes-theorem): Bayes in detail
- [Metrics for Classification](/wiki/computer-science/metrics-for-classification): how good is the filter?
- [TF-IDF Scoring Explained](/wiki/system-design/tf-idf-scoring-explained): another way of weighing words

Sources: [scikit-learn on Naive Bayes](https://scikit-learn.org/stable/modules/naive_bayes.html). The programs were run in Python.
