---
title: "Heaps and Priority Queues"
slug: "heaps-and-priority-queues"
section: "Programming & Algorithms"
group: "Data Structures"
order: 2014
icon: "⛰️"
cover: "https://images.unsplash.com/photo-1587654780291-39c9404d746b"
coverPosition: "50%"
---

<callout icon="⛰️" color="red_bg">
<b>A heap always knows its smallest item. Adding one or taking it out costs only a handful of steps.</b>

- It is half tidy on purpose: the smallest is on top, and the rest is in no particular order
- Use it when you repeatedly need "the next most urgent one"
- Its star turn: finding the top 10 out of a billion while remembering only 10
</callout>


<table-of-contents />

---

## In plain words

A hospital's emergency room does not treat people in order of arrival. The most serious case goes next. The nurse does not keep a perfectly sorted list of everyone waiting. She only needs to know who is <b>first</b>. When that patient goes in, she finds the next most serious one.

Sorting everybody fully would be wasted effort, because three more people come in a minute later.

Where the comparison stops: a nurse can change her mind about someone in the middle of the room. A simple heap can only look at the top easily.

---

## The rule

A <b>min-heap</b> is a binary tree with one rule: a parent is never larger than its children. So the smallest is at the top. A <b>max-heap</b> is the same with "never smaller".

It says nothing about left and right. A heap is not a sorted list.

![The same heap as a tree and as an array](cs-heap-array.svg)

The tree has no gaps, so it fits in a plain array without any arrows. For the item at position i:

- its children are at 2i + 1 and 2i + 2
- its parent is at (i − 1) ÷ 2, rounded down

Nice and compact, and friendly to the CPU's cache.

---

## Two moves

- <b>Add:</b> put the new item at the end. While it is smaller than its parent, swap them. It <b>rises</b>.
- <b>Take the smallest:</b> remove the top, put the last item there. While it is larger than one of its children, swap it with the smaller child. It <b>sinks</b>.

Both follow one path between top and bottom, and that path is log n long.

```py
class Heap:
    def __init__(self): self.a = []
    def add(self, x):
        a = self.a; a.append(x); i = len(a) - 1
        while i and a[i] < a[(i - 1) // 2]:
            p = (i - 1) // 2; a[i], a[p] = a[p], a[i]; i = p
    def take(self):
        a = self.a; top, last = a[0], a.pop()
        if a:
            a[0] = last; i = 0
            while True:
                small = min((c for c in (i, 2 * i + 1, 2 * i + 2) if c < len(a)), key=a.__getitem__)
                if small == i: break
                a[i], a[small] = a[small], a[i]; i = small
        return top

h = Heap()
for x in (7, 3, 9, 1, 5, 8): h.add(x)
print("inside:", h.a)
print("taken out:", [h.take() for _ in range(6)])
```

Output:

```text
inside: [1, 3, 8, 7, 5, 9]
taken out: [1, 3, 5, 7, 8, 9]
```

| Operation | Cost |
| --- | --- |
| Look at the smallest | O(1) |
| Add | O(log n) |
| Take the smallest | O(log n) |
| Turn a whole list into a heap | O(n) |
| Find any other item | O(n) |

---

## In Python: heapq

`heapq` works on an ordinary list. It is a min-heap. Version 3.14 added max-heap functions with names ending in `_max`. In older versions people store the negative number.

```py
import heapq
waiting = []
for urgency, who in ((3, "sprained ankle"), (1, "chest pain"), (2, "broken arm")):
    heapq.heappush(waiting, (urgency, who))
while waiting: print(*heapq.heappop(waiting))
```

Output:

```text
1 chest pain
2 broken arm
3 sprained ankle
```

If two items have the same priority, Python compares the next field, which fails if it cannot be compared. Add a running number in between: `(priority, counter, item)`. That also keeps equal items in order of arrival.

---

## The star turn: top K

You have 1,000,000 numbers and want the 5 largest. Sorting everything is n log n and needs all of it in memory. A heap of size 5 does it in one pass.

The surprising part: for the <b>largest</b> five you keep a <b>min</b>-heap. Its top is the weakest of the current five. A newcomer only has to beat that one.

