---
title: "Greedy Algorithms and Dynamic Programming"
slug: "greedy-algorithms-and-dynamic-programming"
section: "Programming & Algorithms"
group: "Algorithms"
order: 2020
icon: "🎒"
cover: "https://images.unsplash.com/photo-1555448049-67b919120e75"
coverPosition: "50%"
---

<callout icon="🧗" color="orange_bg">
<b>Greedy: always take what looks best right now, and never go back. Dynamic programming: try everything, but calculate nothing twice.</b>

- <b>Greedy</b> is quick and simple, but only right if you can prove it
- <b>DP</b> is right if the big problem is made of <b>smaller ones of the same kind</b> that come up again and again
- Way to DP: recursion → with a memory → as a table
</callout>


<table-of-contents />

---

## In plain words

You want to pay 6 with as few coins as possible. There are coins of 1, 3 and 4.

- <b>Greedy:</b> take the largest: 4. Then 1, then 1. Three coins. Done quickly.
- But 3 + 3 would only be <b>two</b>. Greedy never saw that, because it does not look back.
- <b>Dynamic programming</b> asks: "If I knew the best answer for 5, 3 and 2, what would it be for 6?" It begins with the smallest amounts, writes down each answer, and builds on it.

With real coins (1, 2, 5, 10, 20, 50) greedy is always right. That is the treacherous thing: it <b>often</b> works.

Where the comparison stops: at the till nobody cares about one coin too many. With delivery routes or memory, the difference costs money.

---

## Greedy

### When it works: as many meetings as possible

One room, many requests. How do you fit in as many as possible?

```py
meetings = [("A", 9, 17), ("B", 9, 10), ("C", 10, 12), ("D", 11, 13), ("E", 13, 15), ("F", 12, 13)]
def plan(order):
    end, chosen = 0, []
    for name, start, stop in sorted(meetings, key=order):
        if start >= end: chosen.append(name); end = stop
    return chosen
print("earliest start first:", plan(lambda m: m[1])); print("shortest first:      ", plan(lambda m: m[2] - m[1])); print("earliest END first:  ", plan(lambda m: m[2]))
```

Output:

```text
earliest start first: ['A']
shortest first:       ['B', 'F', 'E']
earliest END first:   ['B', 'C', 'F', 'E']
```

Three plausible rules: one meeting, three meetings, four meetings. Only the last rule is <b>always</b> right: whoever finishes earliest leaves the most room for the rest. (My small planner only ever adds at the end. A cleverer version of "shortest first" would do better here, but there are examples against that one too.)

<b>How do you prove it?</b> With an exchange: take any best plan. Replace its first meeting by the one that finishes earliest. It still fits, because it ends no later. So there is always a best plan that begins like this.

Other cases in which greedy is right: Dijkstra, Kruskal ([Shortest Paths and Spanning Trees](/wiki/computer-science/shortest-paths-and-spanning-trees)), Huffman coding, change with ordinary coins.

---

## Dynamic programming

A strange name. Its inventor Richard Bellman chose it in the 1950s because it sounded good. Better would be: <b>clever remembering</b>.

Two signs:

1. <b>Best answer consists of best partial answers</b> (optimal substructure).
2. <b>The same partial questions keep coming up</b> (overlapping subproblems).

### Three steps with the coins

```py
from functools import cache
coins, amount = (1, 3, 4), 6

def greedy(a):
    used = []
    for c in sorted(coins, reverse=True):
        while a >= c: a -= c; used.append(c)
    return used

calls = 0
def slow(a):                                            # 1. recursion: ask the smaller questions
    global calls; calls += 1
    return 0 if a == 0 else 1 + min(slow(a - c) for c in coins if c <= a)

@cache
def with_memory(a):                                     # 2. the same + memory (top-down)
    return 0 if a == 0 else 1 + min(with_memory(a - c) for c in coins if c <= a)

def table(a):                                           # 3. as a table, from small to large (bottom-up)
    best = [0] + [None] * a
    for x in range(1, a + 1): best[x] = 1 + min(best[x - c] for c in coins if c <= x)
    return best

print("greedy:", greedy(amount), "| best:", slow(amount), with_memory(amount)); print("table for 0 to 6:", table(amount))
calls = 0; slow(24); print(f"for 24: {calls:,} calls without a memory, with memory only 25 different questions")
```

