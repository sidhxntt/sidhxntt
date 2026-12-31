---
title: "DeFi and Stablecoins"
slug: "defi-and-stablecoins"
section: "Web3"
group: "Using Web3 Safely"
order: 9012
icon: "🏦"
cover: "https://images.unsplash.com/photo-1700085664050-43cea0e1c3fd"
coverPosition: "50%"
---

<callout icon="🏦" color="purple_bg">
<b>DeFi rebuilds banks and exchanges as contracts. There is no counter, no opening time and no credit check, and also no protection if something goes wrong.</b>

- An exchange without a trader: a pot with two coins and one formula
- Loans only against <b>more</b> security than you borrow
- <b>Stablecoins</b> are tied to a currency. How they are backed decides whether that holds
</callout>


<table-of-contents />

---

## In plain words

At a pawnshop you hand over a gold watch worth 150 and receive 100 in cash. The shop does not ask your name or your salary. The watch is enough. If you pay back, you get it back. If gold falls and the watch is soon worth only 110, the shop sells it, before it makes a loss.

That is what a DeFi loan is, only that the pawnbroker is a program.

Where the comparison stops: a pawnbroker rings you up before he sells. The contract sells in the second in which the limit is passed, even at three in the morning.

This page explains how it works. It is not advice to take part.

---

## Exchange without a trader: the AMM

A normal exchange keeps a list of offers. That is far too expensive on a chain. The alternative, known from <b>Uniswap</b>, is an <b>automated market maker</b>: a pot with two coins and the rule

<b>x × y = k</b>

The product of the two amounts must stay the same. Whoever takes out ETH must put in so many dollars that the product fits again. The price follows by itself: the emptier one side gets, the dearer it becomes.

![Every trade moves along the curve](cs-amm-curve.svg)

```solidity
contract Pool {
    uint public eth_; uint public usd;                                     // the two amounts in the pot
    constructor(uint e, uint u) { eth_ = e; usd = u; }
    function buyEth(uint usdIn, uint minEthOut) external returns (uint out) {
        uint withFee = usdIn * 997 / 1000;                                  // 0.3% stays with those who filled the pot
        out = eth_ - (eth_ * usd) / (usd + withFee);
        require(out >= minEthOut, "price moved too far");
        usd += usdIn; eth_ -= out;
    }
}
```

```js
import { person, deploy } from 'tinychain';
const a = await person('Asha'), M = 1_000_000n;                             // amounts with six decimals
for (const usd of [100, 10_000, 200_000, 2_000_000]) {
  const p = await deploy(a, 'Pool', [1000n * M, 2_000_000n * M]);          // 1,000 ETH and 2,000,000 dollars: price 2,000
  const out = Number((await p.call(a, 'buyEth', [BigInt(usd) * M, 0])).value) / 1e6;
  console.log(`${usd.toLocaleString('en').padStart(9)} dollars -> ${out.toFixed(4).padStart(9)} ETH, that is ${(usd / out).toFixed(0)} per ETH`);
}
const p = await deploy(a, 'Pool', [1000n * M, 2_000_000n * M]);
await p.call(a, 'buyEth', [200_000n * M, 0]);                               // somebody else is quicker
console.log('Asha expects at least 4.9 for 10,000:', (await p.call(a, 'buyEth', [10_000n * M, 4_900_000n])).why);
```

Output:

```text
      100 dollars ->    0.0498 ETH, that is 2006 per ETH
   10,000 dollars ->    4.9603 ETH, that is 2016 per ETH
  200,000 dollars ->   90.6611 ETH, that is 2206 per ETH
2,000,000 dollars ->  499.2489 ETH, that is 4006 per ETH
Asha expects at least 4.9 for 10,000: price moved too far
```

- The larger your purchase in relation to the pot, the worse the price. This is called <b>slippage</b>.
- <code>minEthOut</code> is your protection. Without a limit somebody can push in before you: the sandwich from [Ethereum: Accounts, Transactions and Gas](/wiki/computer-science/ethereum-accounts-transactions-and-gas).

### Those who fill the pot

They receive the fees. Their risk is called <b>impermanent loss</b>: if the price moves strongly, the formula leaves them with more of the coin that lost value.

```py
from math import sqrt
for r in (1, 1.25, 1.5, 2, 4): print(f"price x {r:<5} pot is worth {2 * sqrt(r) / (1 + r) - 1:7.1%} compared with simply keeping both coins")
```

Output:

```text
price x 1     pot is worth    0.0% compared with simply keeping both coins
price x 1.25  pot is worth   -0.6% compared with simply keeping both coins
price x 1.5   pot is worth   -2.0% compared with simply keeping both coins
price x 2     pot is worth   -5.7% compared with simply keeping both coins
price x 4     pot is worth  -20.0% compared with simply keeping both coins
```

"Impermanent", because it disappears if the price comes back. If you leave before then, it is quite permanent.

---

## Lending

On <b>Aave</b> or <b>Compound</b> you pay coins into a pot and receive interest. Others borrow from it and pay interest. The rate rises automatically when the pot gets empty.

As nobody checks who you are, you have to put in more than you take out.

```py
def health(eth, price, debt, limit=0.80): return eth * price * limit / debt
eth, debt = 10, 12_000
for price in (2000, 1800, 1600, 1500, 1400):
    h = health(eth, price, debt); print(f"ETH at {price}: security {eth * price:>6,}, debt {debt:,}, health {h:.2f}  {'ok' if h >= 1 else 'LIQUIDATED: part of the security is sold at a discount'}")
```

Output:

