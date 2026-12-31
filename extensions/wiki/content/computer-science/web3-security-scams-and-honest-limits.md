---
title: "Web3 Security, Scams and Honest Limits"
slug: "web3-security-scams-and-honest-limits"
section: "Web3"
group: "Using Web3 Safely"
order: 9014
icon: "🚨"
cover: "https://images.unsplash.com/photo-1603589138334-be34651248b0"
coverPosition: "50%"
---

<callout icon="🚨" color="red_bg">
<b>The cryptography is hardly ever broken. What breaks is the code of the contracts, the keys of the operators and the attention of the users.</b>

- <b>Reentrancy:</b> a contract pays out before it has crossed out the debt
- <b>Phishing:</b> you sign away your own coins, because the window looked harmless
- There is no undo. So caution has to come <b>before</b> the click
</callout>


<table-of-contents />

---

## In plain words

A bank vault with a door one metre thick. No thief drills through it. He rings you up, says he is from the bank, and asks you to put the money outside the door for a moment.

Or he finds that the clerk always hands out the money first and only then enters it in the book. So he asks for his 100, and while the clerk is still reaching for the pen, he asks again. And again.

The first is <b>phishing</b>. The second is <b>reentrancy</b>, and it is the most famous programming error on chains.

Where the comparison stops: a bank can block a transfer. Here nobody can.

---

## Part 1: errors in contracts

### Reentrancy, live

A contract keeps deposits. Can you see the mistake?

```solidity
contract Vault {
    mapping(address => uint) public saved;
    function put() external payable { saved[msg.sender] += msg.value; }
    function take() external {
        uint mine = saved[msg.sender]; require(mine > 0, "nothing there");
        (bool ok, ) = msg.sender.call{value: mine}(""); require(ok);       // 1. pay out
        saved[msg.sender] = 0;                                              // 2. cross out. Too late!
    }
}
contract SafeVault {
    mapping(address => uint) public saved;
    function put() external payable { saved[msg.sender] += msg.value; }
    function take() external {
        uint mine = saved[msg.sender]; require(mine > 0, "nothing there");
        saved[msg.sender] = 0;                                              // 1. cross out
        (bool ok, ) = msg.sender.call{value: mine}(""); require(ok);       // 2. pay out
    }
}
interface IVault { function put() external payable; function take() external; }
contract Visitor {                                                          // for the demonstration
    IVault v; address me = msg.sender;
    constructor(address a) { v = IVault(a); }
    function go() external payable { v.put{value: msg.value}(); v.take(); payable(me).transfer(address(this).balance); }
    receive() external payable { if (address(v).balance >= msg.value) v.take(); }   // called when money arrives: asks again at once
}
```

If a contract receives money, its <code>receive</code> function runs. There it can call the vault <b>again</b>, before the vault has finished the first call.

```js
import { person, deploy, balance } from 'tinychain';
const [asha, ben, eve] = [await person('Asha'), await person('Ben'), await person('Eve')];
for (const kind of ['Vault', 'SafeVault']) {
  const v = await deploy(asha, 'Vault', [], { contract: kind }); await v.call(asha, 'put', [], { value: 6 }); await v.call(ben, 'put', [], { value: 3 });
  const x = await deploy(eve, 'Vault', [v.address], { contract: 'Visitor' }), before = await balance(eve);
  const r = await x.call(eve, 'go', [], { value: 1 });
  console.log(kind.padEnd(10), 'Eve pays in 1 and gains', await balance(eve) - before, '| left in the vault', await balance(v), r.ok ? '' : '(her attempt was undone)');
}
```

Output:

```text
Vault      Eve pays in 1 and gains 9 | left in the vault 0 
SafeVault  Eve pays in 1 and gains 0 | left in the vault 9 (her attempt was undone)
```

Two lines swapped, that is all. In June 2016 this error cost <b>The DAO</b> about 3.6 million ether. The rule since then: <b>checks, effects, interactions</b>. First check, then write into your own book, and only then call others.

### Other classics

| Error | Example | Remedy |
| --- | --- | --- |
| Forgotten access check | Anyone may call <code>setOwner()</code> | Test each function: who may do this? |
| Price from a single small market | See [Oracles and Bridges](/wiki/computer-science/oracles-and-bridges) | Several sources, average over time |
| Rounding | Whoever is first in an almost empty pot tricks the next one out of money | Round in favour of the contract, start with a deposit |
| Signature that works twice | The same signature on another chain | Include nonce, chain and address |
| Unsafe update | The new version mixes up the storage places | Automatic check before switching |
| Predictable chance | Lottery based on the block time | VRF |

---

## Part 2: stolen keys

Some of the largest losses had nothing to do with contract code. The keys of the operators were taken, often through a prepared job offer or an infected file. In February 2025 the exchange <b>Bybit</b> lost about 1.5 billion dollars: the signers saw a harmless transaction on their screens and signed a different one.

What helps companies: several signatures on separate devices, checking on the display of the hardware wallet, limits per day, waiting periods, an alarm.

---

## Part 3: attacks on you

