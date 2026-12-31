---
title: "Tries and Union-Find"
slug: "tries-and-union-find"
section: "Programming & Algorithms"
group: "Data Structures"
order: 2015
icon: "🔤"
cover: "https://images.unsplash.com/photo-1683234804564-0c0850c05455"
coverPosition: "50%"
---

<callout icon="🌳" color="purple_bg">
<b>Two small data structures for two questions: "which words begin with ...?" and "do these two belong to the same group?"</b>

- <b>Trie:</b> words share their beginning. Searching takes as long as the word, no matter how many words there are
- <b>Union-find:</b> joining groups and asking about them, practically in constant time
- Both are under 20 lines long, and both are favourites in interviews
</callout>


<table-of-contents />

---

## In plain words

<b>The trie.</b> You look for "tea" in a drawer system. The first cupboard has 26 drawers, one for each first letter. Open T. In it is another set of drawers for the second letter. Open E. Then A. You have found it after three steps, whether there are a hundred words or a hundred million. And everything that begins with "te" lies <b>together</b> in one drawer.

<b>Union-find.</b> At a party you want to know who belongs to the same group of friends. Every group has a spokesperson. If you want to know whether Asha and Ben belong together, you ask both: "Who is your spokesperson?" Same name? Same group. If two groups get to know each other, one spokesperson simply says: "From now on, she speaks for us."

Where the comparison stops: with friends, groups can fall apart again. Union-find can only <b>join</b>, not separate.

---

## Trie

![Six words share their beginnings. Green: a word ends here](cs-trie-words.svg)

```py
class Trie:
    def __init__(self): self.root = {}
    def add(self, word, weight=1):
        node = self.root
        for c in word: node = node.setdefault(c, {})
        node["$"] = weight                                  # marks the end of a word
    def _walk(self, text):
        node = self.root
        for c in text:
            if c not in node: return None
            node = node[c]
        return node
    def has(self, word): n = self._walk(word); return n is not None and "$" in n
    def starts(self, prefix, limit=3):
        node = self._walk(prefix); found = []
        def collect(n, w):
            for c, child in n.items():
                if c == "$": found.append((child, w))
                else: collect(child, w + c)
        if node: collect(node, prefix)
        return [w for _, w in sorted(found, reverse=True)[:limit]]

t = Trie()
for w, n in (("tea", 90), ("ten", 40), ("team", 70), ("to", 99), ("in", 80), ("inn", 5)): t.add(w, n)
print(t.has("tea"), t.has("te"), t.has("teas")); print("te... ->", t.starts("te")); print("x... ->", t.starts("x"))
```

Output:

```text
True False False
te... -> ['tea', 'team', 'ten']
x... -> []
```

`has("te")` is false although the path exists: nobody marked the end of a word there.

### What does it cost?

L is the length of the word, n the number of words.

| | Trie | Hash table | Sorted list |
|---|---|---|---|
| Is the word in there? | O(L) | O(L) | O(L · log n) |
| All that begin with ... | <b>O(L + hits)</b> | O(n · L): look at everything | O(L · log n + hits) |
| In alphabetical order | For free | Sort | For free |
| Memory | <b>A lot</b> | Medium | Little |

Yes, a hash table also takes O(L): it has to read the whole word to calculate the hash.

The memory is the weak point. Each letter becomes a node with its own dictionary. Remedies: join chains with only one branch into one node (<b>radix tree</b>), or store the best suggestions directly in the node, so that you need not collect.

```py
import sys, random
r = random.Random(0); words = {"".join(r.choice("abcdefgh") for _ in range(r.randint(4, 8))) for _ in range(20000)}
root = {}
for w in words:
    n = root
    for c in w: n = n.setdefault(c, {})
    n["$"] = 1
def nodes(n): return 1 + sum(nodes(c) for k, c in n.items() if k != "$")
def size(n): return sys.getsizeof(n) + sum(size(c) for k, c in n.items() if k != "$")
print(f"{len(words):,} words, {sum(map(len, words)):,} letters -> {nodes(root):,} nodes")
print(f"trie: {size(root) / 1e6:.1f} MB, set of words: {(sys.getsizeof(words) + sum(map(sys.getsizeof, words))) / 1e6:.1f} MB")
```

Output:

```text
18,252 words, 112,322 letters -> 40,721 nodes
trie: 7.6 MB, set of words: 1.4 MB
```

### Where you meet it

- <b>Suggestions while typing:</b> [Design Search Autocomplete](/wiki/system-design/design-search-autocomplete)
- <b>Routers:</b> which address range matches the longest? (<b>longest prefix match</b>) [The Network Layer: IP, Subnets and Routing](/wiki/computer-science/the-network-layer-ip-subnets-and-routing)
- <b>Spelling, T9, crossword help</b>
- <b>Blockchains:</b> Ethereum keeps its accounts in a trie with hashes: [Ethereum: Accounts, Transactions and Gas](/wiki/computer-science/ethereum-accounts-transactions-and-gas)
- <b>Interview:</b> finding many words in a grid of letters at the same time

---

## Union-find

Also called <b>disjoint sets</b>. Two operations:

- `find(x)`: who is the spokesperson of x?
- `union(a, b)`: join the two groups.

Every element points to another one ("ask them"). The spokesperson points to themselves.

![Joining, and the shortcut when asking](cs-union-find.svg)

