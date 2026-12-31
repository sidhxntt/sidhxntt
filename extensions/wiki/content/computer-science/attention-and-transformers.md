---
title: "Attention and Transformers"
slug: "attention-and-transformers"
section: "Machine Learning & AI"
group: "AI Fundamentals"
order: 7039
icon: "🔭"
cover: "https://images.unsplash.com/photo-1759663174086-941229ec510f"
coverPosition: "50%"
---

<callout icon="🔭" color="purple_bg">
<b>A transformer reads all words at once and lets every word look at every other. Looking is called attention.</b>

- Each word asks a question, offers a label and carries content: <b>query, key, value</b>
- Attention is a weighted average: take more from the words that matter to you
- Stack this dozens of times and you have the design behind nearly all modern language models
</callout>


<table-of-contents />

---

## In plain words

"The cup did not fit into the box because <b>it</b> was too big."

What does "it" mean? You look back, see "cup" and "box", and "too big" settles it: the cup. Change one word, "because it was too <b>small</b>", and it is the box.

So to understand a word you must look at others, and which ones depends on the sentence. That is attention.

Think of a room full of people, one per word. Each person holds up a sign, "that is what I have to offer". Each person has a question. Everybody looks round, compares their question with all the signs, and then listens most to those that fit. Afterwards each one knows a bit more than before. Then the next round begins.

Where the comparison stops: nobody in this room understands anything. They are lists of numbers, and the "comparing" is a dot product: [Vectors, Matrices and Similarity](/wiki/computer-science/vectors-matrices-and-similarity).

---

## What was there before?

<b>Recurrent networks</b> read like people, one word after the other, and kept a summary in their head. Two problems:

- At the end of a long sentence the beginning had faded.
- Word 100 had to wait for word 99. Thousands of cores sat idle.

In 2017 researchers at Google published "Attention Is All You Need". Their proposal was to drop the reading in sequence altogether and keep only attention. All words are processed <b>at the same time</b>, which fits graphics cards perfectly. That is why models could suddenly grow so large.

---

## Attention, step by step

Each word is a vector, its <b>embedding</b>. From it three new ones are made, by multiplying with three learnt matrices:

- <b>Query</b> (Q): what am I looking for?
- <b>Key</b> (K): what do I have to offer?
- <b>Value</b> (V): what do I pass on if someone listens to me?

![One word looks at all the others](cs-attention-flow.svg)

1. Compare my query with every key, by dot product. That gives a score for each word.
2. Divide by √(size of the key), so that the numbers do not become too large.
3. <b>Softmax</b>: turn the scores into shares that add up to 100%.
4. Add up all values, each weighted with its share. That is my new vector.

### Worked example: "it" finds the cup

In a real model the matrices are learnt. Here we set the vectors by hand so that you can follow. Think of the three places as "is a thing", "is large", "is a pronoun".

```py
import numpy as np
np.set_printoptions(precision=2, suppress=True)
words = ["cup", "box", "it", "big"]
K = np.array([[1.0, 0.9, 0.0], [1.0, 0.1, 0.0], [0.1, 0.0, 1.0], [0.0, 0.6, 0.0]])       # signs: cup is a large thing, box a thing
V = np.array([[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1.0]])                  # content, one place per word, to see who was heard
def softmax(x): e = np.exp(x - x.max(-1, keepdims=True)); return e / e.sum(-1, keepdims=True)
def attend(q): return softmax(q @ K.T / np.sqrt(K.shape[1])) 
for text, q in (("too big  ", [3.0, 4.0, 0]), ("too small", [3.0, -4.0, 0])):
    share = attend(np.array(q)); print(f"it was {text}:", "  ".join(f"{w} {s:.0%}" for w, s in zip(words, share)), "-> listens to", words[int(np.argmax(share))])
```

Output:

```text
it was too big  : cup 79%  box 12%  it 2%  big 7% -> listens to cup
it was too small: cup 11%  box 68%  it 18%  big 4% -> listens to box
```

The question changed, and with it the answer. Nobody wrote a grammar rule.

---

## The complete formula

Attention(Q, K, V) = softmax(Q Kᵀ ÷ √d) V

Every row of <code>Q Kᵀ</code> belongs to one word and holds its scores for all the others. Now the parts that make a working block out of it.

### Do not look ahead: the mask

A model that is to predict the next word must not see it during training. So all scores for later words are set to minus infinity, and their share becomes 0.

### Several heads

One round of looking can follow only one kind of relationship. So the work is split into, say, 12 or 96 <b>heads</b>, each with its own matrices. One may link pronouns to nouns, another verbs to subjects, another brackets that belong together. Nobody assigns these roles. They arise during training.

### Where am I? Position

Attention itself has no sense of order: "dog bites man" and "man bites dog" would be the same bag of words. So each vector is given information about its place. The first design added wave patterns. Many models today turn queries and keys by an angle that depends on the position (<b>RoPE</b>).

