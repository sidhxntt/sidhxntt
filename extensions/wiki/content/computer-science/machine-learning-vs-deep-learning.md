---
title: "Machine Learning vs Deep Learning"
slug: "machine-learning-vs-deep-learning"
section: "Machine Learning & AI"
group: "Deep Learning"
order: 7028
icon: "🆚"
cover: "https://images.unsplash.com/photo-1552337125-8cb858777cdf"
coverPosition: "50%"
---

<callout icon="🥊" color="blue_bg">
<b>All deep learning is machine learning, but not the other way round. The real difference: who finds the clues, you or the network?</b>

- <b>Classic ML:</b> people think up good columns, a small model combines them
- <b>Deep learning:</b> the network gets the raw data and finds the clues itself, layer by layer
- <b>Tables:</b> usually classic. <b>Pictures, sound, language:</b> deep learning
</callout>


<table-of-contents />

---

## In plain words

Two people learn to tell apples from pears.

- The first gets a checklist from an expert: weigh it, measure height and width, note the colour. Then he only has to learn which values mean apple. A few dozen fruits are enough. And he can explain why.
- The second gets no list. He is shown a hundred thousand photographs. In the end he is better, even for fruit in the shade or half eaten. But when you ask him how he does it, he shrugs.

The first is <b>classic machine learning</b>, the second <b>deep learning</b>.

Where the comparison stops: people need far fewer examples than either of them.

---

## Three circles

![One inside the other](cs-ai-circles.svg)

- <b>Artificial intelligence:</b> everything that makes machines act cleverly, including fixed rules
- <b>Machine learning:</b> learning from examples: [What Machine Learning Is, and the Types of Learning](/wiki/computer-science/what-machine-learning-is-and-the-types-of-learning)
- <b>Deep learning:</b> machine learning with neural networks of many layers: [Neural Networks](/wiki/computer-science/neural-networks)
- Inside that: large language models and image generators

---

## Side by side

| | Classic machine learning | Deep learning |
| --- | --- | --- |
| Clues (features) | Made by people | Learned |
| Amount of data | Hundreds to some millions of rows | Many thousands to billions, or a pre-trained model |
| Computer | An ordinary one | Graphics processors |
| Training | Seconds to hours | Hours to months |
| Explaining | Often possible | Difficult |
| Best at | Tables | Pictures, sound, text, video |
| Examples | Regression, trees, boosting, SVM | CNN, RNN, transformer |

### Try it: a table

```py
import warnings; warnings.filterwarnings("ignore")
import numpy as np, time
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.neural_network import MLPClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.model_selection import train_test_split
rng = np.random.default_rng(0); n = 6000; X = rng.normal(0, 1, (n, 15)); y = ((X[:, 0] > .3) & (X[:, 1] < .5)) | ((X[:, 2] > 1) & (X[:, 3] > 0)); y ^= rng.random(n) < .05; a, b, c, d = train_test_split(X, y, random_state=0)
for name, m in (("line", LogisticRegression()), ("boosted trees", HistGradientBoostingClassifier(random_state=0)), ("neural network", make_pipeline(StandardScaler(), MLPClassifier((64, 64), max_iter=300, early_stopping=True, random_state=0)))): t = time.perf_counter(); m.fit(a, c); print(f"{name:<15} {m.score(b, d):.1%} right")
```

Output:

```text
line            79.8% right
boosted trees   94.1% right
neural network  87.8% right
```

Tables consist of rules such as "over 30 and in debt". Trees are made for that. A network has to imitate the sharp edges with a lot of effort.

### Try it: pictures

```py
import warnings; warnings.filterwarnings("ignore")
import numpy as np
from sklearn.datasets import load_digits
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.neural_network import MLPClassifier
from sklearn.model_selection import train_test_split
X, y = load_digits(return_X_y=True); a, b, c, d = train_test_split(X / 16, y, random_state=0); clues = lambda P: np.column_stack([P.mean(1), (P.reshape(-1, 8, 8)[:, :4].mean((1, 2)) - P.reshape(-1, 8, 8)[:, 4:].mean((1, 2))), np.abs(np.diff(P.reshape(-1, 8, 8), axis=2)).mean((1, 2)), P.reshape(-1, 8, 8)[:, 3:5, 3:5].mean((1, 2))])
print(f"four clues made by hand, boosted trees: {HistGradientBoostingClassifier(random_state=0).fit(clues(a), c).score(clues(b), d):.0%}"); print(f"raw pixels, boosted trees:              {HistGradientBoostingClassifier(random_state=0).fit(a, c).score(b, d):.0%}"); print(f"raw pixels, small network:              {MLPClassifier((64,), max_iter=500, random_state=0).fit(a, c).score(b, d):.0%}")
```

