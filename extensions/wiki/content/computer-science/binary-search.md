---
title: "Binary Search"
slug: "binary-search"
section: "Programming & Algorithms"
group: "Algorithms"
order: 2018
icon: "🔎"
cover: "https://images.unsplash.com/photo-1461360228754-6e81c478b882"
coverPosition: "50%"
---

<callout icon="🎯" color="blue_bg">
<b>Open the book in the middle. Too far? Take the left half. Not far enough? Take the right one. With a billion entries you are finished after 30 steps.</b>

- <b>Condition:</b> the data are sorted, or more generally: the answer is "no, no, no, yes, yes, yes"
- <b>Better question than "where is x?":</b> where is the <b>first</b> place at which the condition is met?
- You can even search for an <b>answer</b>, not only in a list
</callout>


<table-of-contents />

---

## In plain words

"I am thinking of a number between 1 and 100. I will only say higher or lower."

Nobody begins with 1, 2, 3. You say 50. "Higher." 75. "Lower." 62. After seven questions at the latest you have it, because each answer halves what is left: 100, 50, 25, 13, 7, 4, 2, 1.

With a number up to a <b>billion</b> you need 30 questions, not ten million times as many. That is the power of halving: [Powers of Two, Units and Logarithms](/wiki/computer-science/powers-of-two-units-and-logarithms).

Where the comparison stops: in the game every number exists. In a list the value you are looking for may be missing, and then it matters <b>where</b> it would belong.

---

## The classic

![Looking for 23 in ten numbers](cs-binary-search-steps.svg)

```py
def search(a, x):
    lo, hi = 0, len(a)                     # looked for in a[lo:hi], hi is not included
    while lo < hi:
        mid = (lo + hi) // 2
        print(f"  between {lo} and {hi - 1}: look at a[{mid}] = {a[mid]}")
        if a[mid] < x: lo = mid + 1        # x is further right, mid is out
        else: hi = mid                     # x is here or further left
    return lo if lo < len(a) and a[lo] == x else -1

a = [2, 5, 8, 12, 16, 23, 38, 56, 72, 91]
print("place of 23:", search(a, 23)); print("place of 24:", search(a, 24))
```

Output:

```text
  between 0 and 9: look at a[5] = 23
  between 0 and 4: look at a[2] = 8
  between 3 and 4: look at a[4] = 16
place of 23: 5
  between 0 and 9: look at a[5] = 23
  between 6 and 9: look at a[8] = 72
  between 6 and 7: look at a[7] = 56
  between 6 and 6: look at a[6] = 38
place of 24: -1
```

It looks simple and yet is notorious. In 2006 it became known that the version in the Java library had been wrong for years: `(lo + hi) / 2` overflowed with very large arrays. In Python that cannot happen, in C and Java you write `lo + (hi - lo) / 2`.

### How to get it right

Decide on one <b>promise</b> that is true at every moment (an <b>invariant</b>):

> Everything left of `lo` is too small. Everything from `hi` onwards is large enough.

Then the rest follows by itself:

- <b>Start:</b> `lo = 0`, `hi = len(a)`. Nothing is known yet, so the promise holds.
- `a[mid] < x` → mid is too small → `lo = mid + 1`
- otherwise → mid is large enough → `hi = mid`
- <b>End:</b> `lo == hi`. This is the <b>first</b> place that is large enough.

---

## The more general form: the first "yes"

Forget "find x". Think of a row of answers: no no no <b>yes</b> yes yes. We are looking for the first yes.

```py
def first_yes(lo, hi, ok):
    while lo < hi:
        mid = (lo + hi) // 2
        if ok(mid): hi = mid
        else: lo = mid + 1
    return lo                               # hi, if there is no yes at all

a = [1, 3, 3, 3, 7, 9]
first = first_yes(0, len(a), lambda i: a[i] >= 3)
after = first_yes(0, len(a), lambda i: a[i] > 3)
print("first 3 at", first, "| behind the last 3:", after, "| so there are", after - first)

commits = list(range(1, 1001)); tested = []
def broken(i): tested.append(i); return commits[i] >= 714
print("bug since commit", commits[first_yes(0, 1000, broken)], "found with", len(tested), "tests")
```

Output:

```text
first 3 at 1 | behind the last 3: 4 | so there are 3
bug since commit 714 found with 10 tests
```

The second example is exactly what `git bisect` does: which of 1,000 commits brought in the bug? Ten tests instead of a thousand.

This one function solves nearly every binary search. Always ask yourself: <b>what is my yes?</b>

---

## Searching for an answer

The most elegant use: there is <b>no list at all</b>. You are looking for the smallest number that is enough.

<b>Example:</b> packages must go by ship within D days, in the given order. How much must the ship be able to carry at least?

- Too small a ship: not finished in time (no).
- From a certain size on: finished in time (yes, yes, yes ...).

```py
def first_yes(lo, hi, ok):
    while lo < hi:
        mid = (lo + hi) // 2
        if ok(mid): hi = mid
        else: lo = mid + 1
    return lo

weights, days = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5
def finished(capacity):
    needed, load = 1, 0
    for w in weights:
        if load + w > capacity: needed, load = needed + 1, 0
        load += w
    return needed <= days
best = first_yes(max(weights), sum(weights), finished)
print("smallest ship:", best, "| 14 enough?", finished(14), "| 15 enough?", finished(15))
```

Output:

```text
smallest ship: 15 | 14 enough? False | 15 enough? True
```

Whether a given ship is enough is easy to check. The best ship is hard to calculate directly. In such cases: <b>guess and check, but cleverly</b>.

