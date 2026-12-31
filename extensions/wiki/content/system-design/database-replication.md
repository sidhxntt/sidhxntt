---
title: "Database Replication"
slug: "database-replication"
section: "Fundamentals"
group: "Storage"
order: 2040
icon: "🥎"
cover: "https://images.unsplash.com/photo-1569003339405-ea396a5a8a90"
coverPosition: "50%"
---

<callout icon="👯" color="yellow_bg">
**Replication keeps the same data on several machines, so one can fail and many can read.** The hard part is what happens while things change.

- One leader is the usual way, several leaders need a rule for conflicts
- Copies are always a little behind
- A copy is not a backup
</callout>

<table-of-contents />

---

## In plain words

You write a diary, and your sister keeps a copy in another city.

- If your house burns down, the diary still exists
- Relatives in her city can read it there
- But if you write something **now**, she has it only when your letter arrives. Whoever asks her before that hears yesterday's state

That is **replication**: the same data on several machines. Copying something that never changes is easy. Everything difficult comes from one question: **what happens while things change, and somebody does not answer?**

To try it yourself, with a real database on your laptop: [Hands-on Lab: Replication & Partitioning](/wiki/system-design/hands-on-lab-replication-partitioning).

---

## Why do it?

- **Safety:** one machine dies, another continues
- **Reading:** ten copies answer ten times as many questions
- **Nearness:** people in Tokyo read in Tokyo

Not a reason: backup. If someone deletes a table by mistake, it is deleted on all copies a moment later.

---

## Who may write? Three answers

![One boss, several bosses, no boss](sd-replication-three.svg)

### 1) One leader

One machine accepts all changes, and the others (**followers**, replicas) repeat them in the same order. So no two changes can contradict each other. Simple to understand, and it is the usual way in PostgreSQL, MySQL, SQL Server, and MongoDB.

**Limit:** all writes go through one machine, and if it fails, a new leader must be found.

### 2) Several leaders

One in Europe, one in Asia. Everyone writes nearby, and both send each other their changes. It also works when the line between them is broken.

**The trouble:** Asha changes the title to "Rome" in Europe, and Ravi to "Milan" in Asia, at the same second. Who is right? Possible answers:

- **The last one wins** (by clock). Simple, and one of the changes is lost silently
- **Keep both** and ask the person
- **Join them** by a rule. Special data types (CRDT) are made so that joining always works, for example for counters
- **Avoid it:** each customer has one home region, and only there are his things changed. Usually the best answer

### 3) No leader

You send the change to several machines at once and are satisfied when enough of them answer. Cassandra and ScyllaDB work this way.

With **N** copies, a write waits for **W** of them, and a read asks **R**. If **W + R is larger than N**, at least one of those asked has the newest version:

```python
from itertools import combinations


def always_meet(n, w, r):
    """Is there no way that a read misses every copy with the newest write?"""
    copies = range(n)
    return all(set(a) & set(b) for a in combinations(copies, w) for b in combinations(copies, r))


for n, w, r in [(3, 2, 2), (3, 1, 1), (3, 3, 1), (5, 3, 3), (5, 2, 3)]:
    print(f"N={n} W={w} R={r}: W+R={w + r}  newest is always seen: {always_meet(n, w, r)}"
          f"  | may fail while writing: {n - w}, while reading: {n - r}")
```

```txt
N=3 W=2 R=2: W+R=4  newest is always seen: True  | may fail while writing: 1, while reading: 1
N=3 W=1 R=1: W+R=2  newest is always seen: False  | may fail while writing: 2, while reading: 2
N=3 W=3 R=1: W+R=4  newest is always seen: True  | may fail while writing: 0, while reading: 2
N=5 W=3 R=3: W+R=6  newest is always seen: True  | may fail while writing: 2, while reading: 2
N=5 W=2 R=3: W+R=5  newest is always seen: False  | may fail while writing: 3, while reading: 2
```

3-2-2 is the classic: one machine may be away, and you still see the newest. A machine that was away is brought up to date when somebody reads (*read repair*) or by a comparison in the background.

