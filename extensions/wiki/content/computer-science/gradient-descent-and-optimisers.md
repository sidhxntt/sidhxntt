---
title: "Gradient Descent and Optimisers"
slug: "gradient-descent-and-optimisers"
section: "Machine Learning & AI"
group: "Deep Learning"
order: 7030
icon: "⛰️"
cover: "https://images.unsplash.com/photo-1561525125-914792b0fe99"
coverPosition: "50%"
---

<callout icon="🏔️" color="green_bg">
<b>Gradient descent finds low ground in the fog: feel the slope, take a step downhill, repeat.</b>

- The <b>learning rate</b> is the length of the step. The most important number of all
- <b>Mini-batches</b>: feel the slope with a small sample, not with all the data
- <b>Adam</b> is a good default: it has momentum, and its own step length for each knob
</callout>


<table-of-contents />

---

## In plain words

You stand on a mountain in the fog and want to reach the valley. You feel the slope with your feet and go downhill.

- <b>Steps too small:</b> it is dark before you are down.
- <b>Steps too large:</b> you leap across the valley and land higher up on the other side.
- <b>Right:</b> long ones at first, shorter ones later.

And there are clever ways of walking. Take a sledge instead, and you will not get stuck in every hollow (<b>momentum</b>). Look one step ahead before you steer (<b>Nesterov</b>). Take short steps in steep directions and long ones in flat ones (<b>Adam</b>).

Where the comparison stops: a mountain has two directions. A network has millions, and nobody can see from above whether there is a deeper valley next door. It finds <b>a</b> low point, not necessarily the lowest one.

---

## The rule

<b>new = old − learning rate × slope</b>

What a slope (gradient) is: [Calculus for ML: Slopes and Gradients](/wiki/computer-science/calculus-for-ml-slopes-and-gradients). Minus, because the gradient points uphill.

![Too small, right, too large](cs-learning-rates.svg)

```py
f = lambda x: x ** 2; slope = lambda x: 2 * x
for lr in (.01, .1, .5, .95, 1.1):
    x, way = 10.0, []
    for _ in range(20): way.append(x); x -= lr * slope(x)
    print(f"learning rate {lr:<4}: " + ", ".join(f"{v:.1f}" for v in way[:5]) + f" ... after 20 steps {x:.4g}")
```

Output:

```text
learning rate 0.01: 10.0, 9.8, 9.6, 9.4, 9.2 ... after 20 steps 6.676
learning rate 0.1 : 10.0, 8.0, 6.4, 5.1, 4.1 ... after 20 steps 0.1153
learning rate 0.5 : 10.0, 0.0, 0.0, 0.0, 0.0 ... after 20 steps 0
learning rate 0.95: 10.0, -9.0, 8.1, -7.3, 6.6 ... after 20 steps 1.216
learning rate 1.1 : 10.0, -12.0, 14.4, -17.3, 20.7 ... after 20 steps 383.4
```

At 1.1 every step overshoots further than the one before. In training you see that as a loss which suddenly becomes gigantic or <code>nan</code>.

---

## All, one, or some?

| | Slope calculated from | Per epoch | Way |
| --- | --- | --- | --- |
| <b>Batch</b> gradient descent | <b>All</b> examples | 1 step | Calm, expensive |
| <b>Stochastic</b> (SGD) | <b>One</b> example | n steps | Wild zigzag |
| <b>Mini-batch</b> | 32 to some thousands | n ÷ batch size | A good compromise. This is what people nearly always mean today |

```py
import numpy as np
rng = np.random.default_rng(0); n = 10_000; X = rng.normal(0, 1, (n, 20)); w0 = rng.normal(0, 1, 20); y = X @ w0 + rng.normal(0, .5, n)
def run(batch, lr, budget=30_000):
    w, seen, r = np.zeros(20), 0, np.random.default_rng(1)
    while seen < budget: i = r.integers(0, n, batch) if batch < n else slice(None); w -= lr * X[i].T @ (X[i] @ w - y[i]) / batch; seen += batch
    return seen // batch, np.linalg.norm(w - w0)
print("everyone may look at 30,000 examples")
for name, b, lr in (("all at once", n, .5), ("one at a time", 1, .005), ("groups of 64", 64, .1)): s, d = run(b, lr); print(f"{name:<14} {s:>6} steps, distance from the target {d:.3f}")
```

Output:

```text
everyone may look at 30,000 examples
all at once         3 steps, distance from the target 0.710
one at a time   30000 steps, distance from the target 0.109
groups of 64      469 steps, distance from the target 0.076
```

