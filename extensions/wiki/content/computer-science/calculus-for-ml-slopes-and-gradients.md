---
title: "Calculus for ML: Slopes and Gradients"
slug: "calculus-for-ml-slopes-and-gradients"
section: "Machine Learning & AI"
group: "Maths for ML"
order: 7002
icon: "⛷️"
cover: "https://images.unsplash.com/photo-1624280433509-b01afeaf68e5"
coverPosition: "50%"
---

<callout icon="⛰️" color="blue_bg">
<b>A slope tells you: if I turn this knob a little, how much does the result change? That is the only thing machine learning needs from calculus.</b>

- <b>Derivative</b> = slope at one point
- <b>Gradient</b> = the list of slopes for all knobs. It points uphill, so you walk the other way
- <b>Chain rule</b> = multiply the slopes along the way. That is how deep networks learn
</callout>


<table-of-contents />

---

## In plain words

You are standing on a hill in thick fog and want to get down into the valley. You see nothing. But you feel with your feet in which direction the ground falls. You take a step that way, feel again, take the next step.

- The height is the <b>error</b> of your model.
- Your position is the setting of all its knobs.
- What you feel with your feet is the <b>gradient</b>.

Where the comparison stops: on a hill there are two directions, forwards and sideways. A language model has billions. Nobody can picture that, but the calculation is the same.

---

## The derivative: the slope at one point

You drive 100 km in 2 hours. On average 50 km/h. But what did the speedometer show at 10:14? For that you take a very short stretch: how far in one second? How far in a tenth of a second?

That is a derivative: <b>change of the result divided by a tiny change of the input.</b>

![The slope at one point](cs-tangent-slope.svg)

```py
f = lambda x: x ** 2
for step in (1, .1, .01, .0001): print(f"step {step:<7} slope of x² at x = 3: {(f(3 + step) - f(3)) / step:.4f}")
```

Output:

```text
step 1       slope of x² at x = 3: 7.0000
step 0.1     slope of x² at x = 3: 6.1000
step 0.01    slope of x² at x = 3: 6.0100
step 0.0001  slope of x² at x = 3: 6.0001
```

The smaller the step, the closer to 6. The rule for it is: the derivative of x² is 2x. At 3 that is 6.

What does "6" mean? If you increase x by 0.01, the result goes up by about 0.06. Nothing more.

### The few rules you need

| Function | Derivative | In words |
| --- | --- | --- |
| a fixed number | 0 | Does not change |
| a · x | a | Always equally steep |
| x² | 2x | Steeper the further out |
| xⁿ | n · xⁿ⁻¹ | Bring the power down to the front |
| eˣ | eˣ | Grows as fast as it is large |
| ln x | 1/x | Rises ever more slowly |
| f + g | f′ + g′ | One by one |
| f · g | f′ · g + f · g′ | Change one, keep the other |

You do not have to learn these by heart. Programs apply them for you. You should know <b>what</b> comes out: a slope.

### Where the slope is zero

At the lowest point of a valley the ground is flat: slope 0. But it is also flat on a summit, and on a saddle between two mountains. So "slope 0" means "could be the bottom", not "is the bottom".

---

## Several knobs: partial derivative and gradient

A house price depends on area <b>and</b> age. For each knob you ask on its own: what happens if I turn <b>only this one</b> and hold the others still? That is a <b>partial derivative</b>.

All of them in a list make the <b>gradient</b>. It points in the direction in which it goes up most steeply. The model goes the opposite way.

```py
import numpy as np
def error(w): return (w[0] - 2) ** 2 + 3 * (w[1] + 1) ** 2                    # the lowest point is at (2, -1)
def gradient(w): return np.array([2 * (w[0] - 2), 6 * (w[1] + 1)])
w = np.array([5.0, 2.0])
for step in range(26):
    if step in (0, 1, 2, 5, 25): print(f"step {step:>2}: position {w.round(3)}, error {error(w):8.4f}, gradient {gradient(w).round(2)}")
    w = w - .1 * gradient(w)
```

Output:

```text
step  0: position [5. 2.], error  36.0000, gradient [ 6. 18.]
step  1: position [4.4 0.2], error  10.0800, gradient [4.8 7.2]
step  2: position [ 3.92 -0.52], error   4.3776, gradient [3.84 2.88]
step  5: position [ 2.983 -0.969], error   0.9692, gradient [1.97 0.18]
step 25: position [ 2.011 -1.   ], error   0.0001, gradient [0.02 0.  ]
```

See how the gradient itself becomes smaller the closer you get. So the steps become shorter by themselves. The number 0.1 is the <b>learning rate</b>. More on that in [Gradient Descent and Optimisers](/wiki/computer-science/gradient-descent-and-optimisers).

---

## The chain rule: passing on slopes

Turn the pedals once, and the rear wheel turns three times. Turn the wheel once, and you travel 2 metres. So one turn of the pedals gives 3 × 2 = 6 metres.

That is the chain rule: <b>if one thing depends on the next, multiply the slopes.</b>

A neural network is a long chain: input → layer 1 → layer 2 → ... → error. How much does a knob in layer 1 affect the error? Multiply all the slopes on the way there. Done cleverly from back to front, you need to calculate each piece only once. This is called <b>backpropagation</b>.

### Worked example: a tiny automatic differentiator

This is how the large libraries work inside. Each number remembers what it was made from:

