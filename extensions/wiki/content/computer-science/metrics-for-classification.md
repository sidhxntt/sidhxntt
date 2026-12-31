---
title: "Metrics for Classification"
slug: "metrics-for-classification"
section: "Machine Learning & AI"
group: "Judging & Tuning Models"
order: 7019
icon: "🩻"
cover: "https://images.unsplash.com/photo-1622828373982-5498a7b2d0a7"
coverPosition: "50%"
---

<callout icon="🎣" color="purple_bg">
<b>"99% right" can be worthless. If 1 in 100 is ill, someone who tells everybody "healthy" is 99% right and finds nobody.</b>

- <b>Precision:</b> when it raises the alarm, how often is it right?
- <b>Recall:</b> of all real cases, how many does it find?
- The two pull against each other. You decide which mistake is worse
</callout>


<table-of-contents />

---

## In plain words

You are fishing with a net in a pond with 100 trout and a lot of old boots.

- With a <b>large</b> net you catch 90 trout and 200 boots. You have nearly all the trout (high <b>recall</b>), but most of the catch is rubbish (low <b>precision</b>).
- With a <b>small</b> net you catch 20 trout and 1 boot. A clean catch (high precision), but 80 trout are still swimming (low recall).

Which one is better? That depends on whether boots cost you anything.

Where the comparison stops: you can throw a boot back. A person who was wrongly told that they are ill has lived through a bad week.

---

## The confusion matrix

Four things can happen:

![Four boxes from which everything else follows](cs-confusion-grid.svg)

| | Really yes | Really no |
| --- | --- | --- |
| <b>Predicted yes</b> | True positive (TP): found | False positive (FP): false alarm, type 1 error |
| <b>Predicted no</b> | False negative (FN): missed, type 2 error | True negative (TN): rightly left alone |

A memory aid: the second word says what the model <b>said</b>, the first whether that was right.

### All measures from four numbers

| Measure | Formula | Question |
| --- | --- | --- |
| Accuracy | (TP + TN) ÷ all | How often right overall? |
| <b>Precision</b> | TP ÷ (TP + FP) | Can I trust an alarm? |
| <b>Recall</b> (sensitivity) | TP ÷ (TP + FN) | How many do I find? |
| Specificity | TN ÷ (TN + FP) | How many healthy people do I leave alone? |
| False positive rate | FP ÷ (FP + TN) | 1 − specificity |
| False negative rate | FN ÷ (FN + TP) | 1 − recall |
| <b>F1</b> | 2 · P · R ÷ (P + R) | Both in one number |

```py
def report(name, tp, fp, fn, tn):
    acc, p, r, s = (tp + tn) / (tp + fp + fn + tn), tp / (tp + fp) if tp + fp else 0, tp / (tp + fn), tn / (tn + fp); f = 2 * p * r / (p + r) if p + r else 0
    print(f"{name:<22} accuracy {acc:5.1%}  precision {p:4.0%}  recall {r:4.0%}  specificity {s:4.0%}  F1 {f:.2f}")
print("10,000 people, 100 of them ill"); report("says 'healthy' always", 0, 0, 100, 9900); report("cautious test", 95, 900, 5, 9000); report("strict test", 60, 30, 40, 9870); report("good test", 85, 60, 15, 9840)
```

Output:

```text
10,000 people, 100 of them ill
says 'healthy' always  accuracy 99.0%  precision   0%  recall   0%  specificity 100%  F1 0.00
cautious test          accuracy 91.0%  precision  10%  recall  95%  specificity  91%  F1 0.17
strict test            accuracy 99.3%  precision  67%  recall  60%  specificity 100%  F1 0.63
good test              accuracy 99.2%  precision  59%  recall  85%  specificity  99%  F1 0.69
```

The first test does nothing at all and has higher accuracy than the second, which finds 95 out of 100. For rare events accuracy is useless: [Imbalanced Data and Resampling](/wiki/computer-science/imbalanced-data-and-resampling).

### Why F1 is not a normal average

With 100% recall and 1% precision the usual average would be 50%. F1 gives 2%. It is only high if <b>both</b> are high. (It is the harmonic mean.)

If recall is more important to you than precision, take <b>F2</b>, the other way round <b>F0.5</b>.

---

## Which mistake is worse?

