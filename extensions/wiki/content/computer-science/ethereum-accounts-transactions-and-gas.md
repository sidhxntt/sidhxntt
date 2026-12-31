---
title: "Ethereum: Accounts, Transactions and Gas"
slug: "ethereum-accounts-transactions-and-gas"
section: "Web3"
group: "Programmable Chains"
order: 9006
icon: "⛽"
cover: "https://images.unsplash.com/photo-1751759195545-8d02a82f435b"
coverPosition: "50%"
---

<callout icon="⛽" color="blue_bg">
<b>Bitcoin is a shared account book. Ethereum is a shared computer: anyone can put a program on it, and everybody gets the same result.</b>

- There are two kinds of accounts: people with keys, and <b>contracts</b> with code
- Every step of calculation costs <b>gas</b>. That stops endless loops and pays for the work
- A failed transaction still costs money, because the work was done
</callout>


<table-of-contents />

---

## In plain words

Picture a single old computer in the middle of the market square. Everybody can use it. Everyone can see what it does. Nobody can switch it off or secretly change a program.

As there is only one and thousands want to use it, you put in a coin for every step it calculates. Short tasks are cheap, long ones expensive. If your coins run out in the middle, it stops, undoes everything and keeps the coins.

- The computer is the <b>EVM</b>, the Ethereum Virtual Machine.
- The coins are <b>gas</b>.
- The programs are <b>smart contracts</b>: [Smart Contracts](/wiki/computer-science/smart-contracts).

Where the comparison stops: it is not one machine. Thousands of nodes calculate the same thing at the same time and compare. That makes it trustworthy, and slower than the processor in a washing machine.

---

## Two kinds of accounts

| | Person (externally owned) | Contract |
| --- | --- | --- |
| Controlled by | A private key | Its code |
| Can start a transaction | Yes | No, it only reacts |
| Has code | No (with one newer exception, see [Keys, Addresses and Wallets](/wiki/computer-science/keys-addresses-and-wallets)) | Yes |
| Has storage | No | Yes |
| Has a balance | Yes | Yes |

Each account has a balance, a <b>nonce</b> (running number), and for contracts the code and the storage. All accounts together are the <b>state</b> of Ethereum. Every block turns the old state into a new one:

<b>new state = rules(old state, transactions)</b>

That is how a transaction differs from Bitcoin. There are no notes and no change. A number goes down and another goes up: [Bitcoin](/wiki/computer-science/bitcoin).

---

## What is in a transaction?

| Field | Means |
| --- | --- |
| to | The receiver. Empty: "create a new contract" |
| value | How much ETH |
| data | Which function with which inputs, for contracts |
| nonce | Running number of the sender |
| gas limit | How many steps at most |
| max fee, priority fee | What I am prepared to pay per step |
| signature | Proof of who sends it |

The unit of money is <b>ether</b> (ETH). Its smallest part is a <b>wei</b>: 1 ETH = 10^18 wei. Gas prices are quoted in <b>gwei</b>, 10^9 wei.

---

## Gas: why, and how much?

Two reasons:

1. Nobody can tell in advance whether a program will ever end. Without a limit one endless loop would stop the whole network.
2. Every node has to do the work and keep the data. That should cost the person who causes it.

Every operation has a price. Adding costs 3 gas. Writing a <b>new</b> value into storage costs over 20,000, because all nodes must keep it for ever.

```solidity
contract GasDemo {
    uint public total;
    uint[] public list;
    function addOnly(uint a, uint b) external pure returns (uint) { return a + b; }
    function store(uint x) external { total = x; }
    function push(uint n) external { for (uint i = 0; i < n; i++) list.push(i); }
    function forever() external { while (true) { total++; } }
}
```

```js
import { person, deploy } from 'tinychain';
const asha = await person('Asha'), c = await deploy(asha, 'GasDemo');
const show = async (label, ...a) => { const r = await c.call(asha, ...a); console.log(label.padEnd(34), String(r.gas).padStart(10), r.ok ? '' : `stopped: ${r.why}`); };
await show('add two numbers', 'addOnly', [2, 3]);
await show('store a number, first time', 'store', [7]);
await show('store another, slot already used', 'store', [8]);
await show('store 10 list entries', 'push', [10]);
await show('store 100 list entries', 'push', [100]);
await show('endless loop', 'forever');
```

Output:

```text
add two numbers                           357 
store a number, first time              22331 
store another, slot already used         3131 
store 10 list entries                  226128 
store 100 list entries                2221318 
endless loop                         10000000 stopped: out of gas
```

(These numbers are for the calculation alone. Every transaction costs another 21,000 on top, plus something for its data.)

