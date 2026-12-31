---
title: "How an LLM Answers You"
slug: "how-an-llm-answers-you"
section: "Machine Learning & AI"
group: "AI Fundamentals"
order: 7040
icon: "💬"
cover: "https://images.unsplash.com/photo-1758179762264-a09bf74d6b0b"
coverPosition: "50%"
---

<callout icon="💬" color="green_bg">
<b>A language model answers by guessing the next token, writing it down, and starting again. Everything else grows out of that.</b>

- It gives each possible token a probability. A little randomness picks one
- <b>Temperature</b> controls how daring the choice is
- It aims at what <b>sounds</b> likely, not at what is true. That is why it can be wrong with great confidence
</callout>


<table-of-contents />

---

## In plain words

Your phone suggests the next word while you type. If you always tap the first suggestion, you get a sentence that sounds almost normal and goes nowhere.

A large language model does the same thing, only incomparably better. It has read a large part of the public internet and looks not at the last two words but at whole books' worth of context.

Imagine a very well-read improviser on stage. He continues any story you begin, in any style. He never says "I do not know" by himself, because the show has to go on. That is a fair picture of both the ability and the danger.

Where the comparison stops: the improviser knows that he is making things up. The model has no separate sense for it, although training can teach it to say when it is unsure.

---

## The loop

![Flow diagram: Your text, Tokens, Transformer, Probability for every possible next token, Pick one, End token?, Add it to the text, Done](diagram:flow-e9c6698df1ab.svg)

An answer of 500 tokens means 500 trips round this loop. That is why you see the text appear word by word. It is not an effect. It really is being made at that moment.

### Worked example: a model you can read

This one looks only at the last two words and counts what followed them in the training text. The principle is the same.

```py
import random
from collections import Counter, defaultdict
book = """the cat sat on the mat . the cat sat on the sofa . the dog sat on the mat . the dog slept on the sofa .
the cat slept on the mat . the cat ate the fish . the dog ate the bone . the cat sat on the mat .""".split()
model = defaultdict(Counter)
for a, b, c in zip(book, book[1:], book[2:]): model[a, b][c] += 1
def chances(a, b): t = sum(model[a, b].values()); return {w: round(n / t, 2) for w, n in model[a, b].most_common()}
print("after 'the cat':", chances("the", "cat")); print("after 'on the': ", chances("on", "the"))
def write(seed):
    random.seed(seed); out = ["the", "cat"]
    while out[-1] != "." and len(out) < 12:
        c = model[out[-2], out[-1]]; out.append(random.choices(list(c), c.values())[0])
    return " ".join(out)
made = {write(s) for s in range(40)}; new = sorted(x for x in made if x not in " ".join(book))
print(len(made), "different sentences,", len(new), "of them are not in the book:")
for x in new: print("  ", x)
```

Output:

```text
after 'the cat': {'sat': 0.6, 'slept': 0.2, 'ate': 0.2}
after 'on the':  {'mat': 0.67, 'sofa': 0.33}
6 different sentences, 2 of them are not in the book:
   the cat ate the bone .
   the cat slept on the sofa .
```

Some of its sentences are <b>nowhere in the book</b> and still fit. That is generation. And nobody checked whether the cat really did that. That is hallucination. Both come from the same mechanism.

---

## Choosing: greedy or daring?

The model gives a list of probabilities. Someone has to choose.

| Method | Does | Effect |
| --- | --- | --- |
| Greedy | Always take the most likely | Always the same, sometimes dull, may go round in circles |
| Temperature | Sharpen or flatten the probabilities before drawing | Low: sober. High: surprising, up to nonsense |
| Top-k | Draw only from the k best | Cuts off the nonsense at the end |
| Top-p (nucleus) | Draw from the smallest group that together reaches p, for example 90% | Adapts: few candidates when it is sure, many when not |

```py
import math
scores = {"tea": 5.0, "coffee": 4.2, "water": 3.1, "petrol": 0.5}
def probs(t):
    e = {w: math.exp(s / t) for w, s in scores.items()}; z = sum(e.values()); return {w: v / z for w, v in e.items()}
print("'In the morning I like to drink ...'")
for t in (0.2, 1.0, 2.0): print(f"temperature {t}: " + "  ".join(f"{w} {p:6.1%}" for w, p in probs(t).items()))
def top_p(p, limit):
    out, s = [], 0
    for w, x in sorted(p.items(), key=lambda i: -i[1]):
        out.append(w); s += x
        if s >= limit: return out
print("top-p 0.9 at temperature 1 draws from:", top_p(probs(1.0), 0.9))
```

Output:

```text
'In the morning I like to drink ...'
temperature 0.2: tea  98.2%  coffee   1.8%  water   0.0%  petrol   0.0%
temperature 1.0: tea  62.1%  coffee  27.9%  water   9.3%  petrol   0.7%
temperature 2.0: tea  46.2%  coffee  31.0%  water  17.9%  petrol   4.9%
top-p 0.9 at temperature 1 draws from: ['tea', 'coffee']
```

![The same scores at three temperatures](cs-temperature-bars.svg)

- Extracting data, writing code: low.
- Collecting ideas, stories: higher.