The same pattern: how slowly may I eat to finish in time? How many servers do we need for this load? What is the root of 2?

```py
lo, hi = 1.0, 2.0
for _ in range(50): mid = (lo + hi) / 2; lo, hi = (lo, mid) if mid * mid >= 2 else (mid, hi)
print(hi, 2 ** .5)
```

Output:

```text
1.4142135623730958 1.4142135623730951
```

With decimal numbers you do not wait for `lo == hi`, but take a fixed number of steps.

---

## Not completely sorted

A sorted list was "turned": `[6, 7, 9, 1, 2, 4]`. At least one of the halves is always sorted, and there you can check whether x lies in it.

```py
def turned(a, x):
    lo, hi = 0, len(a) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if a[mid] == x: return mid
        if a[lo] <= a[mid]:                                # left half is sorted
            if a[lo] <= x < a[mid]: hi = mid - 1
            else: lo = mid + 1
        else:                                              # right half is sorted
            if a[mid] < x <= a[hi]: lo = mid + 1
            else: hi = mid - 1
    return -1
a = [6, 7, 9, 1, 2, 4]; print([turned(a, x) for x in (6, 1, 4, 5)])
```

Output:

```text
[0, 3, 5, -1]
```

---

## In practice: do not write it yourself

```py
import bisect, time, random
a = [1, 3, 3, 3, 7, 9]
print(bisect.bisect_left(a, 3), bisect.bisect_right(a, 3), bisect.bisect_left(a, 5))
grades = lambda p: "FDCBA"[bisect.bisect([50, 60, 75, 90], p)]
print([(p, grades(p)) for p in (49, 50, 74, 90)])

n = 1_000_000; a = list(range(0, 2 * n, 2)); s = set(a); r = random.Random(0); q = [r.randrange(2 * n) for _ in range(200)]
def ms(f): t = time.perf_counter(); f(); return (time.perf_counter() - t) * 1000
line = ms(lambda: [x in a for x in q]); half = ms(lambda: [a[min(bisect.bisect_left(a, x), n - 1)] == x for x in q]); table = ms(lambda: [x in s for x in q])
print("binary search is", "more than 1,000 times" if line > 1000 * half else f"{line / half:.0f} times", "faster than going through the list")
```

Output:

```text
1 4 4
[(49, 'F'), (50, 'D'), (74, 'C'), (90, 'A')]
binary search is more than 1,000 times faster than going through the list
```

- `bisect_left`: before equal ones. `bisect_right`: behind them.
- Inserting (`insort`) finds the place in O(log n), but moving the rest costs O(n).

| | Sorted list | Hash table | Balanced tree |
|---|---|---|---|
| Is x in there? | O(log n) | <b>O(1)</b> | O(log n) |
| All between a and b | <b>O(log n + hits)</b> | O(n) | O(log n + hits) |
| The next larger one | O(log n) | O(n) | O(log n) |
| Insert | O(n) | O(1) | <b>O(log n)</b> |

Sorting costs O(n log n). For a <b>single</b> search it is not worth sorting first. Just look through.

And databases? A B-tree is binary search in blocks of a few hundred keys: [Trees, Search Trees and B-Trees](/wiki/computer-science/trees-search-trees-and-b-trees), [Indexes from the Query's Side](/wiki/computer-science/indexes-from-the-querys-side).

---

## Common mistakes

- <b>Mixing two styles.</b> Either `hi = len(a)` with `lo < hi` and `hi = mid`, or `hi = len(a) − 1` with `lo <= hi` and `hi = mid − 1`. Half of each gives an endless loop.
- <b>`lo = mid`</b> instead of `mid + 1`. With two elements it then stands still.
- <b>Data not sorted</b>, or sorted according to a different rule. No error, just wrong answers.
- <b>Not thinking of "not found".</b>
- <b>Not testing small cases:</b> empty, one element, two elements.

---

## Deep dive (interview Q&A)

<toggle>
What is the running time?

O(log n) time, O(1) memory. Every step halves the range.
</toggle>

<toggle>
What condition must be met?

There must be a point at which the answer changes from no to yes exactly once (monotonic). Sorting is the most frequent case of this.
</toggle>

<toggle>
How do you find the first and last occurrence?

First: the first index with a[i] ≥ x. Last: the first index with a[i] > x, minus 1.
</toggle>

<toggle>
What does "binary search on the answer" mean?

You look for the smallest (or largest) value that fulfils a condition that is easy to check, by halving the range of possible values.
</toggle>

<toggle>
What was the famous bug?

(lo + hi) / 2 can overflow with fixed-size integers. Better: lo + (hi − lo) / 2.
</toggle>

---

## Interview cheatsheet

- no no no yes yes: find the first yes.
- lo = mid + 1, hi = mid, while lo < hi.
- "Smallest that is enough" → search the answer.
- bisect_left, bisect_right.
- Test with 0, 1, 2 elements.

## Where this leads

- [Trees, Search Trees and B-Trees](/wiki/computer-science/trees-search-trees-and-b-trees): the same halving as a structure
- [Indexes from the Query's Side](/wiki/computer-science/indexes-from-the-querys-side): range queries in a database
- [Data Structures Behind Databases](/wiki/system-design/data-structures-behind-databases): how databases store sorted data

Sources: [Python, bisect](https://docs.python.org/3/library/bisect.html), [Google Research on the bug in binary search](https://research.google/blog/extra-extra-read-all-about-it-nearly-all-binary-searches-and-mergesorts-are-broken/). The programs were run in Python 3.13.
