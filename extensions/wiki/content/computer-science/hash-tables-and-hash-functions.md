---
title: "Hash Tables and Hash Functions"
slug: "hash-tables-and-hash-functions"
section: "Programming & Algorithms"
group: "Data Structures"
order: 2011
icon: "🗄️"
cover: "https://images.unsplash.com/photo-1623969451926-10c5e52b707a"
coverPosition: "50%"
---

<callout icon="🗄️" color="purple_bg">
<b>A hash table finds a value by its key almost instantly, because a small formula tells it which drawer to open.</b>

- A <b>hash function</b> turns any key into a number. The number picks a slot
- Two keys can pick the same slot. That is a <b>collision</b>, it is normal, and there is a plan for it
- You pay with extra memory and you give up order: no "next key", no ranges
</callout>


<table-of-contents />

---

## In plain words

A cloakroom has 100 numbered hooks. A bad attendant hangs coats anywhere and later searches them all. A clever one uses a rule: take the last two digits of your phone number and use that hook. When you come back, he does the same sum and walks straight to it.

Sometimes two guests share the same last two digits. Then both coats hang on one hook and he checks the names on the tags. As long as there are plenty of hooks, that is rare and quick.

When the cloakroom gets full, he moves everything to a room with 200 hooks and uses three digits.

Where the comparison stops: phone numbers are spread quite evenly by luck. A program has to choose its rule carefully, because real keys are often similar.

---

## How it works

![From key to slot](cs-hash-table.svg)

1. Hash the key: `"asha"` becomes a large number.
2. Take the remainder after dividing by the number of slots.
3. Go to that slot, compare the key stored there, return the value.

The comparison in step 3 is needed because a different key may have landed there.

### Worked example: build one

```py
class HashTable:
    def __init__(self, slots=8): self.slots, self.count = [[] for _ in range(slots)], 0
    def _slot(self, key):
        h = 0
        for ch in key: h = h * 31 + ord(ch)            # mix in every letter
        return self.slots[h % len(self.slots)]
    def put(self, key, value):
        s = self._slot(key)
        for pair in s:
            if pair[0] == key: pair[1] = value; return
        s.append([key, value]); self.count += 1
        if self.count > 0.75 * len(self.slots): self._grow()
    def get(self, key):
        for k, v in self._slot(key):
            if k == key: return v
        raise KeyError(key)
    def _grow(self):
        old = self.slots; self.slots, self.count = [[] for _ in range(2 * len(old))], 0
        for s in old:
            for k, v in s: self.put(k, v)

t = HashTable()
for i in range(1000): t.put(f"user{i}", i)
print(t.get("user777"), "| slots", len(t.slots), "| longest chain", max(map(len, t.slots)))
```

Output:

```text
777 | slots 2048 | longest chain 3
```

A thousand keys, and no lookup has to compare more than a handful.

---

## What makes a good hash function

- <b>Same key, same number.</b> Always.
- <b>Spread.</b> Similar keys should land far apart.
- <b>Quick.</b> It runs on every access.

```py
from collections import Counter
keys = [f"user{i:04d}" for i in range(10_000)]
def by_length(k): return len(k)
def by_sum(k): return sum(map(ord, k))
def mixed(k):
    h = 0
    for ch in k: h = (h * 31 + ord(ch)) & 0xFFFFFFFF
    return h
for f in (by_length, by_sum, mixed):
    c = Counter(f(k) % 1024 for k in keys)
    print(f"{f.__name__:<10} slots used {len(c):>4} of 1024, fullest slot {max(c.values()):>5}")
```

Output:

```text
by_length  slots used    1 of 1024, fullest slot 10000
by_sum     slots used   37 of 1024, fullest slot   670
mixed      slots used  822 of 1024, fullest slot    34
```

"Length" and "sum of letters" look like functions and are useless here. Everything piles up.

<callout icon="🧭" color="blue_bg">
<b>Three different jobs, one word.</b> A hash for a <b>table</b> must be quick. A hash for <b>security</b> must be impossible to reverse or forge: [Cryptographic Hashing and Storing Passwords](/wiki/computer-science/cryptographic-hashing-and-storing-passwords). A hash for <b>checking files</b> only needs to notice accidental damage. Do not swap them.
</callout>


---

## Collisions

With 23 people in a room there is already a better than even chance that two share a birthday, though there are 365 days. Collisions arrive much sooner than you expect.

```py
p = 1.0
for people in range(1, 24): p *= (366 - people) / 365
print(f"23 people: {1 - p:.0%} chance that two share a birthday")
```

Output:

```text
23 people: 51% chance that two share a birthday
```

Two ways to deal with them:

