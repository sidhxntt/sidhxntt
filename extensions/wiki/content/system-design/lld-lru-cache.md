---
title: "LLD: LRU Cache"
slug: "lld-lru-cache"
section: "Domain Knowledge"
group: "Low-Level Design"
order: 3038
icon: "🗃️"
cover: "https://images.unsplash.com/photo-1613750651512-d65ce96dff55"
coverPosition: "50%"
---

<callout icon="📚" color="blue_bg">
**A desk with room for ten books. What you use goes to the front, what nobody has touched for longest goes back to the shelf.**

- A table for finding, a chain for the order
- Even reading changes something, so it needs the lock too
- LRU is not always the best rule, and here is the measurement
</callout>

<table-of-contents />

---

## In plain words

Your desk has room for ten books. Every time you use one, you put it **at the very front**. If you need an eleventh, the one that is **at the very back** has to go back to the shelf, the one nobody has touched for the longest time.

That is a cache with the rule **LRU**: *least recently used*, throw out what has not been used for longest.

The task: `get` (fetch) and `put` (put in), and both **in a single step**, no matter whether ten or ten million things are in there. How the list and the table work as data structures is explained on [LRU Lists and Time to Live](/wiki/computer-science/lru-lists-and-time-to-live). Here we build the **class** around it: with several threads, with expiry, with exchangeable rules, and we measure whether LRU is a good choice at all.

---

## What we are building

<columns>
<column>
### It must

1. `get(key)`: return the value and mark it as "just used"
2. `put(key, value)`: put in or renew
3. When full: throw out the one not used for longest
</column>
<column>
### And it should be

- **One step** each, regardless of size
- **Safe** with several threads
- **Fixed size**
</column>
</columns>

---

## Why two structures?

One alone is not enough:

| | Find | Move to the front | Throw out the last |
| --- | --- | --- | --- |
| Only a table (dict) | One step | No order there | Search everything |
| Only a list | Search everything | Search everything | One step |
| **Both together** | One step | One step | One step |

![The table knows where the book is, the chain knows the order](sd-lru-two.svg)

The table points directly to the link in the chain. And the chain is linked **in both directions**. Why? To take a link out of the middle, you have to connect its two neighbours. For that it must know both.

**The detail almost everybody forgets:** the link also stores its own **key**. If you throw out the last one, you have to delete it from the table as well. Without the key you do not know which entry that is.

---

## The code

```python
import threading


class _Link:
    __slots__ = ("key", "value", "before", "after")

    def __init__(self, key=None, value=None):
        self.key, self.value, self.before, self.after = key, value, None, None


class LRUCache:
    def __init__(self, size):
        if size <= 0:
            raise ValueError("at least room for one")
        self._size, self._table, self._lock = size, {}, threading.Lock()
        self._front, self._back = _Link(), _Link()            # two empty bookends
        self._front.after, self._back.before = self._back, self._front

    def _take_out(self, link):
        link.before.after, link.after.before = link.after, link.before

    def _to_front(self, link):
        link.before, link.after = self._front, self._front.after
        self._front.after.before = link
        self._front.after = link

    def get(self, key, default=None):
        with self._lock:
            link = self._table.get(key)
            if link is None:
                return default
            self._take_out(link)
            self._to_front(link)
            return link.value

    def put(self, key, value):
        with self._lock:
            link = self._table.get(key)
            if link:
                link.value = value
                self._take_out(link)
            else:
                if len(self._table) == self._size:
                    last = self._back.before
                    self._take_out(last)
                    del self._table[last.key]                 # that is why the link knows its key
                link = self._table[key] = _Link(key, value)
            self._to_front(link)

    def order(self):
        link, out = self._front.after, []
        while link is not self._back:
            out.append(link.key)
            link = link.after
        return out


c = LRUCache(2)
c.put("a", 1); c.put("b", 2)
print("after a, b:      ", c.order())
print("get a:           ", c.get("a"), c.order())
c.put("c", 3)
print("after c:         ", c.order(), "| b is", c.get("b"))
```

```txt
after a, b:       ['b', 'a']
get a:            1 ['a', 'b']
after c:          ['c', 'a'] | b is None
```

**The two empty bookends** at the front and back look superfluous, but they save all special cases. Every real link always has a neighbour on the left and right. No "what if it is the first?", no "what if the list is empty?". That is exactly where the mistakes usually happen.

<callout icon="🐍" color="gray_bg">
<b>In everyday Python you don't write this yourself.</b> <code>OrderedDict</code> with <code>move_to_end</code> does it in five lines, and <code>functools.lru_cache</code> is ready-made. Mention both, and then offer to build it by hand.
</callout>

