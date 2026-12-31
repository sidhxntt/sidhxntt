---
title: "Big O: How Code Slows Down"
slug: "big-o-how-code-slows-down"
section: "Programming & Algorithms"
group: "Data Structures"
order: 2007
icon: "📈"
cover: "https://images.unsplash.com/photo-1627874458566-20503b954fde"
coverPosition: "50%"
---

<callout icon="📈" color="blue_bg">
<b>Big O tells you how the work grows when the data grows. It does not tell you how many seconds something takes.</b>

- O(1): same work for any size. O(log n): one more step when the data doubles. O(n): double data, double work. O(n²): double data, four times the work
- Constant factors and small details are ignored on purpose
- It matters most when the data is large. For 20 items almost anything is fine
</callout>


<table-of-contents />

---

## In plain words

You are looking for a name in different places.

- In your own <b>phone's favourites</b>, position 1 is always position 1. One look, however long the list: O(1).
- In a printed <b>phone book</b> you open it in the middle and throw away half each time. A book twice as thick needs one more step: O(log n).
- In a <b>pile of visiting cards</b> you go through them one by one. Twice the pile, twice the time: O(n).
- To find out whether <b>any two people in a room share a birthday</b> by asking every pair, twice the people means four times the questions: O(n²).

Big O names the <b>shape</b> of the growth.

Where the comparison stops: people get tired, and computers have caches and slow disks. Two programs with the same Big O can still differ by a factor of ten or more.

---

## The shapes you need to know

![How many steps for how much data](cs-growth-curves.svg)

| Name | Written | Doubling the data means | Example |
| --- | --- | --- | --- |
| Constant | O(1) | No change | Read item 5 of an array, look up a key in a hash table |
| Logarithmic | O(log n) | One more step | Binary search, a balanced tree |
| Linear | O(n) | Twice the work | Add up a list |
| Linearithmic | O(n log n) | A bit more than twice | Good sorting methods |
| Quadratic | O(n²) | Four times | Compare every pair |
| Exponential | O(2ⁿ) | The work is squared | Try every subset |
| Factorial | O(n!) | Hopeless after about 12 items | Try every order |

```py
import math
print(f"{'n':>9} {'log n':>6} {'n log n':>13} {'n squared':>18}")
for n in (10, 1_000, 1_000_000):
    print(f"{n:>9,} {math.log2(n):>6.0f} {n * math.log2(n):>13,.0f} {n * n:>18,}")
print("2 to the 50 =", f"{2**50:,}")
```

Output:

```text
        n  log n       n log n          n squared
       10      3            33                100
    1,000     10         9,966          1,000,000
1,000,000     20    19,931,569  1,000,000,000,000
2 to the 50 = 1,125,899,906,842,624
```

At a billion simple steps per second, a million items cost about 0.02 seconds with n log n and about 17 minutes with n². Same machine, same data, different shape.

---

## How to read it off your code

1. <b>One loop over the data</b> is O(n).
2. <b>A loop inside a loop</b>, both over the data, is O(n²).
3. <b>Halving</b> the rest each time is O(log n).
4. <b>One after another:</b> add, then keep only the biggest. O(n) + O(n²) = O(n²).
5. <b>Drop constants:</b> 3n + 20 becomes O(n).
6. <b>Look inside library calls.</b> A search in a list hides a loop.

Rule 6 is the one that catches people:

```py
import time
def dup_list(items):                       # looks like one loop
    seen = []
    for x in items:
        if x in seen: return True          # hidden loop: "in" walks the whole list
        seen.append(x)
    return False

def dup_set(items):
    seen = set()
    for x in items:
        if x in seen: return True          # hash lookup, about the same cost for any size
        seen.add(x)
    return False

for n in (2_000, 4_000, 8_000):
    row = []
    for f in (dup_list, dup_set):
        t = time.perf_counter(); f(range(n)); row.append(time.perf_counter() - t)
    print(f"n={n:>5}  list {row[0] * 1000:7.1f} ms   set {row[1] * 1000:6.2f} ms")
```

Output:

