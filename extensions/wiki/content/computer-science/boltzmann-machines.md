---
title: "Boltzmann Machines"
slug: "boltzmann-machines"
section: "Machine Learning & AI"
group: "Deep Learning"
order: 7036
icon: "🌡️"
cover: "https://images.unsplash.com/photo-1598804033652-7b06300a73a6"
coverPosition: "50%"
---

<callout icon="🌡️" color="red_bg">
<b>A Boltzmann machine is a network that gives every possible state an "energy". Low energy means likely. Learning means: make the real data comfortable and everything else uncomfortable.</b>

- <b>Visible</b> neurons hold the data, <b>hidden</b> ones the reasons behind them
- <b>Restricted</b> (RBM): no connections inside a layer. Only that makes it practicable
- <b>Today:</b> mostly history. But the idea lives on in other models, and it played a part in a Nobel Prize
</callout>


<table-of-contents />

---

## In plain words

A ball in a hilly landscape comes to rest in a hollow. Shake the landscape a little and it moves about, but it is nearly always in some low place. Hardly ever on a peak.

Now imagine that every place in the landscape is a possible state: "likes Star Wars, does not like Titanic, likes Alien". The machine shapes the landscape so that the states that really occur lie in the hollows. Give it half a state, and it rolls into the nearest hollow and thereby completes the rest: "Then you will probably like Alien too."

- Height = <b>energy</b>.
- Shaking = <b>temperature</b>.
- Forming the landscape = <b>learning</b>.

Where the comparison stops: the landscape does not have two directions but as many as there are neurons, and each one is only 0 or 1.

---

## Energy and probability

The formula comes from physics, from Ludwig Boltzmann, who used it to describe gases:

<b>probability of a state = e^(−energy / temperature) ÷ Z</b>

Z is the sum over <b>all</b> states, so that everything adds up to 1.

```py
import math
energy = {"in the hollow": 0, "on the slope": 1, "on the peak": 3}
for temperature in (0.5, 1, 10):
    w = {k: math.exp(-e / temperature) for k, e in energy.items()}
    Z = sum(w.values())
    print(f"temperature {temperature:<4}", {k: f"{v / Z:.0%}" for k, v in w.items()})
```

Output:

```text
temperature 0.5  {'in the hollow': '88%', 'on the slope': '12%', 'on the peak': '0%'}
temperature 1    {'in the hollow': '71%', 'on the slope': '26%', 'on the peak': '4%'}
temperature 10   {'in the hollow': '38%', 'on the slope': '34%', 'on the peak': '28%'}
```

Cold: nearly always at the bottom. Hot: anything goes. You know this from language models: their "temperature" setting is exactly this formula: [How an LLM Answers You](/wiki/computer-science/how-an-llm-answers-you).

### The catch: Z

With 100 neurons that can each be 0 or 1, there are 2¹⁰⁰ states. Nobody can add those up:

```py
for n in (10, 30, 100):
    print(f"{n:>3} neurons: {2 ** n:.3g} states, at a billion per second {2 ** n / 1e9 / 3.15e7:.2g} years")
```

Output:

```text
 10 neurons: 1.02e+03 states, at a billion per second 3.3e-14 years
 30 neurons: 1.07e+09 states, at a billion per second 3.4e-08 years
100 neurons: 1.27e+30 states, at a billion per second 4e+13 years
```

Everything that follows is about avoiding this sum.

---

## Full or restricted

![Left everyone with everyone, right only between the layers](cs-boltzmann-rbm.svg)

| | Boltzmann machine | Restricted (RBM) |
|---|---|---|
| Connections | Everyone with everyone, also within a layer | Only between visible and hidden |
| Calculating | One neuron after another, very slow | A whole layer at a stroke |
| Use | Theory | The one that was really used |

All connections go in <b>both directions</b>. There is no output as with ordinary networks. The machine does not answer a question, it learns which data are likely.

With the RBM, the energy is: <b>E = − Σ v·W·h − Σ b·v − Σ c·h</b>. If v (visible) and h (hidden) match the weights, the energy goes down. And from that follow two simple formulas:

- P(hidden is on) = σ( v · W + c )
- P(visible is on) = σ( h · Wᵀ + b )

So: guess the reasons from the data, guess the data from the reasons, back and forth. This is called <b>Gibbs sampling</b>.

---

## How it learns: contrastive divergence

1. Put in a <b>real</b> example. Which hidden neurons light up?
2. Let the machine <b>dream</b>: from the hidden ones back to the visible ones. What would it have expected?
3. Compare. Make the real thing more likely, the dreamed one less likely:

<b>ΔW = learning rate × ( real v·h − dreamed v·h )</b>

Strictly speaking you would have to let it dream for a very long time. The clever trick by Geoffrey Hinton: <b>one single</b> round is usually enough. That is contrastive divergence, CD-1 for short.

---

## Worked example: film suggestions

Six films, people have marked what they liked. The machine is told nothing about genres.

