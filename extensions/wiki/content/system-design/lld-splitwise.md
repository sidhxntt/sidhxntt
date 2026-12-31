---
title: "LLD: Splitwise"
slug: "lld-splitwise"
section: "Domain Knowledge"
group: "Low-Level Design"
order: 3037
icon: "💸"
cover: "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04"
coverPosition: "50%"
---

<callout icon="🏖️" color="blue_bg">
**Three friends in Goa, 40 expenses, and nobody knows who owes whom. One number per person solves it.**

- Everything together is always exactly zero
- A third of 100 rupees: who pays the last paisa?
- "As few payments as possible" is harder than it looks
</callout>

<table-of-contents />

---

## In plain words

Three friends go to Goa. Asha pays for the hotel, Ben for the taxi, Chitra for nothing, because she forgot her purse. After three days there are 40 expenses, and nobody knows any more who owes whom how much.

An app like Splitwise solves this in two steps:

1. **Keep a notebook** in which each expense is divided up
2. **At the end, say as few payments as possible** that make everybody even

It sounds like a calculating exercise, but there are two traps. **Money must add up exactly**, to the last paisa. And finding "as few payments as possible" is surprisingly difficult.

---

## What we are building

<columns>
<column>
### It must

1. Enter an expense that one person paid
2. Divide it: equally, by exact amounts, by percent
3. Show each person's balance
4. Suggest payments
5. Record a payment
</column>
<column>
### And it should be

- **Exact:** the parts always add up to the whole
- **Balanced:** all balances together are zero
- **New ways of dividing** easy to add
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> login, several currencies, really transferring money.
</callout>

---

## The idea that makes everything simple

You could note for each pair: Ben owes Asha 300, Chitra owes Ben 100, and so on. With 10 friends that is 45 pairs.

It is much simpler with **one number per person**: how much is he up or down in total?

![Each expense moves the balances. Together they are always zero](sd-split-net.svg)

- Asha pays 900 for three. She gets +900 and like everybody −300. So **+600**
- Ben and Chitra each **−300**
- Total: 600 − 300 − 300 = **0**. Always!

If it is ever not zero, there is a mistake in the program. This is the best test you can have.

---

## The classes

| Class | Its only task |
| --- | --- |
| Expense | Who paid, how much, for whom |
| **Way of dividing** | Turns an amount into parts. Exchangeable |
| Balances | One number per person, and suggestions for payments |
| Group | Who belongs to it, and the list of expenses |

What will change? The ways of dividing. So they get their own classes ([Design Patterns for LLD Interviews](/wiki/system-design/design-patterns-for-lld-interviews), Strategy).

---

## The code

```python
import heapq
import random
from collections import defaultdict


def give_out_rest(shares, people, amount):
    rest = amount - sum(shares.values())
    for p in people[:rest]:                          # the first ones pay one paisa more, always the same rule
        shares[p] += 1
    return shares


class Equally:
    def split(self, amount, people):
        return give_out_rest({p: amount // len(people) for p in people}, people, amount)


class Exactly:
    def __init__(self, amounts):
        self.amounts = amounts

    def split(self, amount, people):
        if set(self.amounts) != set(people) or sum(self.amounts.values()) != amount:
            raise ValueError("the parts do not add up to the total")
        return dict(self.amounts)


class ByPercent:
    def __init__(self, percent):
        self.percent = percent                       # whole numbers

    def split(self, amount, people):
        if set(self.percent) != set(people) or sum(self.percent.values()) != 100:
            raise ValueError("that is not 100 percent")
        return give_out_rest({p: amount * self.percent[p] // 100 for p in people}, people, amount)


class Balances:
    def __init__(self):
        self.net = defaultdict(int)                  # plus: gets money. Minus: owes

    def expense(self, payer, amount, people, way):
        self.net[payer] += amount
        for person, part in way.split(amount, people).items():
            self.net[person] -= part

    def paid(self, who, to, amount):
        self.net[who] += amount
        self.net[to] -= amount

    def suggest(self):
        """The one with the largest debt pays the one who gets the most. Until all are at zero."""
        gets = [(-v, p) for p, v in self.net.items() if v > 0]
        owes = [(v, p) for p, v in self.net.items() if v < 0]
        heapq.heapify(gets), heapq.heapify(owes)
        out = []
        while gets:
            (g, getter), (o, ower) = heapq.heappop(gets), heapq.heappop(owes)
            amount = min(-g, -o)
            out.append((ower, getter, amount))
            if -g > amount:
                heapq.heappush(gets, (g + amount, getter))
            if -o > amount:
                heapq.heappush(owes, (o + amount, ower))
        return out


b, trip = Balances(), ["asha", "ben", "chitra"]
b.expense("asha", 90_000, trip, Equally())
b.expense("ben", 30_000, trip, Equally())
print("balances:", dict(b.net))
print("payments:", b.suggest())
print("100 rupees for three:", Equally().split(10_000, trip))

# 1,000 random trips: does it always add up?
rnd = random.Random(1)
most = 0
for _ in range(1_000):
    people = [f"p{i}" for i in range(rnd.randint(2, 12))]
    t = Balances()
    for _ in range(40):
        group = rnd.sample(people, rnd.randint(1, len(people)))
        t.expense(rnd.choice(people), rnd.randint(1, 500_000), group, Equally())
    assert sum(t.net.values()) == 0
    plan = t.suggest()
    assert len(plan) <= len(people) - 1
    most = max(most, len(plan))
    for who, to, amount in plan:
        t.paid(who, to, amount)
    assert not any(t.net.values())
print("1,000 trips with 40 expenses each: always zero. At most", most, "payments for up to 12 people")
```

