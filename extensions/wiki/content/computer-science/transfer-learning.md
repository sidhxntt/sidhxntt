---
title: "Transfer Learning"
slug: "transfer-learning"
section: "Machine Learning & AI"
group: "Deep Learning"
order: 7034
icon: "🎓"
cover: "https://images.unsplash.com/photo-1691315037663-577614e6bec1"
coverPosition: "50%"
---

<callout icon="🎓" color="green_bg">
<b>Transfer learning means: do not start from zero. Take a network that has already learned something similar, and teach it only the last part.</b>

- <b>Front layers</b> know general things (edges, shapes). Keep them
- <b>Last layers</b> know the old task. Replace them
- <b>Gain:</b> a few hundred examples and one ordinary graphics card instead of millions and a cluster
</callout>


<table-of-contents />

---

## In plain words

Somebody who can play the piano learns the organ in a few months. She can already read music, keep time, and move ten fingers independently of each other. Only the pedals are new. Somebody without any music needs years for the same thing.

The network with experience has already seen a million photos. It knows what edges, fur and wheels look like. You only have to tell it: "Here we now distinguish healthy leaves from sick ones."

Where the comparison stops: experience can also be a hindrance. Someone who has driven on the right for thirty years sometimes turns the wrong way in London. With networks this is called <b>negative transfer</b>. We measure it below.

---

## Why it works

Trained on pictures, the layers of a network learn from the general to the particular: [Convolutional Neural Networks (CNNs)](/wiki/computer-science/convolutional-neural-networks-cnns).

![Keep the front, replace the back](cs-transfer-freeze.svg)

- <b>First layers:</b> edges, colours. Useful for every picture on earth
- <b>Middle layers:</b> textures, circles, corners
- <b>Last layers:</b> "beagle", "teapot". Only useful for the old task

The numbers that come out just before the end are a good <b>description</b> of the picture. This is called a representation or an <b>embedding</b>. You can feed it to any simple model, even to a logistic regression.

---

## Three stages

| Stage | What is trained | When |
|---|---|---|
| <b>1. Only extract</b> | Nothing in the network. Calculate the description once for every picture, train a small model on it | Very little data, or a quick first try |
| <b>2. New head, rest frozen</b> | Only the new last layer(s) | Little data. The usual beginning |
| <b>3. Fine-tune</b> | Additionally the upper layers, with a tiny learning rate | More data, or if stage 2 is not enough |

"Frozen" means: these weights are used but not changed.

### Step by step

1. <b>Choose a network</b> that has learned something related.
2. <b>Cut off the head</b> (the last layer with the old classes).
3. <b>Freeze</b> everything else.
4. <b>Put on a new head</b> with your classes.
5. <b>Train the head</b> until it gets no better.
6. If need be: <b>thaw</b> the upper layers and continue with a very small learning rate.

The order of 5 and 6 matters. A fresh head begins with random numbers and makes large errors. If the front is not frozen, those errors go back and destroy exactly what you wanted to keep.

---

## Worked example 1: related tasks

We build a small world. Every "photo" has 300 noisy pixels, but behind it are only four real properties. An old task with 20,000 examples teaches the network to find these properties. Then comes a <b>different</b> question about the same world, with very few examples.

```py
import warnings; warnings.filterwarnings("ignore")
import numpy as np
from sklearn.neural_network import MLPClassifier
from sklearn.linear_model import LogisticRegression

r = np.random.default_rng(0)
mix = r.normal(0, 1, (4, 300))
def photos(n):
    hidden = r.normal(0, 1, (n, 4))                                # four real properties ...
    return hidden, hidden @ mix * .25 + r.normal(0, 2, (n, 300))   # ... buried in 300 noisy pixels

hidden, X = photos(20_000)                                         # old task: 16 classes, a lot of data
old = (hidden > 0) @ np.array([1, 2, 4, 8])
net = MLPClassifier((16,), alpha=1, max_iter=60, early_stopping=True, random_state=0).fit(X, old)
front = lambda P: np.maximum(0, P @ net.coefs_[0] + net.intercepts_[0])      # everything except the head

new_task = lambda h: h[:, 0] + h[:, 1] > h[:, 2]                   # new question, two classes
h_test, test = photos(4000)
print("examples   from zero   with the old front part")
for n in (10, 30, 100, 1000):
    zero, moved = [], []
    for _ in range(20):
        h, P = photos(n); y = new_task(h)
        zero.append(LogisticRegression(max_iter=2000).fit(P, y).score(test, new_task(h_test)))
        moved.append(LogisticRegression(max_iter=2000).fit(front(P), y).score(front(test), new_task(h_test)))
    print(f"{n:>8}   {np.mean(zero):>9.0%}   {np.mean(moved):>9.0%}")
```

