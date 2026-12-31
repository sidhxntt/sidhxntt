---
title: "Recursion and Backtracking"
slug: "recursion-and-backtracking"
section: "Programming & Algorithms"
group: "Programming Foundations"
order: 2003
icon: "🪆"
cover: "https://images.unsplash.com/photo-1763132646264-4123ae7cf4a6"
coverPosition: "50%"
---

<callout icon="🪞" color="green_bg">
<b>Recursion: a function solves a small part of the problem and hands the rest to itself. Backtracking: try something, and if it leads nowhere, take it back.</b>

- Two parts always: the <b>smallest case</b> (stop) and the <b>step</b> towards it
- Every call waits on the <b>stack</b>. Too deep and the program breaks off
- Backtracking = <b>choose, go on, take back</b>
</callout>


<table-of-contents />

---

## In plain words

You are standing in a long queue and want to know which place you are in. You cannot see the front. So you ask the person in front of you: "Which place are you in?" They ask the one in front of them. And so on. The first in line says: "I am number 1." Then the answers come back: 2, 3, 4, ... and you hear "You are 17."

- Everyone asks <b>the same question</b> with a slightly smaller problem.
- Somebody knows the answer <b>without asking</b>. That is the <b>base case</b>.
- Until the answer comes back, everybody <b>waits</b> and has to remember that they are waiting. That is the <b>call stack</b>.

And backtracking? A maze. At each fork you go left and make a chalk mark. A dead end? Back to the last fork, wipe away the mark, now right.

Where the comparison stops: people get bored of waiting. A computer has a hard limit: once the memory for waiting is full, everything breaks off.

---

## The two parts

```py
def factorial(n):
    if n <= 1: return 1                   # base case: known without asking
    return n * factorial(n - 1)           # step: smaller problem of the same kind

def show(n, depth=0):
    print("  " * depth + f"factorial({n})?")
    r = 1 if n <= 1 else n * show(n - 1, depth + 1)
    print("  " * depth + f"= {r}"); return r
show(4)
```

Output:

```text
factorial(4)?
  factorial(3)?
    factorial(2)?
      factorial(1)?
      = 1
    = 2
  = 6
= 24
```

![The stack grows until the smallest case, then the answers come back](cs-call-stack.svg)

You need not follow all the levels in your head. Ask only two questions:

1. Is the <b>smallest</b> case right?
2. <b>If</b> the call for the smaller problem gives the right answer, is my line then right too?

If yes twice, everything is right. Mathematicians call this induction.

### Too deep

```py
import sys
def down(n): return 0 if n == 0 else 1 + down(n - 1)
print(down(900))
try: down(100_000)
except RecursionError as e: print("RecursionError:", e, "| limit:", sys.getrecursionlimit())
```

Output:

```text
900
RecursionError: maximum recursion depth exceeded | limit: 1000
```

Every waiting call occupies a piece of the stack: [Processes](/wiki/computer-science/processes). For long chains (a list with a million items) use a loop. For trees recursion is ideal, because even a tree with a billion nodes is only about 30 levels deep if it is balanced.

---

## Where recursion shines: nested things

Data that contain themselves: folders in folders, comments on comments, JSON in JSON.

```py
folder = {"notes.txt": 3, "photos": {"cat.jpg": 200, "holiday": {"sea.jpg": 500, "sun.jpg": 300}}, "todo.txt": 1}
def size(x): return x if isinstance(x, int) else sum(size(v) for v in x.values())
def paths(x, front=""):
    for name, v in x.items():
        if isinstance(v, dict): yield from paths(v, front + name + "/")
        else: yield front + name
print(size(folder)); print(list(paths(folder)))
```

Output:

```text
1004
['notes.txt', 'photos/cat.jpg', 'photos/holiday/sea.jpg', 'photos/holiday/sun.jpg', 'todo.txt']
```

One line for any depth. With loops you would need a stack of your own.

---

## The same thing a million times

```py
import time
from functools import cache
calls = 0
def slow(n):
    global calls; calls += 1
    return n if n < 2 else slow(n - 1) + slow(n - 2)
print("fib(27) =", slow(27), "with", f"{calls:,}", "calls")

calls = 0
@cache                                   # remembers every answer
def quick(n):
    global calls; calls += 1
    return n if n < 2 else quick(n - 1) + quick(n - 2)
print("fib(27) =", quick(27), "with", calls, "calls |  fib(90) =", quick(90))
```

Output:

```text
fib(27) = 196418 with 635,621 calls
fib(27) = 196418 with 28 calls |  fib(90) = 2880067194370816120
```

Without a memory the function calculates `fib(5)` thousands of times. Remembering is called <b>memoisation</b>, and it is the first half of dynamic programming: [Greedy Algorithms and Dynamic Programming](/wiki/computer-science/greedy-algorithms-and-dynamic-programming).

---

## Backtracking: trying systematically

The pattern is always the same:

```py
def search(state):
    if finished(state): save(state); return
    for option in options(state):
        choose(option)          # make a mark
        search(state)           # go on
        take_back(option)       # wipe it away again
```

![All subsets of a, b, c: at each level the question "with or without?"](cs-backtracking-tree.svg)

```py
def subsets(items):
    result, chosen = [], []
    def go(i):
        if i == len(items): result.append(chosen[:]); return     # copy, otherwise everything becomes empty later
        chosen.append(items[i]); go(i + 1)                       # with
        chosen.pop();            go(i + 1)                       # without
    go(0); return result
def permutations(items):
    result, row, used = [], [], set()
    def go():
        if len(row) == len(items): result.append("".join(row)); return
        for x in items:
            if x in used: continue
            row.append(x); used.add(x); go(); row.pop(); used.remove(x)
    go(); return result
print(subsets("abc")); print(permutations("abc"))
```

