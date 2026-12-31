---
title: "TF-IDF Scoring Explained"
slug: "tf-idf-scoring-explained"
section: "Domain Knowledge"
group: "Search Engine Mechanics"
order: 3019
icon: "🌥️"
cover: "/wiki/covers/usda-cherries.jpg"
coverPosition: "48%"
---

<callout icon="🏅" color="yellow_bg">
**A word is important when it occurs often here and rarely everywhere else.** That is all of TF-IDF.

- "the" gets zero by itself, without a list of banned words
- The twentieth mention hardly counts any more
- Simple, quick, and you can explain every result
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [Powers of Two, Units and Logarithms](/wiki/computer-science/powers-of-two-units-and-logarithms)

## In plain words

You ask in a library for "the history of Japanese gardens". The librarian looks at your words and thinks:

- **"the", "of":** in every book. Useless
- **"history":** in many
- **"Japanese gardens":** in few! These are the words that count

And of two books containing them, he takes the one that mentions gardens on every page, not the one with a single footnote.

That is the whole of **TF-IDF.** Two questions for each word:

1. **TF** (*term frequency*): how often does it occur **in this text**?
2. **IDF** (*inverse document frequency*): how rare is it in **all** texts?

Multiply, add up over all search words. The highest number comes first.

---

## Why at all?

The [Inverted Index Fundamentals](/wiki/system-design/inverted-index-fundamentals) tells you **which** texts contain the words. For "red shoes" that may be 40,000. Nobody looks at more than ten. So **the order** is the actual art.

Only counting words is not enough: whoever writes "shoes shoes shoes shoes" would win.

---

## 1) How often? With a brake

The second mention tells you something. The twentieth hardly does. So you do not take the number itself, but its logarithm, which grows more and more slowly:

| Occurs | Simply counted | With a brake: 1 + ln(number) |
| --- | --- | --- |
| 1 time | 1 | 1.0 |
| 2 times | 2 | 1.7 |
| 5 times | 5 | 2.6 |
| 20 times | 20 | 4.0 |
| 100 times | 100 | 5.6 |

## 2) How rare?

Number of all texts divided by the number that contain the word, and again the logarithm. With 1,000 texts:

| Word | In how many | IDF = ln(1000 / number) |
| --- | --- | --- |
| the | 1,000 | **0** |
| system | 500 | 0.7 |
| database | 50 | 3.0 |
| bonsai | 2 | 6.2 |

A word that occurs everywhere is worth **zero.** Nobody has to write a list of unimportant words. It comes out by itself.

![The best words are frequent here and rare elsewhere](sd-tfidf-two.svg)

---

## A small search engine

```python
import math
from collections import Counter

texts = {
    "A": "the garden and the house and the street",
    "B": "japanese garden history the garden of moss and stone",
    "C": "history of the railway in japan",
    "D": "the the the the garden",
    "E": "the cat sat on the street",
}
docs = {name: Counter(t.split()) for name, t in texts.items()}
N = len(docs)


def idf(word):
    df = sum(word in d for d in docs.values())
    return math.log(N / df) if df else 0


def score(question, d):
    parts = {w: (1 + math.log(d[w])) * idf(w) for w in question.split() if w in d}
    length = math.sqrt(sum(((1 + math.log(n)) * idf(w)) ** 2 for w, n in d.items()))    # long texts are not favoured
    return sum(parts.values()) / length if length else 0


print("rarity:", {w: round(idf(w), 2) for w in ("the", "garden", "history", "japanese")})
q = "the japanese garden history"
for name in sorted(docs, key=lambda n: -score(q, docs[n])):
    print(f"{score(q, docs[name]):.2f}  {name}: {texts[name]}")
```

```txt
rarity: {'the': 0.0, 'garden': 0.51, 'history': 0.92, 'japanese': 1.61}
1.02  B: japanese garden history the garden of moss and stone
1.00  D: the the the the garden
0.30  C: history of the railway in japan
0.21  A: the garden and the house and the street
0.00  E: the cat sat on the street
```

See for yourself:

- "the" occurs in all five and has rarity 0. Text D with its four "the" gains nothing from it
- B is first, because it has the rare *japanese* as well
- But look at **D: it is second**, ahead of C. It only says "garden", nothing else that counts, and because of its shortness this one word gets full marks. That is a real weakness. What was done about it is on the next page: [The TF-IDF Problems](/wiki/system-design/the-tf-idf-problems)

---

## Fair to long texts

A long book contains every word at some point, simply because it is long. So you divide by a measure of the length. Here it is the usual one from geometry: each text is an arrow in a room with one direction per word, and you make all arrows equally long. (*Cosine normalisation.*)

---

## In practice

- **Calculate rarity beforehand.** It hardly changes: one new text among a million makes no difference
- **Store the frequency** in the postings list, right next to the text number
- **Only look at texts that contain at least one word.** All others have 0 anyway
- For the ten best you do not have to sort 40,000: a small list of the ten best so far is enough

---

## Not only for searching

- **Keywords of a text:** the words with the highest values
- **Similar texts:** compare the arrows
- **Spam filter, sorting letters:** as a first simple method. It is quick, needs no graphics card, and you can explain **why** something was found

Today it is mostly found as a yardstick: a new, expensive method must first be better than this.

---

## What it cannot do

- **Word order:** "dog bites man" and "man bites dog" are the same
- **Meaning:** *car* and *automobile* have nothing to do with each other
- **Negation:** "not suitable for children" is a hit for "suitable for children"

---

## Common mistakes

- Calculating the rarity from the hits instead of from all texts
- Comparing values of different questions. 3.2 here and 5.1 there says nothing
- Forgetting that a word that occurs in no text would lead to dividing by zero

---

## Deep dive (interview Q&A)

<toggle>
Why the logarithm for rarity?

Without it, a word that occurs once among a million texts would be a million times as important as one that occurs everywhere, and would drown out everything else. With it, it is about 14 against 0. The logarithm also has a nice meaning: it is about how much information it gives you that a text contains this word.
</toggle>

<toggle>
The collection grows every day. Must I calculate everything again all the time?

No. You store only the counts: number of texts, and texts per word. The rarity is calculated from them when a question comes. If they are a day old, nobody notices.
</toggle>

---

## Interview cheatsheet

- Often here, rare elsewhere
- Logarithm: the twentieth mention hardly counts
- "the" gets zero by itself
- Divide by length
- Words, not meaning. Simple, quick, explainable