![Five stories, always the same end](cs-scam-patterns.svg)

- <b>"Support" writes to you.</b> Real support never writes first and never asks for the recovery phrase.
- <b>Free coins</b> (airdrop) on a page that wants to "connect" your wallet. The signature is a permission to collect everything.
- <b>Double your money:</b> "send 1, get 2 back". Often with the stolen face of a famous person.
- <b>A nice stranger</b> who after weeks of chatting knows of a fantastic platform. The profits on the screen are painted. This is called "pig butchering".
- <b>Poisoned history:</b> an address that looks almost like your friend's appears in your list. You copy it.
- <b>A coin that can be bought and not sold</b> (honeypot), or whose makers vanish with the pot (rug pull).

They all use <b>haste</b>, <b>greed</b> or <b>fear</b>. If you feel one of the three, close the window. Whatever is real will still be there tomorrow.

### What does that window want from me?

| You see | Meaning | Caution |
| --- | --- | --- |
| "Connect" | The page learns your address | Low |
| "Sign message" with readable text | Login | Read it |
| <code>approve</code>, <code>setApprovalForAll</code>, <code>Permit</code> | Someone may collect your tokens | High. Only as much as necessary |
| Numbers and letters nobody can read | Anything at all | Do not sign |

Look through your permissions from time to time and withdraw old ones, for example with the tool of a block explorer. Note that "disconnecting" a page does <b>not</b> withdraw a permission.

---

## Your own protection

1. Recovery phrase on paper or metal, in two places, never digital: [Keys, Addresses and Wallets](/wiki/computer-science/keys-addresses-and-wallets).
2. Savings on a hardware wallet. A second wallet with little money for trying things out.
3. Call up important pages through your own bookmark, never through an advert or a link in a chat.
4. Test with a small amount first.
5. Lock your email with a second factor, preferably a security key and not SMS.
6. Tell nobody how much you have.
7. If it has happened: move what is left to a <b>new</b> wallet at once, withdraw permissions, report it to the police and the exchange. And beware of people who promise to get it back for a fee. That is the second fraud.

---

## Part 4: honest limits

- <b>Irreversible</b> is good against censorship and bad against mistakes.
- <b>Public</b> is good for checking and bad for privacy.
- <b>No owner</b> is good against abuse of power and bad if you need help.
- <b>Audited</b> means that someone looked. It does not mean free of errors.
- <b>Law:</b> much is still in motion. Rules on trading, tax and stablecoins differ from country to country.
- <b>Benefit:</b> for many proposed uses an ordinary database is better, quicker and cheaper: [Web1, Web2 and Web3](/wiki/computer-science/web1-web2-and-web3).

Whoever knows these limits can use the good parts with open eyes.

---

## Common mistakes

- <b>"It has been audited, so it is safe."</b>
- <b>Signing blind</b>, because the button is blue.
- <b>One wallet for everything.</b>
- <b>Paying out before crossing out.</b>
- <b>No emergency plan</b> for the project: who may pause it, and how quickly?

---

## Deep dive (interview Q&A)

<toggle>
What is reentrancy, and how do you prevent it?

A called contract calls back before the first call has finished and finds an old state. Change your own state before calling others, and add a lock (reentrancy guard).
</toggle>

<toggle>
Why are approvals risky?

They stay valid until they are withdrawn, and often have no limit. If the contract is malicious or gets hacked, it can collect everything.
</toggle>

<toggle>
What are the main causes of large losses?

Errors in contracts, manipulated prices, stolen keys of operators, and deceived users. Not broken cryptography.
</toggle>

<toggle>
What do you check before signing something?

Which function is called, on which contract, with what amount, and whether you came to the page by a trustworthy route.
</toggle>

<toggle>
What makes a contract safer?

Tested libraries, few rights for administrators, tests with random inputs, several audits, a reward for reported errors, limits at the start and a pause function.
</toggle>

---

## Interview cheatsheet

- Check, cross out, pay out.
- Never the phrase. Never in a hurry. Never signed blind.
- Limited approvals, regularly withdrawn.
- Two wallets: playing and saving.
- No undo.

## Where this leads

- [Common Web Attacks and How to Stop Them](/wiki/computer-science/common-web-attacks-and-how-to-stop-them): the relatives in ordinary web applications
- [Security: Encryption, Secrets & Personal Data](/wiki/system-design/security-encryption-secrets-personal-data): key management for a whole system
- [API Authentication & Authorization](/wiki/system-design/api-authentication-authorization): permissions with an expiry date, as they should be
- [Race Conditions, Locks and Atomic Operations](/wiki/computer-science/race-conditions-locks-and-atomic-operations): reentrancy is an old acquaintance: two processes, one not finished

Sources: [Solidity on security](https://docs.soliditylang.org/en/latest/security-considerations.html), [ethereum.org on security](https://ethereum.org/en/security/), [on bridges](https://ethereum.org/en/bridges/). The contracts were compiled with Solidity 0.8.30 and run in the JavaScript version of the Ethereum VM on one machine. The attack is shown so that you recognise the mistake in your own code.