(In practice there are a few rare cases in which even this rule is not perfect, for example two writes at the same moment. If you need certainty, use a system with consensus.)

---

## Wait for the copy, or not?

The leader has written the change. When does it say "saved"?

| | It waits for | Good | Bad |
| --- | --- | --- | --- |
| **Asynchronous** | Nobody | Quick, a slow copy disturbs nobody | If the leader dies now, the last changes are gone |
| **Synchronous** | The copy | Nothing is lost | Slower, and if the copy is away, **all writing stops** |
| **Half** | One of several copies | Nothing lost, one may be away | A little slower |

Asynchronous is the usual setting. For money, take the third.

---

## What is sent?

- **The commands.** "Set the price up by 5%". Short, but `now()` or `random()` gives a different result on each machine. Hardly used alone any more
- **The bytes** (write-ahead log, WAL): "on page 7, write this". Exact and quick, but both sides need the same database version
- **The rows** (logical): "row 42 now has price 280". Works between versions, and other programs can read it too. That is what [Change Data Capture](/wiki/system-design/change-data-capture) uses

---

## The copy is behind

Usually by milliseconds. Under load, or when a copy has to catch up, by minutes. People notice it in three ways:

![You write to the leader, and read from a copy that does not know it yet](sd-replication-lag.svg)

| What happens | Name of the cure | How |
| --- | --- | --- |
| I change my name, reload, and see the old one | **Read your own writes** | For some seconds after writing, read from the leader |
| I see a comment, reload, and it is gone again | **No going back** (monotonic reads) | The same person always asks the same copy |
| I see the answer before the question | **Right order** | Things that belong together go through the same place |

More about these promises: [Consistency Models](/wiki/system-design/consistency-models).

---

## When a machine fails

**A copy fails:** harmless. When it comes back, it says "I have everything up to number 5,812", gets the rest, and continues.

**The leader fails:**

1. **Notice it.** No sign of life for, say, 10 seconds. Too short: false alarm at every hiccup. Too long: nobody can write
2. **Choose a new one.** The copy that has the most
3. **Tell everyone** where to write from now on

This is called **failover**, and it is where systems get hurt:

- **Lost changes.** What the old leader had not yet sent is missing. If other systems already know these numbers, it gets confusing
- **Two leaders** (*split brain*). The old one was only cut off, comes back, and still accepts writes. Remedy: only who has the **majority** of votes is leader, and the old one is locked out by a growing number (*fencing*)
- **The new one is overwhelmed** because it has an empty memory and suddenly all the traffic

Choosing safely is a problem of its own, see [Consensus](/wiki/system-design/consensus). Use tools for it (Patroni, or a managed database) and practise it. An unpractised failover does not work.

---

## Common mistakes

- Taking copies for backups
- Reading a balance from a copy before booking
- Waiting for **all** copies
- Several leaders without an answer to "what if both change the same thing?"
- No alarm for how far the copies are behind

---

## Deep dive (interview Q&A)

<toggle>
How many copies?

Usually three in total, in three buildings (zones). With two, you cannot decide by majority who is right. Five where even two failures at the same time must be survived. For reading alone, you may add as many as you like that have no vote.
</toggle>

<toggle>
Five copies in five countries. A write takes how long?

Asynchronous: only the way to the leader. By majority: until the second-nearest copy has answered, because the leader itself counts as one of three. So put two copies near the leader and the rest further away.
</toggle>

<toggle>
Can a follower follow another follower?

Yes, in a chain. It relieves the leader when there are many copies, or saves sending the same thing across an ocean five times. In return, those at the end are further behind.
</toggle>

---

## Interview cheatsheet

- Safety, reading, nearness. Not backup, not more writes
- One leader is the default, several only with a plan for conflicts, none with W + R > N
- Asynchronous: quick, last moments at risk. Half: wait for one
- Name the lag and how you hide it: own writes from the leader
- Failover: notice, choose by majority, tell everyone. Say "split brain"
