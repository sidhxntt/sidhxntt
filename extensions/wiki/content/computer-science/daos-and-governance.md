---
title: "DAOs and Governance"
slug: "daos-and-governance"
section: "Web3"
group: "Using Web3 Safely"
order: 9013
icon: "🏛️"
cover: "https://images.unsplash.com/photo-1780765297598-50728ca704c8"
coverPosition: "50%"
---

<callout icon="🏛️" color="green_bg">
<b>A DAO is a group whose cash box is guarded by a contract. Money moves only when enough members have voted for it.</b>

- Statutes and cash box are code. Everybody can look at both
- Voting is easy. Getting people to take part, and keeping the rich from deciding alone, is hard
- In practice most DAOs are a mixture of code, chat groups and a few active people
</callout>


<table-of-contents />

---

## In plain words

A football club has a cash box. According to its rules the treasurer may only spend money if the members have voted for it. But the treasurer holds the key. If he runs off, you have the rules and no money.

In a DAO the cash box <b>is</b> the treasurer. It counts the votes itself and opens only if the result fits. Nobody holds a key.

DAO stands for <b>decentralised autonomous organisation</b>.

Where the comparison stops: a club has a chairwoman, a court and common sense. A DAO that has decided something stupid carries it out.

---

## A small DAO that works

```solidity
contract Club {
    mapping(address => uint) public votes; uint public all;
    struct Plan { address payable to; uint amount; uint yes; uint no; uint end; bool done; }
    Plan[] public plans; mapping(uint => mapping(address => bool)) public voted;
    constructor(address[] memory who, uint[] memory n) payable { for (uint i = 0; i < who.length; i++) { votes[who[i]] = n[i]; all += n[i]; } }
    function propose(address payable to, uint amount) external returns (uint) {
        require(votes[msg.sender] > 0, "members only");
        plans.push(Plan(to, amount, 0, 0, block.timestamp + 3 days, false)); return plans.length - 1;
    }
    function vote(uint id, bool yes) external {
        Plan storage p = plans[id];
        require(block.timestamp < p.end, "voting is over"); require(!voted[id][msg.sender], "already voted"); require(votes[msg.sender] > 0, "members only");
        voted[id][msg.sender] = true; if (yes) p.yes += votes[msg.sender]; else p.no += votes[msg.sender];
    }
    function carryOut(uint id) external {
        Plan storage p = plans[id];
        require(block.timestamp >= p.end + 2 days, "waiting period");            // time to notice and to leave
        require(!p.done, "already done"); require(p.yes + p.no >= all * 40 / 100, "too few took part"); require(p.yes > p.no, "rejected");
        p.done = true; (bool ok, ) = p.to.call{value: p.amount}(""); require(ok, "transfer failed");
    }
}
```

```js
import { person, deploy, balance, passTime } from 'tinychain';
const [asha, ben, chen, dev, eve] = await Promise.all(['Asha', 'Ben', 'Chen', 'Dev', 'Eve'].map(n => person(n))), eth = 10n ** 18n, day = 86400;
const c = await deploy(asha, 'Club', [ [asha, ben, chen, dev].map(p => p.address), [30, 25, 25, 20] ], { value: 50 });
const say = (t, r) => console.log(t.padEnd(40), r.ok ? 'ok' : 'refused: ' + r.why);
say('Eve wants 50 for herself', await c.call(eve, 'propose', [eve, 50n * eth]));
say('Asha proposes 5 for Dev', await c.call(asha, 'propose', [dev, 5n * eth]));
say('Asha votes yes', await c.call(asha, 'vote', [0, true])); say('Asha votes again', await c.call(asha, 'vote', [0, true]));
say('Ben votes no', await c.call(ben, 'vote', [0, false])); say('Chen votes yes', await c.call(chen, 'vote', [0, true]));
passTime(3 * day); say('right after the vote', await c.call(dev, 'carryOut', [0]));
passTime(2 * day); say('two days later', await c.call(dev, 'carryOut', [0]));
console.log('Dev has', await balance(dev), '| the club has', await balance(c));
await c.call(ben, 'propose', [ben, 40n * eth]); await c.call(ben, 'vote', [1, true]); passTime(6 * day);
say('Ben alone votes 40 to himself', await c.call(ben, 'carryOut', [1]));
```

Output:

```text
Eve wants 50 for herself                 refused: members only
Asha proposes 5 for Dev                  ok
Asha votes yes                           ok
Asha votes again                         refused: already voted
Ben votes no                             ok
Chen votes yes                           ok
right after the vote                     refused: waiting period
two days later                           ok
Dev has 105 | the club has 45
Ben alone votes 40 to himself            refused: too few took part
```

Three protections did their work here:

- <b>Quorum:</b> at least 40% must take part. Otherwise Ben could have waited for a quiet weekend.
- <b>Waiting period</b> (timelock): between decision and execution there are two days. Whoever disagrees can still leave.
- <b>Once only:</b> no double voting, no double payment.

---

## Who may vote, and with what weight?

