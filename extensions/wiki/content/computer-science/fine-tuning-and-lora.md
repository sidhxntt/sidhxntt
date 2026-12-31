---
title: "Fine-Tuning and LoRA"
slug: "fine-tuning-and-lora"
section: "Machine Learning & AI"
group: "AI Fundamentals"
order: 7044
icon: "🎚️"
cover: "https://images.unsplash.com/photo-1772812660574-1dc1e2f7d191"
coverPosition: "50%"
---

<callout icon="🎛️" color="purple_bg">
<b>Fine-tuning means continuing to train a finished model with your own examples. It changes behaviour, and is a poor way of teaching facts.</b>

- First try a better <b>prompt</b>, then supplying <b>documents</b>, and only then training
- <b>LoRA</b> leaves the model untouched and trains a small add-on. Hundreds to thousands of times fewer numbers
- 500 excellent examples beat 50,000 mediocre ones
</callout>


<table-of-contents />

---

## In plain words

A trained pianist joins a jazz band. She does not start again with scales. A few weeks of rehearsals are enough for her fingers to find the new style. But if she plays nothing but jazz for three years, her Bach suffers.

- The training was the <b>pre-training</b>: [How Large Language Models Are Trained](/wiki/computer-science/how-large-language-models-are-trained).
- The rehearsals are the <b>fine-tuning</b>.
- That Bach suffers is called <b>catastrophic forgetting</b>.

And <b>LoRA</b>? She keeps her technique exactly as it is and puts a sheet with a few notes on the music stand. Take the sheet away, and she plays as before.

Where the comparison stops: the pianist knows that she is now playing jazz. The model has no "before". After full fine-tuning the old state is gone, unless you kept a copy.

---

## When is it worth it?

![Flow diagram: Does a better prompt solve it?, Use the prompt, Is knowledge missing?, Supply documents, RAG, Fixed style, format or a narrow task, very often?, Try a larger model, Do you have some hundred good examples and a test set?, Collect those first, Fine-tune, start with LoRA](diagram:flow-bd8190d9fcc2.svg)

<b>Good reasons</b>

- A fixed style or format, without explaining it in every request
- A narrow task on a <b>small, cheap</b> model instead of a large one
- Technical language, rare languages, internal abbreviations
- Shorter prompts, so quicker and cheaper at large volumes

<b>Bad reasons</b>

- "It should know our price list." Prices change tomorrow. Supply them: [Retrieval-Augmented Generation (RAG)](/wiki/system-design/retrieval-augmented-generation-rag).
- "It hallucinates." Training on new facts can even make that worse, because the model learns to claim things it does not really know.

---

## The data decides

One example per line, request and ideal answer:

```json
{"messages": [{"role": "user", "content": "Parcel arrived, cup broken."}, {"role": "assistant", "content": "{\"category\": \"damage\", \"urgency\": \"medium\"}"}]}
{"messages": [{"role": "user", "content": "WHERE IS IT, the party is tonight!!!"}, {"role": "assistant", "content": "{\"category\": \"delivery\", \"urgency\": \"high\"}"}]}
```

1. Start with 100 to 500 really good examples. Read <b>each one</b> yourself.
2. They should look like the real requests, with typing errors and all.
3. Put difficult cases and refusals in too.
4. Keep 10 to 20% aside for testing. <b>Never</b> train on those.
5. Remove personal data. What is in the training can come out again.

---

## Full training or LoRA?

In <b>full</b> fine-tuning all the numbers of the model are changed. For 7 billion parameters you need, with everything that goes with it, about 60 to 100 GB of graphics memory, and you get a complete second model each time.

<b>LoRA</b> (low-rank adaptation, 2021) has a trick. The knowledge lies in large tables of numbers. The table is <b>frozen</b>. Beside it you put two narrow tables whose product has the same size, and train only those:

![The large table stays, two narrow ones learn](cs-lora-matrix.svg)

<b>new effect = W (frozen) + A × B (trained)</b>

The number of columns in A is the <b>rank</b> r, often 8 to 64.

```py
def lora(d, r, layers=32, tables=4): full, small = layers * tables * d * d, layers * tables * 2 * d * r; return full, small
for r in (4, 8, 64): full, small = lora(4096, r); print(f"rank {r:>2}: {small / 1e6:6.1f} million instead of {full / 1e6:,.0f} million numbers, one in {full / small:,.0f}")
```

Output:

```text
rank  4:    4.2 million instead of 2,147 million numbers, one in 512
rank  8:    8.4 million instead of 2,147 million numbers, one in 256
rank 64:   67.1 million instead of 2,147 million numbers, one in 32
```

Why is that enough? Because an adaptation usually needs only a few new "directions", not a completely different table. Let us try it. An old skill is given, and a new one is to be added:

```py
import numpy as np
rng = np.random.default_rng(0); d = 64
W_old = rng.normal(0, 1, (d, d)); change = rng.normal(0, 1, (d, 3)) @ rng.normal(0, 1, (3, d)) * .5           # the new task differs in only 3 directions
Xn = rng.normal(0, 1, (400, d)); Yn = Xn @ (W_old + change); Xt = rng.normal(0, 1, (200, d))
err = lambda W, target: float(np.mean((Xt @ W - Xt @ target) ** 2))
def train_lora(r, steps=3000, lr=.01):
    A, B = rng.normal(0, .1, (d, r)), np.zeros((r, d))                                                         # B = 0: at the beginning nothing changes
    for _ in range(steps): g = Xn.T @ (Xn @ (W_old + A @ B) - Yn) / len(Xn); A, B = A - lr * g @ B.T, B - lr * A.T @ g
    return A, B
print(f"before: error in the new task {err(W_old, W_old + change):.1f}")
for r in (1, 2, 3, 8): A, B = train_lora(r); print(f"rank {r}: {A.size + B.size:>5} of {d * d} numbers trained, error {err(W_old + A @ B, W_old + change):.3f}")
print(f"add-on removed: error in the old task {err(W_old, W_old):.1f}")
```

