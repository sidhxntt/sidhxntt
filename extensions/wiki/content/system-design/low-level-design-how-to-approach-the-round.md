---
title: "Low-Level Design: How to Approach the Round"
slug: "low-level-design-how-to-approach-the-round"
section: "Domain Knowledge"
group: "Low-Level Design"
order: 3033
icon: "🧩"
cover: "https://images.unsplash.com/photo-1620928572438-075c466c48da"
coverPosition: "50%"
---

<callout icon="📐" color="blue_bg">
**High-level design plans the city, low-level design plans one flat: classes, their tasks, and code that runs.**

- Ask, find the things, draw classes, write the main path, defend
- Put an interface where something will probably change
- One path that runs is worth more than five halves
</callout>

<table-of-contents />

---

## In plain words

There are two kinds of architects.

One plans the **city**: here the station, there the hospital, a road between them. He does not care where the light switches are.

The other one plans **one flat**: where is the kitchen, which door opens in which direction, where does the water pipe run? She does not care about the station.

*High-level design* is the city: services, databases, queues. *Low-level design* (LLD) is the flat: **classes, their tasks, and code that runs**. "Design a parking lot" does not mean "for a million cars worldwide", but "show me the classes".

---

## What are they looking for?

Nobody expects a finished product in 45 minutes. They want to see whether your code can still be changed by others in two years.

| | Good | Weak |
| --- | --- | --- |
| Scope | Says what is left out | Wants to build everything, finishes nothing |
| Classes | Each has **one** task | One `Manager` that does everything |
| New wish | New class | One more `elif` |
| Code | Runs, with sensible names | Only sketched |
| Errors | Named: `LotFull` | Returns `-1` or simply `None` |
| Talking | Explains the choice | Types in silence |

---

## Five steps in 45 minutes

![Half of the time is for code, but not the first minutes](sd-lld-steps.svg)

We go through it with one small example: **a snack machine.**

### 1. Ask (5 minutes)

Choose three or four functions, and name what you leave out.

> "Insert coins, choose something, get change, refuse if it is sold out. I leave out card payment and refilling. Is that all right?"

### 2. Find the things (5 minutes)

Write down two or three sentences and underline. **Nouns become classes, verbs become methods.**

> "A customer inserts a **coin**. He chooses a **slot**. If the **product** is there and the money is enough, the machine gives it out and returns **change**."

Not every noun deserves a class. "Price" is only a number, so it becomes a property.

### 3. Draw the classes (10 minutes)

Only the public methods and who knows whom. The most important question here: **what will probably change?** That is where an interface goes. With the machine: the way of paying.

### 4. Write the main path (20 minutes)

First the normal case from beginning to end. Small helpers only as one line for now, and say so.

```python
class NotEnoughMoney(Exception):
    pass


class SoldOut(Exception):
    pass


class Slot:
    def __init__(self, product, price, count):
        self.product, self.price, self._count = product, price, count

    def take(self):                                   # the slot itself pays attention to its number
        if self._count == 0:
            raise SoldOut(self.product)
        self._count -= 1
        return self.product


class Machine:
    COINS = (20, 10, 5, 2, 1)

    def __init__(self, slots):
        self._slots, self._inserted = slots, 0

    def insert(self, coin):
        if coin not in self.COINS:
            raise ValueError(f"I don't know a coin of {coin}")
        self._inserted += coin

    def choose(self, number):
        slot = self._slots[number]
        if self._inserted < slot.price:
            raise NotEnoughMoney(f"{slot.price - self._inserted} missing")
        product = slot.take()                         # may fail, so BEFORE touching the money
        change, self._inserted = self._inserted - slot.price, 0
        return product, self._as_coins(change)

    def _as_coins(self, amount):
        out = []
        for coin in self.COINS:
            out += [coin] * (amount // coin)
            amount %= coin
        return out


m = Machine({1: Slot("chips", 25, 1), 2: Slot("water", 20, 5)})
m.insert(20)
try:
    m.choose(1)
except NotEnoughMoney as e:
    print("not enough:", e)
m.insert(20)
print(m.choose(1))
m.insert(20); m.insert(10)
try:
    m.choose(1)
except SoldOut as e:
    print("sold out:", e, "| but the money is still there:", m.choose(2))
```