Output:

```text
examples   from zero   with the old front part
      10         57%         71%
      30         70%         77%
     100         75%         81%
    1000         77%         84%
```

With 10 examples: 57% is hardly better than guessing, 71% is usable. The old network has never seen the new question. But it has already learned where in the noise to look. The gap gets smaller the more examples of your own you have, but even with 1,000 it is still there.

## Worked example 2: when it does harm

Now real handwritten digits. The old task: tell 0 to 5 apart. The new one: 6 to 9.

```py
import warnings; warnings.filterwarnings("ignore")
import numpy as np
from sklearn.datasets import load_digits
from sklearn.neural_network import MLPClassifier
from sklearn.linear_model import LogisticRegression

X, y = load_digits(return_X_y=True); X = X / 16
net = MLPClassifier((64,), max_iter=400, random_state=0).fit(X[y < 6], y[y < 6])
front = lambda P: np.maximum(0, P @ net.coefs_[0] + net.intercepts_[0])
N, t = X[y >= 6], y[y >= 6]
print("per digit   from zero   with the old front part")
for k in (1, 5, 60):
    zero, moved = [], []
    for seed in range(20):
        r = np.random.default_rng(seed)
        train = np.concatenate([r.permutation(np.where(t == c)[0])[:k] for c in (6, 7, 8, 9)])
        rest = np.setdiff1d(np.arange(len(t)), train)
        zero.append(LogisticRegression(max_iter=1000).fit(N[train], t[train]).score(N[rest], t[rest]))
        moved.append(LogisticRegression(max_iter=1000).fit(front(N[train]), t[train]).score(front(N[rest]), t[rest]))
    print(f"{k:>9}   {np.mean(zero):>9.0%}   {np.mean(moved):>9.0%}")
```

Output:

```text
per digit   from zero   with the old front part
        1         79%         69%
        5         91%         87%
       60         97%         96%
```

This time the old front part is a <b>disadvantage</b>, every time. Why? The old network was small and saw about 1,000 pictures. It only kept what distinguishes 0 to 5, and threw away the rest. The 64 pixels themselves are already a good description here.

Lesson: transfer pays off if the old task was <b>large, varied and related</b>. So always measure it against "from zero".

---

## With a real network

This is what it looks like with Keras. The example follows the official guide. It was <b>not run here</b>, because it would have to download the weights first.

```py
import keras
base = keras.applications.Xception(weights="imagenet", input_shape=(150, 150, 3), include_top=False)
base.trainable = False                                 # stage 2: freeze

inputs = keras.Input(shape=(150, 150, 3))
x = keras.layers.Rescaling(1 / 127.5, offset=-1)(inputs)    # this network expects -1 to 1
x = base(x, training=False)                            # keeps the statistics of batch normalisation as they are
x = keras.layers.GlobalAveragePooling2D()(x)
outputs = keras.layers.Dense(1)(x)                     # new head: cat or dog
model = keras.Model(inputs, outputs)
model.compile(optimizer="adam", loss=keras.losses.BinaryCrossentropy(from_logits=True))
# model.fit(...)

base.trainable = True                                  # stage 3: thaw, only after the head has been trained
model.compile(optimizer=keras.optimizers.Adam(1e-5), loss=keras.losses.BinaryCrossentropy(from_logits=True))
# model.fit(...)
```