With the same amount of work, small groups get much further than "all at once". The slope from 64 examples is not exact, but good enough. And graphics processors calculate 64 almost as quickly as one.

The slight wobbling even has an advantage: it shakes the search out of small hollows.

---

## The clever methods

The problem: a long, narrow valley. Steep across, almost flat lengthways. The simple method bounces from wall to wall and hardly gets ahead.

![A narrow valley, three ways of walking](cs-optimizer-paths.svg)

| Method | Idea | Formula, simplified |
| --- | --- | --- |
| <b>Momentum</b> | A heavy ball: averages the last slopes. Zigzag cancels out, the common direction adds up | v ← βv + (1−β)g, then w ← w − αv. β about 0.9 |
| <b>Nesterov</b> (NAG) | Momentum, but the slope is measured where the swing will carry you | Slope at w − βv |
| <b>Adagrad</b> | A step length of its own for each knob. Whoever has moved a lot gets shorter steps | w ← w − α g ÷ √(sum of all g²) |
| <b>RMSprop</b> | Like Adagrad, but forgets old values. So the steps do not shrink towards zero | average of g² instead of the sum |
| <b>Adam</b> | Momentum + RMSprop, with a correction for the start | m̂ ÷ √v̂ |
| <b>AdamW</b> | Adam with weight decay done properly. The standard for transformers | |

```py
import numpy as np
g = lambda w: np.array([.02 * w[0], 2 * w[1]]); f = lambda w: .01 * w[0] ** 2 + w[1] ** 2                         # one hundred times steeper across than along
def walk(kind, lr, steps=200):
    w, v, s = np.array([-10.0, 1.0]), np.zeros(2), np.zeros(2)
    for t in range(1, steps + 1):
        d = g(w - .9 * v) if kind == "Nesterov" else g(w)
        if kind == "simple": w = w - lr * d
        elif kind in ("Momentum", "Nesterov"): v = .9 * v + lr * d; w = w - v
        elif kind == "Adagrad": s += d ** 2; w = w - lr * d / (np.sqrt(s) + 1e-8)
        elif kind == "RMSprop": s = .9 * s + .1 * d ** 2; w = w - lr * d / (np.sqrt(s) + 1e-8)
        else: v = .9 * v + .1 * d; s = .999 * s + .001 * d ** 2; w = w - lr * (v / (1 - .9 ** t)) / (np.sqrt(s / (1 - .999 ** t)) + 1e-8)
    return f(w)
print("height at the start: 2.0. After 200 steps:")
for k, rates in (("simple", (.1, .5, .9)), ("Momentum", (.05, .1, .3)), ("Nesterov", (.05, .1, .3)), ("Adagrad", (.5, 1, 2)), ("RMSprop", (.01, .05, .1)), ("Adam", (.05, .1, .5))): b = min(rates, key=lambda r: walk(k, r)); print(f"{k:<9} {walk(k, b):.6f}  (best of three learning rates: {b})")
```

Output:

```text
height at the start: 2.0. After 200 steps:
simple    0.000699  (best of three learning rates: 0.9)
Momentum  0.000000  (best of three learning rates: 0.3)
Nesterov  0.000000  (best of three learning rates: 0.3)
Adagrad   0.000000  (best of three learning rates: 2)
RMSprop   0.002484  (best of three learning rates: 0.1)
Adam      0.000000  (best of three learning rates: 0.5)
```

Every one of the six comes down. Two are not quite at the bottom: the simple method, because the steep direction limits its step length, and RMSprop, because its steps do not get smaller by themselves, so it keeps hopping around the lowest point. That is why one lowers the learning rate towards the end.

---

## Methods that also know the curvature

The slope says <b>which way</b>. The curvature (second derivative, the <b>Hessian matrix</b>) says <b>how far</b>.

- <b>Newton's method:</b> w ← w − H⁻¹g. In a bowl-shaped valley it arrives in <b>one</b> step. But H has n × n entries: for a million weights a million million. Impossible.
- <b>L-BFGS:</b> estimates the curvature from the last ten or so steps instead of storing it. Excellent for small and medium models with calm slopes. scikit-learn uses it for logistic regression.
- <b>Conjugate gradient:</b> chooses each new direction so that it does not spoil what has already been achieved. For large, sparse systems of equations.

