---
title: "Unique ID Generators"
slug: "unique-id-generators"
section: "Fundamentals"
group: "Patterns & Templates"
order: 2055
icon: "🧠"
cover: "https://images.unsplash.com/photo-1581833971358-2c8b550f87b3"
coverPosition: "50%"
---

<callout icon="🎟️" color="blue_bg">
**One roll of numbers is easy. Fifty bakeries without a common roll need a trick, so that no number is given out twice.**

- One database: simply count up
- Snowflake: time, machine and counter in one number
- UUID v7: time in front, chance behind, and nobody to ask
</callout>

<table-of-contents />

---

## In plain words

At the baker's you draw a number from a roll: 81, 82, 83. Wonderful, as long as there is **one** roll.

Now there are fifty bakeries, and no number may be given out twice in the whole country. What can you do?

1. Ring up the head office for every customer. Safe, but slow, and if nobody answers there, nobody gets bread
2. Give each bakery a block: "you take 1,000 to 1,999"
3. Each bakery puts its own number and the time in front: `shop 17, 10:42:07, number 3`
4. Everyone rolls such an enormous number of dice that a coincidence is practically impossible

These are the four ways in which computers make unique ids too.

---

## What may you want from an id?

- **Unique,** always
- **Without asking anyone,** so that it is quick and works if a machine fails
- **Sortable by time:** newer is larger. Practical for "the latest 20"
- **Not guessable:** otherwise someone tries `/invoice/1002` after `/invoice/1001`
- **Short,** if people have to type it

You never get everything. Decide what matters.

---

## 1) Counting in the database

`1, 2, 3, ...` Every database can do it. Short, sorted, fast to store. **For one database, take it** and read no further.

With several databases, each begins at 1, and the numbers collide. You could give machine A 1, 4, 7 and machine B 2, 5, 8 and machine C 3, 6, 9. That works until a fourth comes.

And it tells outsiders something: if your order today has number 5,000 and tomorrow 5,040, everyone knows your business.

## 2) Blocks

A central place hands out blocks of 1,000. The machine uses them up on its own and only then asks again. So one question for a thousand ids. If a machine fails, the rest of its block is lost, which leaves gaps and does no harm.

## 3) Snowflake: time + machine + counter

Twitter published this in 2010. Everything is packed into a 64-bit number:

![Three pieces of information side by side in one number](sd-idgen-snowflake.svg)

| Part | Bits | Enough for |
| --- | --- | --- |
| Time in milliseconds since a chosen day | 41 | 69 years |
| Machine | 10 | 1,024 machines |
| Counter within the millisecond | 12 | 4,096 per millisecond, so 4 million a second and machine |

Because the time stands in front, larger means newer.

```python
import threading
import time


class Snowflake:
    START = 1_767_225_600_000                     # 1 January 2026, in milliseconds

    def __init__(self, machine, clock=lambda: time.time_ns() // 1_000_000):
        assert 0 <= machine < 1024
        self.machine, self.clock = machine, clock
        self.last, self.count, self.lock = -1, 0, threading.Lock()

    def next(self):
        with self.lock:
            now = self.clock()
            if now < self.last:                   # the clock was set back: never continue
                raise RuntimeError(f"clock went back {self.last - now} ms")
            if now == self.last:
                self.count = (self.count + 1) % 4096
                while self.count == 0 and now == self.last:       # all 4096 used up, wait
                    now = self.clock()
            else:
                self.count = 0
            self.last = now
            return (now - self.START) << 22 | self.machine << 12 | self.count


def read(id_):
    return {"ms": (id_ >> 22) + Snowflake.START, "machine": id_ >> 12 & 1023, "count": id_ & 4095}


ticks = iter([1_798_700_000_000, 1_798_700_000_000, 1_798_700_000_005, 1_798_699_999_900])
gen = Snowflake(machine=17, clock=lambda: next(ticks))
for _ in range(3):
    n = gen.next()
    print(n, read(n))
try:
    gen.next()
except RuntimeError as e:
    print("refused:", e)

real = [Snowflake(m) for m in (1, 2)]
ids = [g.next() for _ in range(50_000) for g in real]
print("100,000 real ids, different ones:", len(set(ids)))
```

```txt
132013201817669632 {'ms': 1798700000000, 'machine': 17, 'count': 0}
132013201817669633 {'ms': 1798700000000, 'machine': 17, 'count': 1}
132013201838641152 {'ms': 1798700000005, 'machine': 17, 'count': 0}
refused: clock went back 105 ms
100,000 real ids, different ones: 100000
```

