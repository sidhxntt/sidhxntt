---
title: "How Chains Agree: Proof of Work and Proof of Stake"
slug: "how-chains-agree-proof-of-work-and-proof-of-stake"
section: "Web3"
group: "Blockchain Basics"
order: 9004
icon: "🗳️"
cover: "https://images.unsplash.com/photo-1763905145495-6e7d3f9b22a4"
coverPosition: "50%"
---

<callout icon="🗳️" color="green_bg">
<b>Strangers on the internet have to agree on the next page of the book, although some of them cheat. The trick is to make cheating cost real money.</b>

- <b>Proof of work:</b> whoever solves a puzzle writes the next block. Cheating wastes electricity
- <b>Proof of stake:</b> whoever puts money down as a deposit may be chosen. Cheating burns the deposit
- Both replace "one person, one vote", which cannot work where anyone can have a thousand names
</callout>


<table-of-contents />

---

## In plain words

A village without a mayor must decide each day who writes in the account book. Voting? A trickster comes with a hundred false beards and wins every time.

<b>Work:</b> whoever first finds a four-leaf clover in the meadow may write today. False beards do not help. You need many people searching, and they cost money. If he writes nonsense, the others tear out the page, and the day of searching was for nothing.

<b>Stake:</b> everybody who wants to write puts gold into a glass box. A draw decides, and more gold means more chances. If the writer is caught cheating, his gold is melted down.

Where the comparison stops: villagers would argue about it. On a chain no one discusses. Every node applies the same rules by itself and simply ignores wrong blocks.

The false beards have a name: a <b>Sybil attack</b>. Every public chain needs an answer to it.

---

## Proof of work

The puzzle: find a number (the <b>nonce</b>) so that the hash of the block begins with enough zeros. No cleverness helps, only trying. But anyone can check the answer with a single hash.

```py
import hashlib, time
def mine(text, zeros):
    n, goal = 0, "0" * zeros
    while not hashlib.sha256(f"{text}|{n}".encode()).hexdigest().startswith(goal): n += 1
    return n
for z in range(1, 6):
    t = time.perf_counter(); n = mine("block 7: Asha pays Ben 5", z); sec = time.perf_counter() - t
    print(f"{z} zeros: {n + 1:>9,} tries {sec * 1000:8.1f} ms   {hashlib.sha256(f'block 7: Asha pays Ben 5|{n}'.encode()).hexdigest()[:12]}")
```

Output:

```text
1 zeros:        12 tries      0.0 ms   06a99df0e568
2 zeros:        40 tries      0.0 ms   00ca0aac70a9
3 zeros:     7,727 tries      4.0 ms   000d5ba9096b
4 zeros:    54,642 tries     28.6 ms   00006b34f2c4
5 zeros:   268,001 tries    134.0 ms   00000b2489ca
```

Each further zero makes it 16 times harder on average. Chance plays a large part, as you can see.

The people who do this are <b>miners</b>. They receive new coins and the fees. In Bitcoin the difficulty is adjusted every 2,016 blocks, so that a block takes about ten minutes, however many machines take part.

### Which chain counts?

The one with the <b>most work</b> in it. To change an old block, an attacker must redo its work and that of all later blocks, and overtake the honest miners in the meantime.

```py
import random
random.seed(4)
def overtakes(share, behind, rounds=20_000, give_up=60):
    wins = 0
    for _ in range(rounds):
        gap = behind + 1
        while 0 < gap < give_up: gap += -1 if random.random() < share else 1
        wins += gap == 0
    return wins / rounds
print("share of power   after 1 block   after 6 blocks")
for s in (0.1, 0.25, 0.4, 0.51): print(f"{s:>13.0%} {overtakes(s, 1):>14.1%} {overtakes(s, 6):>15.1%}")
```

Output:

```text
share of power   after 1 block   after 6 blocks
          10%           1.2%            0.0%
          25%          11.4%            0.1%
          40%          44.2%            5.7%
          51%          99.2%           96.8%
```

With 10% he has practically no chance after six blocks. With more than half he always wins in the end. That is the <b>51% attack</b>. And even then he cannot take coins from strangers, because he has no keys. He can undo his own payments and block those of others.

Small chains have suffered such attacks several times. For Bitcoin the machines alone would cost billions.

---

## Proof of stake

No puzzle, but a deposit. In Ethereum, which changed over in September 2022:

![A block every 12 seconds, a checkpoint every 32 blocks](cs-pos-slots.svg)

- Whoever deposits at least <b>32 ETH</b> can run a <b>validator</b>.
- Every <b>12 seconds</b> there is a <b>slot</b>. One validator is drawn to propose a block, and a group of others confirms it.
- 32 slots make an <b>epoch</b>.
- If two thirds of the whole deposit confirm two checkpoints in a row, everything before is <b>final</b>. That normally takes about 13 minutes.

"Final" is stronger than in Bitcoin. There a block only becomes more and more certain. Here, reversing a final block would mean that at least a third of all deposits are destroyed.

### Reward and punishment

- <b>Reward</b> for proposing and confirming.
- <b>Small losses</b> for being offline.
- <b>Slashing</b> for provable fraud, such as two different blocks for the same slot. Part of the deposit is destroyed, and the validator is thrown out.

