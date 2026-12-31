---
title: "Oracles and Bridges"
slug: "oracles-and-bridges"
section: "Web3"
group: "Programmable Chains"
order: 9011
icon: "🌉"
cover: "https://images.unsplash.com/photo-1780500177890-9f28f905a3fc"
coverPosition: "50%"
---

<callout icon="🌉" color="orange_bg">
<b>A chain knows only itself. An oracle brings it facts from outside. A bridge connects it with other chains. Both are where most trust, and most theft, is hidden.</b>

- The contract cannot check whether a fact is true. It can only decide whom to believe
- Good oracles ask many sources and take the <b>median</b>
- A bridge does not move coins. It locks them here and issues receipts there
</callout>


<table-of-contents />

---

## In plain words

A judge sits in a room without windows. He decides strictly by the rules, but he does not know whether it is raining. So he needs a messenger. If the messenger lies, the judgement is wrong, although the judge did everything right.

- The judge is the contract.
- The messenger is the <b>oracle</b>.

And the <b>bridge</b>? You hand in your coat at the cloakroom of theatre A and get a ticket. In theatre B somebody accepts the ticket and lends you an identical coat. That works as long as there really is a coat hanging in A. If someone breaks into the cloakroom, everybody in B holds a worthless piece of paper.

Where the comparison stops: the judge could use common sense. A contract that is told "one ether costs one cent" believes it and sells everything.

---

## Why can a contract not just look it up?

Because thousands of nodes carry out the contract and must all come to <b>exactly the same</b> result. A website may answer one of them 100 and another 101 a second later. Then there would be no agreement. So everything a contract uses has to be on the chain already.

An oracle is somebody who writes the value onto the chain in a transaction. After that all nodes see the same number.

---

## Whom to believe?

```solidity
contract Oracle {
    address[] public reporters; mapping(address => uint) public price; mapping(address => uint) public time;
    constructor(address[] memory r) { reporters = r; }
    function report(uint p) external {
        bool known; for (uint i = 0; i < reporters.length; i++) if (reporters[i] == msg.sender) known = true;
        require(known, "who are you?"); price[msg.sender] = p; time[msg.sender] = block.timestamp;
    }
    function median() external view returns (uint) {
        uint[] memory v = new uint[](reporters.length); uint n;
        for (uint i = 0; i < reporters.length; i++) if (block.timestamp - time[reporters[i]] < 1 hours) v[n++] = price[reporters[i]];
        require(n >= 3, "not enough fresh reports");
        for (uint i = 1; i < n; i++) for (uint j = i; j > 0 && v[j] < v[j - 1]; j--) (v[j], v[j - 1]) = (v[j - 1], v[j]);
        return v[n / 2];
    }
}
```

```js
import { person, deploy, passTime } from 'tinychain';
const r = []; for (const n of ['R1', 'R2', 'R3', 'R4', 'R5']) r.push(await person(n)); const eve = await person('Eve');
const o = await deploy(eve, 'Oracle', [r.map(x => x.address)]), ask = async t => { const x = await o.call(eve, 'median'); console.log(t.padEnd(34), x.ok ? String(x.value) : 'refused: ' + x.why); };
for (const [i, p] of [2000, 2010, 1995, 2005, 2002].entries()) await o.call(r[i], 'report', [p]);
await ask('five honest reports');
await o.call(r[0], 'report', [1]); await ask('one says 1');
await o.call(r[1], 'report', [1]); await ask('two say 1');
await o.call(r[2], 'report', [1]); await ask('three of five say 1');
console.log('a stranger reports:'.padEnd(34), (await o.call(eve, 'report', [5])).why);
passTime(7200); await ask('two hours without news');
```

Output:

```text
five honest reports                2002
one says 1                         2002
two say 1                          1995
three of five say 1                1
a stranger reports:                who are you?
two hours without news             refused: not enough fresh reports
```

- The <b>median</b> ignores a minority of liars completely. An average would have been ruined by the very first.
- With a majority of liars nothing helps.
- <b>Stale</b> data is refused. A price from yesterday is dangerous.

That is roughly how <b>Chainlink</b> works, the best-known network: many independent operators, a median, and a new value when the price moves noticeably or after a fixed time.

### Kinds of oracles

- <b>Prices</b>, the most frequent use.
- <b>Events:</b> weather, results of matches, flights.
- <b>Randomness</b> with a proof that nobody influenced it (<b>VRF</b>). For lotteries and games.
- <b>Optimistic:</b> somebody claims something and puts down a deposit. Whoever objects does so too, and then it is decided.

### The classic attack