Two traps: after changing `trainable` you must <b>compile again</b>, otherwise nothing happens. And `training=False` prevents batch normalisation from overwriting its stored averages with those from your few pictures.

### Well-known pre-trained networks in Keras

All trained on ImageNet: about 1.3 million photos, 1,000 classes.

| Network | Size | Weights | Best guess right |
|---|---|---|---|
| MobileNetV2 | 14 MB | 3.5 million | 71.3% |
| EfficientNetB0 | 29 MB | 5.3 million | 77.1% |
| Xception | 88 MB | 22.9 million | 79.0% |
| InceptionV3 | 92 MB | 23.9 million | 77.9% |
| ResNet50 | 98 MB | 25.6 million | 74.9% |
| VGG19 | 549 MB | 143.7 million | 71.3% |

Look at the first and the last row: same quality, 40 times the size. Older does not mean better, larger does not either. VGG is good for learning, seldom for operating.

<b>Mind the picture size and the preparation.</b> VGG and ResNet were trained with 224 × 224 pixels, Inception and Xception with 299 × 299. And each expects its own scaling. Whoever feeds in the wrong range gets poor results without an error message.

---

## How much do I thaw?

![Flow diagram: Is your task similar to the old one?, Do you have a lot of data?, Only a new head, New head, then fine-tune the upper layers, Take clues from the middle layers, or look for a more suitable network, Fine-tune everything, or from zero](diagram:flow-c154ae4a9893.svg)

---

## Beyond pictures

- <b>Language:</b> today everybody works like this. A large model has read half the internet, and you adapt it, or just ask cleverly: [Fine-Tuning and LoRA](/wiki/computer-science/fine-tuning-and-lora), [How Large Language Models Are Trained](/wiki/computer-science/how-large-language-models-are-trained).
- <b>Sound:</b> speech models for a new language
- <b>Related ideas:</b> <b>domain adaptation</b> (same task, other pictures: day and night), <b>multi-task learning</b> (several tasks at once), <b>distillation</b> (a small network learns from a large one)

---

## Common mistakes

- <b>Thawing everything at once</b> with a normal learning rate. The old knowledge is gone in a few steps.
- <b>Wrong preparation of the pictures.</b>
- <b>Not checking the licence.</b> Not every pre-trained model may be used commercially.
- <b>Taking over the faults.</b> Prejudices from the old data come along.
- <b>Test pictures that were in the old training data.</b> Then the result is too good: [Overfitting, Underfitting, Bias and Variance](/wiki/computer-science/overfitting-underfitting-bias-and-variance).

---

## Deep dive (interview Q&A)

<toggle>
What is transfer learning?

Reusing a model trained on one task as the starting point for another, related one.
</toggle>

<toggle>
What is the difference between feature extraction and fine-tuning?

With feature extraction the old weights stay frozen and only a new head is trained. With fine-tuning, some or all of the old weights are trained further, with a small learning rate.
</toggle>

<toggle>
Why freeze first?

The new head has random weights and produces large gradients. These would destroy the pre-trained layers.
</toggle>

<toggle>
What is negative transfer?

When the pre-trained model makes the result worse than training without it, usually because the tasks are too different or the old one was too narrow.
</toggle>

<toggle>
Why a small learning rate for fine-tuning?

The weights are already good. They should only be adjusted a little.
</toggle>

---

## Interview cheatsheet

- Keep the front, change the back.
- Freeze, train the head, thaw, 10⁻⁵.
- Compile again after thawing.
- Right size, right scaling.
- Always compare with "from zero".

## Where this leads

- [Fine-Tuning and LoRA](/wiki/computer-science/fine-tuning-and-lora): the same for language models
- [Autoencoders](/wiki/computer-science/autoencoders): learning descriptions without any labels
- [Serving LLMs at Scale](/wiki/system-design/serving-llms-at-scale): running large finished models

Sources: [Keras guide on transfer learning](https://keras.io/guides/transfer_learning/), [Keras list of models](https://keras.io/api/applications/). The first two programs were run in Python with scikit-learn, the Keras example was not.