**Two things can go wrong:**

- **The clock goes back.** Computers correct their clocks now and then. Then the same millisecond exists twice. So: refuse, or wait until the time has caught up
- **Two machines with the same number.** Somebody must hand the numbers out reliably: the number of the pod in Kubernetes, or an entry in etcd that expires when the machine is gone

**One trap:** JavaScript calculates exactly only up to about 9 quadrillion (53 bits). Snowflake numbers are longer, so the last digits change silently. **Send them as text.**

## 4) Random: UUID v4

128 bits, 122 of them random: `f47ac10b-58cc-4372-a567-0e02b2c3d479`. Anyone can make one, offline too, and nobody can guess it.

**Could two be the same?** You would have to make about 2.7 quintillion (a 27 with 17 zeros) to reach a 50% chance of a single double.

**The disadvantage shows in the database.** An index is a sorted book. New numbers in order go on the last page. Random ones go **anywhere**, and each time a different page must be opened. PostgreSQL 16, inserting 3 million rows:

| Primary key | Time | Size of the index |
| --- | --- | --- |
| Counting up | 3.0 s | 64 MB |
| UUID v4 | 8.3 s | 121 MB |

The larger the table, the greater the difference, especially when the index no longer fits into memory.

## 5) Time in front, chance behind: UUID v7 and ULID

The best of both: first the time in milliseconds, then random bits. No machine number, no coordination, and nevertheless sorted by time. New entries go to the end of the index again.

**ULID** is an older idea with the same construction and a shorter way of writing it. **UUID v7** has been an official standard since 2024 (RFC 9562), and many databases and languages now make it themselves.

**For new systems, that is a good default.** One thing to know: the time of creation can be read from it.

---

## Side by side

| | Bits | Sorted by time | Needs agreement | Guessable |
| --- | --- | --- | --- | --- |
| Counting up | 32 or 64 | Yes | Yes, one place | Very |
| Blocks | 64 | Roughly | Now and then | Yes |
| Snowflake | 64 | Yes | Once, the machine number | Partly |
| UUID v4 | 128 | No | No | No |
| UUID v7, ULID | 128 | Yes | No | Hardly |

![Flow diagram: One database only?, Count up, Must it fit in 64 bits?, Snowflake, May the time of creation be visible?, UUID v7, UUID v4](diagram:flow-b35614328e61.svg)

---

## Two practical tricks

**One inside, one outside.** In the database a short, sorted number. In web addresses an additional random one. So you have fast indexes and give nothing away.

**Speaking prefixes.** `cus_8fK2...` is a customer and `inv_1Lq9...` an invoice. Anyone reading a log sees at once what it is, and it is hard to mix them up. Payment companies made this popular.

And remember: **an id that is hard to guess is not a lock.** Whether someone may see the invoice must still be checked.

---

## Common mistakes

- Large numbers sent to JavaScript as numbers
- Machine number 1 as the default, on all machines
- Storing a UUID as text: 36 characters instead of 16 bytes
- Assuming that a larger Snowflake is **always** newer. Between two machines with slightly different clocks, it may be wrong by some milliseconds

---

## Deep dive (interview Q&A)

<toggle>
How do short links get their short codes?

Usually a unique number written with 62 characters (a to z, A to Z, 0 to 9). Seven characters give 3.5 trillion possibilities. If the codes should not be guessable, the number is mixed first. See [Design URL Shortener](/wiki/system-design/design-url-shortener).
</toggle>

<toggle>
Why not simply use the time in microseconds?

Because two machines, or even two processors of one machine, can hit the same microsecond. Time alone is never unique. That is why the machine and a counter are added.
</toggle>

<toggle>
1,024 machines are not enough for us. What now?

The division is yours. If you only need 100 ids per millisecond, 7 bits are enough for the counter, and the machine gets 15 bits: 32,768 machines. Or go to 128 bits, and the question disappears.
</toggle>

---

## Interview cheatsheet

- Ask: sorted? guessable? how many writers? 64 bits?
- Snowflake: 41 time, 10 machine, 12 counter. Danger: clock and machine number
- UUID v4: no agreement, but scattered in the index
- UUID v7: time in front, good default
- An id is not an access right

Numbers: own measurement with PostgreSQL 16