```py
class Groups:
    def __init__(self, n): self.boss, self.size, self.count = list(range(n)), [1] * n, n
    def find(self, x):
        while self.boss[x] != x:
            self.boss[x] = self.boss[self.boss[x]]          # shortcut: skip one on the way
            x = self.boss[x]
        return x
    def union(self, a, b):
        a, b = self.find(a), self.find(b)
        if a == b: return False                             # they already belong together
        if self.size[a] < self.size[b]: a, b = b, a
        self.boss[b] = a; self.size[a] += self.size[b]      # the small group joins the large one
        self.count -= 1; return True

names = ["Asha", "Ben", "Chen", "Dev", "Eva", "Finn"]; g = Groups(6)
for a, b in ((0, 1), (2, 3), (1, 3)): print(names[a], "+", names[b], "->", g.union(a, b), "| groups:", g.count)
print("Asha and Dev together?", g.find(0) == g.find(3), "| Asha and Eva?", g.find(0) == g.find(4))
print("Asha + Dev again:", g.union(0, 3))
```

Output:

```text
Asha + Ben -> True | groups: 5
Chen + Dev -> True | groups: 4
Ben + Dev -> True | groups: 3
Asha and Dev together? True | Asha and Eva? False
Asha + Dev again: False
```

### Two small tricks, a huge effect

1. <b>The small one joins the large one</b> (union by size). So the chains stay short.
2. <b>Shortcuts when asking</b> (path compression). Whoever asks tidies up at the same time.

```py
import random, time
def run(n, by_size, shortcut):
    boss, size, steps = list(range(n)), [1] * n, 0
    def find(x):
        nonlocal steps
        while boss[x] != x:
            if shortcut: boss[x] = boss[boss[x]]
            x = boss[x]; steps += 1
        return x
    for i in range(n - 1):
        a, b = find(0), find(i + 1)                         # the bad case: always onto the first
        if by_size and size[a] > size[b]: a, b = b, a
        boss[a] = b; size[b] += size[a]
    r = random.Random(0)
    for _ in range(n): find(r.randrange(n))
    return steps
n = 3000
for s, c in ((False, False), (True, False), (False, True), (True, True)): print(f"by size: {s!s:<5} shortcut: {c!s:<5} -> {run(n, s, c):>10,} steps")
```

Output:

```text
by size: False shortcut: False ->  9,018,707 steps
by size: True  shortcut: False ->      5,995 steps
by size: False shortcut: True  ->     10,125 steps
by size: True  shortcut: True  ->      5,995 steps
```

Each trick on its own already helps enormously here. With both, there is a proven bound: the cost per operation is O(α(n)). α is the inverse Ackermann function. It grows so slowly that for every number that occurs in our universe it is at most 4. So: practically constant.

### What it is good for

- <b>Do these belong together?</b> Networks, circles of friends, connected land in a picture
- <b>Do I get a circle?</b> If `union` returns `False`, there was already a path. The core of Kruskal's algorithm: [Shortest Paths and Spanning Trees](/wiki/computer-science/shortest-paths-and-spanning-trees)
- <b>Finding duplicates:</b> same e-mail or same phone number = same person

```py
records = [("Asha", "a@x.com", "111"), ("A. Rao", "rao@y.com", "111"), ("Ben", "b@x.com", "222"), ("Asha R.", "rao@y.com", "333"), ("B.", "b@x.com", "444")]
boss = list(range(len(records)))
def find(x):
    while boss[x] != x: boss[x] = boss[boss[x]]; x = boss[x]
    return x
seen = {}
for i, (_, mail, phone) in enumerate(records):
    for key in (mail, phone):
        if key in seen: boss[find(i)] = find(seen[key])
        seen[key] = i
people = {}
for i, r in enumerate(records): people.setdefault(find(i), []).append(r[0])
print(list(people.values()))
```

Output:

```text
[['Asha', 'A. Rao', 'Asha R.'], ['Ben', 'B.']]
```

The first and the fourth record have <b>nothing</b> in common. They only belong together through the second. A simple comparison of pairs would have missed that.

If the connections never change, a breadth-first search is just as good: [Graphs: BFS and DFS](/wiki/computer-science/graphs-bfs-and-dfs). Union-find wins when connections arrive <b>one by one</b> and you ask in between.

---

## Common mistakes

- <b>Trie: forgetting the end mark.</b> Then "te" is suddenly a word.
- <b>Trie for exact searching only.</b> A hash table is smaller and faster.
- <b>Union-find: joining a and b instead of their spokespersons.</b> `boss[a] = b` tears the group apart.
- <b>Wanting to separate groups.</b> Not possible. Trick: go through the changes backwards.

---

## Deep dive (interview Q&A)

<toggle>
What is a trie?

A tree in which every edge is a character and every path from the root is a prefix. Words with the same beginning share nodes.
</toggle>

<toggle>
When is a trie better than a hash table?

For everything to do with prefixes: suggestions, longest match, alphabetical order.
</toggle>

<toggle>
What does union-find do?

It manages groups that do not overlap, with two operations: finding the representative and joining two groups.
</toggle>

<toggle>
What are path compression and union by size?

Compression makes nodes point closer to the root when searching. By size hangs the smaller tree under the larger one. Together they give almost constant time.
</toggle>

<toggle>
How do you detect a cycle in an undirected graph?

Join the two ends of each edge. If both already have the same representative, the edge closes a cycle.
</toggle>

---

## Interview cheatsheet

- Trie: O(length), prefix + hits.
- End mark!
- find = go to the top, shorten on the way.
- union returns False = circle.
- α(n) ≤ 4.

## Where this leads

- [Shortest Paths and Spanning Trees](/wiki/computer-science/shortest-paths-and-spanning-trees): union-find in Kruskal's algorithm
- [Design Search Autocomplete](/wiki/system-design/design-search-autocomplete): a trie for millions of users
- [Inverted Index Fundamentals](/wiki/system-design/inverted-index-fundamentals): finding words in the middle of texts

Sources: own programs, run in Python 3.13. The bound α(n) is standard textbook knowledge and was not derived here.
