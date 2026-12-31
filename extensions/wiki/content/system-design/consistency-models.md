---
title: "Consistency Models"
slug: "consistency-models"
section: "Domain Knowledge"
group: "Distributed Systems"
order: 3006
icon: "👽"
cover: "https://images.unsplash.com/photo-1468164016595-6108e4c60c8b"
coverPosition: "50%"
---

<callout icon="🪜" color="blue_bg">
**A consistency model is a promise about what readers may see while the copies still differ.**

- From "as if there were one copy" down to "the same some time"
- For most apps: loose, plus "I always see my own changes"
- Show loosely, check strictly
</callout>

<table-of-contents />

---

## In plain words

You change your profile picture. A friend looks at once and sees the old one. Half a minute later he sees the new one. Annoying, but harmless.

You transfer money. The other person looks at once and sees nothing. Less harmless.

As soon as there are several copies of something, they differ for a moment. A **consistency model** is a **promise** about what readers can see in this time. It can be strict or loose. The stricter, the simpler for you, and the slower and more fragile for the machines.

---

## The ladder

![Further up: simpler to think about. Further down: quicker and tougher](sd-consistency-ladder.svg)

### 1) Linearizable (strict)

**"As if there were only one copy."** As soon as somebody has been told "saved", **everyone** sees the new value. Always.

- **Price:** each write, and also each read, must check with others. With copies in several countries that means 100 ms and more
- **For:** money, stock, "who has the lock?"

### 2) Sequential

Everyone sees the changes **in the same order**, but perhaps a little later. As with a radio play: all hear the same story in the same order, but some with a delay.

### 3) Causal

**What belongs together comes in the right order.** Ravi's answer never appears before Asha's question. Things that have nothing to do with each other may appear in any order.

That is a very good compromise: it feels right to people, and it still works when the network is cut.

### 4) Eventual (loose)

**"If nobody changes anything any more, all will be the same some time."** Not when, and not what you see until then. In practice usually under a second.

- **For:** likes, view counters, suggestions, search index

---

## In between: promises to one person

Most people do not care whether someone in Brazil sees something later. But they notice immediately when **their own** things behave strangely. So a few small promises are often enough:

| Promise | Prevents | How you build it |
| --- | --- | --- |
| **You see your own changes** | "I saved it, and it is gone!" | After writing, read from the leader for a few seconds |
| **Never backwards** | Comment there, reload, comment gone | Always send the same person to the same copy |
| **Your changes stay in order** | First "deleted", then "changed" arrives | Everything from one person through one place |
| **Writes follow reads** | Your answer is there, but the question is not | Send along what you have seen |

**Loose, plus the first two:** that is the right mixture for most apps.

---

## Try it: three copies, one after the other

```python
class Copies:
    """The first copy is the leader. The others get changes later."""

    def __init__(self, n=3):
        self.data, self.waiting = [(0, "old picture")] * n, []

    def write(self, value):
        version = self.data[0][0] + 1
        self.data[0] = (version, value)
        self.waiting = [(i, version, value) for i in range(1, len(self.data))]
        return version

    def deliver_one(self):
        i, version, value = self.waiting.pop(0)
        self.data[i] = (version, value)

    def read(self, copy, at_least=0):
        version, value = self.data[copy]
        if version < at_least:                          # this copy is too old for this person
            version, value = self.data[0]               # so ask the leader
        return version, value


c = Copies()
seen = c.write("new picture")
print("loose, asks copy 2:            ", c.read(2))
print("'I have seen version 1' + copy 2:", c.read(2, at_least=seen))
c.deliver_one()
print("loose, copy 1 then copy 2:     ", c.read(1), c.read(2), "<- backwards!")
c.deliver_one()
print("a moment later, all:           ", [c.read(i)[1] for i in range(3)])
```

```txt
loose, asks copy 2:             (0, 'old picture')
'I have seen version 1' + copy 2: (1, 'new picture')
loose, copy 1 then copy 2:      (1, 'new picture') (0, 'old picture') <- backwards!
a moment later, all:            ['new picture', 'new picture', 'new picture']
```

The whole trick is a number that the person carries along: "I have already seen version 1." With it, both promises (own changes, never backwards) are kept, without making everything strict.

---

## Who was first? Vector clocks

Two people change the same document, on two copies. Did one know about the other's change, or did it happen at the same time? Clock times are not reliable for this. So each copy counts its own changes, and with each version goes the **list of all counters**:

```python
def compare(a, b):
    keys = a.keys() | b.keys()
    a_behind = all(a.get(k, 0) <= b.get(k, 0) for k in keys)
    b_behind = all(b.get(k, 0) <= a.get(k, 0) for k in keys)
    if a_behind and b_behind:
        return "the same"
    return "second is newer" if a_behind else "first is newer" if b_behind else "at the same time: CONFLICT"


start = {"X": 1}
asha = {"X": 2}                       # Asha changes it on copy X
ravi_after = {"X": 2, "Y": 1}         # Ravi has seen Asha's version, changes it on Y
ravi_blind = {"X": 1, "Y": 1}         # Ravi only knew the beginning

print("start / Asha:         ", compare(start, asha))
print("Asha / Ravi, informed:", compare(asha, ravi_after))
print("Asha / Ravi, blind:   ", compare(asha, ravi_blind))
```

```txt
start / Asha:          second is newer
Asha / Ravi, informed: second is newer
Asha / Ravi, blind:    at the same time: CONFLICT
```

In the last case, neither is newer. Now you need a decision: show both, put them together, or let one win. The clock would simply have picked one **without telling anyone** that something is lost.

---

## Which one do I take?

Go through the actions one by one, not the whole system:

| Action | Promise |
| --- | --- |
| Pay, reduce stock | Strict |
| "Is this user name still free?" | Strict |
| Change my profile, then look at it | See my own changes |
| Comments under a post | Causal |
| Number of likes, feed, search | Loose |

A question that helps: **what is the worst that happens if somebody sees a state from five seconds ago?** If the answer is "nothing": loose. If it is "we pay twice": strict.

A useful detour: show it loosely, **check it strictly.** The list says "3 left", perhaps a little old. At the till, the real number is asked.

---

## Common mistakes

- "Eventual" without saying what the user sees meanwhile
- Assuming that W + R > N already means strict. It is close, but there are gaps, see [Database Replication](/wiki/system-design/database-replication)
- Everything strict across continents, and being surprised at 300 ms
- Confusing it with isolation: that is about several transactions, this is about several copies, see [Database Isolation Levels](/wiki/system-design/database-isolation-levels)

---

## Deep dive (interview Q&A)

<toggle>
Linearizable or serializable? They sound the same.

*Linearizable*: about one thing. Reads see the newest write, in real time. *Serializable*: about transactions with several things. The result is as if one after another, but in **any** order, even one that does not match the clock. Both together are called *strict serializable*, and that is what Spanner, for example, offers.
</toggle>

<toggle>
What are CRDTs?

Data types that are built so that putting them together always works, no matter in which order. A counter in which each copy only counts its own part. A set in which additions win. So no conflicts arise in the first place. Good for documents edited together and for apps that work offline.
</toggle>

<toggle>
How long does "eventual" take in practice?

Within a data centre usually a few milliseconds, between continents about a tenth of a second. But in case of failures it may be minutes or hours. That is why you measure the lag and raise an alarm, instead of trusting it.
</toggle>

---

## Interview cheatsheet

- A promise about what readers see while copies differ
- Ladder: strict, same order, cause before effect, some time
- Loose + own changes + never backwards is enough for most apps
- Decide per action. "What if it is five seconds old?"
- Show loosely, check strictly
