---
title: "CAP Theorem & PACELC"
slug: "cap-theorem-pacelc"
section: "Domain Knowledge"
group: "Distributed Systems"
order: 3005
icon: "📡"
cover: "https://images.unsplash.com/photo-1605731414532-6b26976cc153"
coverPosition: "50%"
---

<callout icon="✂️" color="blue_bg">
**When the line between two shops is dead, you can be correct or open, but not both.** That is the CAP theorem.

- CP: whoever is cut off refuses. AP: everyone continues, and somebody tidies up later
- PACELC adds the rest of the time: quick or correct
- Decide for each action, not for the whole system
</callout>

<table-of-contents />

---

## In plain words

You and your sister run a shop together, in two towns. You both keep the same order book, and after each entry you phone each other. One day the line is dead. A customer comes in and wants the last lamp.

- **"Sorry, I cannot sell it now, I must first speak to my sister."** Nothing goes wrong, but the customer is annoyed
- **"Here you are!"** The customer is happy. But perhaps your sister has just sold the same lamp

There is no third possibility, however clever you are. As long as the line is dead, you must choose between **correct** and **open**. That is the whole CAP theorem.

---

## The three letters

- **C, consistency:** everyone sees the newest value, as if there were only one book
- **A, availability:** every machine that is running answers, and not with an error
- **P, partition tolerance:** the system copes with the line being cut

You often read "choose two of three". That is misleading, because **you do not get to choose P.** Cables are cut, switches fail. The honest version:

> **If** the network is cut, choose between correct (CP) and open (AP).

As long as everything works, you can have both.

---

## What it looks like

Five machines, and the network cuts them into three and two. Each write must reach a majority (three) in the careful system:

```python
class Store:
    def __init__(self, mode, n=5):
        self.mode, self.data = mode, [{} for _ in range(n)]

    def write(self, at, key, value, reachable):
        if self.mode == "CP" and len(reachable) <= len(self.data) // 2:
            return "refused: no majority"
        for i in reachable:
            self.data[i][key] = value
        return "ok"

    def read(self, at, key, reachable):
        if self.mode == "CP" and len(reachable) <= len(self.data) // 2:
            return "refused: no majority"
        return self.data[at].get(key)


left, right = {0, 1, 2}, {3, 4}                     # the network is cut here
for mode in ("CP", "AP"):
    s = Store(mode)
    s.write(0, "lamp", "free", left | right)        # before the cut
    print(mode, "| Asha, left: ", s.write(0, "lamp", "sold to Asha", left))
    print(mode, "| Ravi, right:", s.write(4, "lamp", "sold to Ravi", right))
    print(mode, "| left reads: ", s.read(1, "lamp", left), "| right reads:", s.read(3, "lamp", right))
```

```txt
CP | Asha, left:  ok
CP | Ravi, right: refused: no majority
CP | left reads:  sold to Asha | right reads: refused: no majority
AP | Asha, left:  ok
AP | Ravi, right: ok
AP | left reads:  sold to Asha | right reads: sold to Ravi
```

![The same cut, two decisions](sd-cap-cut.svg)

- **CP:** the larger side continues to work normally. Only the smaller one refuses. So CP does **not** mean "everything is down", but "those who are cut off must wait"
- **AP:** both sides continue. When the line works again, there are two buyers for one lamp, and somebody has to sort it out

---

## Which one for what?

| | Better | Why |
| --- | --- | --- |
| Account balance, last seat | **CP** | An error costs more than waiting |
| Who is the boss of this cluster | **CP** | Two bosses are a disaster |
| Likes, feed, comments | **AP** | Nobody notices a second's delay |
| Shopping basket | **AP** | Rather one item too many than "please come back later" |
| Cash machine | Mixed | Offline it pays out, but only up to a limit |

The cash machine shows how companies really think: not black or white, but **"open, with limited risk"**.

**And you decide for each action, not for the whole system.** In one shop, the basket is AP and the payment CP.

---

## PACELC: and the rest of the time?

The network is cut perhaps an hour a year. What about the other 8,759 hours? Then there is a different choice, and it is the more important one in daily life:

- **PAC:** if there is a **P**artition, choose **A** or **C**
- **ELC:** **E**lse (normally), choose **L**atency or **C**onsistency

If everyone is to see the newest at once, you must phone your sister before every sale. That costs time, **every time**. If the copies are in Mumbai and Frankfurt, a good 100 ms. If you do not wait, it is quick, but for a moment she has an old state.

| | When cut | Otherwise | Examples in their usual setting |
| --- | --- | --- | --- |
| **PA/EL** | Open | Quick | Cassandra, DynamoDB with normal reads |
| **PC/EC** | Correct | Correct | Spanner, CockroachDB, etcd, ZooKeeper |

Many can do both, depending on how you ask. DynamoDB, for example, offers the exact read for each request, for more money. So a label for a whole product is always only half true.

---

## Three misunderstandings

- **"We have no partition, we are in one data centre."** You do. A switch that is overloaded for a minute is one, too. And a machine that is busy for 30 seconds looks just the same to the others
- **"The C is the same as in ACID."** No. There it means "the rules hold", here "all see the newest"
- **"Eventually consistent means wrong."** It means: a moment later. For most things that is right

---

## Common mistakes

- "We choose CA." That does not exist with several machines
- Naming a product as CP or AP without saying which setting
- Choosing AP without a plan for what happens to the two lamp buyers afterwards
- Choosing CP for likes

---

## Deep dive (interview Q&A)

<toggle>
How do you put things right after an AP phase?

By a rule that you have thought of beforehand. "The last one wins": simple, loses something. "Put both together": for baskets. "The customer decides": two versions of a document. For the lamp: whoever ordered first gets it, and the other gets an apology and a voucher.
</toggle>

<toggle>
Can you not simply avoid the choice with very good networks?

Google comes close with Spanner: its own cables, atomic clocks, several routes. Cuts are so rare there that people hardly notice them. But if one happens, Spanner chooses correct. So it is still CP, just with very few failures.
</toggle>

<toggle>
Which side is the larger one if the cut is 2 to 2?

Neither. Then **both** stop. That is why you take an odd number of machines, and spread them over three buildings, not two.
</toggle>

---

## Interview cheatsheet

- "If the network is cut: correct or open. We do not choose P"
- CP: the minority refuses. AP: both continue, tidy up later
- PACELC: normally, it is quick against correct
- Decide per action, with one example of each
- Odd number, three places
