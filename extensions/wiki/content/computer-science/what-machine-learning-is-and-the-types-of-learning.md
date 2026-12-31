---
title: "What Machine Learning Is, and the Types of Learning"
slug: "what-machine-learning-is-and-the-types-of-learning"
section: "Machine Learning & AI"
group: "ML Foundations"
order: 7005
icon: "🤖"
cover: "https://images.unsplash.com/photo-1558060370-d644479cb6f7"
coverPosition: "50%"
---

<callout icon="🧒" color="green_bg">
<b>In normal programming you write the rules. In machine learning you show examples, and the program finds the rules.</b>

- <b>Supervised:</b> examples with the answer. <b>Unsupervised:</b> without. <b>Reinforcement:</b> only praise and blame
- The goal is never to know the examples by heart. It is to be right on <b>new</b> cases
- If you can write down the rule yourself, do that. It is cheaper
</callout>


<table-of-contents />

---

## In plain words

How do you teach a child what a dog is? You do not say: "four legs, fur, between 20 and 80 cm". That would fit a cat as well. You point: "Look, a dog. That is one too. No, that is a sheep." After a while the child recognises dogs it has never seen.

- Rules by hand: "If it has four legs and barks, then dog." That is classic programming.
- Pointing at examples: that is <b>machine learning</b>.

Where the comparison stops: a child needs five dogs. A program often needs thousands, and it can fall for silly things, for example that dogs are always photographed on grass.

---

## Rules or examples?

![Turned round: what goes in and what comes out](cs-rules-vs-learning.svg)

### Worked example: both ways

Which messages are spam? First a rule by hand, then a program that learns by counting words:

```py
import math
from collections import Counter
train = [("win money now", 1), ("free prize click", 1), ("cheap money offer", 1), ("you win a prize", 1), ("lunch at noon", 0), ("money for the rent is there", 0), ("see you at the meeting", 0), ("the offer from the builder came", 0), ("noon meeting moved", 0)]
test = [("click to win", 1), ("free offer now", 1), ("rent money arrived", 0), ("meeting about the prize", 0), ("lunch now", 0), ("claim your prize", 1)]
rule = lambda t: int("money" in t or "free" in t)
spam, good = Counter(), Counter(); [(spam if y else good).update(t.split()) for t, y in train]
def learned(t): return int(sum(math.log((spam[w] + 1) / (good[w] + 1)) for w in t.split()) > 0)           # does the word occur more often in spam?
for name, f in (("rule by hand", rule), ("learned", learned)): print(f"{name:<13} {sum(f(t) == y for t, y in test)} of {len(test)} right | mistakes: {[t for t, y in test if f(t) != y]}")
print("learned by itself, most suspicious words:", sorted(spam, key=lambda w: (spam[w] + 1) / (good[w] + 1), reverse=True)[:3])
```

Output:

```text
rule by hand  3 of 6 right | mistakes: ['click to win', 'rent money arrived', 'claim your prize']
learned       6 of 6 right | mistakes: []
learned by itself, most suspicious words: ['win', 'prize', 'now']
```

Nobody told the second program that "win" is suspicious. If the spammers use new words tomorrow, you give it new examples instead of new rules.

### Which one when?

| Take rules | Take learning |
| --- | --- |
| The rule is known: tax, discounts, dates | You can do it but cannot explain it: faces, language |
| Every decision must be exactly justified | There are thousands of small clues |
| There are hardly any examples | Many examples exist |
| The world does not change | The pattern keeps shifting |

Often both together are best: rules for the clear cases, learning for the rest.

---

## The types of learning

### 1. Supervised learning: with the answer

Each example has a <b>label</b>: this photo shows a dog, this flat cost 300,000.

- Is the answer a <b>category</b>? <b>Classification</b>: spam or not, which illness.
- Is it a <b>number</b>? <b>Regression</b>: price, temperature.

By far the most common type in companies. The difficulty is usually the labels: somebody has to make them.

→ [Regression: Predicting a Number](/wiki/computer-science/regression-predicting-a-number), [Logistic Regression](/wiki/computer-science/logistic-regression), [K-Nearest Neighbours](/wiki/computer-science/k-nearest-neighbours), [Naive Bayes](/wiki/computer-science/naive-bayes), [Support Vector Machines](/wiki/computer-science/support-vector-machines), [Decision Trees](/wiki/computer-science/decision-trees), [Ensemble Learning: Bagging, Boosting and Stacking](/wiki/computer-science/ensemble-learning-bagging-boosting-and-stacking)

### 2. Unsupervised learning: without the answer

You empty a box of buttons on the table and say "sort them". By what? Colour, size, number of holes, the program decides.

- <b>Clustering:</b> finding groups. → [K-Means Clustering](/wiki/computer-science/k-means-clustering), [Hierarchical Clustering](/wiki/computer-science/hierarchical-clustering), [DBSCAN: Clusters of Any Shape](/wiki/computer-science/dbscan-clusters-of-any-shape)
- <b>Reducing:</b> keeping the essentials from 100 columns. → [PCA: Fewer Columns, Most of the Story](/wiki/computer-science/pca-fewer-columns-most-of-the-story)
- <b>Finding what stands out:</b> which payment does not look like the others?
- <b>Rules:</b> who buys nappies also buys wipes. → [The Apriori Algorithm](/wiki/computer-science/the-apriori-algorithm)

There is no "right". Whether the groups are useful is for people to judge.

