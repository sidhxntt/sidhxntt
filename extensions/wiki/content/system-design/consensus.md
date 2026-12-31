---
title: "Consensus"
slug: "consensus"
section: "Domain Knowledge"
group: "Distributed Systems"
order: 3009
icon: "🏐"
cover: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e"
coverPosition: "50%"
---

<callout icon="🗳️" color="blue_bg">
**Consensus lets a small group agree on something and stick to it, even if some members are missing.**

- The majority decides, because two majorities always overlap
- Raft: vote for a leader, then copy the log to the majority
- Use it for few important decisions, and do not build it yourself
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [Clocks and Time in Computers](/wiki/computer-science/clocks-and-time-in-computers), [Latency, Bandwidth and Timeouts](/wiki/computer-science/latency-bandwidth-and-timeouts)

## In plain words

Five people sit in five rooms and can only push notes under the doors. They have to agree on **one** chairperson. Notes can get lost, and somebody may fall asleep.

It works with two simple rules:

1. **The majority decides.** With three of five votes you are elected. Two people can never both have three votes
2. **Rounds have numbers.** Whoever turns up with "I was elected in round 4" is told: "We are already in round 6."

**Consensus** means that a group agrees on something and **sticks to it,** even if some are missing. Nearly every large system has such a small group at its heart. In Kubernetes it is etcd.

---

## What is it needed for?

- **Who is the leader?** Exactly one database may accept writes
- **Who has the lock?**
- **What is the next entry in the log?** If all have the same entries in the same order, all have the same state
- **Which piece lies on which machine?**

Without agreement there is the well-known disaster: the network is cut, each half elects its own leader, and both accept changes (**split brain**). Afterwards there are two truths.

---

## Why always the majority?

Two majorities of the same group **always have at least one member in common**. And this one remembers what was decided before. That is the whole secret.

| Machines | Majority | May fail |
| --- | --- | --- |
| 1 | 1 | 0 |
| 2 | 2 | **0** |
| 3 | 2 | 1 |
| 4 | 3 | **1** |
| 5 | 3 | 2 |
| 7 | 4 | 3 |

You see: four are no better than three. So **always an odd number**. And 3 or 5, seldom 7: each additional one makes every decision slower, not faster.

If the network is cut into 3 and 2, the three continue. The two stop and wait.

---

## Raft: how it works

There are several methods. **Raft** was invented in 2014 with the aim of being **understandable.** Each machine is in one of three roles:

![Roles in Raft, and the way from one to the next](sd-consensus-raft.svg)

### Part 1: electing a leader

1. The leader sends "I am here" all the time (*heartbeat*)
2. If a follower hears nothing for a while, it goes up one round (*term*), votes for itself, and asks the others
3. Each may vote only **once** per round
4. Whoever has the majority is leader and sends "I am here" at once

**Why do not all stand at the same time?** Each waits for a slightly different, **random** time (for example 150 to 300 ms). Usually one wakes up first and has long been elected before the others begin.

### Part 2: keeping the log the same

1. A change goes to the leader
2. It writes it at the end of its log and sends it to all
3. As soon as **a majority** has it on disk, it counts (*committed*)
4. Now the leader answers "saved" and tells the others

The two slowest do not hold anything up. Only the majority counts.

### Part 3: the rule that ties both together

Nobody votes for a candidate whose log is **older** than its own. As every committed entry lies on a majority, and a candidate needs a majority, at least one voter knows it and refuses anyone who does not. So **something that counts is never lost.**

---

## In code: only the vote