```txt
not enough: 5 missing
('chips', [10, 5])
sold out: chips | but the money is still there: ('water', [10])
```

Look at the comment "BEFORE touching the money". If you deduct the money first and then notice that the slot is empty, the customer has lost his 30 rupees. **The order of the lines is the design.**

### 5. Defend it (5 minutes)

What if two press at the same time? What if somebody inserts a button instead of a coin? And then the inevitable question: "Now add card payment."

---

## Who knows whom?

Five ways in which classes can be connected:

| | Means | Example |
| --- | --- | --- |
| **Knows** (association) | Has a reference | The ticket knows its car |
| **Has** (aggregation) | But the other could live without it | A team has players |
| **Consists of** (composition) | If one goes, so does the other | A house has rooms |
| **Is a** (inheritance) | Is a special kind | A car is a vehicle |
| **Can** (implementation) | Fulfils a promise | Hourly rate can calculate a price |

**In case of doubt "has" instead of "is".** Suppose there are small cars, electric cars, and small electric cars, and soon rented small electric cars. With "is a", you need a new class for each combination. With "has a size, has a charging plug", two properties are enough.

---

## Where does this method belong?

Rule: **to the data it needs.** Ask the class to do something, don't reach into its pocket.

<columns>
<column>
**Weak**

```python
if spot.vehicle is None:
    spot.vehicle = car
```

Everybody who parks must know the rule. And two can look at the same time.
</column>
<column>
**Better**

```python
if spot.try_occupy(car):
    ...
```

The rule is in one place. And there it can be protected.
</column>
</columns>

It is like at a counter: you do not climb over and take the parcel yourself. You ask for it.

---

## Two at the same time

Sooner or later this question comes. A small toolbox:

| Problem | Tool |
| --- | --- |
| Look first, then act, on **one** object | A lock **inside** this object |
| Change several objects | Always lock in the same order, otherwise both wait forever |
| Many read, few write | Read-write lock |
| Only ten may at the same time | Semaphore |
| One hands over work to the other | Blocking queue |

What these are is on [Race Conditions, Locks and Atomic Operations](/wiki/computer-science/race-conditions-locks-and-atomic-operations) and [Deadlocks](/wiki/computer-science/deadlocks).

And say this sentence, it is worth gold: *"This lock only protects within one program. If there are several servers, the database has to decide."* With it, you have built the bridge to the large design. ([Database Locking & Concurrency](/wiki/system-design/database-locking-concurrency))

---

## Common mistakes

<toggle>
Patterns for decoration

Three design patterns in noughts and crosses look worse than none. First name the change you expect, **then** the pattern that catches it.
</toggle>

<toggle>
Everything exists only once

Whoever makes everything a *singleton* builds hidden connections, and tests influence each other. Create the object once at the start and hand it over.
</toggle>

<toggle>
A family tree five levels deep

More than two levels of inheritance is a warning sign. Nobody knows any more where a method comes from.
</toggle>

<toggle>
Money with a decimal point

`0.1 + 0.2` gives `0.30000000000000004` in Python. So calculate in paise, as whole numbers.
</toggle>

<toggle>
Code that calls the clock itself

If `datetime.now()` is in the middle of the class, you have to wait an hour in the test. Hand over the time from outside.
</toggle>

---

## What to practise

1. In this wiki: [LLD: Parking Lot](/wiki/system-design/lld-parking-lot), [LLD: Splitwise](/wiki/system-design/lld-splitwise), [LLD: LRU Cache](/wiki/system-design/lld-lru-cache)
2. After that: lift, noughts and crosses, chess, cinema booking, logger, key-value store in memory, meeting rooms

Each one in 45 minutes, with a clock. Let it run. Then give yourself **one unexpected wish** and look at how many places you have to change. One is excellent, two is good, five means: something is in the wrong place.

---

## Interview cheatsheet

- Ask, things, classes, main path, defend
- Nouns = classes, verbs = methods
- Interface where something will probably change
- Method to the data. Ask, don't reach into the pocket
- First everything that can fail, then change something
- Better one path that runs than five halves
