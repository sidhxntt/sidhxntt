---
title: "Recurrent Neural Networks (RNNs)"
slug: "recurrent-neural-networks-rnns"
section: "Machine Learning & AI"
group: "Deep Learning"
order: 7032
icon: "🔂"
cover: "https://images.unsplash.com/photo-1603048588665-791ca8aea617"
coverPosition: "50%"
---

<callout icon="🔂" color="blue_bg">
<b>An RNN reads a sequence one item at a time and carries a small note from step to step. The note is its memory.</b>

- <b>One set of weights</b> for all steps: the same small network is used again and again
- <b>Its weakness:</b> after many steps the learning signal has faded away. It forgets the beginning
- <b>Today:</b> mostly replaced by transformers for language, still useful for streams on small devices
</callout>


<table-of-contents />

---

## In plain words

You watch a film, scene by scene. You cannot rewind. But in your head you keep a note: "The butler was in the garden, the lights went out." At each new scene you update the note: something is added, something drops out. When the detective asks who it was, you answer from the note.

An ordinary network is like somebody who sees one single photo from the film and has to answer. It has no "before".

- Every scene is one <b>step</b>.
- The note is the <b>hidden state</b>.
- The way you update your note is always the same, no matter whether it is scene 3 or scene 90. These are the <b>shared weights</b>.

Where the comparison stops: you know what is important and hold on to it for hours. A plain RNN overwrites its whole note at every step and loses the beginning after a few dozen steps.

---

## Why order matters

"The dog bites the man" and "the man bites the dog" contain exactly the same words. Whoever only counts words cannot tell them apart. The same goes for:

- <b>Text and speech</b>
- <b>Time series:</b> electricity use, temperature, heartbeat
- <b>Music, movements, clicks</b>

And there is a second problem: sequences have different lengths. An ordinary network has a fixed number of inputs. An RNN simply runs for as many steps as there are items.

---

## The loop

![On the left as a loop, on the right the same thing unrolled](cs-rnn-unrolled.svg)

<b>new note = tanh( item · U + old note · W + b )</b>

- <b>U:</b> how the new item goes into the note
- <b>W:</b> how the old note goes into the new one
- <b>tanh:</b> keeps the numbers between −1 and 1: [Neural Networks](/wiki/computer-science/neural-networks)

On the right you see the loop <b>unrolled</b>. It looks like a deep network with four layers. But all four use the <b>same</b> U and W.

A note made of two numbers, set by hand:

```py
import numpy as np
U = np.array([[1.0, 0.5]])                   # how a new item changes the note
W = np.array([[0.5, 0.0], [0.0, 0.9]])       # what is kept of the old note

def read(sequence):
    note = np.zeros(2)
    for item in sequence:
        note = np.tanh(item * U[0] + note @ W)
        print(f"  read {item}: note = {note.round(2)}")

print("1 at the start:"); read([1, 0, 0, 0])
print("1 at the end:");   read([0, 0, 0, 1])
```

Output:

```text
1 at the start:
  read 1: note = [0.76 0.46]
  read 0: note = [0.36 0.39]
  read 0: note = [0.18 0.34]
  read 0: note = [0.09 0.3 ]
1 at the end:
  read 0: note = [0. 0.]
  read 0: note = [0. 0.]
  read 0: note = [0. 0.]
  read 1: note = [0.76 0.46]
```

Same items, different order, different note. And you can already see the weakness: the first number in the note fades quickly, the second one more slowly.

---

## Four shapes

![Blue goes in, green comes out](cs-rnn-shapes.svg)

| Shape | Goes in | Comes out | Example |
|---|---|---|---|
| <b>One to one</b> | One | One | An ordinary network, no sequence |
| <b>One to many</b> | One | Many | A picture in, a sentence describing it out |
| <b>Many to one</b> | Many | One | Is this review positive? |
| <b>Many to many</b>, in step | Many | As many | Noun or verb, for each word |
| <b>Many to many</b>, one after the other | Many | Many, other length | Translating: read everything first, then write |

