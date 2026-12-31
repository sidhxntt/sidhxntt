---
title: "Layer 2: Rollups and Scaling a Chain"
slug: "layer-2-rollups-and-scaling-a-chain"
section: "Web3"
group: "Programmable Chains"
order: 9010
icon: "🛤️"
cover: "https://images.unsplash.com/photo-1736511700651-681b234d024b"
coverPosition: "50%"
---

<callout icon="🛤️" color="blue_bg">
<b>A layer 2 does the work beside the main chain and brings back only a short, checkable summary.</b>

- A <b>rollup</b> bundles thousands of transactions into one entry on layer 1
- <b>Optimistic</b> rollups say: "it is right, unless somebody proves otherwise within a week". <b>ZK</b> rollups bring a mathematical proof along
- For users it means: the same programs for cents, not dollars. The price is one more thing to trust
</callout>


<table-of-contents />

---

## In plain words

A court is thorough and slow. If every purchase of a bread roll had to be recorded there, nobody would get breakfast.

So people trade among themselves, write everything into a notebook and hand in one sealed copy of the notebook at the court each evening. The court does not check every line.

- <b>Optimistic:</b> the court accepts the notebook. For a week anyone may object. If someone proves a false line, the notebook is thrown out, and the author pays a penalty.
- <b>Zero-knowledge:</b> the author attaches a proof which the court can check in a second, without reading the notebook.

Where the comparison stops: a judge can use discretion. Here only what the code can check counts.

---

## Why is the main chain so slow?

Because every node calculates every transaction, and because one wants ordinary people to be able to run a node: [How Chains Agree: Proof of Work and Proof of Stake](/wiki/computer-science/how-chains-agree-proof-of-work-and-proof-of-stake). Ethereum itself manages a few dozen simple transactions per second. A larger block would help a little and exclude small participants.

The idea of layer 2: <b>calculate elsewhere, but settle here.</b>

---

## How a rollup works

![Thousands of transactions become one entry](cs-rollup-flow.svg)

1. You send your transaction to a <b>sequencer</b>. It confirms within a second or less.
2. It puts many of them in order and calculates the new state.
3. It writes to layer 1: the compressed <b>data</b> and the new state as a <b>hash</b>.
4. A contract on layer 1 watches over the deposit, that is, over all the money in the layer.

The important word is <b>data</b>. Because it is published, anybody can calculate the state again, even if the operator disappears. That is the difference from "just trust us".

### Worked example

```py
import hashlib, json, zlib
def h(s): return hashlib.sha256(json.dumps(s, sort_keys=True).encode()).hexdigest()[:12]
def apply(state, txs):
    s = dict(state)
    for a, b, n in txs:
        if s.get(a, 0) >= n: s[a] -= n; s[b] = s.get(b, 0) + n
    return s
start = {"Asha": 100, "Ben": 50, "Eve": 1}; people = list(start)
txs = [(people[i % 3], people[(i + 1) % 3], 1) for i in range(3000)]
packed = zlib.compress(json.dumps(txs).encode(), 9)
honest, forged = apply(start, txs), {**apply(start, txs), "Eve": 1_000_000}
print(f"{len(txs)} transactions, {len(json.dumps(txs)):,} bytes, packed {len(packed):,} bytes, plus one hash")
def court(claimed_state, challenger=None):
    if challenger and h(apply(start, json.loads(zlib.decompress(packed)))) != h(claimed_state): return "fraud proved: batch thrown out, operator loses the deposit"
    return "accepted after 7 days"
print("honest batch, checked:       ", court(honest, "Chen")); print("forged batch, checked:       ", court(forged, "Chen")); print("forged batch, nobody looks:  ", court(forged))
```

Output:

```text
3000 transactions, 59,000 bytes, packed 238 bytes, plus one hash
honest batch, checked:        accepted after 7 days
forged batch, checked:        fraud proved: batch thrown out, operator loses the deposit
forged batch, nobody looks:   accepted after 7 days
```

The last line is the weak point of the optimistic method: at least <b>one</b> honest person must be checking. One is enough, however. And he can, because the data is public.

(Three names repeat endlessly here, so the packing works unrealistically well. In reality a transaction shrinks to somewhere between ten and a hundred bytes.)

---

## Optimistic or zero-knowledge?

| | Optimistic | ZK (validity) |
| --- | --- | --- |
| Principle | Right until proved wrong | Proof attached |
| Withdrawal to layer 1 | About 7 days, through a middleman at once for a fee | As soon as the proof is there, minutes to hours |
| Calculation | Cheap | Making the proof is expensive, checking it is cheap |
| Contracts | Almost unchanged | Today mostly unchanged too |
| Examples | Arbitrum, Optimism, Base | zkSync, Starknet, Scroll, Linea |