Output:

```text
four clues made by hand, boosted trees: 60%
raw pixels, boosted trees:              96%
raw pixels, small network:              97%
```

(Handwritten digits, 8 × 8 pixels.) My four hand-made clues (brightness, top against bottom, number of edges, centre) are poor. Finding good ones would take weeks. The network finds them itself. With such tiny, neatly centred pictures boosted trees on the raw pixels nearly keep up. With large, real photographs, where the cat may be anywhere, the gap becomes enormous.

---

## Why only now?

Neural networks have been around since the 1950s. Three things came together around 2012:

1. <b>Data:</b> millions of labelled pictures (ImageNet)
2. <b>Computing power:</b> graphics processors: [GPUs: Why AI Runs on Them](/wiki/computer-science/gpus-why-ai-runs-on-them)
3. <b>Methods:</b> better activation functions, dropout, later shortcuts between layers

In 2012 a network called AlexNet won a picture recognition competition by a wide margin. After that, nearly everybody changed over.

---

## What "deep" means

Many layers one after another. The first recognises edges, the next corners and circles, then eyes and wheels, finally faces and cars. Each layer builds on the one before it. One single, very wide layer could in theory do the same, but it would need unimaginably many neurons.

---

## Which one do I take?

![Flow diagram: What do your data look like?, Line, then boosted trees, Is there a suitable pre-trained model?, Use it directly or adapt it, Hundreds of thousands of examples and graphics processors?, Train your own network, Collect more, or simplify the question](diagram:flow-3ef09337d885.svg)

Today you seldom train a network from scratch. You take a finished one and adapt it: [Transfer Learning](/wiki/computer-science/transfer-learning). So the old rule "deep learning needs millions of examples" no longer holds in general.

Mixtures are common too: a network turns pictures or texts into numbers (embeddings), and boosted trees decide on the basis of those plus the table.

---

## Honest costs

- <b>Training and operation</b> are expensive. A model of 5 MB on an ordinary server is worth a lot.
- <b>Finding errors</b> is laborious: it runs, it just is not good.
- <b>Explaining:</b> with credit or medicine you may be obliged to give reasons.
- <b>Maintenance:</b> the more complicated, the more can break.

If the simple model reaches 91% and the network 92%, the simple one is often the better choice.

---

## Common mistakes

- <b>Neural network for 500 rows of table.</b>
- <b>No simple reference value.</b>
- <b>"Deep learning is more intelligent."</b> It is more flexible. That is something else.
- <b>Equating AI with deep learning.</b>

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between ML and DL?

Deep learning is the part of machine learning that uses multi-layered neural networks. It learns features from raw data itself, whereas classic methods usually need prepared ones.
</toggle>

<toggle>
When is classic ML better?

For tables, small data sets, limited computing power, and if decisions must be explained.
</toggle>

<toggle>
Why are more layers useful?

They allow features to be built up step by step from simple to complicated, with far fewer neurons than one wide layer.
</toggle>

<toggle>
What made deep learning possible?

Large data sets, graphics processors and better training methods.
</toggle>

<toggle>
Does deep learning always need a great deal of data?

For training from scratch yes. With a pre-trained model a few hundred examples are often enough.
</toggle>

---

## Interview cheatsheet

- DL ⊂ ML ⊂ AI.
- Features by hand or learned.
- Tables: trees. Perception and language: networks.
- Pre-trained first.
- Simple model as a yardstick.

## Where this leads

- [Neural Networks](/wiki/computer-science/neural-networks): how they work
- [Ensemble Learning: Bagging, Boosting and Stacking](/wiki/computer-science/ensemble-learning-bagging-boosting-and-stacking): the champion for tables
- [Serving LLMs at Scale](/wiki/system-design/serving-llms-at-scale): operating large networks

Sources: [scikit-learn on neural networks](https://scikit-learn.org/stable/modules/neural_networks_supervised.html). The programs were run in Python with scikit-learn.