The last form is called <b>encoder-decoder</b>. The first half packs a whole sentence into one note, the second half unpacks it. With long sentences this one note became too tight. The remedy was called attention, and it grew into the [Attention and Transformers](/wiki/computer-science/attention-and-transformers).

---

## How it learns

As every network does, only that the error goes back through <b>time</b>: from the last step to the one before, and so on to the first. The name for it: <b>backpropagation through time</b>.

At every step back, the signal is multiplied by roughly the same number. And here lies the problem.

```py
for name, factor in (("slightly too small", 0.9), ("just right", 1.0), ("slightly too large", 1.1)):
    print(f"{name:<19}" + "".join(f"  after {steps:>3} steps: {factor ** steps:>10.4g}" for steps in (10, 50, 100)))
```

Output:

```text
slightly too small   after  10 steps:     0.3487  after  50 steps:   0.005154  after 100 steps:  2.656e-05
just right           after  10 steps:          1  after  50 steps:          1  after 100 steps:          1
slightly too large   after  10 steps:      2.594  after  50 steps:      117.4  after 100 steps:  1.378e+04
```

- <b>Vanishing gradients:</b> the signal becomes tiny. Step 1 never learns that it was to blame. So the network does not learn long connections.
- <b>Exploding gradients:</b> the signal becomes gigantic. One single step throws all the weights out of place, the loss becomes `nan`.

### Exploding is easy to cure

<b>Gradient clipping:</b> if the arrow is too long, shorten it. The direction stays.

```py
import numpy as np
def clip(g, longest=1.0):
    length = np.linalg.norm(g)
    return g if length <= longest else g * longest / length

for g in (np.array([0.3, 0.4]), np.array([300.0, 400.0])):
    print(g, "->", clip(g).round(2))
```

Output:

```text
[0.3 0.4] -> [0.3 0.4]
[300. 400.] -> [0.6 0.8]
```

Vanishing is harder. For that you need another structure: [LSTMs and GRUs](/wiki/computer-science/lstms-and-grus).

---

## Worked example: how long does the memory last?

A clean test. The network reads a row of numbers. The first one is about +1 or −1, after that only noise follows. At the end it has to say what the first one was. That sounds childishly easy.

```py
import numpy as np
sig = lambda z: 1 / (1 + np.exp(-z))

def batch(r, n, T):                                       # n rows of T numbers, the answer is in the first one
    x, y = r.normal(0, 0.3, (T, n, 1)), r.integers(0, 2, n)
    x[0, :, 0] = np.where(y == 1, 1.0, -1.0)
    return x, y

def train(T, H=16, steps=1500, lr=0.01, seed=0):
    r = np.random.default_rng(seed)
    p = {"U": r.normal(0, .3, (1, H)), "W": r.normal(0, .2, (H, H)), "b": np.zeros(H), "v": r.normal(0, .3, H)}
    m, s = ({k: 0 * a for k, a in p.items()} for _ in range(2))
    for t in range(1, steps + 1):
        x, y = batch(r, 64, T)
        h = [np.zeros((64, H))]
        for i in range(T):                                # forwards through time
            h.append(np.tanh(x[i] @ p["U"] + h[-1] @ p["W"] + p["b"]))
        d = (sig(h[-1] @ p["v"]) - y) / 64
        g = {k: 0 * a for k, a in p.items()}
        g["v"], dh = h[-1].T @ d, d[:, None] * p["v"]
        for i in reversed(range(T)):                      # backwards through time
            dz = dh * (1 - h[i + 1] ** 2)
            g["U"] += x[i].T @ dz; g["W"] += h[i].T @ dz; g["b"] += dz.sum(0)
            dh = dz @ p["W"].T                            # here the signal shrinks, step by step
        for k in p:                                       # Adam
            m[k] = .9 * m[k] + .1 * g[k]; s[k] = .999 * s[k] + .001 * g[k] ** 2
            p[k] -= lr * m[k] / (1 - .9 ** t) / (np.sqrt(s[k] / (1 - .999 ** t)) + 1e-8)
    x, y = batch(np.random.default_rng(9), 2000, T)
    h = np.zeros((2000, H))
    for i in range(T): h = np.tanh(x[i] @ p["U"] + h @ p["W"] + p["b"])
    return ((h @ p["v"] > 0) == y).mean()

for T in (5, 20, 60, 100):
    print(f"{T:>3} steps back, four attempts: " + "  ".join(f"{train(T, seed=k):.0%}" for k in range(4)))
```

