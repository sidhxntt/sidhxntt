---
title: "Loss Functions and Cost Functions"
slug: "loss-functions-and-cost-functions"
section: "Machine Learning & AI"
group: "Supervised Learning"
order: 7011
icon: "💸"
cover: "https://images.unsplash.com/photo-1579373903781-fd5c0c30c4cd"
coverPosition: "50%"
---

<callout icon="🎯" color="orange_bg">
<b>A model learns what you punish. The loss function says how much a mistake costs, and so it decides what the model tries to do.</b>

- <b>Loss</b>: for one example. <b>Cost</b>: the average over all of them
- For numbers: squared or absolute error. For categories: cross-entropy
- What you train with and what you report may be two different things
</callout>


<table-of-contents />

---

## In plain words

In a darts club each player writes down how far each dart was from the bull's eye.

- One dart, 3 cm off: that is the <b>loss</b>.
- The whole evening, on average 4.2 cm: that is the <b>cost</b>.

Now the club decides on a rule. "Every centimetre costs 1." Or: "Centimetres are squared." In the second case one dart in the wall is a disaster, so everyone plays cautiously. In the first case, risky players do quite well. <b>The rule changes the way people play</b>, although the board has stayed the same.

Where the comparison stops: people sometimes play for fun. A model plays exactly to the rule, and nothing else.

---

## Loss, cost, objective

| Word | Means | Example |
| --- | --- | --- |
| Loss function | Error of <b>one</b> example | (real − predicted)² |
| Cost function | Average over <b>all</b> | Mean squared error, MSE |
| Objective function | What is really minimised | Cost + penalty for large weights |

In practice many people say "loss" for all three. Then ask, or look at whether an average is being taken.

By the way: "mean squared error" contains the word mean, so strictly speaking it is a cost. The loss belonging to it is the <b>squared error</b>.

---

## For numbers

![How expensive is a miss?](cs-loss-shapes.svg)

| Loss | Formula for a miss e | Aims at | Behaviour with outliers |
| --- | --- | --- | --- |
| Squared | e² | The <b>mean</b> | Is dragged along |
| Absolute | \|e\| | The <b>median</b> | Stays calm |
| Huber | squared near 0, straight further out | In between | Compromise |
| Quantile | Too low costs more than too high (or the other way round) | For example the 90% point | Adjustable |

### Worked example: one number for all

If you were allowed to give only <b>one</b> single number as the prediction for all cases, which one would be the best? That depends on the rule:

```py
import numpy as np
delivery = np.array([20, 22, 25, 25, 27, 30, 31, 35, 40, 180])             # minutes. Once there was a traffic jam
c = np.linspace(0, 200, 20001)[:, None]; e = delivery - c
best = lambda loss: c[loss.mean(1).argmin(), 0]
print(f"squared:  {best(e ** 2):6.1f}   mean   {delivery.mean():.1f}"); print(f"absolute: {best(np.abs(e)):6.1f}   median {np.median(delivery):.1f}"); print(f"Huber:    {best(np.where(np.abs(e) < 10, e ** 2 / 2, 10 * (np.abs(e) - 5))):6.1f}")
print(f"too early costs nine times as much: {best(np.where(e > 0, .9 * e, -.1 * e)):6.1f}, so nine out of ten customers are not disappointed")
```

Output:

```text
squared:    43.5   mean   43.5
absolute:   27.0   median 28.5
Huber:      29.4
too early costs nine times as much:   40.0, so nine out of ten customers are not disappointed
```

(With an even number of cases every value between the two middle ones, here 27 to 30, is equally good for the absolute error. So 27 and 28.5 do not contradict each other.)

The last line is worth gold in practice. If you promise a delivery time, "on average correct" is the wrong goal. Half of the people would wait longer than promised.

---

## For categories

Is it spam? The model says "80%". If it was spam, that was good. If not, bad. How bad?

<b>Cross-entropy</b> (log loss): <b>loss = −ln(probability that the model gave to the right answer)</b>

```py
from math import log
for p in (.99, .8, .5, .2, .01, .0001): print(f"right answer got {p:>7.2%}: loss {-log(p):5.2f}")
```

Output:

```text
right answer got  99.00%: loss  0.01
right answer got  80.00%: loss  0.22
right answer got  50.00%: loss  0.69
right answer got  20.00%: loss  1.61
right answer got   1.00%: loss  4.61
right answer got   0.01%: loss  9.21
```

Whoever says "99.99% sure" and is wrong pays dearly. So the model learns to be only as sure as it is entitled to be.

### Why not simply count the mistakes?

"Number of wrong answers" is what we are really interested in. But it is a staircase: if you turn a knob a little, mostly nothing changes, and then suddenly it jumps by one. In the fog you feel no slope ([Calculus for ML: Slopes and Gradients](/wiki/computer-science/calculus-for-ml-slopes-and-gradients)). Cross-entropy is smooth, and it notices when 51% becomes 60%.

