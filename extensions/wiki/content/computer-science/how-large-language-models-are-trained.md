---
title: "How Large Language Models Are Trained"
slug: "how-large-language-models-are-trained"
section: "Machine Learning & AI"
group: "AI Fundamentals"
order: 7041
icon: "🏋️"
cover: "https://images.unsplash.com/photo-1700809888987-cd4629122088"
coverPosition: "50%"
---

<callout icon="🏋️" color="blue_bg">
<b>A language model is trained in stages: first it reads a large part of the internet and learns to continue text. Then it is taught to answer. Then it learns which answers people prefer.</b>

- <b>Pre-training</b> costs almost all the money and gives knowledge of language and the world
- <b>Instruction tuning</b> turns "continue this text" into "help me"
- <b>Preference tuning</b> (RLHF, DPO) polishes tone, helpfulness and caution
</callout>


<table-of-contents />

---

## In plain words

Think of the education of an apprentice cook.

1. As a child she reads every cookbook in the library. She now knows an enormous amount. If you say "Please bake me a cake", however, she continues the sentence like a book: "...said the prince to the baker."
2. In the school kitchen a teacher shows her a few thousand examples: here is a request, this is a good dish to go with it. Now she understands that a request wants to be fulfilled.
3. In the restaurant guests taste two versions and say which they like better. She adapts.

The three stages are called <b>pre-training</b>, <b>supervised fine-tuning</b> (SFT) and <b>preference tuning</b>.

Where the comparison stops: the cook has tasted things. The model has only ever seen text. It knows how people write <b>about</b> cakes.

![Three stages, three kinds of data](cs-llm-stages.svg)

---

## Stage 1: pre-training

The task is always the same: <b>guess the next token</b>. Take any text, cover up the next word, let the model guess, compare, and turn all its numbers a tiny bit in the better direction. Then the next position. Trillions of times. ([Tokens and Context Windows](/wiki/computer-science/tokens-and-context-windows) explains tokens.)

Nobody has to label anything. The text itself contains the right answer. That is called <b>self-supervised</b>, and it is the reason why so much data can be used.

### Worked example: a model of fourteen words

The same procedure on a tiny scale. The model looks at the last three words and guesses the next one:

```py
import numpy as np
rng = np.random.default_rng(0)
who, what = ["cat", "dog", "bird"], {"cat": ("mat", "fish"), "dog": ("rug", "bones"), "bird": ("tree", "seeds")}
text = " ".join(f"the {w} sleeps on the {what[w][0]} . the {w} likes {what[w][1]} ." for w in rng.choice(who, 400)).split()
vocab = sorted(set(text)); ix = {w: i for i, w in enumerate(vocab)}; V, C, D, H = len(vocab), 3, 8, 32
X = np.array([ [ix[w] for w in text[i:i + C]] for i in range(len(text) - C)]); Y = np.array([ix[w] for w in text[C:]])
E, W1, W2 = rng.normal(0, .1, (V, D)), rng.normal(0, .1, (C * D, H)), rng.normal(0, .1, (H, V))      # these numbers are "the model"
def forward(x): e = E[x].reshape(len(x), -1); h = np.tanh(e @ W1); z = h @ W2; p = np.exp(z - z.max(1, keepdims=True)); return e, h, p / p.sum(1, keepdims=True)
def write(start, n=9):
    out = start.split()
    for _ in range(n): out.append(vocab[rng.choice(V, p=forward(np.array([ [ix[w] for w in out[-C:]] ]))[2][0])])
    return " ".join(out)
print(f"{V} words, {E.size + W1.size + W2.size:,} adjustable numbers"); print("untrained:", write("the dog sleeps"))
for step in range(1, 2001):
    b = rng.integers(0, len(X), 64); x, y = X[b], Y[b]; e, h, p = forward(x)
    loss = -np.log(p[np.arange(64), y]).mean(); g = p.copy(); g[np.arange(64), y] -= 1; g /= 64                      # how wrong, and in which direction
    gh = (g @ W2.T) * (1 - h ** 2); ge = (gh @ W1.T).reshape(64, C, D)
    W2 -= .5 * h.T @ g; W1 -= .5 * e.T @ gh; np.add.at(E, x, -.5 * ge)
    if step in (1, 100, 500, 2000): print(f"step {step:>4}: loss {loss:.2f}, so the right word gets about {np.exp(-loss):.0%}")
print("trained:  ", write("the dog sleeps")); print("trained:  ", write("the bird likes"))
```

Output:

```text
14 words, 1,328 adjustable numbers
untrained: the dog sleeps the . tree bones cat seeds seeds mat .
step    1: loss 2.64, so the right word gets about 7%
step  100: loss 0.49, so the right word gets about 61%
step  500: loss 0.27, so the right word gets about 76%
step 2000: loss 0.31, so the right word gets about 73%
trained:   the dog sleeps on the rug . the dog sleeps on the
trained:   the bird likes seeds . the bird sleeps on the tree .
```

Nobody told the program what a noun is, or that dogs like bones. It follows from guessing.

The loss does not go to zero, and should not: after "the" either cat, dog or bird may follow. That cannot be known. (The small ups and downs come from the fact that each step looks at only 64 random places.)

### What a large model needs

| Ingredient | Order of magnitude |
| --- | --- |
| Adjustable numbers (parameters) | Billions to trillions |
| Text | Trillions of tokens: web pages, books, code, scientific papers |
| Computers | Thousands of graphics processors for weeks or months |

The raw text from the web is rubbish to a large extent. So a great deal of work goes into <b>cleaning</b>: throwing out duplicates, spam and harmful material, judging quality, mixing languages and code in sensible proportions. Many people say that data quality matters more than any trick in the architecture.

---

## How large, and how much text?

The research team behind <b>Chinchilla</b> (2022) trained over 400 models and found: with a given computing budget, size and amount of text should grow <b>together</b>. Twice the parameters, twice the tokens. Their model with 70 billion parameters, trained on four times as much text, beat one with 280 billion.

Such rules are called <b>scaling laws</b>. They let you estimate a large model from small ones, before you spend the money.

```py
def plan(params, tokens, gpus=1000, useful=4e14):                      # useful = calculations per second that one graphics processor really achieves
    work = 6 * params * tokens                                          # rule of thumb: about 6 operations per parameter and token
    days = work / useful / gpus / 86400; return f"{params / 1e9:>5.0f} billion parameters, {tokens / 1e12:>5.1f} trillion tokens: {work:.1e} operations, {days:7.1f} days on {gpus:,} processors"
print(plan(7e9, 0.14e12)); print(plan(7e9, 2e12)); print(plan(70e9, 1.4e12)); print(plan(70e9, 15e12))
```

Output:

```text
    7 billion parameters,   0.1 trillion tokens: 5.9e+21 operations,     0.2 days on 1,000 processors
    7 billion parameters,   2.0 trillion tokens: 8.4e+22 operations,     2.4 days on 1,000 processors
   70 billion parameters,   1.4 trillion tokens: 5.9e+23 operations,    17.0 days on 1,000 processors
   70 billion parameters,  15.0 trillion tokens: 6.3e+24 operations,   182.3 days on 1,000 processors
```

(20 tokens per parameter was the rule from Chinchilla. Today smaller models are deliberately trained on far more text than that, because a small model is cheaper <b>every time</b> it is used afterwards.)

---

## Stage 2: learning to answer

After stage 1 you have a <b>base model</b>. Ask it "What is the capital of France?" and it may go on: "What is the capital of Spain? What is the capital of Italy?" Because that is what quizzes on the web look like.

So one collects some thousands to hundreds of thousands of examples of the form <b>request → good answer</b>, written by people or by a stronger model. The training step is the same as before, only the text is different. A fixed format marks who is speaking:

```text
<system>   You are a helpful assistant.
<user>     What is the capital of France?
<assistant> Paris.
```

This is a tiny fraction of the cost of stage 1. The knowledge comes from there. Here the model learns <b>manners</b>.

---

## Stage 3: learning what people like

Writing a perfect answer is hard. Saying which of two is better is easy. That is the idea behind <b>RLHF</b> (reinforcement learning from human feedback):

1. The model gives several answers to the same request.
2. People rank them.
3. From these rankings a second model learns to give marks: the <b>reward model</b>.
4. The first model practises getting high marks ([Reinforcement Learning](/wiki/computer-science/reinforcement-learning)).

In the InstructGPT paper (2022) people preferred the answers of a model with 1.3 billion parameters trained like this to those of the untuned model with 175 billion. That was the step from curiosity to ChatGPT.

### Worked example: learning marks from comparisons