Output:

```text
greedy: [4, 1, 1] | best: 2 2
table for 0 to 6: [0, 1, 2, 1, 1, 2, 2]
for 24: 142,129 calls without a memory, with memory only 25 different questions
```

| | Top-down (memory) | Bottom-up (table) |
|---|---|---|
| Writing | Close to the thought | You have to find the right order |
| Calculates | Only what is needed | Everything |
| Danger | Stack too deep: [Recursion and Backtracking](/wiki/computer-science/recursion-and-backtracking) | None |
| Memory | All answers | Often only the last row |

### The recipe

1. <b>What is a subproblem?</b> Say it in one sentence: "best[x] = fewest coins for the amount x."
2. <b>What was the last decision?</b> "The last coin was 1, 3 or 4."
3. <b>Formula:</b> best[x] = 1 + min(best[x − coin])
4. <b>Smallest case:</b> best[0] = 0
5. <b>Order:</b> from small to large
6. <b>Where is the answer?</b> best[amount]

If you cannot manage step 1, everything after it is guesswork.

---

## Worked example: the knapsack

It can carry 7 kg. What do you pack so that the value is highest?

```py
items = [("laptop", 3, 40), ("camera", 4, 50), ("book", 5, 60), ("jacket", 2, 15)]; limit = 7
best = [[0] * (limit + 1) for _ in range(len(items) + 1)]
for i, (name, weight, value) in enumerate(items, 1):
    for w in range(limit + 1):
        best[i][w] = best[i - 1][w]                                              # leave it at home
        if weight <= w: best[i][w] = max(best[i][w], value + best[i - 1][w - weight])    # or take it along
print("limit    ", *[f"{w:>3}" for w in range(limit + 1)])
for i, row in enumerate(best): print(f"{(items[i - 1][0] if i else 'nothing'):<9}", *[f"{v:>3}" for v in row])
w, packed = limit, []                                                            # going back: what was it?
for i in range(len(items), 0, -1):
    if best[i][w] != best[i - 1][w]: packed.append(items[i - 1][0]); w -= items[i - 1][1]
print("value", best[-1][-1], "with", packed)
load, greedy = limit, []
for name, weight, value in sorted(items, key=lambda x: -x[2] / x[1]):
    if weight <= load: greedy.append(name); load -= weight
print("greedy by value per kg:", greedy, sum(v for n, _, v in items if n in greedy))
```

Output:

```text
limit       0   1   2   3   4   5   6   7
nothing     0   0   0   0   0   0   0   0
laptop      0   0   0  40  40  40  40  40
camera      0   0   0  40  50  50  50  90
book        0   0   0  40  50  60  60  90
jacket      0   0  15  40  50  60  65  90
value 90 with ['camera', 'laptop']
greedy by value per kg: ['laptop', 'camera'] 90
```

![Each box looks at two boxes in the row above](cs-dp-knapsack.svg)

Here greedy happens to find the same. Change the limit to 5: greedy takes laptop and jacket (55), the best would be the book (60).

```py
items = [(3, 40), (4, 50), (5, 60), (2, 15)]
def dp(limit):
    best = [0] * (limit + 1)
    for weight, value in items:
        for w in range(limit, weight - 1, -1): best[w] = max(best[w], value + best[w - weight])     # backwards: each item only once
    return best[limit]
def greedy(limit):
    total = 0
    for w, v in sorted(items, key=lambda x: -x[1] / x[0]):
        if w <= limit: total += v; limit -= w
    return total
for l in (5, 6, 7): print(f"limit {l}: best {dp(l)}, greedy {greedy(l)}")
```

Output:

```text
limit 5: best 60, greedy 55
limit 6: best 65, greedy 55
limit 7: best 90, greedy 90
```

One row is enough instead of the whole table, if you go through it <b>backwards</b>. Forwards, an item could be packed several times (which is a task in its own right: the unlimited knapsack).

---

## Worked example: how similar are two words?

<b>Edit distance</b> (Levenshtein): how many letters must be changed, added or removed?