And why not the squared error?

```py
import numpy as np
sig = lambda z: 1 / (1 + np.exp(-z)); print("the right answer is 1, the model is badly wrong. How strongly is it pulled back?")
for z in (-1, -4, -8): p = sig(z); print(f"it says {p:7.3%}: cross-entropy {abs(p - 1):.4f}, squared error {abs(2 * (p - 1) * p * (1 - p)):.4f}")
```

Output:

```text
the right answer is 1, the model is badly wrong. How strongly is it pulled back?
it says 26.894%: cross-entropy 0.7311, squared error 0.2875
it says  1.799%: cross-entropy 0.9820, squared error 0.0347
it says  0.034%: cross-entropy 0.9997, squared error 0.0007
```

With the squared error the model learns <b>least</b> exactly where it is most wrong. With cross-entropy it learns most there.

### Several categories

The same: minus the logarithm of the probability given to the right category. Language models are trained with it. There the category is the next word, and there are about 100,000 of them: [How Large Language Models Are Trained](/wiki/computer-science/how-large-language-models-are-trained).

### More

- <b>Hinge loss:</b> not only right, but right with a safety margin. The basis of [Support Vector Machines](/wiki/computer-science/support-vector-machines).
- <b>Weighted loss:</b> a missed illness costs 50 times as much as a false alarm. More in [Imbalanced Data and Resampling](/wiki/computer-science/imbalanced-data-and-resampling).
- <b>Focal loss:</b> easy cases count for almost nothing, so that the difficult ones get attention.

---

## Cost of the average, one more time

Training is done with small random groups (<b>batches</b>), and one takes the average of the batch as an estimate for the whole: [Gradient Descent and Optimisers](/wiki/computer-science/gradient-descent-and-optimisers). If you take the <b>sum</b> instead of the average, the size of the steps suddenly depends on the size of the batch. A common, confusing mistake.

---

## Training and reporting

- <b>Train</b> with something that has a slope: cross-entropy.
- <b>Report</b> what people understand: "95% of illnesses found".
- <b>Decide</b> by what counts: money, time, safety.

The three should point in the same direction. If the loss falls but the reported number does not get better, look at the threshold or at the data.

```py
import numpy as np
y = np.array([1, 1, 1, 0, 0, 0]); A, B = np.array([.55, .6, .52, .4, .45, .48]), np.array([.99, .98, .45, .01, .02, .03]); ce = lambda p: -np.mean(y * np.log(p) + (1 - y) * np.log(1 - p))
for n, p in (("cautious", A), ("decided", B)): print(f"{n:<9} loss {ce(p):.2f}, right {np.mean((p > .5) == y):.0%}")
```

Output:

```text
cautious  loss 0.59, right 100%
decided   loss 0.15, right 83%
```

The decided model has a far lower loss and yet gets one more wrong. Neither number is "the truth" on its own.

---

## Common mistakes

- <b>Always squared error out of habit.</b> First think about who is hurt by which mistake.
- <b>Comparing losses of different kinds.</b> 0.3 MSE and 0.3 cross-entropy have nothing in common.
- <b>Logarithm of zero.</b> Use the library function that takes the raw scores. It is numerically stable.
- <b>Only looking at the training loss.</b>

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between a loss function and a cost function?

The loss measures the error of a single example, the cost the average over the data set, often plus a penalty.
</toggle>

<toggle>
When MAE and when MSE?

MSE when large misses are particularly bad, it aims at the mean. MAE when there are outliers or the median is wanted.
</toggle>

<toggle>
Why cross-entropy instead of the squared error for classification?

It gives a strong gradient when the model is confidently wrong. The squared error behind a sigmoid flattens out exactly there.
</toggle>

<toggle>
Why not train directly on accuracy?

It changes in jumps and has no useful gradient.
</toggle>

<toggle>
How do you make the model prefer overestimating?

With an asymmetric loss, for example the quantile loss.
</toggle>

---

## Interview cheatsheet

- Loss: one. Cost: all. Objective: cost + penalty.
- Squared → mean. Absolute → median. Quantile → promise.
- −ln p for the right answer.
- Smooth for training, understandable for reporting.

## Where this leads

- [Gradient Descent and Optimisers](/wiki/computer-science/gradient-descent-and-optimisers): how the cost gets smaller
- [Regularisation: L1, L2 and Elastic Net](/wiki/computer-science/regularisation-l1-l2-and-elastic-net): the penalty in the objective
- [Non-functional Requirements](/wiki/system-design/non-functional-requirements): which goals count in a system at all

Sources: [scikit-learn on metrics and scoring](https://scikit-learn.org/stable/modules/model_evaluation.html). The programs were run in Python.