```py
import numpy as np
from scipy.optimize import minimize
H = np.diag([.02, 2.0]); w = np.array([-10.0, 1.0]); print("Newton, one single step:", (w - np.linalg.inv(H) @ (H @ w)).round(6))
rosen = lambda w: (1 - w[0]) ** 2 + 100 * (w[1] - w[0] ** 2) ** 2; grad = lambda w: np.array([-2 * (1 - w[0]) - 400 * w[0] * (w[1] - w[0] ** 2), 200 * (w[1] - w[0] ** 2)])
for m in ("CG", "L-BFGS-B"): r = minimize(rosen, [-1.2, 1], jac=grad, method=m); print(f"curved valley with {m:<9}: arrived at {r.x.round(3)} after {r.nit} steps")
w = np.array([-1.2, 1.0]); k = 0
while rosen(w) > 1e-6 and k < 200_000: w -= .001 * grad(w); k += 1
print(f"curved valley, simple descent : arrived at {w.round(3)} after {k:,} steps")
```

Output:

```text
Newton, one single step: [0. 0.]
curved valley with CG       : arrived at [1. 1.] after 36 steps
curved valley with L-BFGS-B : arrived at [1. 1.] after 36 steps
curved valley, simple descent : arrived at [0.999 0.998] after 15,068 steps
```

Why are these not used for large networks? They need calm, exact slopes. With small random groups they get confused.

---

## The learning rate in practice

- <b>Try powers of ten:</b> 0.1, 0.01, 0.001, 0.0001. For Adam 0.001 is a good start, for adapting finished models about 0.00002.
- <b>Warm-up:</b> begin tiny and increase. Important with transformers.
- <b>Decay:</b> become smaller and smaller towards the end, for example along a cosine curve.
- <b>Gradient clipping:</b> if a slope is far too long, cut it off: [Recurrent Neural Networks (RNNs)](/wiki/computer-science/recurrent-neural-networks-rnns).

| What you see | Probable cause |
| --- | --- |
| Loss falls extremely slowly | Learning rate too small |
| Loss jumps up and down | Too large, or batch too small |
| Loss becomes <code>nan</code> | Far too large |
| Training falls, validation rises | Overfitting, not a question of the learning rate |

---

## Does it get stuck?

People used to be afraid of <b>local minima</b>. In networks with many dimensions <b>saddle points</b> are more frequent: flat, but there is still a way down somewhere. Momentum and noise help to get past. And most low points are similarly good.

Linear and logistic regression have only <b>one</b> valley (they are <b>convex</b>). There it always finds the best solution.

---

## Common mistakes

- <b>Unscaled inputs.</b> They make narrow valleys: [Feature Engineering: Scaling and Transforming](/wiki/computer-science/feature-engineering-scaling-and-transforming).
- <b>Doubling the batch and leaving the learning rate as it is.</b> The two belong together.
- <b>Not setting the slopes back to zero</b> between two steps.
- <b>Trying optimisers before the learning rate.</b> It matters more than the choice of method.

---

## Deep dive (interview Q&A)

<toggle>
What does gradient descent do?

It changes the parameters repeatedly in the direction opposite to the gradient of the cost, with a step length given by the learning rate.
</toggle>

<toggle>
What is the difference between batch, stochastic and mini-batch descent?

The number of examples from which each gradient is calculated: all, one, or a small group.
</toggle>

<toggle>
What does momentum bring?

It averages past gradients. This damps swinging and speeds up movement in a constant direction.
</toggle>

<toggle>
How does Adam work?

It keeps moving averages of the gradient and of its square, corrects them for the start, and divides the one by the root of the other. So each parameter has its own step length.
</toggle>

<toggle>
Why not use Newton's method for deep learning?

The matrix of second derivatives is far too large, and the noisy gradients from mini-batches make it unreliable.
</toggle>

---

## Interview cheatsheet

- w ← w − α g.
- Mini-batch is the norm.
- Momentum: averages. RMSprop: scales. Adam: both.
- Learning rate first, in powers of ten.
- One low point, not necessarily the lowest.

## Where this leads

- [Neural Networks](/wiki/computer-science/neural-networks): where the slopes come from
- [How Large Language Models Are Trained](/wiki/computer-science/how-large-language-models-are-trained): the same with billions of knobs
- [Fan-Out/Fan-In Pattern](/wiki/system-design/fan-out-fan-in-pattern): calculating slopes on many machines and averaging them

Sources: [scikit-learn on stochastic gradient descent](https://scikit-learn.org/stable/modules/sgd.html), [Adam paper](https://arxiv.org/abs/1412.6980). The programs were run in Python.
