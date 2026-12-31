---
title: "Blockchain"
slug: "blockchain"
section: "Web3"
group: "Blockchain Basics"
order: 9002
icon: "⛓️"
cover: "https://images.unsplash.com/photo-1602710143898-b758f0c49d13"
coverPosition: "50%"
---

<callout icon="⛓️" color="purple_bg">
<b>A blockchain is a list in which every page carries the fingerprint of the page before. Change an old page, and every later one gives you away.</b>

- Pages are called <b>blocks</b>, the fingerprint is a <b>hash</b>
- Many computers each keep the whole list, so there is no single place to attack
- The chain does not make changes impossible. It makes them <b>visible</b> and <b>expensive</b>
</callout>


<table-of-contents />

---

## In plain words

A village keeps an account book of who owes what. Two rules:

1. At the top of each new page they write a short summary of the page before, a fingerprint.
2. Every family has its own copy of the book.

One night a man rewrites page 12 so that his debt disappears. In the morning the summary on page 13 no longer fits. So he has to rewrite page 13 as well, then 14, then all the others. And then he would have to creep into every house in the village and do the same there.

Where the comparison stops: villagers know each other. On a public chain nobody knows who the others are, and anybody can join with a thousand false names. So one more thing is needed: a rule about <b>who may write the next page</b>. That is explained in [How Chains Agree: Proof of Work and Proof of Stake](/wiki/computer-science/how-chains-agree-proof-of-work-and-proof-of-stake).

---

## What is in a block?

![Each block contains the hash of the one before](cs-block-chain.svg)

- a list of <b>transactions</b>: "Asha pays Ben 5"
- the <b>hash of the previous block</b>
- a time stamp
- a summary of all transactions (the Merkle root, see below)
- something that proves the right to write this block

A hash is a fingerprint of data. If you have not met it yet, read [Cryptographic Hashing and Storing Passwords](/wiki/computer-science/cryptographic-hashing-and-storing-passwords) first.

### Worked example: a chain in twenty lines

```py
import hashlib, json
def h(block): return hashlib.sha256(json.dumps(block, sort_keys=True).encode()).hexdigest()
chain = [{"nr": 0, "prev": "0" * 64, "data": ["start"]}]
def add(data): chain.append({"nr": len(chain), "prev": h(chain[-1]), "data": data})
add(["Asha pays Ben 5"]); add(["Ben pays Chen 2"]); add(["Chen pays Asha 1"])
def check(c):
    for a, b in zip(c, c[1:]):
        if b["prev"] != h(a): return f"broken between block {a['nr']} and {b['nr']}"
    return "all links fit"
for b in chain: print(b["nr"], "prev", b["prev"][:10], "| own", h(b)[:10], "|", b["data"])
print(check(chain))
chain[1]["data"] = ["Asha pays Ben 500"]; print("after changing block 1:", check(chain))
for i in (2, 3): chain[i]["prev"] = h(chain[i - 1])
print("after repairing all later blocks:", check(chain), "| but the last hash is now", h(chain[3])[:10])
```

Output:

```text
0 prev 0000000000 | own 83a69e4ecc | ['start']
1 prev 83a69e4ecc | own 6408ccdac8 | ['Asha pays Ben 5']
2 prev 6408ccdac8 | own afc645cfd6 | ['Ben pays Chen 2']
3 prev afc645cfd6 | own a50e3c97ac | ['Chen pays Asha 1']
all links fit
after changing block 1: broken between block 1 and 2
after repairing all later blocks: all links fit | but the last hash is now dc2dc84c4f
```

Look at the last line. Someone who repairs <b>all</b> later blocks gets a chain that fits again. So hashes alone are not enough. But the last hash is a different one now, and everybody else still has the old one.

What protects a public chain is the combination: hashes make a change visible, thousands of copies make it pointless, and consensus makes writing blocks expensive.

---

## Merkle trees: proving one entry without sending all

A block can contain thousands of transactions. Your phone wants to check only its own. Must it download everything?

No. The transactions are hashed in pairs, then the results in pairs, until one hash is left, the <b>Merkle root</b>. Only that is in the head of the block. To prove one transaction, you need just the neighbours along the way up.

![Three hashes prove one of eight entries](cs-merkle-tree.svg)

```py
import hashlib, math
H = lambda *x: hashlib.sha256("".join(x).encode()).hexdigest()
def layers(items):
    level = [H(i) for i in items]; out = [level]
    while len(level) > 1:
        if len(level) % 2: level = level + [level[-1]]
        level = [H(level[i], level[i + 1]) for i in range(0, len(level), 2)]; out.append(level)
    return out
def proof(ls, i):
    p = []
    for level in ls[:-1]:
        j = i ^ 1; p.append(("left" if j < i else "right", level[min(j, len(level) - 1)])); i //= 2
    return p
def verify(item, p, root):
    x = H(item)
    for side, other in p: x = H(other, x) if side == "left" else H(x, other)
    return x == root
tx = [f"payment {i}" for i in range(4096)]; ls = layers(tx); root = ls[-1][0]; p = proof(ls, 1234)
print(len(tx), "payments, the proof needs only", len(p), "hashes")
print("payment 1234 is in the block:", verify("payment 1234", p, root), "| payment 9999:", verify("payment 9999", p, root))
```