| | Chaining | Open addressing |
| --- | --- | --- |
| Idea | Every slot holds a small list | If the slot is taken, try the next one by a fixed rule |
| Example of the rule | | Slot 5 taken, try 6, then 7 (linear probing) |
| Good | Simple, forgiving when full | No pointers, neighbours are in the cache |
| Bad | Extra memory, jumps around | Gets slow when nearly full, removing needs a marker |
| Used by | Java's `HashMap` | Python's `dict` |

### Load factor and growing

The <b>load factor</b> is items ÷ slots. When it passes a limit (often around 0.7), the table roughly doubles and every key is placed again. That one insertion is slow, but it happens so rarely that insertions are O(1) on average: [Big O: How Code Slows Down](/wiki/computer-science/big-o-how-code-slows-down).

---

## Costs

| Operation | Average | Worst |
| --- | --- | --- |
| Find, add, remove | O(1) | O(n), when everything lands in one slot |
| Find the smallest key, or keys in a range | O(n) | O(n) |

The worst case can be provoked. Attackers once sent web forms with thousands of field names chosen to collide, and servers froze. Python and others now mix a secret random number into the hash of text, so nobody can predict the slots. A side effect: `hash("asha")` differs between two runs of your program, so never store it.

---

## What can be a key?

Anything that does not change. If you could change a key after storing it, its hash would change too and the table would look in the wrong slot.

```py
d = {("Pune", "2026-01-05"): 31}                  # a tuple is fine
print(d["Pune", "2026-01-05"])
try: d[["Pune"]] = 1
except TypeError as e: print(e)
```

Output:

```text
31
unhashable type: 'list'
```

If you write your own class: equal objects must have equal hashes.

---

## Patterns you will use again and again

```py
from collections import Counter, defaultdict
words = "to be or not to be".split()
print(Counter(words).most_common(2))                 # count

groups = defaultdict(list)                           # group
for w in ("listen", "silent", "enlist", "google"): groups["".join(sorted(w))].append(w)
print(list(groups.values()))

def two_sum(nums, target):                           # remember what you have seen
    seen = {}
    for i, n in enumerate(nums):
        if target - n in seen: return seen[target - n], i
        seen[n] = i
print(two_sum([8, 3, 11, 4], 7))
```

Output:

```text
[('to', 2), ('be', 2)]
[['listen', 'silent', 'enlist'], ['google']]
(1, 3)
```

A <b>set</b> is a hash table without values: "have I seen this before?"

---

## Hashing to share out work

The same trick spreads data over <b>machines</b>: `hash(user id) % number of servers`. It works until the number of servers changes. Then almost every key moves:

```py
keys = range(100_000)
moved = sum(k * 2654435761 % 2**32 % 4 != k * 2654435761 % 2**32 % 5 for k in keys)
print(f"going from 4 to 5 servers moves {moved / 1000:.0f}% of the keys")
```

Output:

```text
going from 4 to 5 servers moves 80% of the keys
```

There is a clever fix, and it belongs to system design: [Consistent Hashing](/wiki/system-design/consistent-hashing).

---

## Common mistakes

- Expecting order. Python keeps insertion order, many languages do not, and none gives you sorted order.
- Using something that can change as a key.
- Using a hash table when you need ranges or "the next one". Take a sorted structure: [Trees, Search Trees and B-Trees](/wiki/computer-science/trees-search-trees-and-b-trees).
- Forgetting memory. A table with millions of small entries can take many times the size of the data.

---

## Deep dive (interview Q&A)

<toggle>
How does a hash table work?

Hash the key, take the remainder by the number of slots, look in that slot, compare the keys. Collisions go into a list or the next free slot. When it fills up, it grows.
</toggle>

<toggle>
Why O(1) on average but O(n) at worst?

With a good spread each slot holds about one item. If all keys fall into one slot, it is a plain list.
</toggle>

<toggle>
Hash table or balanced tree?

Hash table for exact lookups. Tree when you need order, ranges, or the smallest and largest.
</toggle>

<toggle>
Why must equal objects have equal hashes?

Otherwise the table looks in the wrong slot and says the key is missing, even though it is there.
</toggle>

<toggle>
How would you find duplicates in a huge list?

Put each item in a set and check first. If it does not fit in memory, split the list by hash into parts and check them one by one. Equal items always land in the same part.
</toggle>

---

## Interview cheatsheet

- Key → hash → slot → compare → value.
- O(1) average, O(n) worst, no order, no ranges.
- Collision plans: chaining or open addressing.
- Load factor about 0.7, then double.
- "Have I seen it?" set. "How many?" counter. "Which belong together?" dictionary of lists.

## Where this leads

- [Cache Key Design](/wiki/system-design/cache-key-design) and [Redis](/wiki/system-design/redis): a hash table served over the network
- [Consistent Hashing](/wiki/system-design/consistent-hashing): adding a server without moving everything
- [Bloom Filters](/wiki/system-design/bloom-filters): hashing without storing the keys at all

Sources: [Python design FAQ](https://docs.python.org/3/faq/design.html). All programs were run in Python 3.
