---
title: "Autoencoders"
slug: "autoencoders"
section: "Machine Learning & AI"
group: "Deep Learning"
order: 7035
icon: "🗜️"
cover: "https://images.unsplash.com/photo-1589128995173-e1cd084b3db9"
coverPosition: "50%"
---

<callout icon="🗜️" color="orange_bg">
<b>An autoencoder squeezes its input through a narrow place and tries to rebuild it behind that. To manage it, it has to discover what really matters.</b>

- <b>Encoder:</b> input → short code. <b>Decoder:</b> short code → input again
- <b>No labels needed:</b> the input is its own solution
- <b>Used for:</b> cleaning noise, noticing the unusual, making things smaller. <b>Not</b> for zipping files
</callout>


<table-of-contents />

---

## In plain words

You want to describe your sofa to a friend on the phone, in ten words, and she is to draw it. "Grey, three seats, wooden legs, rounded armrests" works. "On the left there is a crumb" is a waste of a word.

If the two of you practise this a thousand times with a thousand sofas, a private shorthand comes about. You learn to say what makes the difference between sofas. She learns to fill in the rest from experience.

- You are the <b>encoder</b>.
- The ten words are the <b>code</b> (also bottleneck or latent space).
- Your friend is the <b>decoder</b>.

Where the comparison stops: the code of an autoencoder does not consist of words. It is a handful of numbers, and usually nobody can say what each one means.

---

## The structure

![Wide, narrow, wide](cs-autoencoder-shape.svg)

Training: put a picture in, compare what comes out with the picture itself, turn the weights a little. The difference is called <b>reconstruction error</b>.

Three properties you should know:

1. <b>Only good for its own kind.</b> Trained on sofas, it fails with bicycles.
2. <b>Lossy.</b> What comes out is similar, never exactly the same.
3. <b>Learns by itself.</b> No labels, only examples.

### Four settings

- <b>Size of the code:</b> smaller = more pressure, more loss
- <b>Number of layers</b>
- <b>Neurons per layer:</b> usually falling towards the middle, then rising again like a mirror image
- <b>Measure of the error:</b> squared error in general, cross-entropy if all values lie between 0 and 1: [Loss Functions and Cost Functions](/wiki/computer-science/loss-functions-and-cost-functions)

---

## Worked example 1: against PCA

[PCA: Fewer Columns, Most of the Story](/wiki/computer-science/pca-fewer-columns-most-of-the-story) does something similar: it reduces to a few numbers, but only along straight lines. An autoencoder with one straight layer learns the same space as PCA. With bends in between it can do more:

```py
import warnings; warnings.filterwarnings("ignore")
import numpy as np
from sklearn.datasets import load_digits
from sklearn.decomposition import PCA
from sklearn.neural_network import MLPRegressor
from sklearn.model_selection import train_test_split

X = load_digits().data / 16                               # digits, 64 pixels each
train, test = train_test_split(X, random_state=0)
error = lambda guess: ((guess - test) ** 2).mean()
print(f"always draw the average digit: {error(train.mean(0)):.4f}")
print("numbers in the code   PCA      autoencoder")
for k in (2, 8, 16):
    pca = PCA(k).fit(train)
    ae = MLPRegressor(hidden_layer_sizes=(64, k, 64), activation="tanh", alpha=0, batch_size=64, max_iter=600, tol=0, n_iter_no_change=2000, random_state=0).fit(train, train)
    print(f"{k:>19}   {error(pca.inverse_transform(pca.transform(test))):.4f}   {error(ae.predict(test)):.4f}")
```

Output:

```text
always draw the average digit: 0.0734
numbers in the code   PCA      autoencoder
                  2   0.0540   0.0385
                  8   0.0249   0.0158
                 16   0.0119   0.0080
```

The numbers are errors on new pictures, smaller is better. With the same length of code, the autoencoder makes about a third fewer errors. The price: PCA was ready in milliseconds, has no settings and always gives the same result. So begin with PCA.

---

## Worked example 2: cleaning

A <b>denoising</b> autoencoder gets the dirty picture and has to deliver the clean one. So it cannot simply pass everything through.

```py
import warnings; warnings.filterwarnings("ignore")
import numpy as np
from sklearn.datasets import load_digits
from sklearn.neural_network import MLPRegressor
from sklearn.model_selection import train_test_split

r = np.random.default_rng(0)
dirty = lambda P: P + r.normal(0, .3, P.shape)
train, test = train_test_split(load_digits().data / 16, random_state=0)
clean = np.vstack([train] * 8)                            # every picture eight times, dirty in eight ways
ae = MLPRegressor(hidden_layer_sizes=(128, 32, 128), max_iter=60, random_state=0).fit(dirty(clean), clean)
bad = dirty(test); good = ae.predict(bad)
print(f"error before: {((bad - test) ** 2).mean():.3f}   after: {((good - test) ** 2).mean():.3f}\n")
show = lambda p: ["".join(" .:*#"[int(np.clip(v, 0, .99) * 5)] * 2 for v in row) for row in p.reshape(8, 8)]
print("original          dirty             cleaned")
for a, b, c in zip(show(test[1]), show(bad[1]), show(good[1])): print(f"{a}  {b}  {c}")
```

Output:

```text
error before: 0.090   after: 0.021

original          dirty             cleaned
    ####            **####......        ####::..    
  ..##              **::              ..##::  ..    
    ##    ##          ##::..##          ****..::    
    **####::      ..  ::####**          **####::    
    ::##**            ::**##            ..****      
    ######          ::##****  ..::      ::::**      
    ##..##          ..::..##    ..      **::**..    
    ####**            ####**....        ####**..
```