### What is a zero-knowledge proof?

You prove that you know something without revealing it. A classic picture: a cave with two passages, joined at the back by a locked door. You go in, I call out by which passage you are to come back. If you manage it twenty times in a row, you have the key, or you had luck of one in a million. I have not seen the key.

```py
import random
random.seed(5)
def knows_the_way(has_key, rounds):
    return all(has_key or random.choice("LR") == random.choice("LR") for _ in range(rounds))    # without the key you must guess which side I call
for r in (1, 5, 10, 20): print(f"{r:>2} rounds: a cheat gets through in {sum(knows_the_way(False, r) for _ in range(200_000)) / 200_000:.3%} of cases")
```

Output:

```text
 1 rounds: a cheat gets through in 49.933% of cases
 5 rounds: a cheat gets through in 3.150% of cases
10 rounds: a cheat gets through in 0.088% of cases
20 rounds: a cheat gets through in 0.000% of cases
```

In rollups the secrecy is not even the point. What matters is the other property: the proof is <b>tiny and quick to check</b>, however long the calculation was. That is why people speak of <b>validity proofs</b> there.

---

## Blobs: cheap space for the data

Up to 2024 rollups had to write their data into ordinary transactions, which made up most of the cost. Since then there have been <b>blobs</b>: large packets that travel with a block, have a market price of their own and are thrown away after about 18 days. That is long enough for everyone to check them. The fees on layer 2 fell steeply. The number of blobs per block has been raised since, for example in 2025 from a target of 3 to 6.

---

## Not everything called layer 2 is one

| Kind | Where is the data? | Who protects you? |
| --- | --- | --- |
| Rollup | On layer 1 | Layer 1 |
| Validium | Elsewhere, with a proof on layer 1 | Layer 1 for correctness, the keepers for the data |
| Sidechain | On a chain of its own | Only its own validators |
| Payment channel | With the two parties | Layer 1 in case of dispute: [Bitcoin](/wiki/computer-science/bitcoin) |

---

## Honest limits

- Most rollups have <b>one</b> sequencer, belonging to the company behind it. It cannot steal, but it can delay, choose the order, or break down.
- Many can still be changed by a small group with several signatures. The website L2BEAT rates how far each has come on the way to real independence.
- <b>Scattered money:</b> your tokens on Arbitrum are not on Base. You need a bridge: [Oracles and Bridges](/wiki/computer-science/oracles-and-bridges).
- Sending to the right address on the <b>wrong</b> network is one of the most common losses.

---

## Common mistakes

- <b>Believing a sidechain is as safe as the main chain.</b>
- <b>Planning a withdrawal without the seven days.</b>
- <b>Taking the quick confirmation of the sequencer for final.</b> It is a promise. Final it is once the data is on layer 1.

---

## Deep dive (interview Q&A)

<toggle>
What is a rollup?

A system that carries out transactions outside the main chain, publishes their data and a new state on it, and lets the main chain watch over correctness.
</toggle>

<toggle>
Why does a withdrawal from an optimistic rollup take a week?

Because that is the period in which anyone may prove a fraud. Only after that does the state count as correct.
</toggle>

<toggle>
Why must the data be on layer 1?

So that everybody can recalculate the state, detect a fraud and get their money out even if the operator disappears.
</toggle>

<toggle>
What does a ZK rollup do differently?

It delivers with each batch a mathematical proof that the new state is right. Nobody has to wait for objections.
</toggle>

<toggle>
What are blobs?

Cheap, temporary space for data in Ethereum blocks, intended for rollups.
</toggle>

---

## Interview cheatsheet

- Calculate outside, settle inside.
- Optimistic: a week and at least one honest checker. ZK: proof at once.
- Data on layer 1 = rollup. Data elsewhere = something else.
- Blobs made it cheap.
- One sequencer is a weak point.

## Where this leads

- [Batch Processing](/wiki/system-design/batch-processing): the same trick, many small things in one large step
- [Pre-Computing Pattern](/wiki/system-design/pre-computing-pattern): do the work elsewhere, deliver only the result
- [Oracles and Bridges](/wiki/computer-science/oracles-and-bridges): how things get from one layer to another

Sources: [ethereum.org on scaling](https://ethereum.org/en/developers/docs/scaling/), [on optimistic rollups](https://ethereum.org/en/developers/docs/scaling/optimistic-rollups/), [on Pectra](https://ethereum.org/en/roadmap/pectra/). The programs were run in Python and are models.