Output:

```text
4096 payments, the proof needs only 12 hashes
payment 1234 is in the block: True | payment 9999: False
```

The same tree is used by Git, by backup tools, and by databases to compare two copies: [Trees, Search Trees and B-Trees](/wiki/computer-science/trees-search-trees-and-b-trees).

---

## What really happens to a transaction

![Flow diagram: Asha's wallet, Nearby node, Network, Block producer](diagram:flow-fa48f391442c.svg)

The word "check" matters. A node believes nobody. It recalculates every block. That is what makes the system trustworthy, and also what makes it slow: <b>everyone does all the work</b>. Ten thousand nodes are not ten thousand times faster. They are one machine, copied ten thousand times.

### Forks

Two producers may finish a block at nearly the same moment. For a short time there are two versions. The network soon continues on one of them, and the other is dropped. That is why you wait for a few blocks before you consider a payment settled.

A fork can also be intended, when the rules change. If the new rules are only stricter, old nodes still accept the blocks (<b>soft fork</b>). If they are incompatible, everyone has to update, or the chain splits in two (<b>hard fork</b>).

---

## Kinds of chains

| Kind | Who may take part | Examples | Remark |
| --- | --- | --- | --- |
| Public | Everybody | Bitcoin, Ethereum | The real invention |
| Private | One organisation decides | Internal projects | Often a database would have done |
| Consortium | A known group, for example ten banks | Networks built with Hyperledger Fabric | They know each other, so simple voting is enough |

---

## Five properties, and what they really mean

- <b>Decentralised:</b> no one can switch it off alone.
- <b>Distributed:</b> there are many copies, so it survives failures.
- <b>Immutable:</b> not "cannot be changed", but "changing it costs more than it brings, and everyone would notice".
- <b>Transparent:</b> anyone can read everything. For companies and private people that is often a problem.
- <b>Secure:</b> the chain itself has held up well. The programs on it, the exchanges and the users have not.

### What it does not do

- It does not know whether an entry is <b>true</b>. If someone records "100 kg of organic coffee", that is a claim.
- It is not suited to large files. One stores a hash on the chain and the file elsewhere: [dApps and Decentralised Storage](/wiki/computer-science/dapps-and-decentralised-storage).
- It forgets nothing. A person's right to have data deleted does not fit well with that.

---

## Uses

- <b>Money:</b> Bitcoin and others: [Bitcoin](/wiki/computer-science/bitcoin).
- <b>Programs:</b> contracts that carry themselves out: [Smart Contracts](/wiki/computer-science/smart-contracts).
- <b>Proof of time:</b> put the hash of a document on the chain, and you can later prove that it existed on that day.
- <b>Supply chains:</b> tracing goods. Works only as well as the people who type in the data.
- <b>Voting:</b> often proposed, seldom recommended by experts. The weak points are the voter's phone and the secrecy of the vote, and a chain solves neither.

---

## Common mistakes

- <b>"Blockchain means encrypted."</b> The data is public. It is signed and hashed, not encrypted.
- <b>"More nodes make it faster."</b> They make it safer, not faster.
- <b>"It cannot be hacked."</b> See [Web3 Security, Scams and Honest Limits](/wiki/computer-science/web3-security-scams-and-honest-limits).
- <b>Putting personal data on a chain.</b> It will never come off again.

---

## Deep dive (interview Q&A)

<toggle>
Why is a blockchain hard to change afterwards?

Each block contains the hash of the previous one. A change breaks all later links. The attacker would have to rebuild them all, at full cost, and faster than the honest rest of the network.
</toggle>

<toggle>
What is a Merkle tree good for?

It proves that an entry belongs to a block with only a few hashes. For 4,096 entries twelve are enough.
</toggle>

<toggle>
Public, private, consortium: what is the difference?

Who may read, write and take part in the agreement: everybody, one organisation, or a fixed group.
</toggle>

<toggle>
Why is a public chain slow?

Every node checks every transaction, and the network must agree on one order before the next block follows.
</toggle>

<toggle>
What is a fork?

Two valid continuations of the same chain. By accident they disappear after a few blocks. By a change of rules they can lead to two separate chains.
</toggle>

---

## Interview cheatsheet

- Block = transactions + hash of the previous block + proof.
- Hashes show changes, copies make them pointless, consensus makes them expensive.
- Merkle root: log₂(n) hashes prove one entry.
- Every node does all the work.
- Unchanged, public, slow, for ever.

## Where this leads

- [How Chains Agree: Proof of Work and Proof of Stake](/wiki/computer-science/how-chains-agree-proof-of-work-and-proof-of-stake): who writes the next block
- [Consensus](/wiki/system-design/consensus): agreement among machines that know each other
- [Making Writes Survive: fsync and Append-Only Logs](/wiki/computer-science/making-writes-survive-fsync-and-append-only-logs): an append-only log is the simple relative of a chain

Sources: [Bitcoin developer guide](https://developer.bitcoin.org/devguide/block_chain.html), [Bitcoin paper](https://bitcoin.org/bitcoin.pdf). The programs were run in Python.