About three quarters of the dirt is gone. The network knows what digits look like, and draws the most plausible one.

And there lies a danger: with a blurred photo it does not find the truth, it <b>invents</b> something plausible. For old family pictures that is nice. For X-rays or number plates it is dangerous.

---

## Worked example 3: noticing the unusual

Train only with normal examples. The network can rebuild those well. If something strange comes, it fails, and the large error is the alarm.

```py
import warnings; warnings.filterwarnings("ignore")
import numpy as np
from sklearn.neural_network import MLPRegressor

r = np.random.default_rng(0)
def machine(n):                                           # speed drives heat, vibration and current
    speed = r.uniform(0, 1, n)
    return np.column_stack([speed, speed ** 2, .5 + .4 * np.sin(3 * speed), .3 + .5 * speed]) + r.normal(0, .02, (n, 4))

T = machine(3000)
ae = MLPRegressor(hidden_layer_sizes=(16, 1, 16), activation="tanh", max_iter=2000, tol=1e-7, n_iter_no_change=50, random_state=0).fit(T, T)
error = lambda P: ((ae.predict(P) - P) ** 2).mean(1)
limit = np.quantile(error(machine(2000)), .99)            # only 1% false alarms among the normal
print(f"limit: {limit:.4f}")
for what, row in (("normal, slow", [.2, .04, .726, .4]), ("normal, fast", [.9, .81, .671, .75]), ("slow but hot", [.2, .7, .726, .4]), ("fast, no current", [.9, .81, .671, .3])):
    e = error(np.array([row]))[0]; print(f"{what:<17} error {e:.4f}  {'ALARM' if e > limit else 'fine'}")
```

Output:

```text
limit: 0.0013
normal, slow      error 0.0000  fine
normal, fast      error 0.0000  fine
slow but hot      error 0.0872  ALARM
fast, no current  error 0.0490  ALARM
```

Look at "slow but hot": a temperature of 0.7 on its own is quite normal. Only the <b>combination</b> does not fit. An ordinary limit per sensor would never have noticed that.

---

## Relatives

| Kind | Trick | For |
|---|---|---|
| <b>Undercomplete</b> | Narrow place in the middle | The normal form |
| <b>Sparse</b> | Wide code, but only a few neurons may be active | Clues that can be read. Today also for looking inside language models |
| <b>Denoising</b> | Dirty in, clean out | Cleaning, robust clues |
| <b>Convolutional</b> | With sliding windows: [Convolutional Neural Networks (CNNs)](/wiki/computer-science/convolutional-neural-networks-cnns) | Pictures |
| <b>Variational</b> (VAE) | The code is not a point but a small cloud | <b>Inventing</b> new examples |

Why a cloud? With the normal kind there are holes between the codes. If you take a random point, the decoder produces rubbish. The VAE is forced to fill the space without gaps. Then every point becomes a sensible picture. Diffusion models for pictures often work in such a compressed space: [Generative Image Models: GANs and Diffusion](/wiki/computer-science/generative-image-models-gans-and-diffusion).

---

## Where it does not fit

- <b>Zipping files:</b> `zip`, PNG and JPEG work for everything and need no training. An autoencoder only knows its own kind.
- <b>If you have labels:</b> then learn directly.
- <b>For tables with few columns:</b> [PCA: Fewer Columns, Most of the Story](/wiki/computer-science/pca-fewer-columns-most-of-the-story) is usually enough.

---

## Common mistakes

- <b>Code too wide.</b> Then it simply copies and learns nothing.
- <b>Anomalies in the training data.</b> Then it learns to rebuild those too.
- <b>Judging on the training data.</b>
- <b>Believing the smallest error gives the best code.</b> What counts is whether the code helps with your task.

---

## Deep dive (interview Q&A)

<toggle>
What is an autoencoder?

A network that is trained to output its own input, while everything has to pass through a small inner representation. This way it learns a compact description without labels.
</toggle>

<toggle>
How does it differ from PCA?

PCA is linear. An autoencoder can also learn curved structures. A linear autoencoder with squared error learns the same subspace as PCA.
</toggle>

<toggle>
How do you detect anomalies with it?

Train only on normal data and use the reconstruction error. Above a limit something counts as an anomaly.
</toggle>

<toggle>
What is special about a variational autoencoder?

It encodes into a distribution and keeps it close to a normal distribution. So you can draw random points and generate new data.
</toggle>

<toggle>
Why not simply use it to compress files?

It only suits data like those in training, it is lossy, and both sides need the network.
</toggle>

---

## Interview cheatsheet

- Encoder, bottleneck, decoder.
- Its own input is the target.
- Error = alarm.
- Linear: like PCA.
- VAE: cloud instead of point.

## Where this leads

- [Generative Image Models: GANs and Diffusion](/wiki/computer-science/generative-image-models-gans-and-diffusion): from rebuilding to inventing
- [PCA: Fewer Columns, Most of the Story](/wiki/computer-science/pca-fewer-columns-most-of-the-story): the simple relative
- [Embeddings & Vector Search](/wiki/system-design/embeddings-vector-search): searching millions of codes for similar ones

Sources: [scikit-learn on neural networks](https://scikit-learn.org/stable/modules/neural_networks_supervised.html). The programs were run in Python with scikit-learn.
