---
title: "LSTMs and GRUs"
slug: "lstms-and-grus"
section: "Machine Learning & AI"
group: "Deep Learning"
order: 7033
icon: "🚪"
cover: "https://images.unsplash.com/photo-1763198302381-ebffcec5410f"
coverPosition: "50%"
---

<callout icon="🚪" color="purple_bg">
<b>An LSTM is an RNN with a notebook and three doorkeepers. They decide what is crossed out, what is written down, and what is read aloud.</b>

- <b>Cell state:</b> the notebook. It is carried along almost unchanged, so the memory lasts
- <b>Gates:</b> numbers between 0 (closed) and 1 (open). They are learned
- <b>GRU:</b> the slimmed-down version with two gates and no separate notebook
</callout>


<table-of-contents />

---

## In plain words

A plain RNN is like somebody who has only one small slate. For each new item he wipes the entire slate and writes everything anew from memory. After a few dozen rounds nothing of the original is left: [Recurrent Neural Networks (RNNs)](/wiki/computer-science/recurrent-neural-networks-rnns).

The LSTM gives him a <b>notebook</b> as well, and three helpers:

1. The <b>forget</b> helper goes through the notebook and crosses out what is out of date. "New chapter, the old butler no longer matters."
2. The <b>input</b> helper decides what of the new is worth writing down.
3. The <b>output</b> helper decides which part of the notebook is needed <b>right now</b> and reads it aloud.

What nobody crosses out simply stays there. That is the whole trick.

Where the comparison stops: the helpers do not say "yes" or "no". Each entry has its own slider, for example "keep 93%".

---

## The structure

![The notebook runs along the top. Below, three gates decide](cs-lstm-cell.svg)

At every step the cell sees the <b>new item x</b> and its <b>last output h</b>. From these it calculates four things:

| Part | Formula | In words |
|---|---|---|
| Forget gate f | σ( [h, x] · Wf + bf ) | How much of each old entry stays? |
| Input gate i | σ( [h, x] · Wi + bi ) | How much of each new entry is let in? |
| Candidates n | tanh( [h, x] · Wn + bn ) | What <b>could</b> be written down? |
| <b>Notebook c</b> | <b>f · c + i · n</b> | Cross out, then add |
| Output gate o | σ( [h, x] · Wo + bo ) | Which entries are needed now? |
| Output h | o · tanh(c) | Read aloud |

σ is the sigmoid: it turns every number into something between 0 and 1. Just right for a slider. Wf, Wi, Wn and Wo are four tables of learned weights, bf to bo the matching starting values. In the notebook line the dot means: multiply entry by entry.

### One step by hand

```py
import numpy as np
c = np.array([0.8, -0.5])          # notebook: two entries
f = np.array([1.0, 0.0])           # keep the first, cross out the second
i = np.array([0.0, 0.9])           # write nothing to the first, a lot to the second
new = np.array([0.7, 0.6])         # candidates
o = np.array([0.1, 1.0])           # at the moment only the second is needed

c = f * c + i * new
print("notebook:", c.round(2))
print("output:  ", (o * np.tanh(c)).round(2))
```

Output:

```text
notebook: [0.8  0.54]
output:   [0.07 0.49]
```

The 0.8 has survived the step untouched, although hardly anything of it can be seen in the output. In a plain RNN that is impossible.

---

## Why the memory lasts

Look at the middle line again: new c = f · old c + ... On the way back, the learning signal is therefore multiplied only by <b>f</b>. No tanh, no matrix. If the door is open (f near 1), the signal passes almost undamped.

```py
for f in (0.5, 0.73, 0.95, 0.99):
    print(f"forget gate at {f:<4}: after 100 steps {f ** 100:.2g} of the signal is left")
```

Output:

```text
forget gate at 0.5 : after 100 steps 7.9e-31 of the signal is left
forget gate at 0.73: after 100 steps 2.1e-14 of the signal is left
forget gate at 0.95: after 100 steps 0.0059 of the signal is left
forget gate at 0.99: after 100 steps 0.37 of the signal is left
```

So it all depends on whether the door is open at the start. The sigmoid of 0 is 0.5, that means half shut. That is why one gives the forget gate a head start: a bias of 1 or more. Let us try it.

---

## Worked example: the same task, 100 steps

On the page [Recurrent Neural Networks (RNNs)](/wiki/computer-science/recurrent-neural-networks-rnns) a plain RNN was to remember the first number for 100 steps. It failed all four times. Now an LSTM of the same width:

