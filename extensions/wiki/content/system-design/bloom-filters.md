---
title: "Bloom Filters"
slug: "bloom-filters"
section: "Domain Knowledge"
group: "Probabilistic Data Structures"
order: 3026
icon: "💥"
cover: "/wiki/covers/webb1.jpg"
coverPosition: "50%"
---

<callout icon="💡" color="purple_bg">
**A Bloom filter is a doorman with a wall of light switches. He says "certainly not" or "perhaps".**

- About 10 bits per entry for 1% error
- A "no" is always right
- Put it in front of something expensive, such as a disk
</callout>

<table-of-contents />

---

## In plain words

A doorman should recognise 10,000 guests, but he only has a small wall with 100 light switches. For each guest invited, he presses three switches that he works out from the name. They stay on.

Someone comes to the door. The doorman works out his three switches:

- **One of them is off?** Then this person was **certainly not** invited. Otherwise it would be on
- **All three are on?** **Probably** invited. But perhaps three other guests happened to press exactly these

So the doorman never wrongly sends away a guest. He sometimes lets a stranger get as far as the list, and there it is checked exactly.

That is a **Bloom filter,** invented by Burton Bloom in 1970.

---

## How it works

![Three bits per entry. One zero is a certain no](sd-bloom-bits.svg)

- A row of **bits**, all 0 at the beginning
- Some **hash functions**. Each turns the word into a position
- **Adding:** set these positions to 1
- **Asking:** are they all 1?

```python
import hashlib
import math


class Bloom:
    def __init__(self, items, error):
        self.m = math.ceil(-items * math.log(error) / math.log(2) ** 2)      # number of bits
        self.k = round(self.m / items * math.log(2))                         # number of hash functions
        self.bits = bytearray(self.m // 8 + 1)

    def _places(self, item):
        h = hashlib.sha256(item.encode()).digest()
        a, b = int.from_bytes(h[:8], "big"), int.from_bytes(h[8:16], "big")
        return [(a + i * b) % self.m for i in range(self.k)]                 # k positions from two numbers

    def add(self, item):
        for p in self._places(item):
            self.bits[p // 8] |= 1 << p % 8

    def __contains__(self, item):
        return all(self.bits[p // 8] >> p % 8 & 1 for p in self._places(item))


f = Bloom(items=100_000, error=0.01)
for i in range(100_000):
    f.add(f"user:{i}")

print(f"{f.k} hash functions, {len(f.bits) / 1000:.0f} KB for 100,000 entries = {f.m / 100_000:.1f} bits each")
print("known ones it denies:   ", sum(f"user:{i}" not in f for i in range(100_000)))
print(f"strangers it lets pass:  {sum(f'stranger:{i}' in f for i in range(100_000)) / 100_000:.2%}")

for i in range(100_000, 300_000):                                            # three times as many as planned
    f.add(f"user:{i}")
print(f"overfilled, strangers:   {sum(f'stranger:{i}' in f for i in range(100_000)) / 100_000:.0%}")
```

```txt
7 hash functions, 120 KB for 100,000 entries = 9.6 bits each
known ones it denies:    0
strangers it lets pass:  1.00%
overfilled, strangers:   44%
```

- 120 KB instead of several megabytes
- Not a **single** known one is denied
- About 1% of strangers get through, exactly as ordered
- Overfilled, it becomes useless. **So plan the size beforehand**

---

## How large does it have to be?

| Allowed error | Bits per entry | Hash functions | 1 billion entries |
| --- | --- | --- | --- |
| 10% | 4.8 | 3 | 0.6 GB |
| 1% | 9.6 | 7 | 1.2 GB |
| 0.1% | 14.4 | 10 | 1.8 GB |

Remember: **about 10 bits for 1%, and 5 more for each further zero.** It does not matter how long the entries themselves are, whether 10 letters or a web address with 500.

(The formula: error ≈ (1 - e^(-kn/m))^k, with m bits, n entries, k hash functions.)

---

## What it is good for

**As a doorman before something expensive:**

![Flow diagram: Question, Bloom filter in memory, Answer: no no disk touched, Look exactly disk, database](diagram:flow-ac4798da7dd9.svg)

- **Databases** (Cassandra, RocksDB): the data lies in many files. A filter for each says "not in here", so most need not be opened. See [Data Structures Behind Databases](/wiki/system-design/data-structures-behind-databases)
- **Protection against made-up keys:** someone asks for a million products that do not exist, and each time the cache is empty and the database is asked. The filter stops them at the door. See [Cold Starts & Failure Modes](/wiki/system-design/cold-starts-failure-modes)
- **Web crawler:** "have I seen this address?" Here an error means that one page out of a hundred is skipped. Usually acceptable
- **Storing only on second sight:** most pages are requested only **once** in their life. A CDN therefore only stores what it sees for the second time. The first time goes into the filter
- **Is this user name free?** "Certainly free" at once, otherwise ask the database

**The question must be asked so that a wrong "yes" does no harm.** "Is he perhaps blocked?" followed by a look at the list: good. "Is he allowed in?" without another check: very bad.

---

## What it cannot do

- **Delete.** Whoever switches off a light perhaps switches off somebody else's as well
- **List** what is in it
- **Grow**

### Relatives that can

| | Can additionally | Price |
| --- | --- | --- |
| **Counting Bloom** | Delete: small counters instead of bits | About 4 times larger |
| **Scalable Bloom** | Grow: when it is full, another is added | Asks several |
| **Cuckoo filter** | Delete, and is often smaller below 3% error | Adding can fail when it is nearly full |

Often there is a simpler way: **build it anew every night** from the true list.

---

## Putting two together

Two filters of the same size with the same functions: OR the bits, finished. So 50 machines can each fill their own, and one is made from them.

---

## Common mistakes

- Using it the wrong way round, so that a wrong "yes" causes damage
- Not planning the number of entries, so that it slowly fills up and lets everyone through
- Python's `hash()`: different after each start. The stored filter then knows nobody any more
- A filter for 5,000 entries. Take a set

---

## Deep dive (interview Q&A)

<toggle>
Why several hash functions, and not just one?

With one, half-full means: 50% of strangers get through. With seven, all seven must hit by chance: 0.5 to the power of 7 is under 1%. But too many fill the row too quickly. The best value makes about half of all bits 1.
</toggle>

<toggle>
Do I really need seven different functions?

No. As in the code above: calculate two numbers once and derive the others from them (a + i times b). It has been shown that this is hardly any worse. And take a quick function such as xxHash or MurmurHash, not a cryptographic one, unless strangers can choose the entries and want to fill it on purpose.
</toggle>

<toggle>
How do I test 10 billion addresses in a crawler on many machines?

12 GB at 1%. Divide by hash: machine 7 is responsible for all addresses with hash 7, and keeps only its part of the filter. So each question goes to exactly one machine, and nobody has to compare anything.
</toggle>

---

## Interview cheatsheet

- "Certainly not" or "perhaps"
- 10 bits per entry for 1%
- As a doorman before disk, database, network
- No deleting, no growing. Otherwise counting or cuckoo, or build anew
- Say which way round the error goes, and that it does no harm
