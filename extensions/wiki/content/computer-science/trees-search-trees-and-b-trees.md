---
title: "Trees, Search Trees and B-Trees"
slug: "trees-search-trees-and-b-trees"
section: "Programming & Algorithms"
group: "Data Structures"
order: 2013
icon: "🌳"
cover: "https://images.unsplash.com/photo-1762015919315-6ec80a355687"
coverPosition: "50%"
---

<callout icon="🌳" color="green_bg">
<b>A tree keeps data in order and lets you find anything by asking a few "smaller or larger?" questions.</b>

- In a <b>binary search tree</b> smaller values go left, larger go right
- It is quick only while it stays bushy. <b>Balanced</b> trees make sure it does
- A <b>B-tree</b> has hundreds of branches per node, so millions of rows are three or four steps away. That is why databases use it
</callout>


<table-of-contents />

---

## In plain words

You play "guess my number between 1 and 100". You say 50. "Higher." 75. "Lower." 62. After seven questions at most you have it, because every answer throws away half.

A search tree is that game written down. Each node is a question, and each answer sends you left or right.

Now imagine a badly run game in which you guess 1, then 2, then 3. It still works and takes a hundred questions. That is an <b>unbalanced</b> tree.

Where the comparison stops: the numbers in your game stay the same. A real tree has to stay well shaped while values are added and removed all the time.

---

## The words

![The parts of a tree](cs-tree-anatomy.svg)

- <b>Root:</b> the top node. <b>Leaf:</b> a node with nothing below it.
- <b>Parent, child, siblings:</b> as in a family.
- <b>Depth</b> of a node: steps from the root. <b>Height</b> of the tree: the longest way down.
- <b>Binary</b> tree: at most two children per node.

You already use trees: folders on a disk, the elements of a web page, a company's organisation chart, the comments under a post.

---

## Binary search trees

The rule for <b>every</b> node: everything to the left is smaller, everything to the right is larger.

```py
class Node:
    def __init__(self, k): self.k, self.left, self.right = k, None, None

def insert(root, k):
    if root is None: return Node(k)
    if k < root.k: root.left = insert(root.left, k)
    elif k > root.k: root.right = insert(root.right, k)
    return root

def find(root, k):
    steps = 0
    while root:
        steps += 1
        if k == root.k: return f"found in {steps} steps"
        root = root.left if k < root.k else root.right
    return f"not there, {steps} steps"

def in_order(n): return in_order(n.left) + [n.k] + in_order(n.right) if n else []
def between(n, lo, hi):
    if not n: return []
    return (between(n.left, lo, hi) if n.k > lo else []) + ([n.k] if lo <= n.k <= hi else []) + (between(n.right, lo, hi) if n.k < hi else [])

root = None
for k in (50, 30, 70, 20, 40, 60, 80): root = insert(root, k)
print(find(root, 60), "|", find(root, 65))
print(in_order(root))                       # left, me, right: comes out sorted
print(between(root, 35, 65))                # ranges are easy
```

Output:

```text
found in 3 steps | not there, 3 steps
[20, 30, 40, 50, 60, 70, 80]
[40, 50, 60]
```

That last line is the reason to use a tree and not a [Hash Tables and Hash Functions](/wiki/computer-science/hash-tables-and-hash-functions): order, ranges, "the next one", smallest and largest.

### Removing a node

- A leaf: just remove it.
- One child: the child takes its place.
- Two children: put the next larger value (the leftmost one in its right branch) in its place and remove that one below.

### Ways to walk through a tree

| Walk | Order | Use |
| --- | --- | --- |
| In-order | Left, me, right | Sorted output |
| Pre-order | Me, left, right | Copying a tree, printing folders |
| Post-order | Left, right, me | Deleting, adding up folder sizes: children first |
| Level by level | Top to bottom with a queue | Shortest way from the root |

---

## When the tree leans over

```py
import random, sys
sys.setrecursionlimit(10_000)
class Node:
    __slots__ = ("k", "left", "right")
    def __init__(s, k): s.k, s.left, s.right = k, None, None
def build(keys):
    root = Node(keys[0])
    for k in keys[1:]:
        n = root
        while True:
            side = "left" if k < n.k else "right"
            nxt = getattr(n, side)
            if nxt is None: setattr(n, side, Node(k)); break
            n = nxt
    return root
def height(root):
    level, h = [root], 0
    while level: level = [c for n in level for c in (n.left, n.right) if c]; h += 1
    return h
keys = list(range(3000)); print("added in sorted order, height:", height(build(keys)))
random.seed(1); random.shuffle(keys); print("added in random order, height:", height(build(keys)))
print("best possible height: 12")
```

Output:

```text
added in sorted order, height: 3000
added in random order, height: 24
best possible height: 12
```

Sorted input is very common in real life: ids, dates. The tree then becomes a linked list, and every search is O(n).