```py
import math
class Num:
    def __init__(s, v, made_from=()): s.v, s.made_from, s.grad = v, made_from, 0.0            # made_from: (parent, slope towards it)
    def __add__(a, b): b = b if isinstance(b, Num) else Num(b); return Num(a.v + b.v, ((a, 1), (b, 1)))
    def __mul__(a, b): b = b if isinstance(b, Num) else Num(b); return Num(a.v * b.v, ((a, b.v), (b, a.v)))
    def tanh(a): t = math.tanh(a.v); return Num(t, ((a, 1 - t * t),))
    def backward(s):
        order, seen = [], set()
        def visit(n):
            if n not in seen: seen.add(n); [visit(p) for p, _ in n.made_from]; order.append(n)
        visit(s); s.grad = 1.0
        for n in reversed(order):
            for p, slope in n.made_from: p.grad += slope * n.grad                               # the chain rule, one line
w, b = Num(.5), Num(-1.0); x, target = 3.0, 1.0
out = (w * x + b).tanh(); miss = out + (-target); err = miss * miss; err.backward()
print(f"output {out.v:.4f}, error {err.v:.4f}"); print(f"slope for w: {w.grad:.4f}, slope for b: {b.grad:.4f}")
E = lambda w, b: (math.tanh(w * x + b) - target) ** 2; h = 1e-6
print(f"checked by tiny steps: {(E(.5 + h, -1) - E(.5, -1)) / h:.4f}, {(E(.5, -1 + h) - E(.5, -1)) / h:.4f}")
```

Output:

```text
output 0.4621, error 0.2893
slope for w: -2.5381, slope for b: -0.8460
checked by tiny steps: -2.5381, -0.8460
```

Both ways give the same. The slope for w is three times that for b, because w is multiplied by x = 3 on the way.

Why not simply use the tiny steps? With a billion knobs you would have to run the entire model a billion times. Backpropagation needs one pass forwards and one backwards.

### When the chain gets long

Multiply 0.25 by itself 20 times. Hardly anything is left. That is what happens to the slopes in deep networks: the early layers learn next to nothing (<b>vanishing gradient</b>). With numbers above 1 the opposite happens, and they explode.

```py
for s in (.25, .9, 1.0, 1.1, 1.5): print(f"slope {s} per layer: after 10 layers {s ** 10:10.4f}, after 50 layers {s ** 50:.2e}")
```

Output:

```text
slope 0.25 per layer: after 10 layers     0.0000, after 50 layers 7.89e-31
slope 0.9 per layer: after 10 layers     0.3487, after 50 layers 5.15e-03
slope 1.0 per layer: after 10 layers     1.0000, after 50 layers 1.00e+00
slope 1.1 per layer: after 10 layers     2.5937, after 50 layers 1.17e+02
slope 1.5 per layer: after 10 layers    57.6650, after 50 layers 6.38e+08
```

Remedies: other activation functions, shortcuts past layers, normalising. See [Neural Networks](/wiki/computer-science/neural-networks) and [LSTMs and GRUs](/wiki/computer-science/lstms-and-grus).

---

## And the integral?

It is the counterpart: adding up instead of measuring slopes. In machine learning you meet it as the <b>area under a curve</b>: a probability is an area ([Probability and Bayes' Theorem](/wiki/computer-science/probability-and-bayes-theorem)), and so is the AUC of a classifier ([Metrics for Classification](/wiki/computer-science/metrics-for-classification)). Computers simply add up narrow strips.

---

## Common mistakes

- <b>Walking uphill.</b> A wrong sign, and the error grows. The gradient points up.
- <b>Confusing a small slope with a small error.</b> You can also be standing on a high plateau.
- <b>Believing every valley is the deepest.</b> There may be several.
- <b>Forgetting to set slopes back to zero.</b> They add up from step to step, as in the program above.

---

## Deep dive (interview Q&A)

<toggle>
What is a gradient?

The list of partial derivatives for all parameters. It points in the direction of the steepest rise of the function.
</toggle>

<toggle>
Why do we need the chain rule in neural networks?

Because the error depends on the early weights only by way of many intermediate steps. The slopes of these steps are multiplied.
</toggle>

<toggle>
What is the difference between numerical and automatic differentiation?

Numerically one takes a tiny step per parameter, slowly and imprecisely. Automatic differentiation applies the exact rules step by step and delivers all slopes in one backward pass.
</toggle>

<toggle>
What does vanishing gradient mean?

Many slopes below 1 are multiplied, so that almost nothing arrives at the front layers, and they hardly learn.
</toggle>

<toggle>
What does a slope of zero tell you?

That you are at a flat place: minimum, maximum or saddle point.
</toggle>

---

## Interview cheatsheet

- Derivative = change ÷ tiny change.
- Gradient points up, so subtract.
- Chain = multiply.
- One pass forwards, one backwards.
- Below 1 vanishes, above 1 explodes.

## Where this leads

- [Gradient Descent and Optimisers](/wiki/computer-science/gradient-descent-and-optimisers): walking down properly
- [Loss Functions and Cost Functions](/wiki/computer-science/loss-functions-and-cost-functions): which hill are we standing on?
- [Vectors, Matrices and Similarity](/wiki/computer-science/vectors-matrices-and-similarity): calculating with whole lists at once

Sources: the examples can be checked by hand. The programs were run in Python.