```py
import heapq, random, time
random.seed(7); data = [random.randrange(10**9) for _ in range(1_000_000)]

def top_k(stream, k):
    best = []
    for x in stream:
        if len(best) < k: heapq.heappush(best, x)
        elif x > best[0]: heapq.heapreplace(best, x)          # throw out the weakest
    return sorted(best, reverse=True)

t = time.perf_counter(); a = top_k(data, 5); heap_time = time.perf_counter() - t
t = time.perf_counter(); b = sorted(data, reverse=True)[:5]; sort_time = time.perf_counter() - t
print("same answer:", a == b)
print(f"heap: {heap_time * 1000:.0f} ms, keeps 5 numbers | sort: {sort_time * 1000:.0f} ms, keeps 1,000,000")
```

Output:

```text
same answer: True
heap: 37 ms, keeps 5 numbers | sort: 230 ms, keeps 1,000,000
```

The heap never holds more than K items. It also works on a stream that never ends.

---

## Other places you meet it

- <b>Job schedulers and timers.</b> The heap holds "run at" times. Look at the top: how long may I sleep until the next one?
- <b>Shortest path</b> (Dijkstra): always continue from the nearest unfinished place: [Shortest Paths and Spanning Trees](/wiki/computer-science/shortest-paths-and-spanning-trees).
- <b>Merging sorted files.</b> Put the first line of each file in a heap, take the smallest, refill from the same file. That is how data larger than memory is sorted.
- <b>Running median.</b> Two heaps: a max-heap for the lower half and a min-heap for the upper half. The middle is at their tops.

```py
import heapq
files = [["asha", "dev", "zoya"], ["ben", "chen"], ["aarav", "maya"]]
print(list(heapq.merge(*files)))

low, high = [], []                       # low holds negated numbers, so its top is the largest
def add(x):
    heapq.heappush(low, -x); heapq.heappush(high, -heapq.heappop(low))
    if len(high) > len(low): heapq.heappush(low, -heapq.heappop(high))
def median(): return -low[0] if len(low) > len(high) else (high[0] - low[0]) / 2
seen = []
for x in (5, 15, 1, 3): add(x); seen.append(median())
print("median after each number:", seen)
```

Output:

```text
['aarav', 'asha', 'ben', 'chen', 'dev', 'maya', 'zoya']
median after each number: [5, 10.0, 5, 4.0]
```

---

## Common mistakes

- Expecting the array inside to be sorted. Only the first item is where you think.
- Using a max-heap for "top K largest" and then keeping everything.
- Changing the priority of an item inside the heap. The order breaks silently. Add the item again with the new priority, and skip the old one when it comes out.
- Sorting the whole list again after each new item.

---

## Deep dive (interview Q&A)

<toggle>
Heap or sorted array for a priority queue?

Heap. Adding to a sorted array is O(n), because items must shift. A heap does both adding and taking in O(log n).
</toggle>

<toggle>
Heap or balanced tree?

A tree can do more: find, ranges, any order. A heap is simpler, smaller and quicker if you only need the smallest.
</toggle>

<toggle>
Why can a heap be built in O(n) and not O(n log n)?

Half of the items are at the bottom and do not have to sink at all, a quarter at most one level, and so on. The sum stays below 2n.
</toggle>

<toggle>
How do you get the K most frequent words?

Count with a hash table, then run the counts through a min-heap of size K.
</toggle>

<toggle>
What is heapsort?

Build a heap, then take the smallest again and again. O(n log n) in every case, with no extra memory.
</toggle>

---

## Interview cheatsheet

- Top O(1), add and take O(log n), build O(n).
- Children of i: 2i + 1 and 2i + 2.
- Top K largest: min-heap of size K. Top K smallest: max-heap of size K.
- "Next most urgent", "merge sorted", "K best", "median of a stream": think heap.

## Where this leads

- [Design Spotify Top-K Songs](/wiki/system-design/design-spotify-top-k-songs) and [Count-Min Sketch](/wiki/system-design/count-min-sketch): top K when the counts themselves do not fit in memory
- [Design Job Scheduler](/wiki/system-design/design-job-scheduler): what should run next
- [Design Search Autocomplete](/wiki/system-design/design-search-autocomplete): the best few suggestions for each prefix

Sources: [Python heapq](https://docs.python.org/3/library/heapq.html). All programs were run in Python 3.