Output:

```text
[['a', 'b', 'c'], ['a', 'b'], ['a', 'c'], ['a'], ['b', 'c'], ['b'], ['c'], []]
['abc', 'acb', 'bac', 'bca', 'cab', 'cba']
```

- <b>Subsets:</b> 2ⁿ. With 20 items a million.
- <b>Orders:</b> n!. With 10 items 3.6 million, with 15 more than a trillion.

### Cutting off early is everything

The art is to notice <b>early</b> that a path is hopeless (<b>pruning</b>). Eight queens on a chessboard, none attacking another:

```py
from math import comb
def queens(n):
    tried, solutions, first = 0, 0, None
    cols, up, down, row_of = set(), set(), set(), []
    def go(r):
        nonlocal tried, solutions, first
        if r == n: solutions += 1; first = first or row_of[:]; return
        for c in range(n):
            tried += 1
            if c in cols or r + c in up or r - c in down: continue       # hopeless: do not go any further
            cols.add(c); up.add(r + c); down.add(r - c); row_of.append(c)
            go(r + 1)
            cols.remove(c); up.remove(r + c); down.remove(r - c); row_of.pop()
    go(0); return tried, solutions, first
tried, n, first = queens(8)
print(f"{n} solutions, {tried:,} squares tried instead of {comb(64, 8):,} ways of placing 8 queens")
for c in first: print(" ".join("Q" if i == c else "." for i in range(8)))
```

Output:

```text
92 solutions, 15,720 squares tried instead of 4,426,165,368 ways of placing 8 queens
Q . . . . . . .
. . . . Q . . .
. . . . . . . Q
. . . . . Q . .
. . Q . . . . .
. . . . . . Q .
. Q . . . . . .
. . . Q . . . .
```

From 4.4 billion to about sixteen thousand. The same idea solves sudokus, timetables and packing problems. The second trick is to begin where there is the <b>least choice</b>:

```py
puzzle = "530070000600195000098000060800060003400803001700020006060000280000419005000080079"
g = [int(c) for c in puzzle]; steps = 0
def options(i):
    r, c = divmod(i, 9); b = (r // 3 * 3, c // 3 * 3)
    seen = {g[r * 9 + k] for k in range(9)} | {g[k * 9 + c] for k in range(9)} | {g[(b[0] + k // 3) * 9 + b[1] + k % 3] for k in range(9)}
    return [v for v in range(1, 10) if v not in seen]
def solve():
    global steps
    empty = [i for i in range(81) if g[i] == 0]
    if not empty: return True
    i = min(empty, key=lambda k: len(options(k)))          # begin where there is the least choice
    for v in options(i):
        steps += 1; g[i] = v
        if solve(): return True
        g[i] = 0                                           # take back
    return False
print(solve(), "after", steps, "entries for", puzzle.count("0"), "empty squares")
for r in range(3): print(*g[r * 9:r * 9 + 9])
```

Output:

```text
True after 51 entries for 51 empty squares
5 3 4 6 7 8 9 1 2
6 7 2 1 9 5 3 4 8
1 9 8 3 4 2 5 6 7
```

51 entries for 51 empty squares: not one wrong guess. For this easy puzzle there was always a square with only one possibility. With hard ones it does have to take back.

---

## Recursion or a loop?

| | Recursion | Loop |
|---|---|---|
| Good for | Trees, nested things, trying out | Lists, counting |
| Memory | One entry on the stack per level | Constant |
| Speed | Slightly slower because of the calls | Faster |
| Danger | Stack overflow | Endless loop |

Everything that can be done recursively can also be done with a loop and a stack of your own, and vice versa. Some languages can turn a call at the very end into a jump (<b>tail call</b>). Python and Java cannot.

---

## Common mistakes

- <b>Forgetting the base case</b>, or never reaching it (`n - 1` instead of `n // 2` with negative numbers).
- <b>Forgetting `return`</b> in front of the recursive call. You get `None`.
- <b>Not taking back</b> in backtracking.
- <b>Storing the list instead of a copy.</b> In the end all results are the same empty list.
- <b>Calculating the same thing again and again</b> without a memory.

---

## Deep dive (interview Q&A)

<toggle>
What does every recursion need?

A base case that ends without a further call, and a step that brings the problem closer to it.
</toggle>

<toggle>
What is a stack overflow?

Too many nested calls, so that the memory reserved for the stack is used up.
</toggle>

<toggle>
What is memoisation?

Storing results of function calls so that they are not calculated again for the same input.
</toggle>

<toggle>
How does backtracking work?

It builds up a solution step by step, abandons a path as soon as a condition is violated, takes back the last step and tries the next option.
</toggle>

<toggle>
What is the running time of subsets and permutations?

O(n · 2ⁿ) and O(n · n!), because each result also has to be copied.
</toggle>

---

## Interview cheatsheet

- Base case + step.
- Trust the smaller call.
- Choose, go on, take back.
- Prune early, begin with the least choice.
- Python: about 1,000 levels.

## Where this leads

- [Trees, Search Trees and B-Trees](/wiki/computer-science/trees-search-trees-and-b-trees) and [Graphs: BFS and DFS](/wiki/computer-science/graphs-bfs-and-dfs): depth-first search is recursion
- [Greedy Algorithms and Dynamic Programming](/wiki/computer-science/greedy-algorithms-and-dynamic-programming): recursion with a memory
- [CTEs and Recursive Queries](/wiki/computer-science/ctes-and-recursive-queries): recursion in a database

Sources: [Python tutorial](https://docs.python.org/3/tutorial/). The programs were run in Python 3.13.