```py
import random
random.seed(9); stake = {"Asha": 32, "Ben": 64, "Chen": 320, "Eve": 32}
def draw(): return random.choices(list(stake), stake.values())[0]
n = 100_000; c = {k: 0 for k in stake}
for _ in range(n): c[draw()] += 1
print({k: f"{stake[k] / sum(stake.values()):.0%} of stake, {v / n:.0%} of blocks" for k, v in c.items()})
sybil = dict(stake); del sybil["Eve"]; sybil.update({f"Eve{i}": 0.32 for i in range(100)})
print(f"Eve with 100 false names has {sum(v for k, v in sybil.items() if k.startswith('Eve')) / sum(sybil.values()):.0%} of the chances, as before")
```

Output:

```text
{'Asha': '7% of stake, 7% of blocks', 'Ben': '14% of stake, 14% of blocks', 'Chen': '71% of stake, 71% of blocks', 'Eve': '7% of stake, 7% of blocks'}
Eve with 100 false names has 7% of the chances, as before
```

False names bring nothing. Only the money counts. (In real Ethereum each of the hundred would even be turned away, because 32 is the minimum.)

---

## Side by side

| | Proof of work | Proof of stake |
| --- | --- | --- |
| Entrance fee | Machines and electricity | A deposit |
| Cheating costs | The electricity spent | The deposit |
| Energy | As much as a medium-sized country (Bitcoin) | Tiny. Ethereum's use fell by over 99.9% |
| Finality | More certain with each block | After about two epochs |
| To attack | More than half of the computing power | A third to disturb, two thirds to control |
| Critics say | Wasteful. Mining sits with a few large pools | The rich get richer. Large staking services gain influence |
| Examples | Bitcoin, Litecoin, Dogecoin | Ethereum, Cardano, Solana |

### Others

- <b>Delegated proof of stake:</b> owners elect a small group of producers. Quick, but less decentral.
- <b>Proof of authority:</b> a fixed list of known operators. For test networks and companies.
- <b>Proof of history</b> (Solana) is not an agreement by itself. It is a clock that proves the order of events, used together with stake.

---

## The triangle nobody escapes easily

It is called the <b>blockchain trilemma</b>: of the three properties <b>decentralised</b>, <b>secure</b> and <b>scalable</b> you easily get two, and the third suffers. If blocks become ten times larger, ten times more fits in, but fewer people can afford a computer that checks everything. The usual way out today is a second layer on top: [Layer 2: Rollups and Scaling a Chain](/wiki/computer-science/layer-2-rollups-and-scaling-a-chain).

---

## Compared with consensus in ordinary systems

Databases also need agreement among several machines. There, methods such as Raft are used, with a <b>known, small</b> group whose members may fail but do not lie. That needs milliseconds, not minutes. Being open to strangers and liars is what costs chains so much: [Consensus](/wiki/system-design/consensus).

---

## Common mistakes

- <b>"Miners solve useful mathematical problems."</b> The puzzle has no other use. Its cost is the point.
- <b>"51% means he can steal all coins."</b> No signature, no theft.
- <b>Treating a payment as final after one block.</b>
- <b>Confusing the two nonces.</b> Here it is the number tried in mining. In accounts it is the running number of transactions.

---

## Deep dive (interview Q&A)

<toggle>
Why do public chains need proof of work or stake?

Because anyone can create any number of identities. Voting power must be tied to something scarce: computing power or money.
</toggle>

<toggle>
How does proof of work make old blocks safe?

Each block contains work, and each later block adds more. Changing an old one means redoing everything after it faster than the honest rest.
</toggle>

<toggle>
What can someone with 51% do, and what not?

Undo his own payments and leave out those of others. He cannot create signatures or take coins from strangers.
</toggle>

<toggle>
What does finality mean?

The point from which a transaction can no longer be reversed. In proof of work only a matter of probability, in Ethereum an explicit state.
</toggle>

<toggle>
What is slashing?

The destruction of part of the deposit of a validator who can be proved to have cheated.
</toggle>

---

## Interview cheatsheet

- Sybil: many false names. Answer: scarce resource.
- PoW: hard to find, easy to check. Most work wins.
- PoS: deposit, draw, confirm, slash.
- 32 ETH, 12 s, 32 slots, final after about 13 minutes.
- Decentralised, secure, scalable: choose with care.

## Where this leads

- [Consensus](/wiki/system-design/consensus): Raft and Paxos, agreement among known machines
- [Bitcoin](/wiki/computer-science/bitcoin) and [Ethereum: Accounts, Transactions and Gas](/wiki/computer-science/ethereum-accounts-transactions-and-gas): the two approaches in practice
- [Probability and Bayes' Theorem](/wiki/computer-science/probability-and-bayes-theorem): why six blocks are usually enough

Sources: [ethereum.org on proof of stake](https://ethereum.org/en/developers/docs/consensus-mechanisms/pos/), [Bitcoin developer guide](https://developer.bitcoin.org/devguide/block_chain.html), [Bitcoin paper](https://bitcoin.org/bitcoin.pdf). The programs were run in Python and are simulations.