```python
class Node:
    def __init__(self, name, log):
        self.name, self.log, self.term, self.voted = name, log, 0, {}

    def vote(self, term, candidate, last):                      # last = (term, length) of the candidate's log
        if term < self.term or not self.up:
            return False
        self.term = term
        mine = (self.log[-1][0] if self.log else 0, len(self.log))
        if last < mine or self.voted.get(term, candidate) != candidate:
            return False                                        # log too old, or vote already given
        self.voted[term] = candidate
        return True


def stand(node, everyone, reachable):
    node.term += 1
    last = (node.log[-1][0] if node.log else 0, len(node.log))
    votes = sum(n.vote(node.term, node.name, last) for n in everyone if n.name in reachable)
    need = len(everyone) // 2 + 1
    return f"{node.name} in round {node.term}: {votes} of {len(everyone)} votes -> {'LEADER' if votes >= need else 'not elected'}"


full = [(1, "a"), (1, "b"), (1, "c")]                           # (round, change)
nodes = {n: Node(n, list(log)) for n, log in
         {"A": full, "B": full, "C": full, "D": full[:1], "E": full[:1]}.items()}     # c is on 3 of 5
Node.up = True
nodes["A"].up = False                                           # the leader dies
group = list(nodes.values())

print(stand(nodes["D"], group, "ABCDE"), "(its log is too short)")
nodes["B"].term = 1
print(stand(nodes["B"], group, "ABCDE"))
nodes["E"].term = 2
print(stand(nodes["E"], group, "DE"), "(cut off with D)")
```

```txt
D in round 1: 2 of 5 votes -> not elected (its log is too short)
B in round 2: 4 of 5 votes -> LEADER
E in round 3: 2 of 5 votes -> not elected (cut off with D)
```

D gets only the votes of itself and E, because B and C have more in their logs. B wins, and with it the entry "c" is saved, although the old leader is dead. And in the cut-off group of two, nobody can ever win.

---

## The other names

- **Paxos:** the first one, from the 1990s. Proven, but hard to understand. The idea: a proposer first asks for promises ("I will not accept anything older"), then for acceptance. In practice one uses *Multi-Paxos* with a permanent leader, and that is then very similar to Raft
- **Zab:** the method in ZooKeeper, a close relative
- **Byzantine** methods (such as PBFT): these also cope with members who **lie**. They need more machines (four to survive one liar) and more messages. For blockchains and the like, not for your own data centre

| Where | Method |
| --- | --- |
| etcd (Kubernetes), Consul, CockroachDB | Raft |
| Kafka | KRaft, a Raft relative (formerly ZooKeeper) |
| ZooKeeper | Zab |
| Spanner | Paxos |

---

## Is that always possible?

A famous proof (*FLP*, 1985) says: if messages can take **any** length of time and even one machine can fail, no method can guarantee that an agreement will **always** be reached.

In practice that is not a problem: Raft **never decides wrongly**, but in very unlucky cases it may take several rounds. The random waiting times make that very unlikely.

---

## What it costs

Each decision needs a trip to the majority and a write to disk there. Within a data centre: a few milliseconds. Across continents: 100 ms and more.

**So use it sparingly:** for **few, important** things. Not each like, but "who looks after the likes".

A common design: a small group of 3 or 5 decides who leads which piece of data. The large mass of data then flows without voting.

---

## Do it yourself?

**No.** The idea fits on this page, but the many special cases do not. Use etcd, ZooKeeper, Consul, or a database that has it inside. And run those well: if this small group fails, everything stands still.

---

## Common mistakes

- Two or four machines
- All three in the same building
- Storing large things in etcd. It is made for small settings, in total a few GB
- Waiting times too short: at every hiccup a new election, and during each election nobody can write

---

## Deep dive (interview Q&A)

<toggle>
The old leader comes back and still believes it is the leader. What happens?

It sends its round number, for example 4. The others are in round 6 and refuse. It sees the higher number and becomes a follower at once. Entries that it had not brought to a majority are overwritten. Nobody had ever been told "saved" for them.
</toggle>

<toggle>
May followers answer reads?

Yes, but perhaps with an old state. For the newest, the leader must first check that it still is the leader, by a quick round of heartbeats. Some use a time limit instead ("I am certainly leader for the next 5 seconds"), but this trusts the clocks.
</toggle>

<toggle>
What is the difference to two-phase commit?

2PC needs **all** to agree, because each has different data to contribute. One missing: stop. Consensus only needs the **majority**, because all have the same. That is why it copes with failures. Large databases combine the two: 2PC between the pieces, consensus within each piece.
</toggle>

---

## Interview cheatsheet

- Majority: two majorities always overlap
- 3 survive 1, 5 survive 2, always odd, in different buildings
- Raft: election with rounds and random waiting, log to the majority
- Only those with a complete log can win
- For few important decisions, not for every write
- Do not build it yourself: etcd, ZooKeeper
