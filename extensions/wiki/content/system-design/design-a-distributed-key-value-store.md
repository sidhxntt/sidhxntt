---
title: "Design a Distributed Key-Value Store"
slug: "design-a-distributed-key-value-store"
section: "Real Use Cases"
group: ""
order: 4028
icon: "🗝️"
cover: "https://images.unsplash.com/photo-1613750651512-d65ce96dff55"
coverPosition: "50%"
---

<callout icon="🗄️" color="blue_bg">
**A wall of lockers that is spread over forty rooms, and every day one of the rooms is closed.**

- A circle says which machine a key belongs to
- Three copies, and you choose how many have to confirm
- Failure is everyday life, so repairs run in the background
</callout>

<table-of-contents />

---

## In plain words

At the station there is a wall of lockers. Every locker has a number. Put something in, take something out. More it cannot do. You cannot ask: "Which lockers contain umbrellas?" But what it does, it does immediately.

A **key-value store** is this wall for data: `put("basket:asha", ...)`, `get("basket:asha")`. Many famous systems are built like this inside, for example Amazon's DynamoDB and Cassandra.

As long as the wall fits in one room, it is simple. The task begins when there are so many lockers that you need **forty rooms**, and every day some room is locked because the light is broken. So:

- How do I know **which room** a number is in?
- How do I make sure that nothing is lost when a room burns down?
- And what if there are different things in the copies?

---

## What we are building

<columns>
<column>
### It must

1. `put(key, value)`
2. `get(key)`
3. `delete(key)`
4. Expiry, if desired
</column>
<column>
### And it should be

- **Always accept writes,** even if machines are down
- Under 10 ms
- Grow **while running**
- Choose for each request: exact or quick
- **No machine** on which everything depends
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> SQL, joins, several keys as one step, "all keys from A to F".
</callout>

---

## Rough numbers

- 10 billion keys of 1 KB = 10 TB, with three copies 30 TB
- At 1.5 TB per machine: 20 machines
- 500,000 requests a second x 3 copies / 20 = 75,000 per machine. Too much for comfort

So 40 to 60 machines. The **load** decides here, not the storage space. With that many machines, always one or another is broken. That is not an exception, but everyday life.

---

## Question 1: which machine?

Not `hash(key) % 40`, because with the 41st machine almost everything would have to move. Instead **a circle**: machines and keys get a place on it, and a key belongs to the next machine clockwise. If a machine is added, it only takes over a small piece. In detail on [Consistent Hashing](/wiki/system-design/consistent-hashing).

Every machine gets many small places in the circle instead of one large one. Then a dead machine's work is spread over **all** and not only on its neighbour.

## Question 2: how does nothing get lost?

Every key goes to the **next three** machines on the circle, and care is taken that they stand in different buildings.

![Three copies. If two write and two are asked, there is always one that knows it](sd-kv-quorum.svg)

There is no boss. **Any** machine can take a request and forward it.

## Question 3: how many do I wait for?

- **N** = how many copies (3)
- **W** = how many have to confirm when writing
- **R** = how many I ask when reading

If **W + R > N**, the two groups overlap in at least one machine. And it knows the newest.

| N = 3 | Effect |
| --- | --- |
| W = 2, R = 2 | The usual. One may fail, and you still read the newest |
| W = 1, R = 1 | Extremely quick, sometimes old |
| W = 3, R = 1 | Reading quick, but if one is down, nobody can write |

You choose this **for each request**: the shopping basket exactly, the number of views quickly.

---

## Let's build it

```python
import bisect
import hashlib


def place(text):
    return int.from_bytes(hashlib.blake2b(text.encode(), digest_size=8).digest(), "big")


class Store:
    def __init__(self, names, n=3, spots=64):
        self.n, self.data, self.alive = n, {m: {} for m in names}, set(names)
        self.hints, self.clock = {m: [] for m in names}, 0
        self.ring = sorted((place(f"{m}#{i}"), m) for m in names for i in range(spots))

    def owners(self, key):
        i, out = bisect.bisect(self.ring, (place(key), "")), []
        while len(out) < self.n:
            m = self.ring[i % len(self.ring)][1]
            if m not in out:
                out.append(m)
            i += 1
        return out

    def put(self, key, value, w=2):
        self.clock += 1
        item, ok = (self.clock, value), 0
        for m in self.owners(key):
            if m in self.alive:
                self.data[m][key] = item
                ok += 1
            else:                                              # a neighbour keeps a note for him
                helper = next(x for x in self.data if x in self.alive and x not in self.owners(key))
                self.hints[helper].append((m, key, item))
        if ok < w:
            raise RuntimeError(f"only {ok} of {w} confirmed")

    def get(self, key, r=2):
        answers = [(self.data[m].get(key, (0, None)), m) for m in self.owners(key) if m in self.alive][:r]
        if len(answers) < r:
            raise RuntimeError("too few are answering")
        newest = max(a for a, _ in answers)
        for a, m in answers:                                   # tidy up in passing
            if a < newest:
                self.data[m][key] = newest
        return newest[1]

    def back(self, m):
        self.alive.add(m)
        for h in self.hints:
            for target, key, item in [x for x in self.hints[h] if x[0] == m]:
                self.data[m][key] = max(item, self.data[m].get(key, (0, None)))
            self.hints[h] = [x for x in self.hints[h] if x[0] != m]


s = Store([f"m{i}" for i in range(6)])
s.put("basket:asha", "tea")
first = s.owners("basket:asha")[0]
s.alive.discard(first)                                         # one of the three fails
s.put("basket:asha", "tea, cup")
print("with one machine down:", s.get("basket:asha"))
s.back(first)
print("after its return, on the machine itself:", s.data[first]["basket:asha"][1])

many = Store([f"m{i}" for i in range(6)])
for i in range(30_000):
    many.put(f"k{i}", i)
print("keys per machine:", sorted(len(d) for d in many.data.values()))
```