```py
def distance(a, b):
    row = list(range(len(b) + 1))                                   # from an empty word: add everything
    for i, x in enumerate(a, 1):
        old, row = row, [i]
        for j, y in enumerate(b, 1):
            row.append(min(old[j] + 1, row[j - 1] + 1, old[j - 1] + (x != y)))     # remove, add, replace
    return row[-1]
print(distance("kitten", "sitting"), distance("tea", "tea"), distance("", "abc"))
words = ["receive", "recipe", "relieve", "recede"]; print("did you mean:", min(words, key=lambda w: distance("recieve", w)))
```

Output:

```text
3 0 3
did you mean: relieve
```

Look at the last line: for "recieve" the program suggests "relieve". That is only <b>one</b> replaced letter away. A person would say "receive", but swapping two neighbouring letters counts as two steps here. Real spelling checkers therefore count a swap as one step, and prefer words that are frequent.

This is the basis of spelling correction. In a similar way `git diff` finds what has changed, and biologists compare DNA.

---

## Frequent patterns

| Pattern | Question | Example |
|---|---|---|
| <b>One row</b> | Best up to here? | Climbing stairs, thief and houses |
| <b>Amount</b> | How to reach x? | Coins, knapsack |
| <b>Two texts</b> | How far in both? | Edit distance, longest common part |
| <b>Grid</b> | Best way to this square? | Ways from top left to bottom right |
| <b>Growing sequence</b> | Best that ends here? | Longest increasing subsequence |

```py
from bisect import bisect_left
def climb(n):                                                        # stairs, 1 or 2 steps at a time
    a, b = 1, 1
    for _ in range(n): a, b = b, a + b
    return a
def houses(money):                                                   # never two neighbours
    take, leave = 0, 0
    for m in money: take, leave = leave + m, max(take, leave)
    return max(take, leave)
def longest_growing(a):                                              # DP + binary search: O(n log n)
    ends = []
    for x in a:
        i = bisect_left(ends, x)
        ends[i:i + 1] = [x]
    return len(ends)
print(climb(10), houses([2, 7, 9, 3, 1]), longest_growing([10, 9, 2, 5, 3, 7, 101, 18]))
```

Output:

```text
89 12 4
```

---

## Greedy, DP or trying everything?

- <b>Greedy:</b> if you can show that the local best never does harm. Look for a counterexample first!
- <b>DP:</b> if there are not too many different subproblems (count them: that is your running time).
- <b>Backtracking:</b> if you need <b>all</b> solutions, or nothing comes up again: [Recursion and Backtracking](/wiki/computer-science/recursion-and-backtracking)
- <b>None of these:</b> for some problems (a tour through 100 cities) nobody knows a quick exact way. Then you take a good approximation.

---

## Common mistakes

- <b>Believing greedy because the example works.</b>
- <b>Forgetting the smallest case</b>, or filling it with 0 although "impossible" is meant.
- <b>Wrong order in the table.</b> You read values that have not been calculated yet.
- <b>Too many dimensions.</b> Do you really need every variable to describe the subproblem?
- <b>Wanting to write the table straight away.</b> First the recursion.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between greedy and dynamic programming?

Greedy decides once, locally, and never changes its mind. DP considers all options for each subproblem and stores the best answer.
</toggle>

<toggle>
Which two properties does DP need?

Optimal substructure and overlapping subproblems.
</toggle>

<toggle>
What is the difference between memoisation and tabulation?

Memoisation: recursion that stores results, from top to bottom. Tabulation: a table filled from the smallest case upwards.
</toggle>

<toggle>
How do you show that a greedy algorithm is right?

Usually with an exchange argument: any optimal solution can be turned step by step into the greedy one without becoming worse.
</toggle>

<toggle>
What is the running time of a DP?

Number of subproblems times the work per subproblem.
</toggle>

<toggle>
Is the knapsack solved efficiently by that?

O(n · limit). That is quick for small limits, but it depends on the size of the number, not its length. It is called pseudo-polynomial.
</toggle>

---

## Interview cheatsheet

- Greedy: counterexample first.
- DP: subproblem in one sentence.
- Last decision → formula.
- Recursion → cache → table → one row.
- Time = states × work.

## Where this leads

- [Shortest Paths and Spanning Trees](/wiki/computer-science/shortest-paths-and-spanning-trees): greedy and DP on graphs
- [Design Job Scheduler](/wiki/system-design/design-job-scheduler): sharing out work in a real system
- [Reinforcement Learning](/wiki/computer-science/reinforcement-learning): DP under uncertainty

Sources: own programs, run in Python 3.13.