Output:

```text
  5 steps back, four attempts: 100%  100%  100%  100%
 20 steps back, four attempts: 100%  100%  100%  100%
 60 steps back, four attempts: 100%  100%  100%  49%
100 steps back, four attempts: 51%  50%  49%  48%
```

50% is pure guessing. Up to 20 steps it always works. At 60 it depends on the random starting values: three attempts work, one does not. At 100 it does not work any more, not in a single attempt. Yet the task has not become any more difficult, only longer.

---

## Two extensions

- <b>Bidirectional:</b> one RNN reads from the front, a second from the back. "He sat on the <b>bank</b> of the river": the meaning only becomes clear afterwards. Only possible if the whole sequence is already there, so not live.
- <b>Stacked:</b> the notes of the first RNN are the input of the second. Two or three layers, seldom more.

---

## RNN or transformer?

| | RNN | Transformer |
|---|---|---|
| Reading | One after another | Everything at once |
| Training on graphics processors | Slow, because each step waits for the one before | Fast |
| Distant connections | Weak | Direct |
| Memory in operation | Constant: only one note | Grows with the length |
| Fits | Endless sensor streams, tiny devices | Language, nearly everything else |

The constant memory is the reason why the idea is not dead. Newer models (state space models such as Mamba) take it up again.

---

## Common mistakes

- <b>Not resetting the note between two independent sequences.</b> Then review 2 still remembers review 1.
- <b>Mixing up time in training and testing.</b> With time series, test on later data: [Cross-Validation](/wiki/computer-science/cross-validation).
- <b>Counting padding as well.</b> Short sequences are filled up with zeros. These must be masked.
- <b>Expecting a long memory from a plain RNN.</b>

---

## Deep dive (interview Q&A)

<toggle>
What distinguishes an RNN from an ordinary network?

It has a hidden state that is passed from step to step, and it uses the same weights at every step. So it can process sequences of any length.
</toggle>

<toggle>
What is backpropagation through time?

The network is unrolled over the steps and the gradient is calculated back through all copies. The contributions of the shared weights are added up.
</toggle>

<toggle>
Why do gradients vanish?

On the way back they are multiplied at each step by the slope of the activation and the recurrent weights. If that is on average less than 1, the product shrinks exponentially.
</toggle>

<toggle>
What helps against exploding gradients?

Gradient clipping: limiting the length of the gradient.
</toggle>

<toggle>
Why did transformers displace RNNs?

They process all positions in parallel, and every position can look directly at every other one.
</toggle>

---

## Interview cheatsheet

- Same weights, one note, step by step.
- h = tanh(xU + hW + b).
- 0.9¹⁰⁰ is about 0: vanishing.
- Clipping against exploding, gates against vanishing.
- One-to-many, many-to-one, many-to-many.

## Where this leads

- [LSTMs and GRUs](/wiki/computer-science/lstms-and-grus): the remedy for forgetting
- [Attention and Transformers](/wiki/computer-science/attention-and-transformers): without a loop
- [Tokens and Context Windows](/wiki/computer-science/tokens-and-context-windows): how words become numbers in the first place
- [Stream Processing](/wiki/system-design/stream-processing): processing endless streams on many computers

Sources: [Understanding LSTM Networks, by Christopher Olah](https://colah.github.io/posts/2015-08-Understanding-LSTMs/). The programs were run in Python with NumPy.
