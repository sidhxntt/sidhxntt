---
title: "Bitcoin"
slug: "bitcoin"
section: "Web3"
group: "Blockchain Basics"
order: 9005
icon: "🪙"
cover: "https://images.unsplash.com/photo-1673427079629-418917214ffc"
coverPosition: "50%"
---

<callout icon="🪙" color="orange_bg">
<b>Bitcoin is a payment system without a bank, running since January 2009. It can do little, and it does that little very reliably.</b>

- Coins are not balances. They are like banknotes: each is spent whole, and you get change
- There will never be more than 21 million. New ones appear in blocks, and the amount halves about every four years
- A block takes about ten minutes. That is slow on purpose
</callout>


<table-of-contents />

---

## In plain words

You have a 50 note and buy something for 30. You do not tear the note. You hand it over and get 20 back. Your purse now contains different notes from before.

Bitcoin works exactly like that. There are no accounts with balances. There are only "notes" of any value, each locked to an address. To pay, you put in whole notes, and the transaction creates new ones: one for the seller and one as change for yourself.

Where the comparison stops: real notes pass from hand to hand and leave no trace. Here everyone can follow the path of each note back to its origin.

---

## Notes, not accounts: UTXO

Such a note is called a <b>UTXO</b>, an unspent transaction output. Your "balance" is something your wallet adds up from all the notes that belong to you.

![Whole notes in, new notes out](cs-utxo-flow.svg)

```py
utxo = {("t0", 0): ("Asha", 50), ("t1", 0): ("Asha", 20)}                       # (transaction, number) -> owner, value
def spend(name, inputs, outputs, signer):
    if any(i not in utxo for i in inputs): return "refused: note does not exist or is already spent"
    if any(utxo[i][0] != signer for i in inputs): return "refused: not your note"
    got, want = sum(utxo[i][1] for i in inputs), sum(v for _, v in outputs)
    if want > got: return "refused: more out than in"
    for i in inputs: del utxo[i]
    for k, o in enumerate(outputs): utxo[name, k] = o
    return f"ok, {got} in, {want} out, {got - want} left for the miner"
balance = lambda who: sum(v for o, v in utxo.values() if o == who)
print(spend("t2", [("t0", 0), ("t1", 0)], [("Ben", 60), ("Asha", 9)], "Asha")); print("Asha", balance("Asha"), "| Ben", balance("Ben"))
print("the same note again:", spend("t3", [("t0", 0)], [("Eve", 50)], "Asha"))
print("Eve tries Ben's note:", spend("t4", [("t2", 0)], [("Eve", 60)], "Eve"))
```

Output:

```text
ok, 70 in, 69 out, 1 left for the miner
Asha 9 | Ben 60
the same note again: refused: note does not exist or is already spent
Eve tries Ben's note: refused: not your note
```

The <b>fee</b> is not written down anywhere. It is what goes in and does not come out. If you forget the change, the miner gets it. That has happened, and it was expensive.

---

## Where new coins come from

The first transaction in each block creates coins out of nothing for the miner: the <b>block reward</b>. It began at 50 and is halved every 210,000 blocks.

```py
reward, total, block, year = 50 * 10**8, 0, 0, 2009.0                    # in satoshi, the smallest unit
rows = []
while reward: rows.append((round(year), block, reward / 1e8)); total += reward * 210_000; block += 210_000; reward //= 2; year += 210_000 * 10 / 60 / 24 / 365.25
for y, b, r in rows[:6]: print(f"around {y}: from block {b:>9,} {r:>8} BTC per block")
print(f"... {len(rows)} periods, all in all {total / 1e8:,.4f} BTC, the last one around {rows[-1][0] + 4}")
```

Output:

```text
around 2009: from block         0     50.0 BTC per block
around 2013: from block   210,000     25.0 BTC per block
around 2017: from block   420,000     12.5 BTC per block
around 2021: from block   630,000     6.25 BTC per block
around 2025: from block   840,000    3.125 BTC per block
around 2029: from block 1,050,000   1.5625 BTC per block
... 33 periods, all in all 20,999,999.9769 BTC, the last one around 2141
```

The real halvings came a little earlier (2012, 2016, 2020, April 2024), because blocks were found slightly faster than every ten minutes. Since 2024 it is 3.125 BTC.

The upper limit of 21 million does not stand anywhere as a number. It follows from this rule. The smallest unit is a <b>satoshi</b>, a hundred-millionth of a bitcoin.

When the reward becomes tiny, miners will have to live on fees. Whether that will be enough to protect the network is an open question.

---

## How it holds together