The endless loop ran until the limit of ten million was used up. Then everything it had written was undone.

### What do I pay?

<b>Fee = gas used × (base fee + tip)</b>

- The <b>base fee</b> is set by the protocol. If the previous block was more than half full, it rises by up to 12.5%, otherwise it falls. It is <b>burned</b>, so nobody gets it.
- The <b>tip</b> goes to the validator who includes your transaction.

```py
def fee(gas, base, tip): return gas * (base + tip) / 1e9
print(f"simple transfer, 21,000 gas at 10 + 2 gwei: {fee(21000, 10, 2):.6f} ETH")
base = 10.0
for full in (1, 1, 1, 1, 1, 1, .5, 0, 0, 0): base *= 1 + 0.125 * (full - .5) / .5
print(f"after six full blocks and three empty ones the base fee went from 10 to {base:.1f} gwei")
b = 10.0; n = 0
while b < 100: b *= 1.125; n += 1
print(f"ten times as expensive after {n} full blocks, that is {n * 12 / 60:.0f} minutes")
```

Output:

```text
simple transfer, 21,000 gas at 10 + 2 gwei: 0.000252 ETH
after six full blocks and three empty ones the base fee went from 10 to 13.6 gwei
ten times as expensive after 20 full blocks, that is 4 minutes
```

So fees react to a rush within minutes. It is an auction for space, not a price list.

---

## The life of a transaction

![Flow diagram: Wallet signs, Node checks signature, nonce, balance, Waiting room, Block builder picks and orders, Validators run it again and confirm, Went well?, State changes, events are written, State undone, gas is gone, Final after about 13 minutes](diagram:flow-63d59ff35b31.svg)

The order within a block is chosen by whoever builds it. If someone sees your large purchase in the waiting room, he can buy just before you and sell just after. This is known as <b>MEV</b> (maximal extractable value), and the particular trick as a <b>sandwich</b>. Protection: a tight limit for the acceptable price, or sending through a private channel.

---

## Events and reading

- <b>Reading</b> costs nothing. You ask a node, and nothing has to be agreed.
- <b>Events</b> are cheap entries in a log. Websites listen to them to know that something has happened. Contracts themselves cannot read them.

---

## Other chains

Many chains use the same virtual machine (BNB Chain, Polygon, Avalanche, and most second layers). Contracts run there nearly unchanged. Others are built differently, for example Solana, where transactions state beforehand which accounts they touch, so that many can run in parallel.

---

## Common mistakes

- <b>Storing large things on the chain.</b> One kilobyte costs hundreds of thousands of gas. Store a hash: [dApps and Decentralised Storage](/wiki/computer-science/dapps-and-decentralised-storage).
- <b>Loops over lists that grow.</b> One day they no longer fit into a block, and the function is dead for ever.
- <b>Thinking that failed means free.</b>
- <b>Setting the gas limit too low.</b> Then you pay for nothing.
- <b>Sending ETH on the wrong network.</b> The address looks the same everywhere.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between Bitcoin and Ethereum?

Bitcoin records payments and knows only simple conditions. Ethereum keeps a general state and runs arbitrary programs that change it.
</toggle>

<toggle>
What is gas for?

It measures work. It pays validators, limits each transaction, and so prevents endless loops from blocking the network.
</toggle>

<toggle>
What happens if a transaction runs out of gas?

All its changes are undone. The gas used is still paid.
</toggle>

<toggle>
What happens to the base fee?

It is burned. Only the tip goes to the validator.
</toggle>

<toggle>
What is an externally owned account?

One controlled by a private key. Only such accounts can start transactions. Contracts only react.
</toggle>

---

## Interview cheatsheet

- State + transactions → new state.
- Person: key. Contract: code and storage.
- Fee = gas × (base + tip). Base is burned.
- Writing storage is expensive, reading from outside is free.
- 21,000 gas for a plain transfer, 1 ETH = 10^18 wei.

## Where this leads

- [Smart Contracts](/wiki/computer-science/smart-contracts): writing programs for this computer
- [Layer 2: Rollups and Scaling a Chain](/wiki/computer-science/layer-2-rollups-and-scaling-a-chain): the same, a hundred times cheaper
- [Idempotency](/wiki/system-design/idempotency): the nonce is an old friend: it makes a repeated request harmless

Sources: [ethereum.org on gas](https://ethereum.org/en/developers/docs/gas/), [on proof of stake](https://ethereum.org/en/developers/docs/consensus-mechanisms/pos/). The contract was compiled with Solidity 0.8.30 and run in the JavaScript version of the Ethereum VM on one machine, not on a public network.
