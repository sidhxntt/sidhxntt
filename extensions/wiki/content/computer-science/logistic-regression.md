---
title: "Logistic Regression"
slug: "logistic-regression"
section: "Machine Learning & AI"
group: "Supervised Learning"
order: 7012
icon: "🚦"
cover: "https://images.unsplash.com/photo-1597251147933-2473060caa68"
coverPosition: "50%"
---

<callout icon="🚪" color="purple_bg">
<b>Logistic regression answers yes-or-no questions with a probability: "This customer will leave with 73%."</b>

- It adds up weighted clues as a straight line does, and then bends the result into the range 0 to 1
- The bend is called the <b>sigmoid</b>
- <b>You</b> decide from which probability on "yes" applies. 50% is only a habit
</callout>


<table-of-contents />

---

## In plain words

A doorman at a club has a secret points list. Smart shoes +2, knows the DJ +3, already drunk −4. He adds up. At a high score you are almost certainly in, at a low one almost certainly not, and around zero it is a toss-up.

- The points are the <b>weights</b>.
- The sum is the <b>score</b>.
- "Almost certainly" comes from the <b>sigmoid</b>: it turns any score into a probability.

Where the comparison stops: the doorman decides by mood what a point is worth. The model learns the points from thousands of earlier evenings.

---

## Why not simply a straight line?

You write 1 for yes and 0 for no and run a linear regression ([Regression: Predicting a Number](/wiki/computer-science/regression-predicting-a-number)) through it. Two problems:

1. The line goes on for ever. It says "130%" or "−20%". That is not a probability.
2. A single extreme but completely <b>clear</b> case tilts the line and shifts the boundary for all the others.

```py
import numpy as np
from sklearn.linear_model import LinearRegression, LogisticRegression
hours = np.array([1, 2, 3, 4, 5, 6, 7, 8.0]); passed = np.array([0, 0, 0, 0, 1, 1, 1, 1])
def border(m, x, y): m.fit(x[:, None], y); g = np.linspace(0, 40, 4001)[:, None]; p = m.predict_proba(g)[:, 1] if hasattr(m, "predict_proba") else m.predict(g); return g[(p >= .5).argmax(), 0], p
for name, x, y in (("8 pupils", hours, passed), ("plus one who learned for 40 hours", np.append(hours, 40), np.append(passed, 1))):
    a, p = border(LinearRegression(), x, y); b, q = border(LogisticRegression(C=100), x, y); print(f"{name:<35} line: boundary at {a:4.1f} h, highest 'probability' {p.max():.0%} | logistic: boundary {b:.1f} h, highest {q.max():.0%}")
```

Output:

```text
8 pupils                            line: boundary at  4.5 h, highest 'probability' 726% | logistic: boundary 4.5 h, highest 100%
plus one who learned for 40 hours   line: boundary at  5.7 h, highest 'probability' 120% | logistic: boundary 4.5 h, highest 100%
```

The diligent pupil passed. That is no surprise and should not change anything. The straight line is thrown off by it all the same.

---

## The sigmoid

<b>p = 1 ÷ (1 + e⁻ˢ)</b>, where s is the score: b₀ + b₁x₁ + b₂x₂ + ...

![Any score becomes a number between 0 and 1](cs-sigmoid-curve.svg)

```py
from math import exp
for s in (-6, -2, -1, 0, 1, 2, 6): print(f"score {s:>2}: {1 / (1 + exp(-s)):6.1%}")
```

Output:

```text
score -6:   0.2%
score -2:  11.9%
score -1:  26.9%
score  0:  50.0%
score  1:  73.1%
score  2:  88.1%
score  6:  99.8%
```

In the middle it is steep: one more clue counts for a lot there. At the edges flat: someone who is already at 99% is hardly changed by further clues.

---

## Reading the weights: odds

A bookmaker says "3 to 1". Those are <b>odds</b>: p ÷ (1 − p). 75% is 3 to 1.

In logistic regression every weight acts on the odds as a <b>multiplier</b>: one unit more, and the odds are multiplied by e^weight.

```py
import numpy as np
from sklearn.linear_model import LogisticRegression
rng = np.random.default_rng(0); n = 20000; complaints, years = rng.poisson(1, n), rng.uniform(0, 10, n); s = -1 + .7 * complaints - .3 * years; left = rng.random(n) < 1 / (1 + np.exp(-s))
m = LogisticRegression(C=1e6).fit(np.column_stack([complaints, years]), left)
for name, w in zip(("one more complaint", "one more year as a customer"), m.coef_[0]): print(f"{name:<28} weight {w:5.2f}, odds of leaving times {np.exp(w):.2f}")
for c, y in ((0, 5), (3, 5), (3, 0)): print(f"{c} complaints, {y} years: {m.predict_proba([[c, y]])[0, 1]:.0%}")
```

Output:

```text
one more complaint           weight  0.68, odds of leaving times 1.97
one more year as a customer  weight -0.31, odds of leaving times 0.73
0 complaints, 5 years: 8%
3 complaints, 5 years: 39%
3 complaints, 0 years: 75%
```

This is one reason why banks and doctors like the method: you can say <b>why</b>.

Note: "odds times 2" does not mean "probability times 2". 50% becomes 67%, and 1% becomes 2%.