### Balanced trees repair themselves

After each change they check whether one side has become too deep and turn a few arrows round. This move is a <b>rotation</b>. It changes the shape and keeps the order.

![A rotation: same order, less height](cs-tree-rotation.svg)

- <b>AVL trees</b> are strict: the two sides differ by one level at most. Slightly quicker to read.
- <b>Red-black trees</b> are more relaxed and need fewer repairs. Java's `TreeMap` and C++'s `std::map` use them.

Both guarantee O(log n) for finding, adding and removing, whatever order the data arrives in.

---

## B-trees: built for disks

In memory, a step down costs about 100 ns. On a disk each step may be a separate read, up to 10 ms on a hard disk. A balanced binary tree with a billion keys is 30 levels deep. Thirty reads for one row is too many.

The way out: a disk always reads a whole block, for example 8 KB. So make each node exactly one block and fill it with <b>hundreds</b> of keys.

![Three levels reach a hundred million keys](cs-btree-levels.svg)

```py
import math
for name, branches in (("binary tree", 2), ("B-tree, 500 per node", 500)):
    for rows in (1_000_000, 1_000_000_000):
        print(f"{name:<22} {rows:>13,} rows: {math.ceil(round(math.log(rows, branches), 6)):>2} levels")
```

Output:

```text
binary tree                1,000,000 rows: 20 levels
binary tree            1,000,000,000 rows: 30 levels
B-tree, 500 per node       1,000,000 rows:  3 levels
B-tree, 500 per node   1,000,000,000 rows:  4 levels
```

The top levels are few and used all the time, so they stay in memory. In practice a lookup in a very large table costs one or two real disk reads.

Two rules keep it in shape:

- Every node is at least about half full.
- When a node is full it <b>splits</b> in two and passes the middle key up. The tree grows at the top, so all leaves are always at the same depth.

Databases mostly use a variation called the <b>B+ tree</b>: the data or the pointers to it sit only in the leaves, and the leaves are linked to each other like a chain. A range query finds the first leaf and then just walks along.

How a database uses this, and the rival design called LSM tree, belongs to [Data Structures Behind Databases](/wiki/system-design/data-structures-behind-databases).

---

## Which tree when

| You need | Take |
| --- | --- |
| Sorted data in memory | Balanced tree from your language's library |
| Sorted data on disk, ranges | B+ tree, that is, a database index |
| Only ever the smallest or largest | [Heaps and Priority Queues](/wiki/computer-science/heaps-and-priority-queues) |
| Words by their first letters | [Tries and Union-Find](/wiki/computer-science/tries-and-union-find) |
| Only exact lookups | [Hash Tables and Hash Functions](/wiki/computer-science/hash-tables-and-hash-functions) |

Python has no balanced tree in its standard library. A sorted list with `bisect` is often enough: [Binary Search](/wiki/computer-science/binary-search).

---

## Common mistakes

- Checking only the direct children when testing whether something is a search tree. <b>Every</b> value on the left must be smaller, all the way down.
- Assuming log n without balancing.
- Recursion on a very deep tree: the call stack overflows.
- Using a tree where a sorted array would do. If the data never changes, the array is simpler and quicker.

---

## Deep dive (interview Q&A)

<toggle>
How do you check that a binary tree is a valid search tree?

Walk down with a lower and an upper limit that get tighter at each step, or walk in-order and check that the values keep rising.
</toggle>

<toggle>
Why do databases use B-trees and not binary trees?

Every level can cost a disk read. Hundreds of keys per node make the tree three or four levels deep in place of thirty.
</toggle>

<toggle>
What is the height of a balanced binary tree with a million nodes?

About 20.
</toggle>

<toggle>
Hash index or tree index?

Hash for exact matches only. Tree when you also need ranges, sorting or prefixes, which is nearly always.
</toggle>

<toggle>
How do you find the lowest common ancestor of two values in a search tree?

Start at the root. While both are smaller go left, while both are larger go right. The first node that separates them is the answer.
</toggle>

---

## Interview cheatsheet

- Left smaller, right larger, for the whole branch.
- In-order gives sorted output.
- Unbalanced means O(n). Balanced means O(log n).
- B+ tree: one node per disk block, hundreds of branches, leaves linked for ranges.
- "Exact lookup: hash. Order or range: tree."

## Where this leads

- [Data Structures Behind Databases](/wiki/system-design/data-structures-behind-databases): B-trees against LSM trees
- [QuadTrees](/wiki/system-design/quadtrees): a tree that cuts a map into four again and again
- [Indexes from the Query's Side](/wiki/computer-science/indexes-from-the-querys-side): using these trees from SQL

Sources: [PostgreSQL B-tree documentation](https://www.postgresql.org/docs/current/btree.html). All programs were run in Python 3.