```py
import numpy as np
sig = lambda z: 1 / (1 + np.exp(-z))

def batch(r, n, T):                                         # the answer is in the first number, then noise
    x, y = r.normal(0, 0.3, (T, n, 1)), r.integers(0, 2, n)
    x[0, :, 0] = np.where(y == 1, 1.0, -1.0)
    return x, y

def forward(p, x, H):
    h = c = np.zeros((x.shape[1], H)); diary = []
    for item in x:
        inp = np.hstack([h, item]); z = inp @ p["W"] + p["b"]
        f, i, o, new = sig(z[:, :H]), sig(z[:, H:2*H]), sig(z[:, 2*H:3*H]), np.tanh(z[:, 3*H:])
        old, c = c, f * c + i * new                         # the notebook
        h = o * np.tanh(c)
        diary.append((inp, f, i, o, new, old, c))
    return h, diary

def train(T, forget_bias, H=16, steps=1500, lr=0.01, seed=0):
    r = np.random.default_rng(seed)
    p = {"W": r.normal(0, .2, (H + 1, 4 * H)), "b": np.zeros(4 * H), "v": r.normal(0, .3, H)}
    p["b"][:H] = forget_bias
    m, s = ({k: 0 * a for k, a in p.items()} for _ in range(2))
    for t in range(1, steps + 1):
        x, y = batch(r, 64, T); h, diary = forward(p, x, H)
        d = (sig(h @ p["v"]) - y) / 64
        g = {k: 0 * a for k, a in p.items()}
        g["v"], dh, dc = h.T @ d, d[:, None] * p["v"], 0
        for inp, f, i, o, new, old, c in reversed(diary):   # backwards through time
            dc = dc + dh * o * (1 - np.tanh(c) ** 2)
            dz = np.hstack([dc * old * f * (1 - f), dc * new * i * (1 - i), dh * np.tanh(c) * o * (1 - o), dc * i * (1 - new ** 2)])
            g["W"] += inp.T @ dz; g["b"] += dz.sum(0)
            dh = (dz @ p["W"].T)[:, :H]
            dc = dc * f                                     # only this one factor
        for k in p:                                         # Adam
            m[k] = .9 * m[k] + .1 * g[k]; s[k] = .999 * s[k] + .001 * g[k] ** 2
            p[k] -= lr * m[k] / (1 - .9 ** t) / (np.sqrt(s[k] / (1 - .999 ** t)) + 1e-8)
    x, y = batch(np.random.default_rng(9), 2000, T)
    return ((forward(p, x, H)[0] @ p["v"] > 0) == y).mean()

for bias in (0, 1, 3):
    print(f"forget gate starts at {sig(bias):.2f}: " + "  ".join(f"{train(100, bias, seed=k):.0%}" for k in range(2)))
```

Output:

```text
forget gate starts at 0.50: 51%  49%
forget gate starts at 0.73: 52%  51%
forget gate starts at 0.95: 100%  100%
```

Honest result: the LSTM is no magic either. With a half-closed door it guesses just as badly as the plain RNN. With an open door it remembers the number over 100 steps without a single mistake.

---

## Relatives

| Variant | What is different |
|---|---|
| <b>Peepholes</b> | The three gates may also look into the notebook itself, not only at h and x |
| <b>Coupled gates</b> | Only what is crossed out is replaced: i = 1 − f |
| <b>GRU</b> (2014) | Notebook and output are one and the same. Two gates: <b>update</b> (how much new?) and <b>reset</b> (how much of the old is used for the suggestion?) |
| <b>Bidirectional LSTM</b> | One from the front, one from the back |

```py
def weights(inputs, width, blocks): return blocks * ((inputs + width) * width + width)
for name, blocks in (("plain RNN", 1), ("GRU", 3), ("LSTM", 4)):
    print(f"{name:<10} {weights(100, 256, blocks):>8,} weights")
```

Output:

```text
plain RNN    91,392 weights
GRU         274,176 weights
LSTM        365,568 weights
```

Which one is better? Two large comparisons from 2015 tried thousands of variants. In short: the well-known variants are about equally good. The forget gate matters most, and a bias of 1 for it helps. Start with an LSTM or GRU and spend your time on the data.

---

## What it was used for, and still is

- Speech recognition, translation, handwriting: the state of the art from about 2014 to 2018
- Forecasts of time series: sales, electricity, load on servers
- Detecting anomalies in sensor data
- Small devices that process a stream with constant memory

For text, [Attention and Transformers](/wiki/computer-science/attention-and-transformers) have taken over. They were quicker to train and saw distant words directly.

---

## Common mistakes

- <b>Confusing the notebook (c) with the output (h).</b> c is internal, h goes to the outside.
- <b>Leaving the bias of the forget gate at 0</b> for long sequences. Many libraries set it to 1 themselves. Have a look.
- <b>"LSTMs have no vanishing gradients."</b> They have <b>fewer</b>. At f = 0.95, almost nothing is left after 100 steps.
- <b>Leaving out clipping.</b> Exploding is still possible.
- <b>Using an LSTM for a forecast</b> without comparing it with "tomorrow as today" or boosted trees.

---

## Deep dive (interview Q&A)

<toggle>
What problem does the LSTM solve?

The vanishing gradient in long sequences. The cell state is updated by adding, so the gradient flows back through it largely undamped.
</toggle>

<toggle>
What do the three gates do?

Forget: what is dropped from the cell state. Input: what is added. Output: what of it becomes visible in the hidden state.
</toggle>

<toggle>
Why sigmoid for gates and tanh for content?

Sigmoid gives values from 0 to 1, a proportion. Tanh gives values from −1 to 1, so that entries can rise or fall.
</toggle>

<toggle>
What is the difference between LSTM and GRU?

The GRU has two gates and no separate cell state. It has about a quarter fewer weights and usually similar quality.
</toggle>

<toggle>
What are peephole connections?

Additional connections that let the gates see the cell state directly.
</toggle>

---

## Interview cheatsheet

- c = f·c + i·n. h = o·tanh(c).
- Adding instead of overwriting.
- Forget gate open at the start: bias ≥ 1.
- GRU: 3 blocks instead of 4.
- Today: transformers for language, LSTM for small streams.

## Where this leads

- [Attention and Transformers](/wiki/computer-science/attention-and-transformers): the successor
- [How Large Language Models Are Trained](/wiki/computer-science/how-large-language-models-are-trained): language models of today
- [Stream Processing](/wiki/system-design/stream-processing): where endless sensor data come from

Sources: [Understanding LSTM Networks, by Christopher Olah](https://colah.github.io/posts/2015-08-Understanding-LSTMs/), which also names the two comparisons (Greff and others 2015, Jozefowicz and others 2015). The programs were run in Python with NumPy.
