---
title: "Stacks and Queues"
slug: "stacks-and-queues"
section: "Programming & Algorithms"
group: "Data Structures"
order: 2010
icon: "🥞"
cover: "https://images.unsplash.com/photo-1618842676088-c4d48a6a7c9d"
coverPosition: "50%"
---

<callout icon="🥞" color="orange_bg">
<b>A stack gives back the newest thing first. A queue gives back the oldest thing first.</b>

- Stack: last in, first out (LIFO). Think of plates. Used for undo, function calls and matching brackets
- Queue: first in, first out (FIFO). Think of a line at a counter. Used for jobs, messages and breadth-first search
- Both do their work in O(1), if you build them on the right thing
</callout>


<table-of-contents />

---

## In plain words

Clean plates go on top of the pile and you take the top one. The plate at the bottom has been there for months. That is a <b>stack</b>.

At the bakery you stand at the back and are served at the front. Whoever came first leaves first. That is a <b>queue</b>.

Both are a deliberate <b>restriction</b>. You could do more with an array, but if everyone follows one simple rule, the code is easy to trust.

Where the comparison stops: people jump queues. A queue in a program never does, unless you ask for one with priorities: [Heaps and Priority Queues](/wiki/computer-science/heaps-and-priority-queues).

![Where things enter and where they leave](cs-stack-queue.svg)

---

## The stack

| Operation | Meaning | Cost |
| --- | --- | --- |
| push | Put on top | O(1) |
| pop | Take the top one | O(1) |
| peek | Look at the top one | O(1) |

A Python list is already a good stack: `append` and `pop` both work at the end.

### Worked example: are the brackets balanced?

Every closing bracket must match the <b>most recent</b> open one. "Most recent" is your hint to use a stack.

```py
def balanced(text):
    pairs, stack = {")": "(", "]": "[", "}": "{"}, []
    for i, ch in enumerate(text):
        if ch in "([{": stack.append(ch)
        elif ch in pairs:
            if not stack or stack.pop() != pairs[ch]: return f"problem at position {i}"
    return "fine" if not stack else f"never closed: {stack}"

for t in ('{"a": [1, 2]}', "(a + b]", "((x)"): print(f"{t:<15}", balanced(t))
```

Output:

```text
{"a": [1, 2]}   fine
(a + b]         problem at position 6
((x)            never closed: ['(']
```

### You use one every day

- <b>Function calls.</b> When `a` calls `b`, a note with "where was I" goes on the call stack. When `b` returns, the note is taken off. Too many calls inside each other and it overflows: [Recursion and Backtracking](/wiki/computer-science/recursion-and-backtracking).
- <b>Undo.</b> Each action is pushed, undo pops the last one. Redo is a second stack.
- <b>The back button</b> in a browser.
- <b>Calculators.</b> `3 4 + 2 *` needs no brackets, only a stack:

```py
def rpn(expr):
    s = []
    for tok in expr.split():
        if tok in "+-*/":
            b, a = s.pop(), s.pop()                 # careful with the order
            s.append({"+": a + b, "-": a - b, "*": a * b, "/": a / b if b else None}[tok])
        else: s.append(float(tok))
    return s.pop()
print(rpn("3 4 + 2 *"), rpn("10 4 -"))
```

Output:

```text
14.0 6.0
```

---

## The queue

| Operation | Meaning | Cost |
| --- | --- | --- |
| enqueue | Join at the back | O(1) |
| dequeue | Leave at the front | O(1) |

### Do not build it on a plain array

Taking from the front of a list makes everyone else move up one place. That is O(n) per customer.

```py
import time
from collections import deque
for n in (50_000, 100_000):
    a, d = list(range(n)), deque(range(n))
    t = time.perf_counter()
    while a: a.pop(0)
    slow = time.perf_counter() - t; t = time.perf_counter()
    while d: d.popleft()
    print(f"{n:>7} items: list.pop(0) {slow * 1000:7.1f} ms   deque.popleft() {(time.perf_counter() - t) * 1000:5.1f} ms")
```

Output:

```text
  50000 items: list.pop(0)   153.3 ms   deque.popleft()   2.3 ms
 100000 items: list.pop(0)   672.4 ms   deque.popleft()   4.4 ms
```

A <b>deque</b> (say "deck", short for double-ended queue) can add and remove at both ends in O(1). In Python, use `collections.deque`. Between threads use `queue.Queue`, which also handles the locking.