A lending contract asks a small exchange for the price. The attacker borrows millions for a single transaction (<b>flash loan</b>, see [DeFi and Stablecoins](/wiki/computer-science/defi-and-stablecoins)), buys everything there, the price jumps, the contract believes it, he takes out too large a loan, and pays the first loan back. All of it within one block. Remedy: prices from several markets, averages over time, never just one small pool.

---

## Bridges

Coins cannot leave their chain. A bridge therefore works with receipts:

![Locked here, issued there](cs-bridge-lock.svg)

```py
class Bridge:
    def __init__(s, guards, need): s.locked, s.issued, s.guards, s.need = 0, 0, guards, need
    def over(s, n): s.locked += n; s.issued += n
    def back(s, n, signed_by):
        if len(set(signed_by) & s.guards) < s.need: return "refused, not enough signatures"
        s.locked -= n; return f"{n} released"
    def cover(s): return f"locked {s.locked}, receipts in circulation {s.issued}, covered {s.locked / s.issued:.0%}"
b = Bridge({"g1", "g2", "g3", "g4", "g5"}, 3); b.over(1000); print(b.cover())
print("Eve alone:", b.back(900, ["eve"]))
print("Eve has stolen three keys:", b.back(900, ["g1", "g2", "g3"])); print(b.cover())
```

Output:

```text
locked 1000, receipts in circulation 1000, covered 100%
Eve alone: refused, not enough signatures
Eve has stolen three keys: 900 released
locked 100, receipts in circulation 1000, covered 10%
```

On chain B nothing seems to have happened. The receipts are all still there. They have merely lost their value.

| Kind | Who confirms? | You trust |
| --- | --- | --- |
| Guards | A group, for example 5 of 8 | That group |
| Light client | A contract checks the other chain itself | The other chain |
| Built into a rollup | Layer 1 | The rollup's rules |
| Liquidity | Somebody pays you there from his own stock and collects here | Only until the exchange is done |

### Why bridges get robbed

They hold huge amounts in one place, and they are complicated. Some of the largest thefts in this field were bridges: <b>Ronin</b> (March 2022, roughly 540 to 625 million dollars depending on the day used for the price, stolen keys) and <b>Wormhole</b> (February 2022, about 325 million, an error in checking signatures).

If you have to move something: use the official bridge of the rollup or a large one, test with a small amount, and do not leave more than necessary in bridged form.

---

## The thought to take away

A chain can guarantee that a rule is carried out correctly. It cannot guarantee that the <b>input</b> is right. The strongest chain is of no use if its most important number comes from a single person.

---

## Common mistakes

- <b>Using the momentary price of one exchange as an oracle.</b>
- <b>Not checking the age of a value.</b>
- <b>Using the time or hash of a block as a lottery.</b>
- <b>Taking "USDC.e" and "USDC" for the same thing.</b> One is a receipt of a bridge, the other comes from the issuer.

---

## Deep dive (interview Q&A)

<toggle>
What is the oracle problem?

A contract needs data from outside but cannot check it. So part of the trust that the chain was meant to replace comes back in through the source of the data.
</toggle>

<toggle>
Why the median and not the average?

A single absurd value shifts an average as far as it likes. The median does not move until more than half of the sources are wrong.
</toggle>

<toggle>
How does a bridge work?

Coins are locked on chain A, and an equal number of receipts is created on chain B. On the way back the receipts are destroyed and the coins released.
</toggle>

<toggle>
Why are bridges popular targets?

Much money lies in one contract, and its safety often depends on a few keys or complicated checks.
</toggle>

<toggle>
How do you attack a contract by way of its oracle?

By moving the price in a small market for a moment and using the contract at just that moment.
</toggle>

---

## Interview cheatsheet

- A chain cannot look outside.
- Many sources, median, check the age.
- Randomness: VRF, never the block.
- Bridge = lock and issue. Worth only as much as what is locked.
- Rubbish in, rubbish out, only irreversible.

## Where this leads

- [API Design](/wiki/system-design/api-design): how ordinary systems fetch data from others
- [Data Quality & Data Contracts](/wiki/system-design/data-quality-data-contracts): checking data at the entrance, without a chain
- [Web3 Security, Scams and Honest Limits](/wiki/computer-science/web3-security-scams-and-honest-limits): the other ways to lose money

Sources: [ethereum.org on oracles](https://ethereum.org/en/developers/docs/oracles/), [on bridges](https://ethereum.org/en/bridges/). The contract was compiled with Solidity 0.8.30 and run in the JavaScript version of the Ethereum VM on one machine. The bridge is a model in Python.
