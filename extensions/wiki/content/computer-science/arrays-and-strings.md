---
title: "Arrays and Strings"
slug: "arrays-and-strings"
section: "Programming & Algorithms"
group: "Data Structures"
order: 2008
icon: "🧮"
cover: "https://images.unsplash.com/photo-1769072385024-c962e061c523"
coverPosition: "50%"
---

<callout icon="🧮" color="green_bg">
<b>An array is a row of equal-sized boxes side by side. Because they are side by side, the computer can jump to any box with one small calculation.</b>

- Reading or changing item number i is O(1). Inserting in the middle is O(n), because everything behind has to move
- A string is an array of characters that usually cannot be changed, only copied
- Three tricks solve most array questions: <b>two pointers</b>, a <b>sliding window</b> and <b>prefix sums</b>
</callout>


<table-of-contents />

---

## In plain words

Think of numbered seats in a cinema row. "Seat 14" needs no search. You know where the row starts and how wide a seat is, so you walk straight there.

Now a latecomer insists on sitting between seats 3 and 4. Everyone from seat 4 onwards has to move one place. That is why inserting in the middle hurts.

And if the row is full, the whole group has to move to a longer row.

Where the comparison stops: people can sit anywhere. In an array every box must have the same size, or the calculation no longer works.

---

## Why the jump is instant

![The address is a multiplication and an addition](cs-array-address.svg)

address of item i = start + i × size of one item

That is why counting starts at 0 in most languages: item 0 is "zero steps from the start".

Neighbours in an array are neighbours in memory, so the CPU's cache loves them: [The Memory Hierarchy and Locality](/wiki/computer-science/the-memory-hierarchy-and-locality).

### Fixed and growing arrays

A plain array has a fixed length. What Python calls a list, Java an `ArrayList` and JavaScript an array is a <b>dynamic array</b>: it reserves some spare boxes at the end. When these are used up it gets a bigger piece of memory and copies everything over.

```py
import sys
last, sizes = 0, []
items = []
for n in range(1, 40):
    items.append(n)
    if (s := sys.getsizeof(items)) != last: sizes.append(n); last = s
print("a bigger block was taken when adding item:", sizes)
```

Output:

```text
a bigger block was taken when adding item: [1, 5, 9, 17, 25, 33]
```

| Operation | Cost | Why |
| --- | --- | --- |
| Read or replace item i | O(1) | Calculate the address |
| Add at the end | O(1) amortised | Usually a spare box is waiting |
| Remove from the end | O(1) | Nothing else moves |
| Insert or remove at the front or middle | O(n) | The rest has to shift |
| Search in an unsorted array | O(n) | Look at each |
| Search in a sorted array | O(log n) | [Binary Search](/wiki/computer-science/binary-search) |

---

## Strings

A string is an array of characters. In Python, Java and JavaScript strings are <b>immutable</b>: once made, they cannot be changed. `s + "x"` creates a new string and copies the old one.

So building a long text piece by piece can copy the same characters again and again. Collect the parts in a list and join them once:

```py
parts = [f"line {i}" for i in range(3)]
print("\n".join(parts))
```

Output:

```text
line 0
line 1
line 2
```

Remember also that a character is not always one byte: [Binary, Bits and Bytes](/wiki/computer-science/binary-bits-and-bytes).

---

## Trick 1: two pointers

Two positions move through the array, and each step rules something out.

<b>Problem:</b> a sorted list of prices. Find two that add up to exactly 100.

Checking every pair is O(n²). Now put one finger on the smallest and one on the largest. If the sum is too small, only a bigger small number can help, so move the left finger. If it is too large, move the right one.

![Each step rules out one number for good](cs-two-pointers.svg)

```py
def pair_with_sum(sorted_prices, target):
    left, right = 0, len(sorted_prices) - 1
    while left < right:
        total = sorted_prices[left] + sorted_prices[right]
        if total == target: return sorted_prices[left], sorted_prices[right]
        if total < target: left += 1
        else: right -= 1
    return None

print(pair_with_sum([5, 12, 30, 41, 59, 72, 90], 100))
print(pair_with_sum([5, 12, 30, 41, 59, 72, 90], 101))
```

Output:

```text
(41, 59)
None
```

Every step moves one finger, so it takes at most n steps: O(n) time and no extra memory.

---

## Trick 2: sliding window