| Case | Worse | So pay attention to |
| --- | --- | --- |
| Early detection of cancer | Missing one | Recall |
| Spam filter | Important mail in the spam folder | Precision |
| Fraud, checked by hand | Depends: 200 alarms a day can be handled | Precision among the first 200 |
| Smoke detector | Missing one | Recall |
| Automatic account closure | Hitting an innocent person | Precision |

---

## Turning the threshold

Most models give a probability. Where you draw the line determines precision and recall:

```py
import numpy as np
rng = np.random.default_rng(0); y = np.r_[np.ones(500), np.zeros(9500)]; s = np.r_[rng.normal(2, 1, 500), rng.normal(0, 1, 9500)]
print("threshold  precision  recall  alarms")
for t in (0, .5, 1, 1.5, 2, 2.5, 3): a = s > t; print(f"{t:>9} {y[a].mean():>10.0%} {a[y == 1].mean():>7.0%} {a.sum():>7}")
```

Output:

```text
threshold  precision  recall  alarms
        0         9%     98%    5224
      0.5        14%     96%    3489
        1        21%     83%    1940
      1.5        35%     68%     971
        2        53%     48%     452
      2.5        76%     31%     203
        3        90%     17%      94
```

One and the same model. "Has a precision of 80%" says nothing without the recall that goes with it.

### ROC curve and AUC

The <b>ROC curve</b> goes through all thresholds and draws recall against the false positive rate. The area below it is the <b>AUC</b>:

- 1.0: separates perfectly. 0.5: coin toss. Below 0.5: the sign is the wrong way round.

There is a lovely way to read it: <b>the AUC is the probability that a randomly chosen real case gets a higher score than a randomly chosen other one.</b>

```py
import numpy as np
from sklearn.metrics import roc_auc_score, average_precision_score
rng = np.random.default_rng(0)
for ill, healthy in ((5000, 5000), (100, 9900)):
    a, b = rng.normal(1.5, 1, ill), rng.normal(0, 1, healthy); y, s = np.r_[np.ones(ill), np.zeros(healthy)], np.r_[a, b]; pairs = np.mean(rng.choice(a, 200_000) > rng.choice(b, 200_000))
    print(f"{ill:>5} ill of 10,000: ROC-AUC {roc_auc_score(y, s):.3f} (by pairs {pairs:.3f}), area under precision-recall {average_precision_score(y, s):.2f}")
```

Output:

```text
 5000 ill of 10,000: ROC-AUC 0.853 (by pairs 0.852), area under precision-recall 0.85
  100 ill of 10,000: ROC-AUC 0.862 (by pairs 0.861), area under precision-recall 0.14
```

The model is the same in both rows, and so is the ROC-AUC. But for the rare illness, most of the alarms are false. The <b>precision-recall curve</b> shows that. So for rare cases look at it, not at ROC.

### MCC

The <b>Matthews correlation coefficient</b> takes all four boxes into account and runs from −1 to 1, with 0 for guessing. A good single number with uneven classes.

### Four more you will meet

| Measure | What it does | Good for |
| --- | --- | --- |
| <b>Balanced accuracy</b> | Average of the recall of each class: (recall + specificity) ÷ 2 | Rare classes, easy to explain |
| <b>G-mean</b> | √(recall · specificity). Drops to 0 as soon as one class is missed completely | Rare classes |
| <b>Cohen's kappa</b> | How much better than guessing with the same frequencies? 0 = no better, 1 = perfect | Comparing two people, or a person and a model, who label the same things |
| <b>Log loss</b> | Judges the <b>probability</b>, not only yes or no. Smaller is better | Models whose percentages you want to use |

The four tests from above once more:

```py
from math import sqrt
from sklearn.metrics import balanced_accuracy_score, cohen_kappa_score, matthews_corrcoef
def more(name, tp, fp, fn, tn):
    y = [1] * (tp + fn) + [0] * (fp + tn); p = [1] * tp + [0] * fn + [1] * fp + [0] * tn; r, s = tp / (tp + fn), tn / (tn + fp)
    print(f"{name:<22} balanced accuracy {balanced_accuracy_score(y, p):.2f}  G-mean {sqrt(r * s):.2f}  kappa {cohen_kappa_score(y, p):.2f}  MCC {matthews_corrcoef(y, p):.2f}")
more("says 'healthy' always", 0, 0, 100, 9900); more("cautious test", 95, 900, 5, 9000); more("strict test", 60, 30, 40, 9870); more("good test", 85, 60, 15, 9840)
```

Output:

