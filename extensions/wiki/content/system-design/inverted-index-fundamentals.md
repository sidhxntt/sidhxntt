---
title: "Inverted Index Fundamentals"
slug: "inverted-index-fundamentals"
section: "Domain Knowledge"
group: "Search Engine Mechanics"
order: 3018
icon: "🤿"
cover: "/wiki/covers/rijksmuseum-mignons-1660.jpg"
coverPosition: "50%"
---

<callout icon="🔎" color="yellow_bg">
**An inverted index is the index at the back of a book: for each word, the places where it occurs.**

- Searching means comparing two sorted lists
- Texts and questions must be prepared in the same way
- It finds words, not meaning
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [Hash Tables and Hash Functions](/wiki/computer-science/hash-tables-and-hash-functions), [Sorting](/wiki/computer-science/sorting)

## In plain words

Where in this cookbook does the word "cinnamon" appear? You could read all 600 pages. Or you turn to the back: *Cinnamon: 12, 88, 341.*

Somebody has turned the book around for you. Normally it goes "page to words". At the back it says "**word to pages**". That is an **inverted index,** and every search engine in the world is based on it.

---

## Building one

Three small texts:

| No. | Text |
| --- | --- |
| 1 | Red running shoes for women |
| 2 | Blue shoes |
| 3 | Red mug, for running late |

Turned round:

![From "text to words" to "word to texts"](sd-invindex-turn.svg)

- The list of all words is the **dictionary**
- The numbers behind a word are its **postings list**

**"red shoes"** now means: take the list for *red* (1, 3) and the one for *shoes* (1, 2). What is in both? Text 1. No text was read again.

Because the lists are sorted, you go through both at the same time with two fingers, like joining two sorted piles of cards. And begin with the **shortest** list: if one word occurs in only five texts, there can be at most five hits.

---

## What happens to the words beforehand

Somebody searches for "Shoe", and the text says "shoes". If you store the words exactly as they are, there is no hit. So they are prepared first:

1. **Split** at spaces and punctuation
2. **All in small letters**
3. **To the root:** running, runs, ran... become *run* (*stemming*). Crude methods simply cut off endings
4. **Synonyms:** trainers = running shoes
5. **Unimportant words:** *the, and, a* used to be left out. Today they are often kept, otherwise nobody finds "The Who" or "to be or not to be"

**The golden rule:** the same preparation for the texts **and** for the question. Otherwise they never meet. That is the most frequent cause of "the search finds nothing".

(In languages without spaces, such as Chinese or Japanese, the first step alone is a science.)

---

## In code

```python
import re
from collections import defaultdict


def words(text):
    out = []
    for w in re.findall(r"\w+", text.lower()):
        for ending in ("ning", "ing", "s"):                       # a very crude stemmer
            if w.endswith(ending) and len(w) - len(ending) >= 3:
                w = w[:-len(ending)]
                break
        out.append(w)
    return out


class Index:
    def __init__(self):
        self.lists = defaultdict(dict)                             # word -> {text number: [positions]}

    def add(self, number, text):
        for position, w in enumerate(words(text)):
            self.lists[w].setdefault(number, []).append(position)

    def all_of(self, question):
        lists = sorted((self.lists.get(w, {}) for w in words(question)), key=len)   # shortest first
        hits = set(lists[0]) if lists else set()
        for l in lists[1:]:
            hits &= l.keys()
        return sorted(hits)

    def phrase(self, question):                                    # words directly one after the other
        ws = words(question)
        return [n for n in self.all_of(question)
                if any(all(p + i in self.lists[w][n] for i, w in enumerate(ws)) for p in self.lists[ws[0]][n])]


ix = Index()
for n, t in {1: "Red running shoes for women", 2: "Blue shoes", 3: "Red mug, for running late"}.items():
    ix.add(n, t)

print("prepared:       ", words("Red running shoes for women"))
print("list for 'run': ", ix.lists["run"])
print("RED Shoe      ->", ix.all_of("RED Shoe"))
print("red run       ->", ix.all_of("red run"))
print('"red running" ->', ix.phrase("red running"))
```

```txt
prepared:        ['red', 'run', 'shoe', 'for', 'women']
list for 'run':  {1: [1], 3: [3]}
RED Shoe      -> [1]
red run       -> [1, 3]
"red running" -> [1]
```

In the last two you see what the **positions** are for. Both texts contain *red* and *run*. But directly next to each other they only stand in text 1.

---

## What else stands in the lists

| | For |
| --- | --- |
| Number of the text | Finding at all |
| How often | Ranking, see [TF-IDF Scoring Explained](/wiki/system-design/tf-idf-scoring-explained) |
| Positions | "Exact phrase", and words close to each other |
| Length of the text | Fair comparison |

---

## Making it small

*the* occurs in nearly every text. With 100 million texts, that is a list of 100 million numbers. Two tricks:

- **Store only the differences.** Instead of 1000001, 1000003, 1000007: 1000001, +2, +4. Small numbers need few bits
- **Signposts for jumping.** "From here on all are larger than 5 million", so you can skip whole blocks

So the index is often much smaller than the texts themselves.

---

## New texts

Inserting a number into thousands of sorted lists would be slow. So:

![Flow diagram: New texts, Small index in memory, Small file, never changed, Joined into larger files](diagram:flow-99863448b708.svg)

- **Searching** asks all files and joins the results
- **Deleting** only puts the number on a list "do not show". It really disappears when files are joined
- **Changing** = delete the old one, add the new one

You know this from the LSM tree in [Data Structures Behind Databases](/wiki/system-design/data-structures-behind-databases). That is why a new text can be found about a second later in Elasticsearch, and not immediately.

---

## Typing errors and beginnings

- **"runing":** look for words in the dictionary that are one or two letters away. The dictionary is small compared to the texts, so that works
- **"run...":** the dictionary is sorted, so all words with this beginning stand together
- **"...ning":** the end does not help here. Either store the words backwards as well, or split into groups of three (*run, unn, nni*)

---

## Where else?

Code search, log search, "which customers have the property X?". PostgreSQL has it built in as well (`tsvector` with a GIN index), and for a small shop that is quite enough.

**And what it cannot do:** it only finds words. "Something for cold feet" does not find "wool socks". For meaning there is [Embeddings & Vector Search](/wiki/system-design/embeddings-vector-search), and good searches combine both.

---

## Common mistakes

- Different preparation for text and question
- Taking the search engine as the only place where the texts are stored
- `LIKE '%shoes%'` over a million rows
- Preparing article numbers like normal text. "AB-12/7" falls into three pieces

---

## Deep dive (interview Q&A)

<toggle>
How do you distribute an index over many machines?

Usually by **texts**: machine 1 has texts 1 to 10 million and a complete small index for them. Each question goes to all, and the results are joined. The other way, by **words**, asks fewer machines, but for "red shoes" long lists have to travel, and the machine with *the* is overloaded.
</toggle>

<toggle>
How do you change the preparation later, for example a new stemmer?

The words in the lists are already prepared, so everything has to be built anew. Build a second index beside the old one, fill it from the main database, compare, and switch over.
</toggle>

---

## Interview cheatsheet

- Word to texts, instead of text to words
- Searching = intersecting sorted lists, shortest first
- Same preparation on both sides
- Positions for phrases, frequency for ranking
- New ones in small files, joined later
