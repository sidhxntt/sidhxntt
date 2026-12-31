---
title: "Embeddings & Vector Search"
slug: "embeddings-vector-search"
section: "Domain Knowledge"
group: "AI Systems"
order: 3031
icon: "🧭"
cover: "https://images.unsplash.com/photo-1634126979488-d117338f5c4d"
coverPosition: "50%"
---

<callout icon="🗺️" color="purple_bg">
**A good librarian does not search for your word, but for what you mean. Every text gets a place on a map, and similar things lie close together.**

- Searching becomes the question: who is nearby?
- You accept a small miss and become a hundred times faster
- Triangle: hits, speed, memory. Here is a measurement of it
</callout>

<table-of-contents />

---

## In plain words

You walk into a large library and ask: "Do you have something about how to keep plants alive on a balcony?" No book is called that. An ordinary search looks for the word *balcony* and finds two novels. A good librarian, on the other hand, leads you straight to the shelf "Gardening in pots".

She searches by **meaning**, not by words. This page explains how a computer does that:

1. A model turns each text (or picture) into a **long list of numbers**, called an *embedding*. You can imagine it as a position on a map
2. Things that are similar in meaning end up **close together** on this map
3. Searching then means: **which points are closest to my question?**

What a vector is and how to measure closeness is explained on [Vectors, Matrices and Similarity](/wiki/computer-science/vectors-matrices-and-similarity). Here it is about the hard part for systems: finding the nearest ones among **hundreds of millions** of points, in a few milliseconds.

---

## The problem

The simple method: compare the question with every single point. That is exact, but with 100 million points of 768 numbers each, it means **77 billion multiplications** for each question.

![Compare with everybody, or only look in the right area](sd-vec-idea.svg)

So you cheat a little: you accept that sometimes one of the ten best is missed, and in return become a hundred times faster. This is called **approximate nearest neighbour** search, ANN.

How good is the cheating? One number tells you:

> **Recall@10:** of the ten that are really closest, how many did I find?

9 of 10 is 90%. And everything on this page is a triangle: **hits, speed, memory.** You get two, and pay with the third.

---

## Way 1: a road network (HNSW)

You want to go to a small street in a foreign city. You don't look at every street in the country. First the motorway towards the right region, then the main road, then the side streets, always a little closer.

**HNSW** builds exactly this network out of the points. At the top only a few points with long connections, at the bottom all points with short ones.

![Long jumps at the top, small steps at the bottom](sd-vec-hnsw.svg)

Three screws:

| Screw | Means | Turn it up |
| --- | --- | --- |
| `m` | How many roads per point (often 16) | Better hits, more memory |
| `ef_construction` | How carefully it is built (often 64) | Better network, slower to build |
| `ef_search` | How many candidates are kept in mind while searching (often 40) | Better hits, slower search |

The third one can be turned **at any time**, without rebuilding. The values in brackets are the defaults of pgvector.

---

## Way 2: districts (IVF)

You divide the map into, let's say, 1,000 districts and remember the centre of each. For a question you first look: which centres are closest? Then you only search in these districts.

| Screw | Means | Starting value (pgvector) |
| --- | --- | --- |
| `lists` | How many districts | Rows / 1,000, above a million rows the square root |
| `probes` | How many of them to search | Square root of `lists` |

**Trap 1:** the best point lies just across the district border. So never search only one.

**Trap 2:** the districts are drawn once, from the data of that time. If the world changes, they no longer fit. Then draw them anew.

### And a shorthand (PQ)

768 numbers of 4 bytes are 3,072 bytes per point. *Product quantisation* cuts the list into pieces and only writes down for each piece "looks like pattern number 17". Then 64 bytes are left. It is a sketch instead of a photo. So: first find 100 candidates with the sketches, then compare these 100 with the photos.

---

## Measured

500,000 points with 128 numbers each, on one processor core:

| Method | Time per question | Of the 10 best found | Memory |
| --- | --- | --- | --- |
| Compare with everybody | 12.7 ms | 100% | 256 MB |
| HNSW, 40 candidates | 0.15 ms | 72% | 328 MB |
| HNSW, 100 candidates | 0.30 ms | 82% | 328 MB |
| HNSW, 400 candidates | 1.17 ms | 89% | 328 MB |
| Districts, 1 of 700 | 0.04 ms | 33% | 260 MB |
| Districts, 26 of 700 | 0.54 ms | 58% | 260 MB |
| Districts, 100 of 700 | 1.97 ms | 78% | 260 MB |
| Districts + shorthand, 26 | 0.25 ms | 40% | **20 MB** |
| The same, 100 compared again with originals | 0.30 ms | 58% | 20 MB + disk |

(Library: FAISS. Building took 110 seconds for HNSW, 11 for the districts.)

Three things can be seen:

- HNSW is better at the same speed. For that it needs the most memory and takes the longest to build
- Shorthand saves 92% of the memory, and comparing again brings the lost hits back
- The same screw position does **not** always give the same hits

<callout icon="⚠️" color="yellow_bg">
<b>Don't copy the percentages.</b> These points were invented by chance and are particularly nasty for such searches. With real texts, the hits are usually clearly higher. So always measure with your own data: take 500 real questions, search exactly once, and compare.
</callout>

---

## Which one do I take?

| | HNSW | Districts (with shorthand) |
| --- | --- | --- |
| Speed with good hits | Better | Good, needs more probes |
| Memory | A lot, everything in RAM | Little |
| Building | Slow | Fast |
| Adding new points | Works continuously | Works, until the districts no longer fit |
| Take it if | It fits into memory and has to be quick | There is a gigantic amount and money counts |

