---
title: "LRU Lists and Time to Live"
slug: "lru-lists-and-time-to-live"
section: "Programming & Algorithms"
group: "Data Structures"
order: 2012
icon: "⏳"
cover: "https://images.unsplash.com/photo-1585838017777-5003198884b5"
coverPosition: "50%"
---

<callout icon="⏳" color="yellow_bg">
<b>A cache is small, so it must forget. LRU forgets what has not been used for longest. TTL forgets what has become too old.</b>

- LRU answers "what do I throw out when there is no room?"
- TTL answers "until when may I trust this?"
- They solve different problems, and most real caches use both
</callout>


<table-of-contents />

---

## In plain words

Your fridge is full and you come home with shopping.

First you throw out what nobody has touched for weeks: the jar at the very back. Every time somebody uses something, it goes back in the front. So the thing at the back is always the least recently used one. That is <b>LRU</b>.

Then you look at the dates. The milk may stand at the front because you use it daily, but if it expired yesterday it goes. That is <b>TTL</b>, time to live.

Where the comparison stops: you notice sour milk by smell. A program sees nothing. If you forget the date, it will happily serve old data for ever.

---

## LRU: two structures helping each other

We need three things to be quick at the same time:

1. Find an item by key.
2. Move an item to the front when it is used.
3. Remove the item at the back.

A hash table does the first and cannot do the others, because it has no order. A linked list does the last two, but finding an item takes a walk through all of it. Put them together: the table points straight at the node in the list.

![The table finds the node, the list keeps the order](cs-lru-structure.svg)

The list must be <b>doubly linked</b>. To take a node out of the middle in one step you need its neighbour on both sides: [Linked Lists](/wiki/computer-science/linked-lists).

### Worked example: build it

```py
class Node:
    __slots__ = ("key", "val", "prev", "next")
    def __init__(self, key=None, val=None): self.key, self.val = key, val

class LRU:
    def __init__(self, room):
        self.room, self.at = room, {}
        self.head, self.tail = Node(), Node()            # two dummies, so there are no special cases
        self.head.next, self.tail.prev = self.tail, self.head
    def _out(self, n): n.prev.next, n.next.prev = n.next, n.prev
    def _front(self, n):
        n.prev, n.next = self.head, self.head.next
        self.head.next.prev = n; self.head.next = n
    def get(self, key):
        if key not in self.at: return None
        n = self.at[key]; self._out(n); self._front(n); return n.val
    def put(self, key, val):
        if key in self.at: self._out(self.at[key])
        elif len(self.at) == self.room:
            old = self.tail.prev; self._out(old); del self.at[old.key]; print("   threw out", old.key)
        self.at[key] = n = Node(key, val); self._front(n)
    def order(self):
        n, out = self.head.next, []
        while n is not self.tail: out.append(n.key); n = n.next
        return out

c = LRU(3)
for k in ("milk", "eggs", "jam"): c.put(k, k.upper())
print(c.order())
c.get("milk"); print("used milk:", c.order())
c.put("rice", "RICE"); print(c.order())
```

Output:

```text
['jam', 'eggs', 'milk']
used milk: ['milk', 'jam', 'eggs']
   threw out eggs
['rice', 'milk', 'jam']
```

Every operation touches a fixed number of arrows: O(1), whether the cache holds ten items or ten million.

### In daily work you do not build it

```py
from functools import lru_cache
calls = 0
@lru_cache(maxsize=2)
def price(item):
    global calls; calls += 1; return len(item) * 10
for i in ("tea", "milk", "tea", "bread", "milk"): price(i)
print("asked 5 times, worked", calls, "times |", price.cache_info())
```

Output:

```text
asked 5 times, worked 4 times | CacheInfo(hits=1, misses=4, maxsize=2, currsize=2)
```

Follow it: tea and milk are calculated, tea is a hit, bread pushes out milk (tea was used more recently), so milk has to be calculated again.

---

## Where LRU is a poor judge

One big scan can ruin it. Somebody exports the whole catalogue, a million items are each used once, and they push out everything that was really popular.

```py
from collections import OrderedDict
class Counted:
    def __init__(s, room): s.room, s.d, s.hits, s.n = room, OrderedDict(), 0, 0
    def use(s, k):
        s.n += 1
        if k in s.d: s.hits += 1; s.d.move_to_end(k)
        else:
            if len(s.d) == s.room: s.d.popitem(last=False)
            s.d[k] = 1
import random; random.seed(1)
def day(with_scan):
    c = Counted(100); normal_hits = normal = 0
    for step in range(20_000):
        before = c.hits; c.use(random.randrange(100)); normal += 1; normal_hits += c.hits - before
        if with_scan and step % 200 == 0:
            for x in range(100): c.use(f"export{step}-{x}")
    return normal_hits / normal
print(f"hit rate for normal users: {day(False):.0%} without, {day(True):.0%} with regular exports")
```