- <b>Agreement</b> by proof of work with SHA-256, applied twice: [How Chains Agree: Proof of Work and Proof of Stake](/wiki/computer-science/how-chains-agree-proof-of-work-and-proof-of-stake).
- <b>Difficulty</b> is recalculated every 2,016 blocks, so about every two weeks. It may change by at most a factor of four.
- <b>The block head</b> is only 80 bytes. A phone can store all heads and check single payments with a Merkle proof: [Blockchain](/wiki/computer-science/blockchain).
- <b>New coins</b> may only be spent after 100 blocks, in case their block is dropped after all.
- <b>Script:</b> each note carries a small condition, usually "whoever can sign for this address". There are also "2 of 3 signatures" and "not before next year". Loops are missing on purpose, so that every check ends.

### How much fits in?

```py
for name, size in (("simple payment", 250), ("modern address type", 140)): print(f"{name:<20} about {1_000_000 / size / 600 * (1 if size == 250 else 1.0):4.1f} payments per second with 1 MB every 10 minutes")
```

Output:

```text
simple payment       about  6.7 payments per second with 1 MB every 10 minutes
modern address type  about 11.9 payments per second with 1 MB every 10 minutes
```

In practice it is about 3 to 10 per second. Card networks handle thousands. For small daily payments a second layer was built.

---

## Lightning: a tab at the bar

You go to the same café every day. You do not pay each coffee by bank transfer. You open a tab and settle at the end of the month.

- Two people lock an amount on the chain together (<b>opening a channel</b>: one transaction).
- Then they exchange signed notes about who owns how much of it, thousands of times, free of charge and at once.
- At the end the last state goes onto the chain (<b>closing</b>: one transaction).
- Whoever presents an <b>old</b> state can be punished and loses everything in the channel.

You do not need a channel to everybody. Payments can be passed along through others who are connected. The price: money is tied up in channels, and someone has to be online or have the channel watched.

---

## Fees and waiting

Transactions wait in the <b>mempool</b>. Miners take those that pay most <b>per byte</b>. The value does not matter: sending 5 costs as much as sending 5 million. Many small notes make a transaction large and expensive, just as paying with a bag of coins does.

If a payment hangs, you can send it again with a higher fee.

---

## Honest limits

- <b>Electricity:</b> estimates are in the range of a medium-sized country.
- <b>Price:</b> it goes up and down strongly. That makes it a poor unit for wages and rents.
- <b>Privacy:</b> everything is public. Companies specialise in linking addresses to people.
- <b>Lost coins:</b> estimates say that millions of bitcoins can never be moved again, because the keys are gone.
- <b>Who invented it?</b> Someone under the name Satoshi Nakamoto, unknown to this day.

This page explains the technology. It is not advice to buy or sell.

---

## Common mistakes

- <b>Looking for an account balance</b> in the protocol. There is none.
- <b>Building a transaction by hand and forgetting the change.</b>
- <b>Using the same address again and again.</b> It joins up your history. Wallets make a new one each time.
- <b>Taking "confirmed" for "final" after one block.</b> For larger sums people wait for six.

---

## Deep dive (interview Q&A)

<toggle>
What is a UTXO?

An output of an earlier transaction that has not been spent yet. It is always spent whole, and the rest comes back as change.
</toggle>

<toggle>
How does Bitcoin prevent double spending?

Each node keeps the set of unspent outputs. Once used, an output is gone from it. Which of two competing payments counts is decided by the chain with the most work.
</toggle>

<toggle>
What is the halving?

Every 210,000 blocks the reward for miners is cut in half. That limits the total to just under 21 million.
</toggle>

<toggle>
UTXO or accounts: what are the advantages?

UTXOs can be checked in parallel and make it easier to use new addresses. Accounts, as in Ethereum, are simpler for programs that have to remember something.
</toggle>

<toggle>
How does Lightning make payments quick?

Two parties lock money once on the chain and then exchange signed states directly. Only opening and closing touch the chain.
</toggle>

---

## Interview cheatsheet

- Notes in, notes out, the difference is the fee.
- 10 minutes, 2,016 blocks, 210,000 blocks, 21 million.
- Reward 3.125 BTC since April 2024.
- Script without loops.
- Lightning = tab, settled at the end.

## Where this leads

- [Ethereum: Accounts, Transactions and Gas](/wiki/computer-science/ethereum-accounts-transactions-and-gas): the same basic idea with programs on top
- [Layer 2: Rollups and Scaling a Chain](/wiki/computer-science/layer-2-rollups-and-scaling-a-chain): other ways to take work off the chain
- [Design a Payment System](/wiki/system-design/design-a-payment-system): how payments work when there is a referee

Sources: [Bitcoin paper](https://bitcoin.org/bitcoin.pdf), [Bitcoin developer guide](https://developer.bitcoin.org/devguide/block_chain.html). The programs were run in Python and are simplified models.