### Under the bonnet: the ring buffer

How can an array serve as a queue without moving anything? Bend it into a ring. Two positions travel round: where to read next and where to write next.

![After the last box comes the first one again](cs-ring-buffer.svg)

```py
class Ring:
    def __init__(self, size): self.box, self.read, self.count = [None] * size, 0, 0
    def put(self, x):
        if self.count == len(self.box): return False                       # full
        self.box[(self.read + self.count) % len(self.box)] = x; self.count += 1; return True
    def get(self):
        if not self.count: return None
        x, self.read = self.box[self.read], (self.read + 1) % len(self.box); self.count -= 1; return x

r = Ring(3)
print([r.put(x) for x in "abcd"])            # d does not fit
print(r.get(), r.get(), r.put("e"), r.box)   # e went into the first box again
```

Output:

```text
[True, True, True, False]
a b True ['e', 'b', 'c']
```

A fixed size, no copying and no new memory: that is why network cards, audio drivers and logging libraries use rings. When a ring is full you must choose: refuse, wait, or overwrite the oldest. That choice has its own page: [Producers, Consumers and Back Pressure](/wiki/computer-science/producers-consumers-and-back-pressure).

---

## Two small gems

### A queue made of two stacks

Push onto one stack. To take, tip it over into the second, which reverses the order. Each item is moved at most once, so the cost is O(1) amortised. It is a favourite interview question.

```py
class Queue2:
    def __init__(self): self.inbox, self.outbox = [], []
    def put(self, x): self.inbox.append(x)
    def get(self):
        if not self.outbox:
            while self.inbox: self.outbox.append(self.inbox.pop())
        return self.outbox.pop()
q = Queue2(); [q.put(x) for x in "abc"]; first = q.get(); q.put("d")
print(first, q.get(), q.get(), q.get())
```

Output:

```text
a b c d
```

### A monotonic stack: "next warmer day"

Keep only the days still waiting for an answer. A warmer day answers all the cooler ones on top of the pile.

```py
def days_until_warmer(temps):
    answer, waiting = [0] * len(temps), []
    for today, t in enumerate(temps):
        while waiting and temps[waiting[-1]] < t:
            d = waiting.pop(); answer[d] = today - d
        waiting.append(today)
    return answer
print(days_until_warmer([30, 31, 28, 27, 29, 33]))
```

Output:

```text
[1, 4, 2, 1, 1, 0]
```

Each day is pushed once and popped at most once: O(n), where the obvious solution is O(n²).

---

## Common mistakes

- Popping from an empty stack or queue. Always check.
- `list.pop(0)` in a loop.
- A queue without a limit between two parts of a program.
- Mixing up which is which. Undo needs a stack. Fair service needs a queue.

---

## Deep dive (interview Q&A)

<toggle>
How do you decide between a stack and a queue?

If you need the most recent thing first, use a stack. If fairness or arrival order matters, use a queue.
</toggle>

<toggle>
What is the difference between the call stack and the heap?

The call stack holds one frame per active function call and is cleaned up automatically. The heap holds objects that live longer, and it needs a garbage collector or manual freeing.
</toggle>

<toggle>
How do you build a stack that also returns its smallest value in O(1)?

Keep a second stack with the minimum so far. Push and pop both together.
</toggle>

<toggle>
Why does breadth-first search use a queue and depth-first search a stack?

Breadth-first finishes everything near before going further, so oldest first. Depth-first follows the newest path to its end: [Graphs: BFS and DFS](/wiki/computer-science/graphs-bfs-and-dfs).
</toggle>

---

## Interview cheatsheet

- Stack LIFO: undo, brackets, calls. Queue FIFO: jobs, messages, BFS.
- "Most recent" or "nested" in the question: stack.
- Python: list as a stack, deque as a queue.
- Ring buffer: fixed array, positions wrap round with `%`.
- Every queue needs a limit.

## Where this leads

- [Message Queues (AMQP vs Log-based)](/wiki/system-design/message-queues-amqp-vs-log-based): a queue that lives on its own servers
- [Design Job Scheduler](/wiki/system-design/design-job-scheduler): queues of work, ordered by time
- [Implementation and Failure Handling](/wiki/system-design/implementation-and-failure-handling): what happens when a worker dies with an item in its hands

Sources: [Python collections](https://docs.python.org/3/library/collections.html). All programs were run in Python 3.
