---
title: "Sorting"
slug: "sorting"
section: "Programming & Algorithms"
group: "Algorithms"
order: 2017
icon: "🃏"
cover: "https://images.unsplash.com/photo-1603504610979-b26598b3dc81"
coverPosition: "50%"
---

<callout icon="🃏" color="orange_bg">
<b>Sorting puts things in order, and order makes almost every later question cheap.</b>

- The simple methods take about n² steps, the good ones about n log n. Nobody can beat n log n by comparing items
- <b>Stable</b> means that equal items keep their old order. It matters when you sort by two things
- In real work you call the built-in sort. Knowing how it works tells you what it costs and when to avoid it
</callout>


<table-of-contents />

---

## In plain words

You are holding a hand of cards. Most people pick up one card at a time and push it into the right place among those they already hold. That is <b>insertion sort</b>, and for seven cards it is perfect.

For a thousand exam papers you would do it differently. Split the pile, give halves to friends, let each sort their part and then merge the sorted piles by always taking the smaller top sheet. That is <b>merge sort</b>.

Where the comparison stops: friends work at the same time. Merge sort wins even when you do everything alone, because merging two sorted piles is so cheap.

---

## The simple methods

- <b>Bubble sort:</b> compare neighbours and swap them if they are in the wrong order. Repeat until nothing changes. Good for teaching only.
- <b>Selection sort:</b> find the smallest, put it first. Find the next smallest. Always about n² ÷ 2 comparisons.
- <b>Insertion sort:</b> take the next item and slide it into place. Also n², but <b>almost no work if the data is nearly sorted</b>, and very quick for short lists.

---

## Merge sort: divide, then combine

![Split down to single items, then merge upwards](cs-merge-sort.svg)

There are log n levels, and every level handles all n items once. So n × log n.

```py
def merge_sort(a):
    if len(a) <= 1: return a
    mid = len(a) // 2
    left, right = merge_sort(a[:mid]), merge_sort(a[mid:])
    out, i, j = [], 0, 0
    while i < len(left) and j < len(right):
        if left[i] <= right[j]: out.append(left[i]); i += 1        # "<=" keeps it stable
        else: out.append(right[j]); j += 1
    return out + left[i:] + right[j:]
print(merge_sort([38, 27, 43, 3, 9, 82, 10]))
```

Output:

```text
[3, 9, 10, 27, 38, 43, 82]
```

It always takes n log n, is stable, and needs extra memory as large as the data. It reads from start to end, so it works well with files.

---

## Quicksort: pick one, split round it

Choose an item, the <b>pivot</b>. Put everything smaller to its left and everything larger to its right. Now the pivot is in its final place. Do the same with both sides.

```py
import random
def quicksort(a, lo=0, hi=None):
    if hi is None: hi = len(a) - 1
    while lo < hi:
        pivot = a[random.randint(lo, hi)]; i, j = lo, hi           # a random pivot avoids the bad case
        while i <= j:
            while a[i] < pivot: i += 1
            while a[j] > pivot: j -= 1
            if i <= j: a[i], a[j] = a[j], a[i]; i += 1; j -= 1
        if j - lo < hi - i: quicksort(a, lo, j); lo = i            # recurse into the smaller side only
        else: quicksort(a, i, hi); hi = j
    return a
print(quicksort([38, 27, 43, 3, 9, 82, 10]))
```

Output:

```text
[3, 9, 10, 27, 38, 43, 82]
```

It needs almost no extra memory and is quick in practice. If the pivot is always the smallest item, it falls back to n². A random pivot makes that extremely unlikely. It is not stable.

The same splitting gives you <b>quickselect</b>: to find the median you only continue into the side that contains the middle, which costs O(n) on average.

---

## Side by side

| Method | Average | Worst | Extra memory | Stable |
| --- | --- | --- | --- | --- |
| Insertion | n² | n² (n if nearly sorted) | None | Yes |
| Selection | n² | n² | None | No |
| Merge | n log n | n log n | n | Yes |
| Quick | n log n | n² | log n | No |
| Heap | n log n | n log n | None | No |
| Timsort (Python, Java for objects) | n log n | n log n | up to n | Yes |

<b>Timsort</b> looks for stretches that are already sorted and merges them, with insertion sort for short pieces. Real data is often partly sorted, and then it needs little more than n steps.

```py
import random, time
random.seed(3); n = 1_000_000
shuffled = random.sample(range(n), n); nearly = list(range(n)); nearly[10], nearly[-10] = nearly[-10], nearly[10]
for name, data in (("shuffled", shuffled), ("nearly sorted", nearly)):
    t = time.perf_counter(); sorted(data); print(f"{name:<14}{(time.perf_counter() - t) * 1000:7.1f} ms")
```