Output:

```text
hit rate for normal users: 100% without, 57% with regular exports
```

| Policy | Throws out | Good when | Weak when |
| --- | --- | --- | --- |
| LRU | Not used for longest | People return to recent things | Large scans |
| LFU (least frequently used) | Used least often | A few items stay popular for long | Old favourites never leave, new ones struggle |
| FIFO | Oldest arrival | You want something very simple | Popular old items are lost |
| Random | Anything | Surprisingly fine, costs nothing | When you need predictability |

Exact LRU costs memory for every item. Redis, for example, looks at a small random sample and drops the oldest of those. That is close enough.

---

## TTL: an expiry date on every item

Store the moment of expiry with the value. When someone asks, check the clock. Use the monotonic clock, not the wall clock, for the reason in [Clocks and Time in Computers](/wiki/computer-science/clocks-and-time-in-computers).

```py
import time
class TTLCache:
    def __init__(self, seconds): self.ttl, self.d = seconds, {}
    def put(self, k, v): self.d[k] = (v, time.monotonic() + self.ttl)
    def get(self, k):
        if k not in self.d: return None
        v, until = self.d[k]
        if time.monotonic() >= until: del self.d[k]; return None       # too old, forget it
        return v
c = TTLCache(0.05); c.put("rate", 83.2)
print(c.get("rate")); time.sleep(0.06); print(c.get("rate"))
```

Output:

```text
83.2
None
```

This is <b>lazy</b> expiry: an old item is removed only when somebody asks for it. Items nobody asks for stay and waste memory. So a clean-up runs now and then:

- check a few random items regularly, or
- keep the expiry times in a heap, where the next one to expire is always on top: [Heaps and Priority Queues](/wiki/computer-science/heaps-and-priority-queues).

### How long should a TTL be?

Ask: "how wrong may this be, and for how long?" A country list can live for a day, a price for a minute, a bank balance not at all. A longer TTL means fewer trips to the source and older data. There is no correct value, only a decision.

### Add a little randomness

If ten thousand items are stored at the same moment with the same TTL, they all expire together, and everyone runs to the database at once. Spread them out: `ttl = 300 + random between 0 and 60`.

---

## You will see TTL in many places

| Where | It means |
| --- | --- |
| DNS records | How long others may remember this address: [DNS: The Internet's Phone Book](/wiki/computer-science/dns-the-internets-phone-book) |
| HTTP `Cache-Control: max-age` | How long a browser may reuse a file: [HTTP](/wiki/computer-science/http) |
| Sessions and tokens | When you have to log in again: [Cookies and Sessions](/wiki/computer-science/cookies-and-sessions) |
| IP packets | Not time but steps: each router subtracts one, and at zero the packet dies: [The Network Layer: IP, Subnets and Routing](/wiki/computer-science/the-network-layer-ip-subnets-and-routing) |

---

## Common mistakes

- <b>A cache without a size limit.</b> That is a memory leak with a nicer name.
- <b>Forgetting that `get` changes the order.</b> In LRU, reading is also using. With several threads even a read needs a lock.
- <b>Caching errors.</b> If the source fails once, you may serve the failure for the whole TTL.
- <b>Expecting expiry to free memory at once.</b> With lazy expiry it does not.

---

## Deep dive (interview Q&A)

<toggle>
How do you build an LRU cache with O(1) operations?

A hash table from key to node, and a doubly linked list in order of use. Reading moves the node to the front. When full, drop the node at the back and delete its key from the table.
</toggle>

<toggle>
Why does each node store its key as well as its value?

When you drop the last node you must also remove it from the table, and for that you need the key.
</toggle>

<toggle>
What is the difference between eviction and expiry?

Eviction happens because there is no room. Expiry happens because the data is too old. An item can be evicted while still fresh and can expire while there is plenty of room.
</toggle>

<toggle>
How do you make it safe for several threads?

Put one lock around get and put, or split the cache into parts by hash, each with its own lock.
</toggle>

---

## Interview cheatsheet

- LRU = hash table + doubly linked list, everything O(1).
- TTL = value plus expiry time, checked on reading.
- LRU for space, TTL for freshness. Use both.
- Spread expiry times to avoid a stampede.
- Scans hurt LRU.

## Where this leads

- [Invalidation , Freshness, Eviction & Sizing](/wiki/system-design/invalidation-freshness-eviction-sizing): choosing these settings for a whole system
- [LLD: LRU Cache](/wiki/system-design/lld-lru-cache): the interview version with classes and locking
- [Cold Starts & Failure Modes](/wiki/system-design/cold-starts-failure-modes): what happens when many items expire together

Sources: [Python functools](https://docs.python.org/3/library/functools.html), [collections](https://docs.python.org/3/library/collections.html). All programs were run in Python 3.