```py
import numpy as np
rng = np.random.default_rng(1); n = 3000
A, B = rng.random((n, 3)), rng.random((n, 3))                          # each answer: how correct, how friendly, how long (0 to 1)
taste = np.array([4.0, 1.5, 1.0])                                       # what people in our example care about. The program does not know this
better = rng.random(n) < 1 / (1 + np.exp(-(A - B) @ taste))             # people compare, and are not always consistent
w = np.zeros(3)
for _ in range(3000): w += .5 * (A - B).T @ (better - 1 / (1 + np.exp(-(A - B) @ w))) / n
print("learned weights: correct %.1f, friendly %.1f, long %.1f" % tuple(w))
short, chatty = np.array([.70, .5, .1]), np.array([.55, .6, 1.0]); print(f"short and correct: {short @ w:.2f} | long-winded and less correct: {chatty @ w:.2f}")
```

Output:

```text
learned weights: correct 4.1, friendly 1.4, long 1.0
short and correct: 3.69 | long-winded and less correct: 4.08
```

From nothing but "this one is better" the program works out what matters. And you see the trap at once: because people slightly preferred long answers, the long-winded, less correct answer gets <b>more</b> marks. The model will learn to chatter. This is called <b>reward hacking</b>, and so is flattery: people like to hear that they are right.

### Alternatives

| Method | Idea |
| --- | --- |
| <b>DPO</b> | Learn directly from the comparisons, without a reward model and without reinforcement learning. Simpler, very common |
| <b>RLAIF</b>, constitutional AI | Another model does the comparing, on the basis of written principles |
| <b>Reasoning by reinforcement</b> | For tasks with a checkable result (maths, code) the mark is simply "right or wrong". The model learns to think in long steps by itself |

---

## What comes at the end

- <b>Distillation:</b> a small model learns from the answers of a large one.
- <b>Quantisation:</b> the numbers are stored with fewer digits, so that the model fits onto smaller machines: [Binary, Bits and Bytes](/wiki/computer-science/binary-bits-and-bytes).
- <b>Tests</b> for ability and safety: [Evaluating AI Models](/wiki/computer-science/evaluating-ai-models), [AI Safety Basics](/wiki/computer-science/ai-safety-basics).

After that the numbers are <b>fixed</b>. When you chat with a model, it does not learn from it. It reads your conversation again each time ([How an LLM Answers You](/wiki/computer-science/how-an-llm-answers-you)). That is why it has a <b>knowledge cut-off</b>, and why current facts must be put into the request: [Retrieval-Augmented Generation (RAG)](/wiki/system-design/retrieval-augmented-generation-rag).

---

## Common mistakes

- <b>"The model looks things up in its training data."</b> The texts are not in it. Only the numbers that they shaped.
- <b>"It learns from my chat."</b> Not directly. A provider may use chats for the next version, however. Read the terms.
- <b>"More parameters are always better."</b> See Chinchilla.
- <b>Training from scratch</b> when a good prompt or fine-tuning would do: [Fine-Tuning and LoRA](/wiki/computer-science/fine-tuning-and-lora).

---

## Deep dive (interview Q&A)

<toggle>
What are the stages of training a language model?

Pre-training on large amounts of text (predict the next token), supervised fine-tuning on example answers, and preference tuning by comparisons between answers.
</toggle>

<toggle>
Why is pre-training called self-supervised?

The correct answer, namely the next word, is contained in the text itself. Nobody has to label it by hand.
</toggle>

<toggle>
What is a reward model?

A model that has learned from human comparisons to give an answer a mark. The language model is then trained towards high marks.
</toggle>

<toggle>
What do scaling laws say?

How the error falls with size, data and computing time. According to Chinchilla, parameters and tokens should grow in equal proportion.
</toggle>

<toggle>
What is the difference between RLHF and DPO?

RLHF trains a reward model first and then uses reinforcement learning. DPO adjusts the language model directly with a simple loss over the pairs.
</toggle>

---

## Interview cheatsheet

- Read, imitate, please: pre-training, SFT, preferences.
- Loss = how surprised the model is by the next token.
- Work ≈ 6 × parameters × tokens.
- Base model continues, chat model answers.
- Reward hacking: you get what you measure.

## Where this leads

- [Fine-Tuning and LoRA](/wiki/computer-science/fine-tuning-and-lora): adapting a finished model
- [Serving LLMs at Scale](/wiki/system-design/serving-llms-at-scale): running it for many users
- [Retrieval-Augmented Generation (RAG)](/wiki/system-design/retrieval-augmented-generation-rag): giving it current knowledge without training

Sources: [InstructGPT paper](https://arxiv.org/abs/2203.02155), [Chinchilla paper](https://arxiv.org/abs/2203.15556), [DPO paper](https://arxiv.org/abs/2305.18290). The programs were run in Python with NumPy. They are miniatures, not real language models.