```text
ETH at 2000: security 20,000, debt 12,000, health 1.33  ok
ETH at 1800: security 18,000, debt 12,000, health 1.20  ok
ETH at 1600: security 16,000, debt 12,000, health 1.07  ok
ETH at 1500: security 15,000, debt 12,000, health 1.00  ok
ETH at 1400: security 14,000, debt 12,000, health 0.93  LIQUIDATED: part of the security is sold at a discount
```

If the health falls below 1, <b>anybody</b> may pay off part of your debt and gets your security at a discount for it. Programs wait for exactly that. In a crash many are sold at the same time, which presses the price down further.

Why would anyone borrow less than they put in? To keep their coins and still have money, or to bet on rising prices with borrowed money. The second is how people lose everything.

---

## Flash loans: a million for twelve seconds

Because a transaction is all or nothing, there is a kind of loan that cannot exist elsewhere: you borrow any amount <b>without security</b>, on condition that you return it in the <b>same transaction</b>. If you do not, the whole transaction is undone, and the loan never took place.

```py
class Pot:
    def __init__(s, n): s.n = n
    def flash(s, n, use):
        before, fee = s.n, n * 9 // 10_000; s.n -= n; back = use(n)
        if back < n + fee: s.n = before; return "not paid back in full: everything undone, as if nothing had happened"
        s.n += n + fee; return f"paid back with {fee} fee, {back - n - fee} left as profit"
pot = Pot(5_000_000)
print("buys at 1.98, sells at 2.00:", pot.flash(1_000_000, lambda n: int(n / 1.98 * 2.00)))
print("idea did not work:          ", pot.flash(1_000_000, lambda n: int(n * 0.99))); print("pot:", pot.n)
```

Output:

```text
buys at 1.98, sells at 2.00: paid back with 900 fee, 9201 left as profit
idea did not work:           not paid back in full: everything undone, as if nothing had happened
pot: 5000900
```

Honest uses: evening out price differences, restructuring a loan in one step. Dishonest: attacks on badly built contracts, for which nobody needs capital of their own any more: [Oracles and Bridges](/wiki/computer-science/oracles-and-bridges).

---

## Stablecoins

A currency that rises or falls by 10% a day is no good for wages. So there are coins tied to the dollar.

| Kind | Backed by | Examples | What can go wrong |
| --- | --- | --- | --- |
| Money at a bank | Dollars and short-term government bonds | USDC, USDT | You trust the company. It can freeze coins. In March 2023 USDC fell to about 0.88 for a short time, because part of its money was at a bank that failed |
| Coins as security | More ETH and others than was issued | DAI, now USDS | A crash faster than the sales |
| Algorithm only | A second coin of its own | TerraUSD | A bank run. In May 2022 it fell to almost zero within days, and some 40 billion dollars were gone |

The lesson from the third row: <b>something backed only by trust in itself is not backed.</b>

Stablecoins are the most used product in this field, for transfers across borders for example. Many countries now have rules for them, in the EU the regulation MiCA.

---

## Building blocks that fit together

Because contracts can call each other and everything is public, one can combine: swap here, lend there, use the receipt as security in a third place. People speak of "money Lego". It also means: if the lowest brick breaks, the whole tower falls.

### Where do the returns come from?

If someone offers you 20% interest, ask who pays it. Honest answers: borrowers, traders' fees. Warning signs: "in our own token" (which has to be sold to somebody), or no answer. If you cannot find the source, you are the source.

---

## Risks at a glance

- <b>Errors in the contract:</b> audited contracts have been robbed too.
- <b>Oracle:</b> false price, false liquidation.
- <b>Administrators</b> with too much power, or criminals who empty the pot and vanish (<b>rug pull</b>).
- <b>No deposit insurance</b>, no customer service.
- <b>Law and tax</b> differ from country to country.

---

## Common mistakes

- <b>Swapping without a limit for the price.</b>
- <b>Borrowing right up to the limit.</b>
- <b>Comparing yields without the risk.</b>
- <b>Treating a stablecoin as a bank account.</b>

---

## Deep dive (interview Q&A)

<toggle>
How does an automated market maker set the price?

By the ratio of the two amounts in the pot. With x × y = k each purchase makes the coin bought dearer.
</toggle>

<toggle>
Why must loans be over-secured?

The contract does not know who you are and cannot sue you. The security is the only thing it can hold on to.
</toggle>

<toggle>
What is a flash loan?

A loan without security that must be returned in the same transaction. If not, everything is undone.
</toggle>

<toggle>
What is impermanent loss?

The disadvantage of someone who filled the pot, compared with simply keeping the coins, when the price ratio changes.
</toggle>

<toggle>
How do stablecoins differ?

By what stands behind them: money at a bank, other coins with a safety margin, or just an algorithm. The last kind has failed spectacularly.
</toggle>

---

## Interview cheatsheet

- x × y = k. Large purchase, bad price.
- Always set a minimum.
- Loan: health below 1 means sale.
- Flash loan = all or nothing in one transaction.
- Who pays the interest?

## Where this leads

- [Design a Payment System](/wiki/system-design/design-a-payment-system): money in ordinary systems, with undo
- [Distributed Transactions](/wiki/system-design/distributed-transactions): "all or nothing" when there are several databases
- [Web3 Security, Scams and Honest Limits](/wiki/computer-science/web3-security-scams-and-honest-limits): how to protect yourself

Sources: [ethereum.org on stablecoins](https://ethereum.org/en/stablecoins/), [ethereum.org on DeFi](https://ethereum.org/en/defi/). The contract was compiled with Solidity 0.8.30 and run in the JavaScript version of the Ethereum VM on one machine. All prices are invented.
