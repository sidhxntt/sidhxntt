---
title: "Space-Filling Curves and Hilbert’s Curve"
slug: "space-filling-curves-and-hilberts-curve"
section: "Domain Knowledge"
group: "Geospatial Search"
order: 3014
icon: "🥍"
cover: "/wiki/covers/met-henri-rousseau-1907.jpg"
coverPosition: "30%"
---

<callout icon="🧵" color="green_bg">
**Lay one thread through every square of a board, and each square has one number instead of two.**

- So a normal index can sort places on a map
- The Hilbert curve never jumps, so neighbours mostly stay neighbours
- It is also used to sort large tables by several columns
</callout>

<table-of-contents />

---

## In plain words

You have a chessboard and one long thread. Lay the thread so that it passes over **every** square exactly once. Then number the squares along the thread: 1, 2, 3, ...

Now every square has **one** number instead of two (row and column). And one number can be sorted by any database.

But how you lay the thread matters. Row by row, like a typewriter? Then the square directly **below** you is eight numbers away. Is there a way in which neighbours on the board stay neighbours on the thread?

Nearly. The best known is the **Hilbert curve**, invented in 1891 by the mathematician David Hilbert, long before there were computers.

---

## Three ways to lay the thread

![The same 64 squares, numbered in three ways](sd-hilbert-three.svg)

- **Row by row:** a long jump at the end of each row
- **Z-order** (also Morton): always four squares in the shape of a Z, then the next four. This is what [Geohash](/wiki/system-design/geohash) uses. Easy to calculate, but with jumps across the board
- **Hilbert:** never jumps. Each step goes to a square directly next to it

---

## How it is built

![Four copies of the small shape, two of them turned](sd-hilbert-grow.svg)

1. Take four squares and draw a U
2. For 16 squares: four small U's, the two lower ones turned so that the ends meet
3. For 64: the same again with the shape from step 2
4. And so on, as finely as you like

Something made of smaller copies of itself is called a *fractal*. The curve becomes longer and longer, and in the end (in theory) it passes through every point of the square. That is why it is called **space-filling**.

---

## Does it really help?

Measured on a board of 256 x 256: a search window of 16 x 16 squares. How many separate pieces of thread lie in it? Each piece is one jump in the index, so few is good. And how many pages have to be read, if 64 squares fit on one page?

```python
import random


def hilbert(n, x, y):                          # square (x, y) -> number on the thread
    d, s = 0, n // 2
    while s:
        rx, ry = int(x & s > 0), int(y & s > 0)
        d += s * s * ((3 * rx) ^ ry)
        if ry == 0:                            # turn this quarter
            if rx == 1:
                x, y = n - 1 - x, n - 1 - y
            x, y = y, x
        s //= 2
    return d


def z_order(n, x, y):                          # mix the bits of x and y
    return sum((x >> i & 1) << 2 * i | (y >> i & 1) << 2 * i + 1 for i in range(n.bit_length()))


def rows(n, x, y):
    return y * n + x


def pieces(f, n, x0, y0, w):
    numbers = sorted(f(n, x, y) for x in range(x0, x0 + w) for y in range(y0, y0 + w))
    return 1 + sum(b - a > 1 for a, b in zip(numbers, numbers[1:]))


n = 256
assert sorted(hilbert(n, x, y) for x in range(n) for y in range(n)) == list(range(n * n))    # each square once
random.seed(1)
windows = [(random.randrange(n - 16), random.randrange(n - 16)) for _ in range(300)]
for name, f in (("row by row", rows), ("Z-order", z_order), ("Hilbert", hilbert)):
    line = sorted((f(n, x, y), x, y) for x in range(n) for y in range(n))
    jump = max(abs(a[1] - b[1]) + abs(a[2] - b[2]) for a, b in zip(line, line[1:]))
    pages = sum(len({f(n, x, y) // 64 for x in range(a, a + 16) for y in range(b, b + 16)}) for a, b in windows) / 300
    print(f"{name:<11} pieces per window: {sum(pieces(f, n, *w, 16) for w in windows) / 300:5.1f}"
          f"   pages of 64 squares to read: {pages:4.1f}   longest single step: {jump}")
```

```txt
row by row  pieces per window:  16.0   pages of 64 squares to read: 18.8   longest single step: 256
Z-order     pieces per window:  29.1   pages of 64 squares to read:  8.2   longest single step: 256
Hilbert     pieces per window:  15.6   pages of 64 squares to read:  8.2   longest single step: 1
```

Hilbert needs about **half as many pieces** as Z-order, and never makes a large step.

Row by row has few pieces, too, one for each row. But they lie far apart: a whole row is between two of them. So more pages have to be read, and most of what is on them is not wanted. On a real map, where a row goes once around the earth, this gets much worse. With the other two, what belongs together lies on the same page.

---

## What it cannot do

**Nobody can lay it perfectly.** Neighbours on the thread are always neighbours on the board. But the other way round it does not hold: some squares lie next to each other and are far apart on the thread, for example on both sides of the middle line. That can be proven for every curve.

So the same applies here as always: ask several pieces, and measure exactly at the end.

---

## What it is used for

- **Maps:** [Google's S2 Library](/wiki/system-design/googles-s2-library) numbers its boxes along a Hilbert curve
- **Databases and data lakes:** sort by **several** columns at the same time. If a table is sorted by customer **and** date along such a curve, a question about either can skip most files. In Databricks and Delta it is called *Z-ordering* or *liquid clustering* (which uses Hilbert), see [Data Lakehouse: Iceberg, Delta & Parquet](/wiki/system-design/data-lakehouse-iceberg-delta-parquet)
- **Pictures:** neighbouring pixels are similar. In this order they compress better
- **Distributing:** cut the thread into pieces, and each machine gets a connected area

---

## Hilbert or Z-order?

| | Z-order | Hilbert |
| --- | --- | --- |
| Calculating | Very simple: mix bits | A little more: turning |
| Neighbours stay together | Quite well | Better |
| Jumps | Yes | No |
| Used in | Geohash, Redis | S2, Delta liquid clustering |

For most purposes Z-order is good enough. Hilbert is worth it when reading from disk is expensive.

---

## Common mistakes

- Thinking "close numbers are the only close places"
- Sorting by eight columns at once. The effect is divided among all. Two to four are sensible

---

## Deep dive (interview Q&A)

<toggle>
Does it work in three dimensions too?

Yes, with eight small cubes instead of four squares, for example for place and time together: "drivers in this area between 8 and 9". The more dimensions, the less neighbours stay together. With 100 dimensions it is useless, and then you need other methods, see [Embeddings & Vector Search](/wiki/system-design/embeddings-vector-search).
</toggle>

<toggle>
How do I turn a search window into from-to questions?

Take the larger boxes that fit completely into it. In each, the numbers form **one** connected stretch, that is the pleasant property. At the edge take smaller boxes, until there are, say, eight altogether. This is exactly what S2 calls a *covering*.
</toggle>

---

## Interview cheatsheet

- Two numbers become one, so that a normal index can sort
- Z-order mixes bits, Hilbert additionally turns, so no jumps
- About half as many pieces in the test
- Never perfect: several pieces, then measure exactly
- Also useful for sorting tables by several columns