**And below 50,000 points? None at all.** Comparing with everybody takes about a millisecond then, and is exact.

### Estimate the memory

In an interview, calculate aloud. 100 million points, 768 numbers:

```python
points, numbers = 100_000_000, 768
gb = lambda b: f"{b / 1e9:,.1f} GB"
print("the vectors themselves:      ", gb(points * numbers * 4))
print("plus the roads (HNSW, m=16): ", gb(points * 2 * 16 * 4))
print("only shorthand of 64 bytes:  ", gb(points * 64))
print("multiplications if comparing with all:", f"{points * numbers / 1e9:.0f} billion")
```

```txt
the vectors themselves:       307.2 GB
plus the roads (HNSW, m=16):  12.8 GB
only shorthand of 64 bytes:   6.4 GB
multiplications if comparing with all: 77 billion
```

307 GB in memory, or 6.4 GB and the originals on disk. That is often the decision.

---

## "Only show me what I am allowed to see"

In real life nobody asks only by meaning. "Similar shoes, **in size 42**." "Similar documents **that I am allowed to read**." That is where most systems break down.

- **Filter afterwards:** find the ten nearest, then throw out what does not fit. If only 1 in 100 fits, often **nothing** is left
- **Filter before:** first collect all that fit, then compare exactly among these. Good if only a few are left
- **Filter on the way:** the search walks along the roads, but only counts those that fit. Many vector databases do this. pgvector can keep searching until enough are together (*iterative scan*)
- **Separate networks** for each customer or each country, if there are only a few values

Let's see how bad filtering afterwards is:

```python
import random

random.seed(2)


def left_over(share, fetched, wanted=10, tries=2_000):
    return sum(min(wanted, sum(random.random() < share for _ in range(fetched))) for _ in range(tries)) / tries


for share in (0.5, 0.1, 0.01):
    print(f"{share:.0%} fit: fetch 40, on average {left_over(share, 40):4.1f} of 10 wanted remain"
          f"  | to be fairly sure, fetch about {round(15 / share):,}")
```

```txt
50% fit: fetch 40, on average 10.0 of 10 wanted remain  | to be fairly sure, fetch about 30
10% fit: fetch 40, on average  4.0 of 10 wanted remain  | to be fairly sure, fetch about 150
1% fit: fetch 40, on average  0.4 of 10 wanted remain  | to be fairly sure, fetch about 1,500
```

With permissions, one more thing applies: filter **inside the search**, never only at the end when the answer has already been written.

---

## When one machine is not enough

![Flow diagram: Question, Distributor, Part 1: its 10 best, Part 2: its 10 best, Part 3: its 10 best, The 10 best of these 30](diagram:flow-a49593d915ac.svg)

- **Divide by number:** evenly loaded, but each question goes to **all**. The slowest one determines the waiting time
- **Divide by customer:** a question goes to only one part, and nobody sees anything of anybody else. But a gigantic customer makes one part hot
- **Copies** of each part for more questions at the same time and for failures

---

## Common mistakes

- **Mixing vectors from two models.** They live on two different maps. The distance between them is nonsense
- **Taking the wrong measure of closeness.** Use the one the model was trained with
- **Only searching by meaning.** "Error E-4711" is a word, not a meaning. Therefore combine both: [Advanced Search Patterns](/wiki/system-design/advanced-search-patterns)
- **Never measuring the hits.** It doesn't crash, it just gets quietly worse

---

## Deep dive (interview Q&A)

<toggle>
How do you delete or change something?

Deleting: only **mark** at first, because tearing a point out of the network would interrupt roads. Clear up later. Changing is deleting plus adding. If very much changes, the network gets worse, so build a new one in the background and swap.
</toggle>

<toggle>
There is a better model. How do you change over?

All texts have to go through the new model once more, because the maps do not match. So: second index beside it, compare both with a fixed set of questions, move the questions over, delete the old one. This is a blue-green change, only for data ([Releases: Canary, Blue-Green, Rollback & Live Migrations](/wiki/system-design/releases-canary-blue-green-rollback-live-migrations)). And it costs: 100 million texts want to be calculated. Estimate that beforehand.
</toggle>

<toggle>
Do I need my own vector database?

Up to a few million points: no. PostgreSQL with pgvector or the search engine you already have is enough. And you have data, permissions and vectors in one place, in one transaction. An own one only when memory, filters or the number of questions become too much.
</toggle>

<toggle>
How do you notice in operation that the hits are getting worse?

Once an hour, take a hundred real questions, search exactly and approximately, and compare. Draw recall as a curve, with an alarm. In addition, keep an eye on what people click.
</toggle>

<toggle>
Can you shorten the lists of numbers?

Three ways: fewer digits (one byte per number instead of four, often almost without loss), only one bit per number for a rough first round, or a model that is made so that you may cut off the back part. In each case: compare the best candidates again with the originals.
</toggle>

---

## Interview cheatsheet

- Meaning becomes a place on a map, searching becomes "who is nearby?"
- Triangle: hits, speed, memory
- HNSW: road network, quick, needs memory. Districts with shorthand: cheap
- Calculate the memory aloud: points x numbers x 4 bytes
- Name filters yourself, that is where it breaks
- A new model means: calculate everything anew
- Used in: [Retrieval-Augmented Generation (RAG)](/wiki/system-design/retrieval-augmented-generation-rag), [Design a Recommendation System](/wiki/system-design/design-a-recommendation-system)

Source: [pgvector, documentation](https://github.com/pgvector/pgvector)
