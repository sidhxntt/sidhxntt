---
title: "The TF-IDF Problems"
slug: "the-tf-idf-problems"
section: "Domain Knowledge"
group: "Search Engine Mechanics"
order: 3020
icon: "🌕"
cover: "/wiki/covers/nasa-transonic-tunnel.jpg"
coverPosition: "60%"
---

<callout icon="🎚️" color="yellow_bg">
**TF-IDF rewards repeating too much and treats length rigidly. BM25 repairs both with two screws.**

- A ceiling: from a certain point on, enough is enough
- k1 decides how soon, b decides how much length counts
- The default in Elasticsearch, and still useful next to AI search
</callout>

<table-of-contents />

---

## In plain words

In an oral exam somebody mentions the word "photosynthesis". Good. A second time, better. But if he says it thirty times, that does not make him an expert: **from a certain point on it is enough.** And whoever speaks for one minute and says it twice deserves more than someone who talks for an hour and says it twice.

[TF-IDF Scoring Explained](/wiki/system-design/tf-idf-scoring-explained) knows both ideas, but handles them clumsily. **BM25** does it better, with two screws. It has been the standard for word search for decades, also in Elasticsearch, OpenSearch and Lucene.

---

## What is wrong with TF-IDF

**1) Repeating keeps paying off.** The brake is too weak. 20 mentions still bring one and a half times as much as 5.

**2) The length is treated rigidly.** A very short text gets full marks for a single word, and a good long one is punished. And you cannot adjust it.

**3) No screws.** Product names and scientific articles are quite different. But there is only one formula.

---

## The formula, piece by piece

> **rarity x how often, with a ceiling, corrected for length**

```txt
                      tf * (k1 + 1)
score = IDF * -----------------------------------------
               tf + k1 * (1 - b + b * length / average)
```

- **tf:** how often the word occurs in the text
- **length / average:** 1 is normal, 2 is twice as long
- **k1:** how soon is it enough? Usually 1.2
- **b:** how much does length count? 0 = not at all, 1 = fully. Usually 0.75

**Why is there a ceiling?** Look at *tf / (tf + something)*. With 1, 10, 100 it gets closer and closer to 1 but never above it. Times (k1 + 1): with k1 = 1.2, one word can contribute at most 2.2 times its rarity, however often it occurs.

![TF-IDF keeps climbing, BM25 reaches a ceiling](sd-bm25-curve.svg)

---

## Try it

```python
import math


def tfidf_part(tf):
    return 1 + math.log(tf) if tf else 0


def bm25_part(tf, length=100, average=100, k1=1.2, b=0.75):
    return tf * (k1 + 1) / (tf + k1 * (1 - b + b * length / average))


print("mentions   TF-IDF   BM25")
for tf in (1, 2, 5, 20, 100):
    print(f"{tf:>8} {tfidf_part(tf):>8.2f} {bm25_part(tf):>6.2f}")

print("\n3 mentions in a text of ...")
for length in (20, 100, 1000):
    print(f"{length:>5} words:  b=0: {bm25_part(3, length, b=0):.2f}   b=0.75: {bm25_part(3, length):.2f}"
          f"   b=1: {bm25_part(3, length, b=1):.2f}")
```

```txt
mentions   TF-IDF   BM25
       1     1.00   1.00
       2     1.69   1.38
       5     2.61   1.77
      20     4.00   2.08
     100     5.61   2.17

3 mentions in a text of ...
   20 words:  b=0: 1.57   b=0.75: 1.90   b=1: 2.04
  100 words:  b=0: 1.57   b=0.75: 1.57   b=1: 1.57
 1000 words:  b=0: 1.57   b=0.75: 0.54   b=1: 0.44
```

In the upper table: from 20 to 100 mentions, BM25 grows by almost nothing. In the lower one you see the second screw. With b = 0 the length does not matter. With b = 1 three mentions in 1,000 words are worth less than one mention in a normal text.

---

## Turning the screws

| | k1 | b | Why |
| --- | --- | --- | --- |
| General | 1.2 | 0.75 | Good starting point |
| Product names | Low, about 0.5 | Low, about 0.2 | "Shoe" twice in a title means nothing, and all titles are short |
| Long articles | Higher, up to 2 | 0.75 | Repeating really shows a focus |
| Very mixed lengths | 1.2 | Higher | Otherwise the long ones always win |

These are starting values, not truths. **Turning by feel is pointless:** collect 100 real search questions, note what should be at the top, and measure after each change. The most common measure is called *nDCG*: how good is the order, with the first places counting most?

And honestly: turning the screws often brings a few percent. Good synonyms, a higher weight for the title, and "in stock" bring much more.

In Elasticsearch you set it for each field:

```json
PUT /products
{
  "settings": { "similarity": { "titles": { "type": "BM25", "k1": 0.5, "b": 0.2 } } },
  "mappings": { "properties": { "title": { "type": "text", "similarity": "titles" } } }
}
```

---

## Several fields

A hit in the title counts more than one in the description. The obvious way is to calculate each field on its own and add up with weights, "title times 3". The catch: a word in title **and** description gets two ceilings. *BM25F* therefore first adds up the counts of all fields (with weights) and then applies **one** ceiling. In Elasticsearch it is called `combined_fields`.

---

## What BM25 cannot do either

It still only counts words. "Laptop" does not find "notebook". That is why modern searches do both:

1. BM25 finds exact words, names, article numbers
2. [Embeddings & Vector Search](/wiki/system-design/embeddings-vector-search) finds what is meant in a similar way
3. Both lists are put together, for example by rank (*reciprocal rank fusion*)
4. The best 50 to 100 are sorted again by a stronger model

BM25 has not disappeared through AI. With names, numbers and rare words it is often still better.

---

## Where does the name come from?

*Best Match*, attempt number 25. Stephen Robertson, Karen Spärck Jones and colleagues in London developed it from the 1970s to the 1990s. Spärck Jones had also found the idea of rarity (IDF) in 1972.

---

## Common mistakes

- Adding BM25 values and vector similarities directly. They have quite different scales
- Thinking a value of 12 is "good". Values only have a meaning within **one** question
- Turning k1 while the preparation of the words is wrong

---

## Deep dive (interview Q&A)

<toggle>
Somebody writes the word 500 times in white on white. Does BM25 help?

Partly: 500 times counts hardly more than 10 times, and the text gets longer, which costs something. But against real cheating you need other signals: links, how people behave, blocking lists.
</toggle>

<toggle>
Why do two copies of the same data sometimes give slightly different values?

Because rarity and average length are calculated per piece of the index, and deleted texts are still counted until files are joined. The copies do this at different times. If the order jumps on reloading, always send the same user to the same copy. In Elasticsearch: `preference`.
</toggle>

---

## Interview cheatsheet

- TF-IDF with a ceiling and adjustable length
- k1: how soon is it enough (1.2). b: how much does length count (0.75)
- Adjust only with measured questions
- Today: words and vectors together, then a second ranking
- Default in Elasticsearch