### 3. Self-supervised learning: the data contains its own answer

Cover up a word and let it be guessed. The solution is under your hand. That gives you billions of examples for free, and it is how language models are trained: [How Large Language Models Are Trained](/wiki/computer-science/how-large-language-models-are-trained).

### 4. Semi-supervised learning: a little of both

100 labelled pictures and 100,000 without. The model labels the clear cases itself and goes on learning with them. Danger: it confirms its own mistakes.

### 5. Reinforcement learning: praise and blame

No examples but trial and error. → [Reinforcement Learning](/wiki/computer-science/reinforcement-learning)

```py
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.cluster import KMeans
rng = np.random.default_rng(1); a, b = rng.normal([20, 2], [4, .7], (60, 2)), rng.normal([45, 6], [6, 1], (60, 2)); X, y = np.vstack([a, b]), np.array([0] * 60 + [1] * 60)
sup = LogisticRegression().fit(X, y); uns = KMeans(2, n_init=10, random_state=0).fit(X); new = [[24, 2.5], [50, 7]]
print("supervised:  ", [("student", "manager")[i] for i in sup.predict(new)]); print("unsupervised:", [f"group {i}" for i in uns.predict(new)], "- found two groups, but has no names for them")
same = max(np.mean(uns.labels_ == y), np.mean(uns.labels_ != y)); print(f"the groups match the true labels in {same:.0%} of cases")
```

Output:

```text
supervised:   ['student', 'manager']
unsupervised: ['group 1', 'group 0'] - found two groups, but has no names for them
the groups match the true labels in 99% of cases
```

The second one found nearly the same division without a single label. But what the groups <b>mean</b> it does not know.

---

## Words that are used across these types

- <b>Transfer learning:</b> what was learned for one task helps with another. → [Transfer Learning](/wiki/computer-science/transfer-learning)
- <b>Ensemble learning:</b> several models vote. → [Ensemble Learning: Bagging, Boosting and Stacking](/wiki/computer-science/ensemble-learning-bagging-boosting-and-stacking)
- <b>Online learning:</b> in small bites as the data comes in, instead of all at once.
- <b>Inductive</b> means: from examples to a rule. That is what almost all machine learning does. <b>Deductive</b> means: from a rule to the single case. That is what rule systems do. These two are ways of reasoning and not a further type of training.

---

## The real goal: new cases

A pupil who has learned the old exam papers by heart gets full marks on them, and fails when the numbers are different. So you put some of the examples aside and test only with those:

- <b>Training set:</b> to learn from
- <b>Validation set:</b> to choose between variants
- <b>Test set:</b> once at the end, for the honest result

The gap between training and test is the most important number in the whole subject: [Overfitting, Underfitting, Bias and Variance](/wiki/computer-science/overfitting-underfitting-bias-and-variance).

---

## What it cannot do

- <b>It learns what is in the data</b>, including the prejudices.
- <b>It finds connections, not causes.</b> Ice cream sales and drownings rise together. The reason is summer.
- <b>It fails outside of what it has seen.</b> A model that only knows summers does not understand snow.
- <b>It does not notice</b> when the world has changed. You must keep an eye on that: [The Machine Learning Life Cycle](/wiki/computer-science/the-machine-learning-life-cycle).

---

## AI, ML, deep learning

Three circles inside each other: <b>AI</b> is the broad goal, to make machines behave intelligently (rules included). <b>Machine learning</b> is the way by examples. <b>Deep learning</b> is machine learning with many-layered networks: [Machine Learning vs Deep Learning](/wiki/computer-science/machine-learning-vs-deep-learning).

---

## Common mistakes

- <b>ML for a problem that an if-sentence solves.</b>
- <b>Starting with the model</b> and not with the question: which decision will change because of it?
- <b>Testing on the training data.</b>
- <b>Taking clusters for truths.</b> An algorithm always finds groups, even in random noise.

---

## Deep dive (interview Q&A)

<toggle>
What is machine learning?

Programs that improve at a task through examples instead of being given explicit rules.
</toggle>

<toggle>
What distinguishes supervised from unsupervised learning?

Supervised learning has the right answer for each example and predicts it for new ones. Unsupervised learning looks for structure without any given answers.
</toggle>

<toggle>
Classification or regression?

Classification predicts a category, regression a number.
</toggle>

<toggle>
Where does self-supervised learning belong?

It uses unlabelled data, but creates a supervised task from it, for example guessing a covered word.
</toggle>

<toggle>
When would you not use machine learning?

If a clear rule exists, if there is too little data, if mistakes are unacceptable, or if every decision has to be exactly explained.
</toggle>

---

## Interview cheatsheet

- Rules + data → answers. Examples + answers → rules.
- Category or number? Label or none?
- Training, validation, test.
- Connection is not cause.
- First ask whether you need it at all.

## Where this leads

- [The Machine Learning Life Cycle](/wiki/computer-science/the-machine-learning-life-cycle): from the question to operation
- [Design a Recommendation System](/wiki/system-design/design-a-recommendation-system): ML in a large system
- [Probability and Bayes' Theorem](/wiki/computer-science/probability-and-bayes-theorem) and [Vectors, Matrices and Similarity](/wiki/computer-science/vectors-matrices-and-similarity): the tools

Sources: [scikit-learn user guide](https://scikit-learn.org/stable/user_guide.html). The programs were run in Python with scikit-learn on made-up data.