```txt
balances: {'asha': 50000, 'ben': -10000, 'chitra': -40000}
payments: [('chitra', 'asha', 40000), ('ben', 'asha', 10000)]
100 rupees for three: {'asha': 3334, 'ben': 3333, 'chitra': 3333}
1,000 trips with 40 expenses each: always zero. At most 11 payments for up to 12 people
```

40 expenses, and at most 11 payments at the end.

---

## Trap 1: a third of 100 rupees

100 divided by 3 is 33.333... If you round to 33.33 for each, 99.99 is paid. Where is the last paisa?

- **Calculate in paise**, with whole numbers. Never with a decimal point (`0.1 + 0.2` is not `0.3` in the computer)
- 10,000 divided by 3 is 3,333, **remainder 1**
- The remainder goes to somebody, **by a fixed rule**. In the code: the first in the list pays one more

"By a fixed rule" is important: if you calculate again tomorrow, the same must come out. If you want to be fair, let it take turns from expense to expense.

---

## Trap 2: as few payments as possible

The method in the code is called *greedy*: always the largest debt to the largest credit. In every step at least one person is finished. So with n people there are **at most n − 1** payments.

Is it always the **smallest** number? No! An example:

| | Balance |
| --- | --- |
| A | +30 |
| B | +20 |
| C | +20 |
| D | −40 |
| E | −30 |

**With an eye for it, three payments:** E pays A 30, that fits exactly. D pays B 20 and C 20. Done.

**Greedy needs four:** it begins with the largest debt, so D pays A 30. That ruins the perfect match between E and A, and in the end everybody is paying small remainders.

![Greedy grabs the largest first and destroys a perfect pair](sd-split-greedy.svg)

To find the truly smallest number, you would have to search for **groups that add up to zero among themselves**, and for this no fast method is known (it is *NP-hard*). With five friends you can try everything. With fifty no longer.

For an app, greedy is easily good enough. **But say that you know it.** That is the actual question behind the question.

```python
from functools import lru_cache


def greedy(balances):
    b, steps = sorted(balances), 0
    while b[0] < 0:
        low, high = b[0], b[-1]
        amount = min(-low, high)
        b[0], b[-1], steps = low + amount, high - amount, steps + 1
        b.sort()
    return steps


def fewest(balances):
    b = [x for x in balances if x]

    @lru_cache(None)
    def groups(mask):                               # into how many zero-sum groups can these be divided?
        if not mask:
            return 0
        total = sum(b[i] for i in range(len(b)) if mask >> i & 1)
        best = max(groups(mask & ~(1 << i)) for i in range(len(b)) if mask >> i & 1)
        return best + (total == 0)
    return len(b) - groups((1 << len(b)) - 1)


example = (30, 20, 20, -40, -30)
print("greedy:", greedy(example), "payments | fewest possible:", fewest(example))
```

```txt
greedy: 4 payments | fewest possible: 3
```

---

## Deep dive (interview Q&A)

<toggle>
Why don't you store who owes whom?

Because one number per person is enough for calculating. But some users want to see: "Why do I owe Asha money?" Then the list of expenses answers that.

And there is a human trap: simplified, Chitra may have to pay somebody who never paid anything for her. Some find that strange. So make it a setting.
</toggle>

<toggle>
Somebody wants to correct an old expense.

**The expenses are the truth**, the balances are only calculated from them. So: take back the old one, enter the new one. Or calculate the whole group anew, that takes milliseconds. Never screw around with the balance directly.
</toggle>

<toggle>
Two enter something at the same moment.

If both read the balance, calculate and write back, one entry is lost. In the database: `SET balance = balance + 300`, together with the expense in one transaction. In memory: one lock per group.
</toggle>

<toggle>
How do you test that?

Not with three examples, but with rules that must hold for **any** input: the parts add up to the total, all balances together are zero, and after all suggested payments everybody is at zero. Then a thousand random trips, as above.
</toggle>

<toggle>
Asha taps "add" twice because the network is slow.

The phone gives each expense its own number. The second one is recognised. See [Idempotency](/wiki/system-design/idempotency).
</toggle>

---

## "And now add ..."

| Wish | What you change |
| --- | --- |
| By shares (2 : 1 : 1) | New way of dividing. Nothing else |
| Two people paid together | Instead of one payer, a list with amounts |
| Rupees and euros | One balance per currency. Only convert when paying |
| Rent every month | A timer that enters it, with one key per month |
| Reminder | Whoever is interested is informed when a balance changes |

---

## Interview cheatsheet

- Paise as whole numbers, the remainder by a fixed rule
- One number per person, together always zero
- Ways of dividing as their own classes
- Greedy: at most n − 1 payments. The true minimum is NP-hard
- Expenses are the truth, balances are calculated
- Test with rules and chance instead of three examples
