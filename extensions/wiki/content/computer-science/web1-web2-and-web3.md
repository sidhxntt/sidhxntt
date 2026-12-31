---
title: "Web1, Web2 and Web3"
slug: "web1-web2-and-web3"
section: "Web3"
group: "Blockchain Basics"
order: 9001
icon: "🕰️"
cover: "https://images.unsplash.com/photo-1777523743694-c1f944c63ae6"
coverPosition: "50%"
---

<callout icon="🕰️" color="blue_bg">
<b>Web1 let you read. Web2 let you write, on somebody else's land. Web3 tries to let you own a piece of it.</b>

- The new part is not nicer websites. It is a <b>shared database that no single company controls</b>
- You identify yourself with a key and not with an account at a company
- It solves a few problems very well, and most problems not at all. Both halves are on these pages
</callout>


<table-of-contents />

---

## In plain words

Think of a town.

- <b>Web1</b> was a town with notice boards. A few people pinned things up, and everybody else read them.
- <b>Web2</b> built big halls where everybody could talk, trade and hang up pictures, free of charge. But the halls belong to a few owners. They know what you do, they make the rules, and they can show you the door. Your pictures stay behind.
- <b>Web3</b> wants a town square that belongs to nobody. The rules are written on the wall, everybody can check them, and what is yours stays yours, whichever door you came in by.

Where the comparison stops: a town square without an owner also has no caretaker. If you lose your wallet there, nobody gives you a new one. That is not a detail. It is the price of the idea.

---

## The three side by side

![Who holds the data?](cs-web-generations.svg)

| | Web1 (about 1991 to 2004) | Web2 (from about 2004) | Web3 (from about 2014) |
| --- | --- | --- | --- |
| You can | Read | Read and write | Read, write, own |
| Content comes from | A few publishers | Everybody | Everybody |
| Data lies | On many small servers | With a few platforms | On a chain, or with the user |
| You log in with | Nothing | Email and password, "Sign in with..." | A key in your wallet |
| Money comes from | Hardly any | Advertising, subscriptions | Fees, tokens |
| Rules are made by | Each site | The platform | Code and votes |

The dates are rough. All three exist side by side today. You read a recipe on a Web1-style page, comment on it on a platform, and may pay with something else.

The word "Web3" in this meaning comes from Gavin Wood, one of the founders of Ethereum, in 2014. Do not confuse it with "Web 3.0", an older idea about making websites readable for machines.

---

## The one new ingredient

Ordinary money on a computer is a number in a company's database. To send you 100, my bank subtracts and your bank adds. You trust the bank to do it properly.

Now suppose there is no bank. What stops me from spending the same 100 twice? A file can be copied, after all. This is the <b>double-spending problem</b>, and until 2009 the only known solution was a trusted middleman.

A <b>blockchain</b> solves it with a list that thousands of computers keep together and that nobody can change on their own: [Blockchain](/wiki/computer-science/blockchain).

```py
class Bank:                                              # one owner, one list
    def __init__(s): s.money = {"Asha": 100, "Ben": 0}
    def pay(s, a, b, n): s.money[a] -= n; s.money[b] += n
bank = Bank(); bank.money["Ben"] += 1_000_000            # the owner can simply write what he likes
print("one owner changed the list:", bank.money)

copies = [{"Asha": 100, "Ben": 0} for _ in range(5)]     # five keepers, each with their own list
copies[2]["Ben"] += 1_000_000                            # one of them cheats
def agreed(copies): vals = [tuple(c.items()) for c in copies]; return dict(max(set(vals), key=vals.count))
print("one of five keepers cheated:", agreed(copies))
```

Output:

```text
one owner changed the list: {'Asha': 100, 'Ben': 1000000}
one of five keepers cheated: {'Asha': 100, 'Ben': 0}
```

The second list survives a cheat because the majority disagrees. Real chains need something better than counting heads, since anyone could pretend to be a thousand keepers. That is the subject of [How Chains Agree: Proof of Work and Proof of Stake](/wiki/computer-science/how-chains-agree-proof-of-work-and-proof-of-stake).

---

## The building blocks