Output:

```text
before: error in the new task 47.7
rank 1:   128 of 4096 numbers trained, error 28.099
rank 2:   256 of 4096 numbers trained, error 12.104
rank 3:   384 of 4096 numbers trained, error 0.000
rank 8:  1024 of 4096 numbers trained, error 0.000
add-on removed: error in the old task 0.0
```

Up to the necessary rank the error falls, after that there is nothing left to gain. And if you take the add-on off, the old model is there again, unchanged to the last digit.

According to the paper LoRA reduced the number of trained parameters for GPT-3 by a factor of 10,000 and the memory needed by a factor of three.

### Advantages in operation

- An add-on is only some tens of megabytes in size, not gigabytes. A hundred customers, a hundred add-ons, <b>one</b> model in memory.
- You can switch it on and off, and add it in permanently.

### QLoRA

The frozen model is additionally stored in 4-bit numbers. That way one can adapt a model with several billion parameters on a single ordinary graphics card, with only slightly worse results.

---

## Forgetting, made visible

```py
import numpy as np
rng = np.random.default_rng(2); d = 40
task = lambda: rng.normal(0, 1, (d, 1)); old, new = task(), task(); X1, X2 = rng.normal(0, 1, (300, d)), rng.normal(0, 1, (300, d))
def fit(W, sets, steps=400):
    for _ in range(steps): W = W - .1 * sum(X.T @ (X @ W - X @ t) / len(X) for X, t in sets) / len(sets)
    return W
mistake = lambda W, t: float(np.mean((W - t) ** 2)); W = fit(np.zeros((d, 1)), [(X1, old)])
print(f"after the first training:   old task {mistake(W, old):.2f}, new task {mistake(W, new):.2f}")
W2 = fit(W, [(X2, new)]); print(f"only new examples:          old task {mistake(W2, old):.2f}, new task {mistake(W2, new):.2f}")
W3 = fit(W, [(X2, new), (X1, old)]); print(f"new and old mixed:          old task {mistake(W3, old):.2f}, new task {mistake(W3, new):.2f}")
```

Output:

```text
after the first training:   old task 0.00, new task 1.85
only new examples:          old task 1.85, new task 0.00
new and old mixed:          old task 0.40, new task 0.59
```

(In this tiny model both tasks compete for the same few numbers, so mixing gives a compromise. Large models have more room, so mixing works much better there.)

Remedies: a small learning rate, few passes, mixing in some general examples, LoRA. And always test the <b>old</b> abilities too.

---

## How to proceed

1. Build a test set and measure the current state with a good prompt. That is the bar.
2. Collect 200 examples, LoRA with rank 8 or 16, one to three passes.
3. Watch the error on the test set. If it rises while that on the training set falls, you are learning by heart: [Overfitting, Underfitting, Bias and Variance](/wiki/computer-science/overfitting-underfitting-bias-and-variance).
4. Compare: better than the prompt? Old abilities still there? Still safe?
5. Go live gradually, for a small part of the requests at first: [Releases: Canary, Blue-Green, Rollback & Live Migrations](/wiki/system-design/releases-canary-blue-green-rollback-live-migrations).

---

## Common mistakes

- <b>Fine-tuning as the first step.</b>
- <b>Facts</b> instead of behaviour as a goal.
- <b>Examples generated by another model, unread.</b> Its errors become yours. Some licences forbid it as well.
- <b>No test before the start.</b> Then nobody can say whether it helped.
- <b>Forgetting the follow-up costs.</b> With each new base model you begin again.

---

## Deep dive (interview Q&A)

<toggle>
When do you fine-tune, and when do you use RAG?

RAG for knowledge, particularly if it changes or needs a source. Fine-tuning for behaviour: style, format, a narrow task. Both can be combined.
</toggle>

<toggle>
How does LoRA work?

The original weights are frozen. For chosen tables two narrow matrices are trained whose product is added. That is far fewer numbers.
</toggle>

<toggle>
What is catastrophic forgetting?

Further training on a new task overwrites abilities the model had before.
</toggle>

<toggle>
What does QLoRA add?

The frozen weights are stored in 4 bits, so that far less graphics memory is needed.
</toggle>

<toggle>
How much data do you need?

For style and format some hundred good examples are often enough. Quality and variety count for more than quantity.
</toggle>

---

## Interview cheatsheet

- Prompt → documents → training.
- Behaviour yes, facts no.
- W stays, A × B learns. Rank 8 to 64.
- Read every example.
- Test old abilities as well as new.

## Where this leads

- [Transfer Learning](/wiki/computer-science/transfer-learning): the same idea in general
- [Serving LLMs at Scale](/wiki/system-design/serving-llms-at-scale): many add-ons on one model
- [Evaluating AI Models](/wiki/computer-science/evaluating-ai-models): before and after, properly measured

Sources: [LoRA paper](https://arxiv.org/abs/2106.09685). The programs were run in Python with NumPy. They show the calculation on small tables, not on a real language model.