```txt
with one machine down: tea, cup
after its return, on the machine itself: tea, cup
keys per machine: [13916, 14224, 14680, 15488, 15647, 16045]
```

---

## When a machine is away

![Short absence: notes. Long absence: compare](sd-kv-repair.svg)

**For five minutes:** a neighbour accepts the parcel and sticks a note on it: "for m3". When m3 is back, it gets everything delivered. (*Hinted handoff*)

**For a day:** too many notes. So the copies compare themselves. But how do you compare a billion keys without sending them all? With a **tree of fingerprints** (*Merkle tree*): each has one number for everything. The same? Done. Different? Then compare the numbers of the two halves, and only look further in the one that differs. After twenty questions you have found the few keys that are different.

**Always:** when reading, whoever is behind gets corrected (as in the code above).

**Who is alive at all?** Every second each machine gossips with a few others: "I last heard of m3 four seconds ago." So news spreads to everybody quickly, without a central office. That is really called *gossip*.

---

## Two write at the same time

Asha puts tea in the basket on her phone, at the same moment a cup on the laptop. Both reach different machines. What is right?

- **The last one wins:** simple. But one of the two has disappeared, silently. And whose clock is right?
- **Keep both** and give both to the program: "Decide." For a basket: put them together. For this, the versions carry a small counter per machine, from which you can see that neither came **after** the other (*vector clock*)
- **Data types that can be merged by themselves:** counters, sets (*CRDT*)

More on [Consistency Models](/wiki/system-design/consistency-models).

<callout icon="⚠️" color="yellow_bg">
<b>W + R > N is not "always exact".</b> If two write at the same time, or a write only reached one machine and then broke off, old or contradictory things can still be read. If you need it strictly (account balance, lock), you need a real vote with a leader: [Consensus](/wiki/system-design/consensus).
</callout>

---

## Inside a single machine

Writing should be quick. But writing here and there on the disk is slow. Trick: first write everything **one after the other** into a diary and keep it sorted in memory. If the memory is full, write it out as one sorted file. In the background, small files are merged into large ones.

When reading: first look in memory, then in the files, the newest first. So as not to open each one in vain, each has a small filter that says "definitely not in here" ([Bloom Filters](/wiki/system-design/bloom-filters)).

This is called an *LSM tree* and is described on [Data Structures Behind Databases](/wiki/system-design/data-structures-behind-databases).

---

## Why deleting is so strange

You delete a key. Two copies delete it, the third was just asleep. It wakes up, compares with the others and says: "You're missing something! Here!" And the deleted thing is **back from the dead**.

That is why a **gravestone** is written instead: "deleted at 14:02". It wins against the old value. Only after days, when surely everybody has seen it, may it go.

---

## When something fails

| Failure | What happens |
| --- | --- |
| One machine | The other two copies continue, notes are written |
| A whole building | One copy is missing, two are enough |
| Two of three copies | Exact reading is not possible at the moment. Reading quickly (R = 1) still is |
| Network cut in half | Both halves accept things, afterwards they are merged |
| Disk full | Early alarm. Merging files also needs space |

---

## Deep dive (interview Q&A)

<toggle>
One key is requested 100,000 times a second.

The circle spreads **keys**, not requests for one key. So a cache in front of it, more copies for reading, or, with a counter: ten keys `views#0` to `views#9`, and add them up. See [Distributed Counters](/wiki/system-design/distributed-counters).
</toggle>

<toggle>
A machine is added. What happens while running?

It gets its places in the circle and fetches the data for them from the others, **slowly**, so that customers do not notice. Until it has everything, the old ones continue to answer. New writes go to both.
</toggle>

<toggle>
Leader per area, or no leader?

**Without** (as here, like Cassandra): always writable, but contradictions are possible. **With a leader** (like many newer systems): exact, but when the leader fails, a short pause until a new one has been elected. The question is always: what is worse, waiting briefly or contradicting yourself?
</toggle>

<toggle>
And how do I search by something other than the key?

Actually not at all. You create a **second** entry: `email:asha@...` → `user:7`. Both have to be kept in step. If you need that often, you may need a different database: [SQL vs No SQL](/wiki/system-design/sql-vs-no-sql).
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Distributing, three copies, W and R |
| Senior | Many places per machine, contradictions, notes, comparing trees, writing inside a machine |
| Staff | The limits of W + R > N, growing under load, hot keys, several regions |

---

## Interview cheatsheet

- Order: distribute, copy, how many confirm, contradictions, failures, inside the machine
- Circle with many small places
- W + R > N: overlap
- Short failure: notes. Long failure: compare fingerprints
- Deleting = gravestone
- No leader: always writable, sometimes contradictory