```text
n= 2000  list     9.3 ms   set   0.12 ms
n= 4000  list    37.0 ms   set   0.16 ms
n= 8000  list   148.0 ms   set   0.41 ms
```

Every time n doubles, the list version takes about four times as long. That is n² showing itself. The set version roughly doubles.

---

## Best, average, worst

One algorithm can have several answers, depending on luck.

- <b>Worst case:</b> the promise. "Never more than this." Used unless someone says otherwise.
- <b>Average case:</b> what you normally see.
- <b>Best case:</b> rarely interesting.

Quicksort is n log n on average and n² at worst. A hash table is O(1) on average and O(n) if everything lands in one spot.

### Amortised: paying in instalments

Adding to the end of a growing array is almost always instant. Now and then the array is full and has to be copied to a bigger place, which is O(n). Because it doubles each time, those copies are so rare that the average per addition stays constant. That is <b>amortised O(1)</b>.

```py
capacity, copies = 1, 0
for size in range(1, 1_000_001):
    if size > capacity: copies += capacity; capacity *= 2       # move everything to a bigger array
print("items added 1,000,000, items copied", f"{copies:,}", "=", round(copies / 1_000_000, 2), "copies per item")
```

Output:

```text
items added 1,000,000, items copied 1,048,575 = 1.05 copies per item
```

---

## Space counts too

The same notation is used for memory. Often you can buy time with space. `dup_set` above is quicker because it keeps a set of everything seen, which costs O(n) extra memory. Sorting the list first and then comparing neighbours needs little extra space and takes O(n log n) time. Both are good answers. Say which one you choose and why.

---

## Where Big O misleads you

- <b>Small n.</b> For 50 items a simple O(n²) loop may beat a clever method with more overhead. Real sorting libraries switch to a simple method for short pieces.
- <b>Constant factors.</b> A step can be a nanosecond in cache or ten milliseconds on a hard disk. For databases people count disk reads and not comparisons.
- <b>The data is not random.</b> Nearly sorted lists, popular keys and repeated values change the picture.

So use Big O to throw out the hopeless ideas, then measure the rest.

---

## Common mistakes

- Saying "O(n) is slow". It is often the best possible: you cannot add up a list without looking at it.
- Forgetting that two different inputs need two letters. Comparing every user with every product is O(u × p), not O(n²).
- Building a long text with `+=` in a loop. In many languages every step copies the whole text, which adds up to n². Collect the pieces and join them at the end.
- Hidden loops: `in` on a list, `list.pop(0)`, a database query inside a loop.

---

## Deep dive (interview Q&A)

<toggle>
What does O(n log n) mean in plain words?

You go through all the data, and you do so about log n times. For a million items that is roughly twenty passes.
</toggle>

<toggle>
Why do we ignore constants?

Because we ask how the work grows. For large n the shape wins over any constant: n² passes 100n as soon as n is above 100.
</toggle>

<toggle>
What is the difference between O, Θ and Ω?

O is an upper limit, Ω a lower limit, Θ both at once. In everyday talk people say O and mean Θ.
</toggle>

<toggle>
Can O(n²) be acceptable?

Yes, if n is small and stays small, for example 30 columns in a report. Write down the assumption.
</toggle>

<toggle>
What is amortised O(1)?

A single operation may be expensive, but over many operations the average is constant, as with a growing array.
</toggle>

---

## Interview cheatsheet

- 1, log n, n, n log n, n², 2ⁿ. Know one example for each.
- One loop n, nested loops n², halving log n.
- State time <b>and</b> space, and say whether it is average or worst.
- Watch for hidden loops in library calls.
- "For our size of n this is fine" is a legitimate answer if you give the size.

## Where this leads

- [Data Structures Behind Databases](/wiki/system-design/data-structures-behind-databases): why log n with a very wide tree means three or four disk reads
- [Design Spotify Top-K Songs](/wiki/system-design/design-spotify-top-k-songs): choosing between sorting everything and keeping a small heap
- [Introduction to Probabilistic Data Structures](/wiki/system-design/introduction-to-probabilistic-data-structures): trading exactness for less memory

Sources: [Python design FAQ](https://docs.python.org/3/faq/design.html). The measurements were run in Python 3.