Temperature 0 means "always the most likely". Even then the answers may differ a little from call to call, because many calculations run in parallel and rounding depends on the order.

---

## How did it learn to answer?

1. <b>Pre-training.</b> Hide the next token, guess it, compare, adjust. Repeat over trillions of tokens. The result knows a lot and simply continues texts. Ask it a question, and it may continue with nine more questions, because lists of questions exist on the internet.
2. <b>Instruction training.</b> Thousands of examples: question and good answer. Now it answers.
3. <b>Preference training.</b> People, or other models, compare two answers. It learns which kind is liked: helpful, honest, polite, safe.
4. For many newer models also <b>practice with checkable tasks</b>: mathematics and code, where a program says right or wrong.

More on this in [How Large Language Models Are Trained](/wiki/computer-science/how-large-language-models-are-trained) and [Fine-Tuning and LoRA](/wiki/computer-science/fine-tuning-and-lora).

Afterwards the parameters are <b>frozen</b>. The model does not learn from your conversation. It has a date at which its knowledge ends. Anything newer has to be in the context.

---

## Why does it make things up?

- The training rewards text that <b>fits</b>. A made-up book title fits the pattern of a book title perfectly.
- Rare facts were seen once or twice in training. The model remembers the shape, not the detail.
- Tests that give points for guessing and none for "I do not know" teach guessing.

More in [Hallucination](/wiki/computer-science/hallucination). What helps:

- <b>Put the source into the context</b> and ask it to answer only from that.
- Ask for quotations that you can check.
- Let it use tools: a calculator, a search, a database.
- Say explicitly that "I do not know" is a good answer.
- For anything important: check. The tone of voice is no sign of correctness.

---

## Thinking before answering

A model that has to give the answer in the first token cannot think. If it writes down intermediate steps, each step becomes context for the next one, and hard problems turn out better. Many models now do this by themselves before answering ("reasoning" or "thinking"). It costs time and tokens. The written steps are not a guaranteed picture of what really happened inside.

---

## What you notice as a user

- <b>Time to the first token:</b> the whole input has to be read first. Long input, longer wait.
- <b>Tokens per second:</b> the speed at which it writes.
- Cost = input tokens × price + output tokens × (higher) price.

```py
def seconds(tokens_in, tokens_out, read=5000, write=60): return tokens_in / read, tokens_out / write
for name, i, o in (("short question", 200, 150), ("summarise a report", 40_000, 400), ("write a long essay", 300, 3000)):
    a, b = seconds(i, o); print(f"{name:<20} first word after {a:5.2f} s, finished after {a + b:5.1f} s")
```

Output:

```text
short question       first word after  0.04 s, finished after   2.5 s
summarise a report   first word after  8.00 s, finished after  14.7 s
write a long essay   first word after  0.06 s, finished after  50.1 s
```

(Speeds are assumed for the example. The pattern is general: reading is quick, writing is slow.)

---

## Common mistakes

- <b>Using it as a database.</b> It does not look things up unless it has a tool for that.
- <b>Believing a source because it looks real.</b> Open it.
- <b>Asking "are you sure?"</b> and trusting the change of mind. It often gives in even when it was right.
- <b>High temperature for exact work.</b>
- <b>Pasting secrets into the prompt</b> of a service you have not checked.

---

## Deep dive (interview Q&A)

<toggle>
How does a language model produce an answer?

Token by token. It calculates a probability for every possible next token, picks one, adds it to the text and repeats until it picks the end token.
</toggle>

<toggle>
What does temperature do?

It divides the scores before softmax. Low values make the most likely token even more likely, high values even things out.
</toggle>

<toggle>
What is the difference between top-k and top-p?

Top-k always keeps a fixed number of candidates. Top-p keeps as many as are needed to reach a given probability, so the number adapts.
</toggle>

<toggle>
Why do language models hallucinate?

They are trained to continue plausibly, not to check facts. Where knowledge is thin, something plausible fills the gap.
</toggle>

<toggle>
Does the model learn from my conversation?

Not while answering. Its parameters are fixed. A provider may use data for later training, which depends on the contract and settings.
</toggle>

<toggle>
Why is output more expensive than input?

Input is read in parallel. Output is made one token at a time, and each needs a full trip through the model.
</toggle>

---

## Interview cheatsheet

- Predict, pick, append, repeat.
- Low temperature for facts, higher for ideas.
- Plausible is not the same as true.
- Parameters frozen, knowledge has a date.
- Sources into the context, answers checked.

## Where this leads

- [Serving LLMs at Scale](/wiki/system-design/serving-llms-at-scale): thousands of these loops at the same time
- [Retrieval-Augmented Generation (RAG)](/wiki/system-design/retrieval-augmented-generation-rag): answers from your own documents
- [Building an Enterprise AI Agent](/wiki/system-design/building-an-enterprise-ai-agent): models that use tools
- [Prompting](/wiki/computer-science/prompting) and [Evaluating AI Models](/wiki/computer-science/evaluating-ai-models): asking well and checking the result

Sources: [Hugging Face on generation](https://huggingface.co/blog/how-to-generate). The programs were run in Python. The tiny model is for understanding only.
