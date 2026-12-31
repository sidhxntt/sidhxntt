---
title: "Neural Networks"
slug: "neural-networks"
section: "Machine Learning & AI"
group: "Deep Learning"
order: 7029
icon: "🧠"
cover: "https://images.unsplash.com/photo-1609705024873-7add858e3036"
coverPosition: "50%"
---

<callout icon="🕸️" color="purple_bg">
<b>A neural network is a lot of small calculators in layers. Each adds up its inputs with weights, bends the result a little, and passes it on.</b>

- One neuron alone can only draw a straight line. The <b>bend</b> (activation) and the <b>layers</b> make it capable of anything
- Learning means: calculate forwards, measure the error, pass it back, turn every weight a little
- It has as much to do with a brain as an aeroplane with a bird
</callout>


<table-of-contents />

---

## In plain words

A company decides whether to launch a product. Nobody decides alone. In the first row sit people who each look at only a few things: one at price and costs, one at the competition. They pass their assessment to the second row. There, people sit who combine these assessments. At the end the boss listens to three voices and says yes or no.

After the launch it turns out: it was wrong. Now the boss goes back: "You advised me badly, I will listen to you less." They, in turn, go back to the first row and say the same.

- Each person is a <b>neuron</b>.
- How much one listens to somebody is a <b>weight</b>.
- Going back with the blame is called <b>backpropagation</b>.

Where the comparison stops: people have opinions and knowledge. A neuron only has numbers, and it does not know what they are about.

---

## One neuron

![Add up with weights, then bend](cs-neuron.svg)

<b>output = f(w₁x₁ + w₂x₂ + ... + b)</b>

- <b>x:</b> the inputs
- <b>w:</b> the weights. How important is this input?
- <b>b</b> (bias): the starting value, how easily it reacts. Shifts the bend left or right, like the intercept of a line
- <b>f:</b> the activation function, the bend

With a sigmoid as f this is exactly a [Logistic Regression](/wiki/computer-science/logistic-regression). The first neuron, the <b>perceptron</b>, dates from 1958 and had a hard switch instead of a gentle bend.

---

## Why the bend is indispensable

Without f, every layer is only multiplication and addition. And several of those one after another can always be combined into <b>one</b>. A hundred layers would be worth as much as a single one.

```py
import numpy as np
rng = np.random.default_rng(0); A, B, x = rng.normal(0, 1, (3, 4)), rng.normal(0, 1, (4, 2)), rng.normal(0, 1, (5, 3))
print("two layers without a bend = one layer:", np.allclose(x @ A @ B, x @ (A @ B))); print("with a bend in between:               ", np.allclose(np.maximum(0, x @ A) @ B, np.maximum(0, x) @ (A @ B)))
```

Output:

```text
two layers without a bend = one layer: True
with a bend in between:                False
```

![The usual bends](cs-activations.svg)

| Function | Formula | Remark |
| --- | --- | --- |
| Sigmoid | 1/(1+e⁻ˣ) | 0 to 1. Today mostly only at the very end for yes or no |
| Tanh | | −1 to 1 |
| <b>ReLU</b> | max(0, x) | Simple, quick, the standard in the middle |
| Leaky ReLU, PReLU | small slope for x below 0 | Prevents neurons from dying. With PReLU the slope is learned |
| ELU | eˣ − 1 for x below 0 | Smooth. An exponential curve, not a logarithm |
| Swish, GELU | about x · sigmoid(x) | Smooth, usual in language models |
| <b>Softmax</b> | eˣ ÷ sum of all eˣ | At the end with several classes: numbers become probabilities that add up to 1 |

---

## Layers: a problem that one neuron cannot solve

"Exactly one of two" (XOR): (0,1) and (1,0) yes, (0,0) and (1,1) no. You cannot separate that with a straight line. With one hidden layer it works:

```py
import numpy as np
X = np.array([[0, 0], [0, 1], [1, 0], [1, 1.0]]); y = np.array([[0], [1], [1], [0.0]]); sig = lambda z: 1 / (1 + np.exp(-z))
def train(hidden, steps=5000, lr=1.0, seed=1):
    r = np.random.default_rng(seed); W1, b1, W2, b2 = r.normal(0, 1, (2, hidden)), np.zeros(hidden), r.normal(0, 1, (hidden, 1)), 0.0
    for s in range(steps):
        h = np.tanh(X @ W1 + b1); p = sig(h @ W2 + b2)                                       # forwards
        d2 = (p - y) / 4; d1 = d2 @ W2.T * (1 - h ** 2)                                      # backwards: who is to blame, and how much?
        W2 -= lr * h.T @ d2; b2 -= lr * d2.sum(); W1 -= lr * X.T @ d1; b1 -= lr * d1.sum(0)      # turn every knob a little
        if s in (0, 100, 1000, steps - 1) and hidden == 4: print(f"  step {s + 1:>4}: {p[:, 0].round(2)}")
    return p[:, 0].round(2)
w, b = np.zeros((2, 1)), 0.0
for _ in range(5000): p = sig(X @ w + b); w -= X.T @ (p - y) / 4; b -= (p - y).mean()
print("wanted:            [0 1 1 0]"); print("one neuron alone: ", p[:, 0].round(2)); print("with 4 hidden neurons:"); train(4)
```

Output:

```text
wanted:            [0 1 1 0]
one neuron alone:  [0.5 0.5 0.5 0.5]
with 4 hidden neurons:
  step    1: [0.5  0.66 0.46 0.55]
  step  101: [0.01 0.96 0.96 0.06]
  step 1001: [0. 1. 1. 0.]
  step 5000: [0. 1. 1. 0.]
```

These few lines are a complete neural network with training. Large ones do nothing else, only with more layers and on graphics processors.