---

## How does it learn?

There is no finished formula as with the straight line. The program begins with weights of zero and improves them step by step so that the right answers receive high probabilities. In the language of [Loss Functions and Cost Functions](/wiki/computer-science/loss-functions-and-cost-functions): it minimises cross-entropy. There is only a single valley, so it always finds the bottom.

```py
import numpy as np
rng = np.random.default_rng(1); X = np.column_stack([np.ones(400), rng.normal(0, 1, (400, 2))]); y = (rng.random(400) < 1 / (1 + np.exp(-(X @ [.5, 2, -1])))).astype(int); w = np.zeros(3)
for i in range(1, 2001):
    p = 1 / (1 + np.exp(-X @ w)); w -= .5 * X.T @ (p - y) / 400                       # the slope is simply: (predicted - real) times the input
    if i in (1, 20, 2000): print(f"step {i:>4}: weights {w.round(2)}, cross-entropy {-np.mean(np.log(np.where(y, p, 1 - p))):.3f}")
print("true weights were [0.5, 2, -1]")
```

Output:

```text
step    1: weights [-0.    0.15 -0.06], cross-entropy 0.693
step   20: weights [ 0.09  1.35 -0.55], cross-entropy 0.445
step 2000: weights [ 0.26  2.34 -0.89], cross-entropy 0.412
true weights were [0.5, 2, -1]
```

---

## The threshold is a decision

The model delivers a probability. When do you act?

```py
import numpy as np
from sklearn.linear_model import LogisticRegression
rng = np.random.default_rng(2); n = 10000; x = rng.normal(0, 1, n); ill = rng.random(n) < 1 / (1 + np.exp(-(1.8 * x - 3))); p = LogisticRegression().fit(x[:, None], ill).predict_proba(x[:, None])[:, 1]
print("threshold   illnesses found   false alarms   cost (missed 100, alarm 5)")
for t in (.05, .1, .2, .5, .8): y = p >= t; print(f"{t:>9.0%} {y[ill].mean():>17.0%} {(y & ~ill).sum():>14} {100 * (ill & ~y).sum() + 5 * (y & ~ill).sum():>16,}")
```

Output:

```text
threshold   illnesses found   false alarms   cost (missed 100, alarm 5)
       5%               92%           3827           28,535
      10%               83%           2354           31,270
      20%               64%           1097           46,885
      50%               28%            158           84,690
      80%                5%             11          110,255
```

If a miss costs twenty times as much as a false alarm, 50% is a bad choice. As a rule of thumb the best threshold is <b>cost of a false alarm ÷ (cost of a false alarm + cost of a miss)</b>, here 5 ÷ 105, about 5%.

---

## Why is it called "regression"?

Because inside it calculates like a regression: a weighted sum delivers a continuous number, namely the (logarithmic) odds. It only becomes a classification when you add a threshold.

### More than two categories

<b>One against the rest</b>, or directly with <b>softmax</b>: every category gets a score, and these are converted so that together they make 100%.

---

## Strengths and limits

| Good | Not so good |
| --- | --- |
| Quick, even with millions of rows | The boundary is a straight line. For curves you have to add columns yourself |
| Probabilities that are usually honest | Combinations ("only if A <b>and</b> B") are not found by itself |
| Can be explained | Inputs should be scaled |
| A good first model | If two classes can be separated perfectly, the weights grow without limit. The built-in penalty prevents this |

In text, with tens of thousands of columns, it is often very hard to beat.

---

## Common mistakes

- <b>50% without thinking.</b>
- <b>Comparing weights without scaling.</b>
- <b>Accuracy with rare events.</b> See [Metrics for Classification](/wiki/computer-science/metrics-for-classification).
- <b>Forgetting that scikit-learn applies a penalty by default</b> (C = 1). For interpreting weights, choose a large C.

---

## Deep dive (interview Q&A)

<toggle>
What does logistic regression predict?

The probability of the class "yes". Only with a threshold does it become a decision.
</toggle>

<toggle>
Why is linear regression unsuitable for classification?

It delivers values outside 0 to 1, and clear extreme cases shift the boundary.
</toggle>

<toggle>
How do you interpret a coefficient?

One unit more multiplies the odds by e^coefficient, all else being equal.
</toggle>

<toggle>
Which loss is minimised?

Cross-entropy, which is the same as finding the most probable weights for the data.
</toggle>

<toggle>
How do you choose the threshold?

By the costs of the two kinds of mistake, or by a required hit rate, on data that were not used for training.
</toggle>

---

## Interview cheatsheet

- Score → sigmoid → probability → threshold.
- e^weight multiplies the odds.
- Cross-entropy, one valley.
- Straight boundary.
- Threshold = cost question.

## Where this leads

- [Metrics for Classification](/wiki/computer-science/metrics-for-classification): evaluating the decision
- [Neural Networks](/wiki/computer-science/neural-networks): many logistic regressions in layers
- [Design Ad Click Aggregation - Data Engineering](/wiki/system-design/design-ad-click-aggregation-data-engineering): predicting clicks at large scale

Sources: [scikit-learn on linear models](https://scikit-learn.org/stable/modules/linear_model.html). The programs were run in Python on made-up data.