```py
import numpy as np
rng = np.random.default_rng(0); n, d, heads = 5, 16, 4
def softmax(x): e = np.exp(x - x.max(-1, keepdims=True)); return e / e.sum(-1, keepdims=True)
Wq, Wk, Wv, Wo = (rng.normal(size=(d, d)) / np.sqrt(d) for _ in range(4))
def multi_head(x, mask=True):
    split = lambda m: (x @ m).reshape(len(x), heads, d // heads).swapaxes(0, 1)         # heads, words, numbers
    Q, K, V = split(Wq), split(Wk), split(Wv)
    s = Q @ K.swapaxes(1, 2) / np.sqrt(d // heads)
    if mask: s = np.where(np.tril(np.ones((len(x), len(x)))) == 1, s, -np.inf)
    share = softmax(s); return (share @ V).swapaxes(0, 1).reshape(len(x), d) @ Wo, share
x = rng.normal(size=(n, d)); out, share = multi_head(x)
print("in", x.shape, "-> out", out.shape, "| shares of head 1:"); print(share[0].round(2))
changed = x.copy(); changed[4] += 1
print("change the last word. Words 1 to 4 stay the same:", np.allclose(multi_head(changed)[0][:4], out[:4]))
swap = x[[1, 0, 2, 3, 4]]
print("without position, swapping two words only swaps the results:", np.allclose(multi_head(swap, False)[0], multi_head(x, False)[0][[1, 0, 2, 3, 4]]))
```

Output:

```text
in (5, 16) -> out (5, 16) | shares of head 1:
[[1.   0.   0.   0.   0.  ]
 [0.65 0.35 0.   0.   0.  ]
 [0.73 0.19 0.07 0.   0.  ]
 [0.21 0.19 0.44 0.16 0.  ]
 [0.06 0.08 0.46 0.1  0.31]]
change the last word. Words 1 to 4 stay the same: True
without position, swapping two words only swaps the results: True
```

The triangle of zeros is the mask. The last line proves the point about order: without position information the network cannot tell the difference.

---

## A block, and a stack of blocks

![One block. A model repeats it dozens of times](cs-transformer-block.svg)

- <b>Attention:</b> the words exchange information.
- <b>Feed-forward network:</b> each word thinks for itself. Two matrices with a bend in between. Most of the parameters sit here, and with them, as far as we know, much of the stored knowledge.
- <b>Residual connection:</b> what came in is added again at the end. So a block only has to learn the <b>change</b>, and very deep stacks can be trained.
- <b>Normalisation:</b> keeps the numbers in a sensible range.

At the end, the vector of the last word is compared with all tokens of the vocabulary. The result is a probability for each possible next token: [How an LLM Answers You](/wiki/computer-science/how-an-llm-answers-you).

### Three families

| Family | Sees | Good for | Examples |
| --- | --- | --- | --- |
| Encoder only | The whole text, both directions | Sorting, searching, embeddings | BERT |
| Decoder only | Only what came before | Writing | GPT, Claude, Llama |
| Encoder and decoder | Reads one text, writes another | Translation | The original from 2017, T5 |

Images, sound and proteins work too. You only have to cut them into pieces and turn these into vectors.

---

## What it costs

Everyone looks at everyone. Twice as many words mean <b>four times</b> as many comparisons.

```py
for n in (1_000, 10_000, 100_000): print(f"{n:>7,} tokens: {n * n:>16,} scores per head and layer")
def params(d, layers, vocab): return layers * (4 * d * d + 8 * d * d) + vocab * d              # attention + feed-forward, plus the token table
print(f"GPT-2 small, estimated from its shape: {params(768, 12, 50257) / 1e6:.0f} million parameters (published: 124 million)")
```

Output:

```text
  1,000 tokens:        1,000,000 scores per head and layer
 10,000 tokens:      100,000,000 scores per head and layer
100,000 tokens:   10,000,000,000 scores per head and layer
GPT-2 small, estimated from its shape: 124 million parameters (published: 124 million)
```

- While writing, keys and values of earlier words are stored and reused. This <b>KV cache</b> saves a great deal of calculation and takes a great deal of memory.
- Some models use a <b>mixture of experts</b>: of many feed-forward networks only a few are used for each token. That gives a lot of knowledge for little calculation.

---

## Common mistakes

- <b>Taking attention weights as an explanation.</b> They show where the model looked, not why it decided as it did.
- <b>"It understands like a person."</b> It calculates probabilities for the next token, astonishingly well.
- <b>Confusing parameters with context.</b> Parameters are what was learnt and stay fixed. Context is what lies on the table right now.

---

## Deep dive (interview Q&A)

<toggle>
What is self-attention?

Every token compares its query with the keys of all tokens of the same text and takes a weighted average of their values.
</toggle>

<toggle>
Why divide by the square root of the dimension?

With many dimensions dot products get large. Then softmax gives almost everything to one word, and learning nearly stops.
</toggle>

<toggle>
Why several heads?

Each can follow a different kind of relationship. The results are joined at the end.
</toggle>

<toggle>
What advantage does a transformer have over a recurrent network?

All positions are processed at the same time, and distant words are connected directly.
</toggle>

<toggle>
What is the mask for?

It prevents a word from seeing later ones. Otherwise the model would simply copy the answer during training.
</toggle>

<toggle>
What limits the length of the text?

The effort grows with the square of the length, and the memory for keys and values grows with it.
</toggle>

---

## Interview cheatsheet

- softmax(QKᵀ/√d)V.
- Query asks, key answers, value delivers.
- Block = attention + feed-forward, each with residual and normalisation.
- Position has to be added.
- Twice the text, four times the comparisons.

## Where this leads

- [Serving LLMs at Scale](/wiki/system-design/serving-llms-at-scale): KV cache, batching and memory in real operation
- [Embeddings & Vector Search](/wiki/system-design/embeddings-vector-search): vectors from encoder models as a search tool
- [Tokens and Context Windows](/wiki/computer-science/tokens-and-context-windows) and [How an LLM Answers You](/wiki/computer-science/how-an-llm-answers-you): before and after the transformer

Sources: [Attention Is All You Need](https://arxiv.org/abs/1706.03762). The programs were run in Python with NumPy. The small vectors in the first one were chosen by hand.