Output:

```text
shuffled        274.9 ms
nearly sorted     9.0 ms
```

### Why nobody beats n log n

n items can be in n! different orders, and each comparison answers one yes/no question. To tell all orders apart you need at least log₂(n!) questions, which is about n log n. That holds for <b>any</b> method based on comparing.

### The way round: do not compare

If the values are small whole numbers, count them. <b>Counting sort</b> takes n steps plus the size of the range. <b>Radix sort</b> does this digit by digit.

```py
def counting_sort(ages, top=120):
    seen = [0] * (top + 1)
    for a in ages: seen[a] += 1
    return [age for age, times in enumerate(seen) for _ in range(times)]
print(counting_sort([34, 7, 34, 81, 7, 19]))
```

Output:

```text
[7, 7, 19, 34, 34, 81]
```

---

## Sorting by more than one thing

Because Python's sort is stable, you can sort by the less important thing first and by the main thing last. Or give it both at once:

```py
people = [("Asha", 91, "Pune"), ("Ben", 78, "Delhi"), ("Chen", 91, "Delhi"), ("Dev", 78, "Pune")]
print(sorted(people, key=lambda p: (-p[1], p[0])))            # best score first, then by name
by_city = sorted(sorted(people), key=lambda p: p[2])          # second sort keeps the names in order
print([(p[2], p[0]) for p in by_city])
```

Output:

```text
[('Asha', 91, 'Pune'), ('Chen', 91, 'Delhi'), ('Ben', 78, 'Delhi'), ('Dev', 78, 'Pune')]
[('Delhi', 'Ben'), ('Delhi', 'Chen'), ('Pune', 'Asha'), ('Pune', 'Dev')]
```

The `key` function is called once per item. That is cheaper than comparing in a complicated way each time.

---

## When it does not fit in memory: external sort

1. Read as much as fits, sort it, write it to a file. Repeat.
2. Merge all the sorted files at once, always taking the smallest first line. A heap keeps this quick: [Heaps and Priority Queues](/wiki/computer-science/heaps-and-priority-queues).

```py
import heapq, random, tempfile
random.seed(5); big = [random.randrange(10**6) for _ in range(50_000)]          # pretend only 10,000 fit in memory
runs = []
for i in range(0, len(big), 10_000):
    f = tempfile.TemporaryFile("w+"); f.writelines(f"{x}\n" for x in sorted(big[i:i + 10_000])); f.seek(0); runs.append(f)
merged = list(heapq.merge(*((int(l) for l in f) for f in runs)))
print(len(runs), "sorted files merged, correct:", merged == sorted(big))
```

Output:

```text
5 sorted files merged, correct: True
```

Databases do this for a large `ORDER BY`, and big data tools do it when they shuffle data between machines.

---

## Common mistakes

- Sorting only to find the largest or the top ten. One pass, or a heap, is cheaper.
- Sorting again inside a loop.
- Sorting numbers as text: "10" comes before "9".
- In JavaScript, calling `sort()` on numbers without a compare function. It sorts them as text.
- A compare function that contradicts itself. The result is then unpredictable.

---

## Deep dive (interview Q&A)

<toggle>
What does stable mean, and when do you need it?

Equal items keep their previous order. You need it when you sort by one column after another.
</toggle>

<toggle>
Quicksort or merge sort?

Quicksort in memory when stability does not matter. Merge sort when you need stability, a guaranteed n log n, or when the data is in files or linked lists.
</toggle>

<toggle>
How do you sort a terabyte with 16 GB of memory?

Sort pieces of about 16 GB, write them to disk, then merge the sorted files in one pass.
</toggle>

<toggle>
How do you find the K-th largest item without sorting everything?

Quickselect in O(n) on average, or a min-heap of size K in O(n log K).
</toggle>

<toggle>
Which method would you choose for a nearly sorted list?

Insertion sort if it is short, Timsort in general. Both notice the existing order.
</toggle>

---

## Interview cheatsheet

- Good sorts are n log n. Counting and radix sort avoid comparisons.
- Merge: stable, extra memory, good for files. Quick: in place, not stable, random pivot. Heap: no extra memory.
- Built-in sorts in Python and Java are stable for objects.
- Sort once, then use binary search or two pointers.

## Where this leads

- [Batch Processing](/wiki/system-design/batch-processing): sort and merge is how big jobs group data
- [Data Structures Behind Databases](/wiki/system-design/data-structures-behind-databases): LSM trees merge sorted files all day long
- [Binary Search](/wiki/computer-science/binary-search): what you gain once the data is sorted

Sources: [Python sorting guide](https://docs.python.org/3/howto/sorting.html). All programs were run in Python 3.