---

## How it learns, in four steps

1. <b>Forwards:</b> put in an example, calculate the output.
2. <b>Error:</b> how far off? → [Loss Functions and Cost Functions](/wiki/computer-science/loss-functions-and-cost-functions)
3. <b>Backwards:</b> for each weight calculate how it contributed to the error. That is the chain rule: [Calculus for ML: Slopes and Gradients](/wiki/computer-science/calculus-for-ml-slopes-and-gradients).
4. <b>Turn:</b> each weight a small step in the better direction. → [Gradient Descent and Optimisers](/wiki/computer-science/gradient-descent-and-optimisers)

### Three words that get mixed up

| Word | Means | With 1,000 examples, groups of 100 |
| --- | --- | --- |
| <b>Batch</b> | A small group of examples | 100 examples |
| <b>Iteration</b> (step) | One update with one batch | 10 per epoch |
| <b>Epoch</b> | Once through all examples | 1 |

---

## Against learning by heart

A network with a million weights can easily memorise a thousand examples: [Overfitting, Underfitting, Bias and Variance](/wiki/computer-science/overfitting-underfitting-bias-and-variance).

- <b>More data</b>, or variants of the ones you have
- <b>Early stopping:</b> watch validation and stop when it gets worse
- <b>Dropout:</b> in training, switch off for example 20% of the neurons at random in each step. So nobody may rely on one particular colleague. In operation all are on
- <b>Weight decay:</b> [Regularisation: L1, L2 and Elastic Net](/wiki/computer-science/regularisation-l1-l2-and-elastic-net)

```py
import numpy as np
rng = np.random.default_rng(0); h = np.ones((100_000, 10)); keep = .8; on = rng.random(h.shape) < keep
print("one row with dropout:", (h * on / keep)[0].round(2)); print(f"average stays the same: {(h * on / keep).mean():.3f}  (what remains is divided by {keep}, so that the next layer is not surprised)")
```

Output:

```text
one row with dropout: [1.25 1.25 1.25 1.25 0.   0.   1.25 1.25 1.25 0.  ]
average stays the same: 1.000  (what remains is divided by 0.8, so that the next layer is not surprised)
```

### So that deep networks learn at all

- <b>Starting values</b> of the right size (Xavier, He), never all zero. Otherwise all neurons learn the same thing.
- <b>Normalising</b> between the layers (batch norm, layer norm)
- <b>Shortcuts</b> (residual connections): the input is added on again behind the layer, so that the learning signal gets through. With them, over 100 layers became possible.

---

## How large?

```py
def size(*layers): return sum(a * b + b for a, b in zip(layers, layers[1:]))
for l in ((784, 128, 10), (784, 512, 512, 10), (150_528, 1000, 10)): print(f"{' -> '.join(map(str, l)):<28} {size(*l):>12,} weights")
```

Output:

```text
784 -> 128 -> 10                  101,770 weights
784 -> 512 -> 512 -> 10           669,706 weights
150528 -> 1000 -> 10          150,539,010 weights
```

The last line: a small colour photograph (224 × 224 × 3) straight into one ordinary layer already needs 150 million weights. That is why there are special forms:

| Form | For | Idea |
| --- | --- | --- |
| Fully connected (MLP) | Tables | Everyone with everyone |
| [Convolutional Neural Networks (CNNs)](/wiki/computer-science/convolutional-neural-networks-cnns) | Pictures | A small window slides across |
| [Recurrent Neural Networks (RNNs)](/wiki/computer-science/recurrent-neural-networks-rnns), [LSTMs and GRUs](/wiki/computer-science/lstms-and-grus) | Sequences | One step after another, with a memory |
| [Attention and Transformers](/wiki/computer-science/attention-and-transformers) | Language, today nearly everything | Everyone looks at everyone |

---

## Common mistakes

- <b>Inputs not scaled.</b> It hardly learns then.
- <b>All weights at zero.</b>
- <b>Softmax and then a loss that applies softmax again.</b>
- <b>Dropout still switched on in operation.</b>
- <b>Making it larger first</b>, before it can memorise ten examples. Test that first. If it cannot, there is a bug.

---

## Deep dive (interview Q&A)

<toggle>
What does a neuron calculate?

A weighted sum of its inputs plus a bias, passed through an activation function.
</toggle>

<toggle>
Why do you need non-linear activation functions?

Without them, any number of layers can be reduced to a single linear one.
</toggle>

<toggle>
What is backpropagation?

The calculation of the gradients for all weights by applying the chain rule from the output back to the input, in one pass.
</toggle>

<toggle>
Why ReLU instead of sigmoid in hidden layers?

For positive values its slope is 1, so the signal does not fade across many layers. And it is quick to calculate.
</toggle>

<toggle>
What does dropout do?

In training it switches off random neurons, so that the network does not depend on individual ones. This reduces overfitting.
</toggle>

---

## Interview cheatsheet

- Sum, bias, bend.
- No bend, no depth.
- Forwards, error, backwards, turn.
- Batch, iteration, epoch.
- ReLU in the middle, softmax or sigmoid at the end.

## Where this leads

- [Gradient Descent and Optimisers](/wiki/computer-science/gradient-descent-and-optimisers): turning cleverly
- [Convolutional Neural Networks (CNNs)](/wiki/computer-science/convolutional-neural-networks-cnns): networks that see
- [Attention and Transformers](/wiki/computer-science/attention-and-transformers): networks that read
- [GPUs: Why AI Runs on Them](/wiki/computer-science/gpus-why-ai-runs-on-them): why they run on graphics cards

Sources: [scikit-learn on neural networks](https://scikit-learn.org/stable/modules/neural_networks_supervised.html). The programs were run in Python with NumPy.
