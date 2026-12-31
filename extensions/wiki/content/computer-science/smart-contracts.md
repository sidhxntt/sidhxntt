---
title: "Smart Contracts"
slug: "smart-contracts"
section: "Web3"
group: "Programmable Chains"
order: 9007
icon: "📃"
cover: "https://images.unsplash.com/photo-1751759196124-a0b55924a36d"
coverPosition: "50%"
---

<callout icon="📃" color="purple_bg">
<b>A smart contract is a program on a chain that holds money and follows its own rules. Not even its author can make an exception.</b>

- It is neither smart nor a contract. It is closer to a <b>vending machine</b>
- Once it is there, its code normally cannot be changed. Mistakes stay
- Everything in it is public, including what you marked as private
</callout>


<table-of-contents />

---

## In plain words

A vending machine: put in a coin, press B4, get a bar of chocolate. No salesperson, no haggling, no trust needed. The rule is built into the machine.

You could imagine the same for other things: a machine that holds a deposit until the parcel arrives. A machine that pays out if it rained. A machine that sells tickets and passes 5% of every resale to the band.

Such a machine is a <b>smart contract</b>. It stands on the chain, holds money, and does what its code says.

Where the comparison stops: if a vending machine swallows your coin, there is a telephone number on it. Here there is none, unless somebody built one in beforehand.

---

## A first contract, line by line

A piggy bank for a common goal. Everyone may pay in. If the goal is reached, the owner gets the money. If not, everyone gets theirs back.

```solidity
contract Goal {
    address public immutable owner;            // who may collect
    uint public immutable goal;                // how much is needed
    uint public immutable deadline;            // until when
    mapping(address => uint) public paid;      // who has paid how much
    uint public total;
    event Paid(address who, uint amount);

    constructor(uint goal_, uint days_) {      // runs once, at the beginning
        owner = msg.sender; goal = goal_; deadline = block.timestamp + days_ * 1 days;
    }
    function pay() external payable {          // "payable": may receive money
        require(block.timestamp < deadline, "too late");
        paid[msg.sender] += msg.value; total += msg.value;
        emit Paid(msg.sender, msg.value);
    }
    function collect() external {
        require(msg.sender == owner, "only the owner");
        require(total >= goal, "goal not reached");
        (bool ok, ) = owner.call{value: address(this).balance}(""); require(ok, "transfer failed");
    }
    function refund() external {
        require(block.timestamp >= deadline && total < goal, "not now");
        uint mine = paid[msg.sender];
        paid[msg.sender] = 0;                  // first note it down, then pay
        (bool ok, ) = msg.sender.call{value: mine}(""); require(ok, "transfer failed");
    }
}
```

Now we let people use it:

```js
import { person, deploy, balance, passTime } from 'tinychain';
const [asha, ben, chen] = [await person('Asha'), await person('Ben'), await person('Chen')];
const eth = 10n ** 18n, say = (t, r) => console.log(t.padEnd(38), r.ok ? 'ok ' + r.events.join() : 'refused: ' + r.why);
const g = await deploy(asha, 'Goal', [10n * eth, 30]);
say('Ben pays 4', await g.call(ben, 'pay', [], { value: 4 }));
say('Chen pays 3', await g.call(chen, 'pay', [], { value: 3 }));
say('Asha collects, only 7 of 10', await g.call(asha, 'collect'));
say('Ben wants his money back too early', await g.call(ben, 'refund'));
passTime(31 * 24 * 3600);
say('Chen pays after 31 days', await g.call(chen, 'pay', [], { value: 3 }));
say('Ben asks for a refund', await g.call(ben, 'refund'));
say('Ben asks again', await g.call(ben, 'refund'));
console.log('Ben has', await balance(ben), '| Chen has', await balance(chen), '| the contract holds', await balance(g));
```

Output:

```text
Ben pays 4                             ok Paid(Ben, 4000000000000000000)
Chen pays 3                            ok Paid(Chen, 3000000000000000000)
Asha collects, only 7 of 10            refused: goal not reached
Ben wants his money back too early     refused: not now
Chen pays after 31 days                refused: too late
Ben asks for a refund                  ok 
Ben asks again                         ok 
Ben has 100 | Chen has 97 | the contract holds 3
```

Nobody had to be trusted, not even Asha. She <b>cannot</b> run off with the money, because no line of the code allows it.

Look at the second refund: it says "ok" and pays zero, because the note was already set to zero.

---

## The words of Solidity

<b>Solidity</b> is the most common language for this. It looks like JavaScript with types.

| Word | Meaning |
| --- | --- |
| <code>msg.sender</code> | Who is calling right now |
| <code>msg.value</code> | How much ETH came along |
| <code>mapping</code> | A table from key to value. You cannot list its keys |
| <code>require(condition, "why")</code> | If not, stop and undo everything |
| <code>external</code>, <code>public</code>, <code>internal</code>, <code>private</code> | Who may call it |
| <code>view</code>, <code>pure</code> | Only reads, or does not even read |
| <code>payable</code> | May receive ETH |
| <code>event</code> / <code>emit</code> | Entry in the log for the outside world |
| <code>modifier</code> | A check you can put in front of several functions |
| <code>immutable</code>, <code>constant</code> | Fixed for ever, and cheaper |