| Model | Idea | Weakness |
| --- | --- | --- |
| One token, one vote | Simple | Whoever is rich decides. Votes can be bought or borrowed |
| One person, one vote | Fair | How do you recognise a person online? |
| Reputation | Earned by work, not for sale | Who awards it? |
| Quadratic | Two votes cost 4 tokens, three cost 9 | Useless if one person appears as many |
| Delegation | You pass your vote to somebody you trust | Power gathers with a few |

```py
from math import sqrt
holders = {"whale": 10_000, **{f"member {i}": 100 for i in range(60)}}
def share(weight): t = sum(weight(v) for v in holders.values()); return weight(holders["whale"]) / t
print(f"one token, one vote: the whale has {share(lambda v: v):.0%} of the votes"); print(f"quadratic:           the whale has {share(sqrt):.0%} of the votes")
split = {f"fake {i}": 100 for i in range(100)}; t = sum(sqrt(v) for k, v in holders.items() if k != "whale") + sum(sqrt(v) for v in split.values())
print(f"quadratic, but the whale uses 100 false names: {sum(sqrt(v) for v in split.values()) / t:.0%}")
```

Output:

```text
one token, one vote: the whale has 62% of the votes
quadratic:           the whale has 14% of the votes
quadratic, but the whale uses 100 false names: 62%
```

A better formula does not help if you cannot tell who is a person.

---

## What it is used for

- <b>Running a protocol:</b> setting fees and limits, for example at Uniswap or Aave.
- <b>Giving out money:</b> grants for open projects.
- <b>Buying together:</b> in 2021 ConstitutionDAO collected over 40 million dollars in a few days to buy a printed copy of the American constitution, and was outbid.
- <b>Communities</b> with a common cash box.

---

## What goes wrong

- <b>Hardly anyone votes.</b> A few per cent is common. A handful of large holders then decide.
- <b>Bought majority.</b> In April 2022 someone borrowed a majority of the votes of the project Beanstalk with a flash loan ([DeFi and Stablecoins](/wiki/computer-science/defi-and-stablecoins)), voted the cash box to himself and disappeared with about 180 million dollars. There had been no sufficient waiting period.
- <b>Code errors.</b> In 2016 the first large DAO, simply called "The DAO", lost about a third of its money to an attack: [Web3 Security, Scams and Honest Limits](/wiki/computer-science/web3-security-scams-and-honest-limits). Ethereum was changed to undo it. Those who refused still run the old chain, Ethereum Classic.
- <b>Slowness.</b> A vote takes days. An emergency does not wait.
- <b>Law.</b> In many countries it is unclear what a DAO is. Members could be personally liable. Some places, such as the US state of Wyoming, have created a legal form of their own.

### Most of it happens elsewhere

People discuss in a forum, then take a trial vote without fees (for example with Snapshot, by signature only), and only the final step is on the chain. Day-to-day business is done by elected small groups with a shared wallet that needs several signatures. That is reasonable, and it shows: organisation is not a technical problem.

---

## When is it sensible?

If people who do not know each other, in many countries, want to manage a common pot, and nobody is accepted as treasurer. For a team of five a bank account and a written agreement are better.

---

## Common mistakes

- <b>No quorum or no waiting period.</b>
- <b>Counting the votes that someone holds at this moment.</b> Take a snapshot from <b>before</b> the proposal, otherwise votes can be borrowed for a moment.
- <b>Voting on everything.</b> People get tired. Delegate small things.
- <b>Believing that code replaces trust between people.</b>

---

## Deep dive (interview Q&A)

<toggle>
What is a DAO?

An organisation whose rules and cash box are in contracts, so that decisions are taken by votes and carried out automatically.
</toggle>

<toggle>
What are a quorum and a timelock for?

The quorum prevents a small group from deciding unnoticed. The timelock gives everyone time to react before a decision takes effect.
</toggle>

<toggle>
How can votes be manipulated with borrowed tokens?

If the current balance counts, someone can borrow tokens, vote and give them back. Counting the balance at an earlier point prevents this.
</toggle>

<toggle>
What is wrong with "one token, one vote"?

Influence follows wealth. Large holders can overrule everybody else.
</toggle>

---

## Interview cheatsheet

- Rules + cash box = contract.
- Propose, vote, wait, carry out.
- Quorum, timelock, snapshot.
- Rich, lazy, borrowed: three ways a vote goes wrong.
- Several signatures for daily business.

## Where this leads

- [Web3 Security, Scams and Honest Limits](/wiki/computer-science/web3-security-scams-and-honest-limits): the attack on The DAO in detail
- [Consensus](/wiki/system-design/consensus): voting among machines, which is solved much better
- [Workflow Orchestration with Airflow](/wiki/system-design/workflow-orchestration-with-airflow): carrying out agreed steps automatically, in ordinary systems

Sources: [ethereum.org on DAOs](https://ethereum.org/en/dao/). The contract was compiled with Solidity 0.8.30 and run in the JavaScript version of the Ethereum VM on one machine.