---

## Several threads

**Why does even reading need the lock?** Because reading **changes** something here: the link moves to the front. If two do that at the same time, the chain breaks. A read-write lock therefore brings nothing.

If the one lock becomes the bottleneck: make **16 small caches** out of one, each with its own lock. Which one is responsible is decided by the hash of the key.

![One lock for all, or sixteen small ones](sd-lru-shards.svg)

The price: "used longest ago" then only applies within each small cache. In practice nobody notices.

---

## Exchange the rule

LRU is not always the best. So put the rule behind an interface. The cache stores, the **rule** remembers the order. Then you can compare:

```python
import random
from collections import Counter, OrderedDict


class LRU:
    def __init__(self):
        self.o = OrderedDict()

    def used(self, k):
        self.o[k] = None
        self.o.move_to_end(k)

    def throw_out(self):
        return self.o.popitem(last=False)[0]


class LFU:                                           # throw out what was used least often
    def __init__(self):
        self.n = Counter()

    def used(self, k):
        self.n[k] += 1

    def throw_out(self):
        k = min(self.n, key=self.n.get)
        del self.n[k]
        return k


class Cache:
    def __init__(self, size, rule):
        self.size, self.rule, self.data = size, rule, set()

    def hit(self, k):
        found = k in self.data
        if not found:
            if len(self.data) == self.size:
                self.data.remove(self.rule.throw_out())
            self.data.add(k)
        self.rule.used(k)
        return found


rnd = random.Random(3)
weights = [1 / (i + 1) for i in range(2_000)]
normal = rnd.choices(range(2_000), weights, k=30_000)
scan = normal[:15_000] + [f"scan{i}" for i in range(3_000)] + normal[15_000:16_000]
moving = [x + 500 * (i // 7_500) for i, x in enumerate(normal)]

for name, wishes in (("a few favourites", normal), ("just after a complete run-through", scan), ("favourites change", moving)):
    result = []
    for rule in (LRU, LFU):
        cache = Cache(200, rule())
        hits = [cache.hit(k) for k in wishes]
        part = hits[-1_000:] if name.startswith("just") else hits
        result.append(f"{rule.__name__} {sum(part) / len(part):.0%}")
    print(f"{name:<34}", " | ".join(result))
```

```txt
a few favourites                   LRU 61% | LFU 68%
just after a complete run-through  LRU 57% | LFU 70%
favourites change                  LRU 61% | LFU 35%
```

- **A few favourites:** counting (LFU) is slightly better, because it does not forget what is popular
- **Somebody reads everything once** (a backup, a report): this washes all good things out of an LRU cache. Just afterwards it hits less
- **Tastes change:** here LFU hangs on to old favourites that nobody wants any more

That is why modern caches combine both. *W-TinyLFU*, for instance in the Java library Caffeine: a small, fast LRU part at the entrance, and whoever wants to go further in has to prove that he is requested more often than the one he would displace.

---

## Deep dive (interview Q&A)

<toggle>
How do you add an expiry time?

Write "valid until" into the link. When fetching: expired is the same as not there, and throw it out right away. In addition somebody tidies up now and then, because nobody asks for some entries ever again, and they would stay forever.
</toggle>

<toggle>
How do the great ones do it?

**Redis** has no perfect chain, because two pointers per entry would be too expensive with millions. It draws a few at random (5 by default) and throws out the oldest **among these**. Almost as good, much cheaper.

**Databases** use a list with a young and an old half. New things first go into the old one. Only what is requested again may go into the young one. So a large run-through does no harm.
</toggle>

<toggle>
The entries are of different sizes: 1 KB and 50 MB.

Then don't count pieces, but bytes, and throw out until there is room. And decide whether something huge is let in at all: one large one displaces 50,000 small ones.
</toggle>

<toggle>
100 threads want the same thing at the same time, which is not in the cache.

All 100 go to the database. Better: the first one fetches, the others wait for his result. So per key a note "is already being fetched". More on [Cold Starts & Failure Modes](/wiki/system-design/cold-starts-failure-modes).
</toggle>

<toggle>
From here to a real system?

This class is **one machine**. If you distribute the keys over many machines ([Consistent Hashing](/wiki/system-design/consistent-hashing)) and put a copy next to each, you are at [Design a Distributed Cache](/wiki/system-design/design-a-distributed-cache).
</toggle>

---

## Interview cheatsheet

- Table for finding, double chain for the order
- Two empty bookends: no special cases
- The link knows its key
- Reading changes the order, so lock as well
- Bottleneck: 16 small ones instead of one large
- Follow-up questions are almost always: threads, expiry, LFU
