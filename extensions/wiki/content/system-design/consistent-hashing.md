---
title: "Consistent Hashing"
slug: "consistent-hashing"
section: "Fundamentals"
group: "Storage"
order: 2044
icon: "⛸️"
cover: "https://images.unsplash.com/photo-1587270613304-4cc9ef012b92"
coverPosition: "50%"
---

<callout icon="🕛" color="yellow_bg">
**Consistent hashing decides which machine keeps which key, so that only a few keys move when a machine comes or goes.**

- Machines and keys get a place on a clock, and each key belongs to the next machine
- Adding a fifth machine moves about 20% of the keys instead of 80%
- Many small places per machine keep it even
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [Hash Tables and Hash Functions](/wiki/computer-science/hash-tables-and-hash-functions)

## In plain words

Four friends keep 100,000 photos for a club. To know who has which photo, they use a rule: *photo number divided by 4, the remainder tells who.*

A fifth friend joins. The rule is now "divided by **5**". And suddenly nearly every photo is with the wrong person, and 80,000 photos have to be carried around the city.

It would be enough if everybody gave the new one a **fifth** of their photos. **Consistent hashing** is a rule in which exactly this happens.

(The word "consistent" has nothing to do with consistent data here. It only means: the assignment stays mostly the same when machines come and go.)

---

## What goes wrong with the simple rule

```txt
machine = hash(key) % number_of_machines
```

Quick, even, and wonderful as long as the number never changes. But machines are added, and machines break. With a cache it is worst: 80% of entries are "gone" at once, and all requests fall onto the database.

---

## The idea: a ring

Imagine a clock face, but with four billion marks instead of twelve.

1. **Each machine** gets a place on the clock. (Calculate a hash of its name.)
2. **Each key** gets a place too, with the same calculation
3. **The rule:** from the key, walk clockwise. The first machine you meet is responsible

![Each key belongs to the next machine clockwise](sd-conshash-ring.svg)

**A machine fails:** its keys walk on to the next one. All others stay where they are.

**A machine is added:** it takes a part from the one behind it. All others stay where they are.

---

## The weakness, and virtual nodes

With four machines, the four places on the clock are random. One gets half the clock, another a tiny piece. And when a machine fails, **one** neighbour gets all of its work, and perhaps breaks down too.

**The cure:** each machine gets not one place but 100 or more, spread around the clock (*virtual nodes*). Many small pieces add up to nearly the same for everyone. And when a machine fails, its pieces go to **all** the others.

A stronger machine simply gets more places.

---

## Try it

```python
import bisect
import hashlib
from collections import Counter


def place(text):                                            # a spot on the ring
    return int(hashlib.md5(text.encode()).hexdigest()[:8], 16)


class Ring:
    def __init__(self, machines, points):
        self.ring = sorted((place(f"{m}#{i}"), m) for m in machines for i in range(points))
        self.spots = [spot for spot, _ in self.ring]

    def owner(self, key):
        i = bisect.bisect_right(self.spots, place(key))     # next one clockwise
        return self.ring[i % len(self.ring)][1]             # after the last comes the first


keys = [f"user:{i}" for i in range(100_000)]


def moved(before, after):
    return f"{sum(a != b for a, b in zip(before, after)) / len(keys):.0%}"


print("simple rule, 4 -> 5 machines, keys that move:",
      moved([place(k) % 4 for k in keys], [place(k) % 5 for k in keys]))

for points in (1, 10, 100):
    ring4, ring5, ring3 = Ring("ABCD", points), Ring("ABCDE", points), Ring("ABD", points)
    four = [ring4.owner(k) for k in keys]
    share = Counter(four)
    heirs = Counter(b for a, b in zip(four, map(ring3.owner, keys)) if a != b)
    print(f"{points:>3} points each | share in %: {[round(share[m] / 1000) for m in 'ABCD']}"
          f" | fifth machine moves {moved(four, [ring5.owner(k) for k in keys])}"
          f" | C fails, its keys go to {dict(sorted((m, round(n / 1000)) for m, n in heirs.items()))}")
```

```txt
simple rule, 4 -> 5 machines, keys that move: 80%
  1 points each | share in %: [3, 1, 40, 55] | fifth machine moves 17% | C fails, its keys go to {'A': 40}
 10 points each | share in %: [12, 40, 22, 26] | fifth machine moves 25% | C fails, its keys go to {'A': 11, 'B': 4, 'D': 7}
100 points each | share in %: [26, 25, 25, 24] | fifth machine moves 20% | C fails, its keys go to {'A': 9, 'B': 8, 'D': 8}
```

Three things to see:

- The simple rule moves **80%** of the keys. The ring moves about a **fifth**, which is the least possible
- With **one** point each, the shares are absurd: one machine has 1%, another 55%. And when C fails, A inherits all of it
- With **100** points, everyone has about a quarter, and the work of C is shared by all

---

## Copies on the ring

If each key should lie on three machines, take the next **three** clockwise. Important: three **different real** machines, and best in different buildings. With virtual nodes the next three places may well belong to the same machine, so those are skipped.

---

## Where it is used

- **Cassandra, ScyllaDB, Riak:** which machine keeps which rows
- **Memcached clients:** which cache is responsible
- **CDN:** which server in the building has the file
- **Load balancers:** the same user always to the same server, see [Load balancer](/wiki/system-design/load-balancer)

**And where not:** Redis Cluster uses a fixed number of 16,384 slots that are moved by command. It achieves the same thing (few keys move), and you can decide for yourself who gets what. Elasticsearch and Kafka also use a fixed number of pieces.

---

## Relatives

- **Rendezvous hashing:** for each key, calculate a number with every machine, and the highest wins. No ring needed, very even. With thousands of machines it gets slower
- **Jump hash:** tiny and very even, but machines can only be added or removed at the end of the list
- **With a limit** (*bounded loads*): if a machine already has 25% more than average, the key walks on. Helps against hot keys

---

## Common mistakes

- Forgetting virtual nodes
- Believing it solves hot keys. One very popular key still lies on one machine
- Two servers with different lists of machines. Then both look in different places. The list must be shared reliably
- Using Python's `hash()` for text: it gives different numbers after each start

---

## Deep dive (interview Q&A)

<toggle>
How fast is finding the machine?

The places are kept in a sorted list. With 100 machines and 100 places each, it has 10,000 entries, and a binary search needs about 14 steps. That is far less than the network call afterwards.
</toggle>

<toggle>
What happens to the data when a machine is added?

The ring only says who is responsible **now**. A cache fills up by itself. In a database, the data must really be copied, and until that is finished, the old machine must still answer. The rule tells you how little has to be copied.
</toggle>

<toggle>
How many virtual nodes?

More means more even, but a longer list and more small pieces to look after when repairing. For caches, 100 to 200 per machine are common. Databases such as newer Cassandra versions use fewer (16 by default) and choose the places cleverly instead of at random.
</toggle>

---

## Interview cheatsheet

- "Modulo N moves nearly everything when N changes"
- Ring, clockwise, first machine
- Only about 1/N of the keys move
- Virtual nodes: even shares, and many heirs
- Copies: the next different machines
- Does not cure hot keys