| Block | Does | Page |
| --- | --- | --- |
| Blockchain | The shared list | [Blockchain](/wiki/computer-science/blockchain) |
| Wallet and keys | Prove that something is yours | [Keys, Addresses and Wallets](/wiki/computer-science/keys-addresses-and-wallets) |
| Consensus | Agree on the next entry without a boss | [How Chains Agree: Proof of Work and Proof of Stake](/wiki/computer-science/how-chains-agree-proof-of-work-and-proof-of-stake) |
| Smart contract | A program that runs on the chain | [Smart Contracts](/wiki/computer-science/smart-contracts) |
| Token | Something countable that can be owned | [Tokens and NFTs](/wiki/computer-science/tokens-and-nfts) |
| dApp | A website that uses contracts | [dApps and Decentralised Storage](/wiki/computer-science/dapps-and-decentralised-storage) |
| Layer 2 | Makes it cheap and quick | [Layer 2: Rollups and Scaling a Chain](/wiki/computer-science/layer-2-rollups-and-scaling-a-chain) |
| DeFi, DAO | Finance and organisations built from the above | [DeFi and Stablecoins](/wiki/computer-science/defi-and-stablecoins), [DAOs and Governance](/wiki/computer-science/daos-and-governance) |

---

## When is it worth it?

Go through these questions honestly:

![Flow diagram: Do several parties need to write to the same data?, Ordinary database, Do they distrust each other?, Is there really nobody they all accept as a referee?, May the data be public, slow and permanent?, A blockchain may make sense](diagram:flow-dcdfd6d935c3.svg)

Most projects end at "ordinary database". That is not an insult. A database is thousands of times quicker and cheaper: [Databases and the DBMS](/wiki/computer-science/databases-and-the-dbms).

<b>Where it clearly works:</b> money that no one can block, transfers between strangers in different countries, publicly checkable rules, digital things that can be sold on without the maker's permission.

<b>Where it usually does not:</b> supply chains (the chain cannot check whether the box really contains what the label says), medical records (must be private and deletable), anything that needs an "undo".

---

## Fair criticism

- <b>Not so decentral.</b> Many people keep their coins at an exchange, that is, with a company again. Many apps depend on a few providers.
- <b>Hard to use.</b> One lost note with words, and everything is gone.
- <b>Full of fraud.</b> Money that cannot be called back attracts thieves: [Web3 Security, Scams and Honest Limits](/wiki/computer-science/web3-security-scams-and-honest-limits).
- <b>Speculation</b> is louder than use. A rising price is not proof of usefulness.
- <b>Law:</b> rules differ from country to country and keep changing. Check them for the place where you live.

These pages explain how it works. They do not advise you to buy anything.

---

## Common mistakes

- <b>Saying blockchain when you mean database.</b>
- <b>Believing that everything on a chain is true.</b> It is only <b>unchanged</b>. False information stays false.
- <b>Taking Web3 for anonymous.</b> Most chains are completely public. Your name is not on them, but your habits are.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between Web2 and Web3?

In Web2 platforms hold data and accounts and set the rules. In Web3 ownership is recorded on a shared ledger, and users prove it with their own keys.
</toggle>

<toggle>
What is the double-spending problem?

Digital data can be copied, so someone could spend the same coin twice. Either a trusted middleman keeps the books, or a network agrees on one order of transactions.
</toggle>

<toggle>
Name a case in which a blockchain is the wrong choice.

Any system with one owner whom everybody trusts, for example a company's own stock list. A database is simpler, quicker and cheaper.
</toggle>

<toggle>
What does decentralised mean here?

No single party can change the data, stop the system or shut out a user. It is a matter of degree, not yes or no.
</toggle>

---

## Interview cheatsheet

- Read, write, own.
- Several writers, no trust, no referee, public data: only then a chain.
- Unchanged is not the same as true.
- No owner also means no help desk.

## Where this leads

- [Blockchain](/wiki/computer-science/blockchain): how the shared list works
- [Introduction to Distributed Systems](/wiki/system-design/introduction-to-distributed-systems): many machines that trust each other, the more common case
- [CAP Theorem & PACELC](/wiki/system-design/cap-theorem-pacelc): the limits that apply to every distributed system, chains included

Sources: [ethereum.org on DAOs and ownership](https://ethereum.org/en/dao/). The program was run in Python.