```text
says 'healthy' always  balanced accuracy 0.50  G-mean 0.00  kappa 0.00  MCC 0.00
cautious test          balanced accuracy 0.93  G-mean 0.93  kappa 0.16  MCC 0.29
strict test            balanced accuracy 0.80  G-mean 0.77  kappa 0.63  MCC 0.63
good test              balanced accuracy 0.92  G-mean 0.92  kappa 0.69  MCC 0.70
```

The test that does nothing no longer shines anywhere. But look at the cautious one: 0.93 with balanced accuracy, only 0.16 with kappa. Both are right. The first asks "do you find both groups?", the second also notices the 900 false alarms. So one number is never enough.

<b>Log loss</b> punishes one thing above all: being <b>sure and wrong</b>. Four cases, the first two are really "yes":

```py
from sklearn.metrics import log_loss
for name, p in (("careful", [.8, .7, .3, .2]), ("sure and right", [.99, .98, .02, .01]), ("sure, wrong once", [.99, .01, .02, .01])): print(f"{name:<18} {log_loss([1, 1, 0, 0], p):.2f}")
```

Output:

```text
careful            0.29
sure and right     0.02
sure, wrong once   1.16
```

As a quantity to train with, the same formula is called cross-entropy: [Loss Functions and Cost Functions](/wiki/computer-science/loss-functions-and-cost-functions).

---

## More than two classes

Make one calculation per class, then:

- <b>Macro:</b> average of the classes. Small ones count as much as large ones.
- <b>Weighted:</b> according to size.
- <b>Micro:</b> put all cases into one pot. With one label per case this is the same as accuracy.

The matrix itself is even more useful: it shows <b>what</b> gets mixed up with what.

```py
import numpy as np
from sklearn.metrics import confusion_matrix, f1_score
y = ["cat"] * 50 + ["dog"] * 45 + ["fox"] * 5; p = ["cat"] * 46 + ["dog"] * 4 + ["dog"] * 43 + ["cat"] * 2 + ["dog"] * 4 + ["fox"]
print(confusion_matrix(y, p)); print({a: round(f1_score(y, p, average=a), 2) for a in ("macro", "weighted", "micro")}, "<- the fox is hardly ever recognised, and only 'macro' notices")
```

Output:

```text
[[46  4  0]
 [ 2 43  0]
 [ 0  4  1]]
{'macro': 0.72, 'weighted': 0.89, 'micro': 0.9} <- the fox is hardly ever recognised, and only 'macro' notices
```

---

## Do the percentages hold?

If the model says "70%" a hundred times, it should be right about 70 times. That is called <b>calibrated</b>. AUC does not measure this, because it only looks at the <b>order</b>. If you calculate costs with the probabilities, check it separately.

---

## Common mistakes

- <b>Accuracy for rare events.</b>
- <b>Precision without recall</b>, or the reverse.
- <b>FNR = FN ÷ (FN + TN)</b> is a common slip. The denominator must be all <b>real</b> cases: FN + TP.
- <b>Choosing the threshold on the test set.</b>
- <b>Optimising F1 although the costs are known.</b> Then calculate with the costs: [Logistic Regression](/wiki/computer-science/logistic-regression).

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between precision and recall?

Precision: the share of alarms that were right. Recall: the share of real cases that were found.
</toggle>

<toggle>
Why is accuracy misleading with rare classes?

Always predicting the frequent class gives a high value without finding a single rare case.
</toggle>

<toggle>
What does the AUC mean in words?

The probability that a random positive case is ranked above a random negative one.
</toggle>

<toggle>
ROC or precision-recall curve?

With roughly balanced classes ROC. With rare positives precision-recall, because it shows the false alarms in relation to the hits.
</toggle>

<toggle>
How do you increase recall without a new model?

Lower the threshold. The price is lower precision.
</toggle>

---

## Interview cheatsheet

- Alarm right? Precision. All found? Recall.
- Type 1 false alarm, type 2 missed.
- F1 harmonic, both must be high.
- AUC = order, 0.5 = coin.
- Rare: precision-recall curve, MCC.

## Where this leads

- [Imbalanced Data and Resampling](/wiki/computer-science/imbalanced-data-and-resampling): when one class is rare
- [Evaluating AI Models](/wiki/computer-science/evaluating-ai-models): measuring text models
- [Observability](/wiki/system-design/observability): alarms in operation have precision and recall too

Sources: [scikit-learn on metrics](https://scikit-learn.org/stable/modules/model_evaluation.html). The programs were run in Python on made-up data.