```py
import numpy as np
r = np.random.default_rng(1)
sig = lambda z: 1 / (1 + np.exp(-z))
films = ["Alien", "Star Wars", "Matrix", "Titanic", "Notebook", "Love Actually"]

taste = r.integers(0, 2, 600)                              # half like space, half like romance (the machine does not know this)
likes = np.where(taste[:, None] == [0, 0, 0, 1, 1, 1], .85, .1)
V = (r.random((600, 6)) < likes) * 1.0

W, b, c = r.normal(0, .1, (6, 2)), np.zeros(6), np.zeros(2)   # 6 visible, 2 hidden
for epoch in range(300):
    v = V[r.integers(0, 600, 50)]
    h = sig(v @ W + c)                                     # real: which reasons fit?
    dream = sig((r.random(h.shape) < h) @ W.T + b)         # dream: what would be expected?
    h2 = sig(dream @ W + c)
    W += .1 * (v.T @ h - dream.T @ h2) / 50
    b += .1 * (v - dream).mean(0); c += .1 * (h - h2).mean(0)

print("weights to the two hidden neurons:")
for f, w in zip(films, W): print(f"  {f:<14} {w[0]:>5.1f} {w[1]:>5.1f}")

def suggest(liked):
    v = np.array([f in liked for f in films]) * 1.0
    score = sig(sig(v @ W + c) @ W.T + b)
    best = max((f for f in films if f not in liked), key=lambda f: score[films.index(f)])
    print(f"likes {', '.join(liked):<22} -> try {best}  ({score.round(2)})")
suggest(["Alien", "Matrix"]); suggest(["Titanic"])
```

Output:

```text
weights to the two hidden neurons:
  Alien           -2.4   1.2
  Star Wars       -2.3   1.2
  Matrix          -2.3   1.0
  Titanic          2.3  -1.2
  Notebook         2.1  -1.2
  Love Actually    2.1  -1.2
likes Alien, Matrix          -> try Star Wars  ([0.83 0.82 0.77 0.16 0.15 0.16])
likes Titanic                -> try Love Actually  ([0.2  0.2  0.18 0.77 0.71 0.74])
```

Look at the weights: the first three films pull in one direction, the last three in the other. The machine has <b>discovered</b> the two genres by itself, only from who likes what. A hidden neuron has become "space or romance".

---

## Stacking them

- <b>Deep belief network (DBN):</b> train one RBM. Its hidden values are the data for the second, and so on. Each layer on its own, one after another (<b>greedy</b>). Then fine-tune the whole. In 2006 that was the first practicable way to train deep networks at all.
- <b>Deep Boltzmann machine (DBM):</b> also several layers, but all connections stay two-way. More accurate, much slower.

In a DBN only the two top layers are connected in both directions, below that everything points downwards. For fine-tuning there is the <b>wake-sleep</b> method: awake, the network explains real data; asleep, it dreams and learns to recognise its own dreams.

---

## What is left of it?

Since about 2012, better activation functions, better starting values and more data have made training layer by layer unnecessary. For new projects hardly anyone uses RBMs. Still worth knowing:

- The step "learn descriptions first, without labels, then fine-tune" is exactly what is done today with language models.
- Energy-based models are still being researched.
- The 2024 Nobel Prize in Physics went to John Hopfield and Geoffrey Hinton for the foundations of learning with neural networks. The Boltzmann machine is one of the works named in the announcement.

---

## Common mistakes

- <b>Thinking the RBM is an ordinary network with an output.</b>
- <b>Judging the reconstruction error as a measure of quality.</b> It is only a rough check.
- <b>Ordinary numbers in a binary RBM.</b> It expects 0 to 1.
- <b>Mixing up DBN and DBM.</b>

---

## Deep dive (interview Q&A)

<toggle>
What is a Boltzmann machine?

A network of binary random neurons with two-way connections. Every state has an energy, and low energy means high probability.
</toggle>

<toggle>
What does "restricted" mean?

There are no connections within the visible or the hidden layer. Given one layer, all neurons of the other are independent and can be calculated at once.
</toggle>

<toggle>
Why is training difficult?

The exact gradient contains the normalising constant Z, a sum over exponentially many states.
</toggle>

<toggle>
What does contrastive divergence do?

It approximates the second part of the gradient with samples after only one or a few steps of Gibbs sampling, starting at the data.
</toggle>

<toggle>
What is a deep belief network?

Several RBMs trained one on top of the other, then fine-tuned together.
</toggle>

---

## Interview cheatsheet

- P = e^(−E/T) ÷ Z.
- Restricted = no connections within a layer.
- Real minus dreamed.
- DBN: layer by layer.
- Historically important, seldom in use.

## Where this leads

- [Autoencoders](/wiki/computer-science/autoencoders): another way to a description without labels
- [Generative Image Models: GANs and Diffusion](/wiki/computer-science/generative-image-models-gans-and-diffusion): today's way to generate
- [Design a Recommendation System](/wiki/system-design/design-a-recommendation-system): film suggestions for millions

Sources: [scikit-learn on restricted Boltzmann machines](https://scikit-learn.org/stable/modules/neural_networks_unsupervised.html), [Nobel Prize in Physics 2024](https://www.nobelprize.org/prizes/physics/2024/press-release/). The programs were run in Python with NumPy.