For questions about a <b>stretch of neighbours</b>: the best five days in a row, the longest piece without a repeat. Do not start again for every position. Slide a frame along, add what comes in and drop what falls out.

```py
def best_run(sales, days):
    window = sum(sales[:days]); best, start = window, 0
    for i in range(days, len(sales)):
        window += sales[i] - sales[i - days]          # one in, one out
        if window > best: best, start = window, i - days + 1
    return best, f"days {start + 1} to {start + days}"
print(best_run([3, 8, 2, 9, 9, 1, 4, 10, 2], 3))
```

Output:

```text
(20, 'days 3 to 5')
```

The frame can also grow and shrink. Here it grows until a letter repeats, then its left edge jumps:

```py
def longest_without_repeat(s):
    last, left, best = {}, 0, ""
    for right, ch in enumerate(s):
        if last.get(ch, -1) >= left: left = last[ch] + 1
        last[ch] = right
        if right - left + 1 > len(best): best = s[left:right + 1]
    return best
print(longest_without_repeat("abcabcbb"), longest_without_repeat("pwwkew"))
```

Output:

```text
abc wke
```

Both look at each item a fixed number of times: O(n).

---

## Trick 3: prefix sums

You are asked again and again for "the total from day 3 to day 7". Add up once from the start and keep the running totals. Then every question is one subtraction.

```py
from itertools import accumulate
sales = [3, 8, 2, 9, 9, 1, 4, 10, 2]
running = [0, *accumulate(sales)]
print(running)
def total(first_day, last_day): return running[last_day] - running[first_day - 1]
print("days 3 to 7:", total(3, 7), "check:", sum(sales[2:7]))
```

Output:

```text
[0, 3, 11, 13, 22, 31, 32, 36, 46, 48]
days 3 to 7: 25 check: 25
```

O(n) once, then O(1) per question. The price: if one value changes, all totals after it must be redone.

---

## Two dimensions

A table is an array of arrays, or one long array in which row r and column c sit at `r × columns + c`. Walk along the rows and not down the columns, for the reason shown in [The Memory Hierarchy and Locality](/wiki/computer-science/the-memory-hierarchy-and-locality).

One Python trap:

```py
wrong = [[0] * 3] * 2                       # the same inner list twice
wrong[0][0] = 9
right = [[0] * 3 for _ in range(2)]
right[0][0] = 9
print(wrong, right)
```

Output:

```text
[[9, 0, 0], [9, 0, 0]] [[9, 0, 0], [0, 0, 0]]
```

---

## Common mistakes

- <b>Off by one.</b> The last position is length minus one. Decide whether your end is included, and stay with it.
- <b>Changing an array while looping over it.</b> Items get skipped. Build a new list.
- <b>Using an array as a queue.</b> Taking from the front costs O(n) each time: [Stacks and Queues](/wiki/computer-science/stacks-and-queues).
- <b>Forgetting the empty array.</b> Test with 0, 1 and 2 items first.

---

## Deep dive (interview Q&A)

<toggle>
Why is array access O(1)?

All items have the same size and sit next to each other, so the address is one multiplication and one addition.
</toggle>

<toggle>
Array or linked list?

Array for almost everything: quick jumps and good use of the cache. A linked list only when you often insert or remove at a place you already hold a reference to.
</toggle>

<toggle>
How do you recognise a sliding window question?

Words such as "contiguous", "substring", "in a row", "longest" or "at most k".
</toggle>

<toggle>
When do two pointers work?

When the data is sorted, or when moving one end has a predictable effect, so that each step rules something out.
</toggle>

<toggle>
How do you remove duplicates from a sorted array without extra memory?

Keep a write position. Walk through with a read position and copy a value only when it differs from the last one written.
</toggle>

---

## Interview cheatsheet

- Address = start + i × size. That is why access is O(1).
- End is cheap, front and middle are expensive.
- Sorted data: two pointers or binary search. Stretch of neighbours: sliding window. Many range totals: prefix sums.
- Say it out loud: empty input, one item, all equal.

## Where this leads

- [Design Rate Limiter](/wiki/system-design/design-rate-limiter): a sliding window over time
- [Batch Processing](/wiki/system-design/batch-processing): big jobs read arrays of records from start to end for speed
- [Linked Lists](/wiki/computer-science/linked-lists): the other way to keep things in order

Sources: [Python design FAQ](https://docs.python.org/3/faq/design.html). All examples were run in Python 3.