There are only whole numbers, no fractions. Money is counted in wei. Since version 0.8 an overflow stops the program instead of starting again at zero.

---

## All or nothing

A call either succeeds completely or leaves no trace. If contract A calls B and B calls C, and C fails, everything can be undone together. This makes contracts wonderful building blocks: you can combine five of them in one transaction and be sure that you will not be left standing in the middle. That is the reason DeFi grew so fast: [DeFi and Stablecoins](/wiki/computer-science/defi-and-stablecoins).

---

## Can it really never be changed?

The code at an address stays as it is. But there is a common trick, the <b>proxy</b>:

![The address stays, the code behind it changes](cs-proxy-contract.svg)

- Users always talk to the same small contract, which holds the data and the money.
- It borrows its behaviour from a second contract.
- The owner can point it at a new version.

This is handy for repairs. And it means that someone <b>can</b> change the rules. So ask of every contract: who may do that? One person, a group with several signatures, a vote with a waiting period?

---

## Everything is public

```solidity
contract Secret {
    uint private luckyNumber;                  // "private" only means: other contracts cannot read it
    constructor(uint n) { luckyNumber = n; }
    function guess(uint n) external view returns (bool) { return n == luckyNumber; }
}
```

```js
import { person, deploy, slot } from 'tinychain';
const asha = await person('Asha'), c = await deploy(asha, 'Secret', [42]);
console.log('an outsider reads the storage directly:', String(await slot(c, 0)));
```

Output:

```text
an outsider reads the storage directly: 42
```

Randomness is a similar trap. Whatever a contract uses as "random" (the time, the previous block) is known to others or can be influenced. For a lottery you need a special service: [Oracles and Bridges](/wiki/computer-science/oracles-and-bridges).

---

## Good practice

1. <b>Checks, effects, interactions:</b> first check, then note down, and only then call others. The reason is one of the most expensive mistakes in history, explained in [Web3 Security, Scams and Honest Limits](/wiki/computer-science/web3-security-scams-and-honest-limits).
2. <b>Use tested building blocks</b> such as the OpenZeppelin library.
3. <b>Let people fetch their money</b> (pull), and do not send it to all of them in a loop (push). One receiver who refuses would otherwise block everyone.
4. <b>Test thoroughly</b>, with random inputs as well, then have it audited.
5. <b>A brake:</b> a pause function, limits for the start.
6. <b>Practise on a test network</b> such as Sepolia, where the ether is worth nothing.

To try the examples, paste them into Remix (remix.ethereum.org), an editor in the browser. It also needs a first line <code>pragma solidity ^0.8.30;</code>.

---

## Common mistakes

- <b>Relying on "private".</b>
- <b>Using <code>tx.origin</code> to check who is calling.</b> A contract in between can abuse it. Use <code>msg.sender</code>.
- <b>Loops over all users.</b>
- <b>Forgetting that a call can fail.</b> Always check the result.
- <b>Believing that code replaces law.</b> Courts see it differently.

---

## Deep dive (interview Q&A)

<toggle>
What is a smart contract?

A program stored on a chain that holds state and money and is run by every node in the same way when someone calls it.
</toggle>

<toggle>
What does require do?

It checks a condition. If it is not met, the call stops and all changes are undone.
</toggle>

<toggle>
Can smart contracts be changed?

The code at an address cannot. With a proxy, calls can be directed to new code, if the author planned for it.
</toggle>

<toggle>
Why can a contract not simply fetch a web page?

All nodes must get exactly the same result, and a web page may answer differently each time. Data from outside has to be brought in by an oracle.
</toggle>

<toggle>
What is the checks-effects-interactions pattern?

First check the conditions, then change your own state, and last of all call other contracts. That prevents them from calling back while your books are not yet correct.
</toggle>

---

## Interview cheatsheet

- Vending machine: rule built in, no exceptions.
- msg.sender, msg.value, require, mapping, event.
- All or nothing.
- Public for all, even "private".
- Check, note down, then pay.

## Where this leads

- [Tokens and NFTs](/wiki/computer-science/tokens-and-nfts): the most common kind of contract
- [Web3 Security, Scams and Honest Limits](/wiki/computer-science/web3-security-scams-and-honest-limits): how contracts get robbed
- [Saga Pattern](/wiki/system-design/saga-pattern): undoing across several systems, where "all or nothing" does not come for free

Sources: [Solidity on security](https://docs.soliditylang.org/en/latest/security-considerations.html). The contracts were compiled with Solidity 0.8.30 and run in the JavaScript version of the Ethereum VM on one machine, not on a public network.
