---
title: "Tokens and NFTs"
slug: "tokens-and-nfts"
section: "Web3"
group: "Programmable Chains"
order: 9008
icon: "🎟️"
cover: "https://images.unsplash.com/photo-1515281239448-2abe329fe5e5"
coverPosition: "50%"
---

<callout icon="🎟️" color="orange_bg">
<b>A token is an entry in a contract that says "this address owns so and so much". That is all it is, and it is enough to represent money, shares, tickets or pictures.</b>

- <b>Fungible</b> (ERC-20): one is as good as another, like coins
- <b>Non-fungible</b> (ERC-721, "NFT"): each has a number of its own, like cinema seats
- The value never comes from the technology. It comes from whoever promises something for the token
</callout>


<table-of-contents />

---

## In plain words

At a fair you buy vouchers for rides at the entrance. The vouchers are not money, but at this fair they work like money. One is as good as the other. Those are <b>fungible</b> tokens.

You also have a cloakroom ticket with the number 73. It is <b>not</b> as good as number 74, because a different coat hangs there. That is a <b>non-fungible</b> token.

And the person who runs the fair keeps a list of who has how many vouchers. If she closes the fair, the most beautiful voucher is worth nothing.

Where the comparison stops: paper vouchers are in your pocket. Tokens are in nobody's pocket. They are lines in a table in the contract, and your key gives you the right to change your line.

---

## Coin or token?

| | Coin | Token |
| --- | --- | --- |
| Lives | In the protocol of the chain itself | In a contract on the chain |
| Examples | BTC, ETH, SOL | USDC, UNI, LINK |
| Needed for fees | Yes | No. You need the chain's coin as well |

That confuses beginners: you have 100 USDC and cannot send them, because you have no ETH for the fee.

---

## ERC-20: the standard for "how much?"

A standard is an agreement: if every token has the same six functions, every wallet and every exchange can handle every token without knowing it.

```solidity
contract TeaToken {
    string public constant name = "Tea"; string public constant symbol = "TEA"; uint8 public constant decimals = 18;
    uint public totalSupply;
    mapping(address => uint) public balanceOf;                            // the whole token is this table
    mapping(address => mapping(address => uint)) public allowance;        // who may take how much from whom
    event Transfer(address from, address to, uint amount);
    event Approval(address owner, address spender, uint amount);

    constructor(uint amount) { totalSupply = amount; balanceOf[msg.sender] = amount; emit Transfer(address(0), msg.sender, amount); }
    function transfer(address to, uint amount) external returns (bool) { _move(msg.sender, to, amount); return true; }
    function approve(address spender, uint amount) external returns (bool) { allowance[msg.sender][spender] = amount; emit Approval(msg.sender, spender, amount); return true; }
    function transferFrom(address from, address to, uint amount) external returns (bool) {
        require(allowance[from][msg.sender] >= amount, "not allowed");
        allowance[from][msg.sender] -= amount; _move(from, to, amount); return true;
    }
    function _move(address from, address to, uint amount) private {
        require(balanceOf[from] >= amount, "not enough");
        balanceOf[from] -= amount; balanceOf[to] += amount; emit Transfer(from, to, amount);
    }
}
```

```js
import { person, deploy } from 'tinychain';
const [asha, ben, shop] = [await person('Asha'), await person('Ben'), await person('Shop')];
const t = await deploy(asha, 'TeaToken', [1000]), say = (x, r) => console.log(x.padEnd(36), r.ok ? r.events.join() : 'refused: ' + r.why);
say('Asha sends Ben 300', await t.call(asha, 'transfer', [ben, 300]));
say('Ben sends 500', await t.call(ben, 'transfer', [shop, 500]));
say('the shop helps itself', await t.call(shop, 'transferFrom', [ben, shop, 50]));
say('Ben allows the shop 80', await t.call(ben, 'approve', [shop, 80]));
say('the shop takes 50', await t.call(shop, 'transferFrom', [ben, shop, 50]));
say('the shop takes another 50', await t.call(shop, 'transferFrom', [ben, shop, 50]));
console.log('Ben has', String((await t.call(ben, 'balanceOf', [ben])).value), '| still allowed:', String((await t.call(ben, 'allowance', [ben, shop])).value));
```

Output:

```text
Asha sends Ben 300                   Transfer(Asha, Ben, 300)
Ben sends 500                        refused: not enough
the shop helps itself                refused: not allowed
Ben allows the shop 80               Approval(Ben, Shop, 80)
the shop takes 50                    Transfer(Ben, Shop, 50)
the shop takes another 50            refused: not allowed
Ben has 250 | still allowed: 30
```

### Why "approve" exists, and why it is dangerous

A contract cannot look into your wallet. So you give it permission first and it then collects the amount. Many websites ask for <b>unlimited</b> permission, to save you the second click next time. If that contract is faulty or malicious, it can fetch everything, even months later. Allow only as much as you need, and withdraw old permissions: [Web3 Security, Scams and Honest Limits](/wiki/computer-science/web3-security-scams-and-honest-limits).

<code>decimals = 18</code> means: the contract counts in tiny units, and the display shifts the point by 18 places. USDC uses 6. Whoever mixes them up is wrong by a factor of a million million.

---

## ERC-721: the standard for "which one?"

Here the table is not "address → amount" but <b>"number → owner"</b>:

![Two tables, two kinds of token](cs-fungible-nft.svg)

```solidity
contract Ticket {
    address public immutable band = msg.sender; uint public next = 1;
    mapping(uint => address) public ownerOf;                              // ticket number -> owner
    mapping(uint => string) public tokenURI;                              // where the description is
    event Transfer(address from, address to, uint id);
    function mint(address to, string calldata uri) external { require(msg.sender == band, "only the band"); ownerOf[next] = to; tokenURI[next] = uri; emit Transfer(address(0), to, next++); }
    function transfer(address to, uint id) external { require(ownerOf[id] == msg.sender, "not your ticket"); ownerOf[id] = to; emit Transfer(msg.sender, to, id); }
}
```

```js
import { person, deploy } from 'tinychain';
const [band, asha, ben] = [await person('Band'), await person('Asha'), await person('Ben')];
const t = await deploy(band, 'Ticket'), say = (x, r) => console.log(x.padEnd(30), r.ok ? r.events.join() : 'refused: ' + r.why);
say('the band makes ticket 1', await t.call(band, 'mint', [asha, 'ipfs://seat-12A']));
say('Ben makes himself one', await t.call(ben, 'mint', [ben, 'ipfs://seat-1A']));
say('Ben takes ticket 1', await t.call(ben, 'transfer', [ben, 1]));
say('Asha gives it to Ben', await t.call(asha, 'transfer', [ben, 1]));
console.log('ticket 1 belongs to', (await t.call(ben, 'ownerOf', [1])).value, 'and describes', (await t.call(ben, 'tokenURI', [1])).value);
```

Output:

```text
the band makes ticket 1        Transfer(0x0000000000000000000000000000000000000000, Asha, 1)
Ben makes himself one          refused: only the band
Ben takes ticket 1             refused: not your ticket
Asha gives it to Ben           Transfer(Asha, Ben, 1)
ticket 1 belongs to Ben and describes ipfs://seat-12A
```

(Both contracts are shortened for reading. In real projects use a tested library, for example OpenZeppelin.)

### What do you own with an NFT?

You own <b>the number</b>. Look at <code>tokenURI</code>: the picture is not on the chain, only a pointer to it.

- If the pointer leads to an ordinary web server, the picture can disappear or be replaced.
- With a content address (IPFS) it can at least not be replaced unnoticed: [dApps and Decentralised Storage](/wiki/computer-science/dapps-and-decentralised-storage).
- <b>Copyright is not included</b>, unless the seller grants it to you in writing.
- Anybody can make an NFT of a picture that does not belong to him. The chain does not check that.

### Sensible uses

Tickets with a rule for resale, certificates, names (such as <code>.eth</code> names), items in games, proof of membership. The great craze for picture collections in 2021 is over, and most of those collections have hardly any buyers now.

---

## More kinds

| Standard | For |
| --- | --- |
| ERC-1155 | Many kinds in one contract, countable and unique ones. Typical for games |
| ERC-4626 | A pot that pays interest, with shares |
| Soulbound | Cannot be passed on. For certificates and memberships |

By purpose one also speaks of <b>utility</b> tokens (they entitle you to something), <b>governance</b> tokens (votes: [DAOs and Governance](/wiki/computer-science/daos-and-governance)), <b>stablecoins</b> (tied to a currency: [DeFi and Stablecoins](/wiki/computer-science/defi-and-stablecoins)) and <b>security</b> tokens (shares in a company or fund, which fall under strict laws almost everywhere).

---

## Questions to ask about any token

1. What is it needed for? Would an ordinary database do?
2. Who can make new ones, and how many?
3. Who holds how much? If ten addresses own 80%, they set the price.
4. Can someone freeze it or take it away? With USDC the issuer can.
5. Can the code be changed, and by whom?

---

## Common mistakes

- <b>Sending tokens to the contract's own address.</b> Usually lost for ever.
- <b>Trusting a name.</b> Anybody can create a token called "USDC". Only the contract address counts.
- <b>Unlimited approvals.</b>
- <b>Mixing up decimals.</b>

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between fungible and non-fungible?

Fungible units are interchangeable, so an amount is enough. Non-fungible ones are individual, so one records which number belongs to whom.
</toggle>

<toggle>
Why does ERC-20 need approve and transferFrom?

Contracts cannot take tokens by themselves. The owner grants an allowance, and the contract then collects within that limit.
</toggle>

<toggle>
Is the picture of an NFT on the blockchain?

Usually not. The chain holds the number, the owner and a pointer to the description.
</toggle>

<toggle>
What does a token standard bring?

Every wallet, exchange and contract can handle every token that follows it, without special adaptations.
</toggle>

---

## Interview cheatsheet

- Token = table in a contract.
- ERC-20: address → amount. ERC-721: number → owner.
- transfer, approve, transferFrom.
- The address counts, not the name.
- An NFT is a pointer with an owner.

## Where this leads

- [DeFi and Stablecoins](/wiki/computer-science/defi-and-stablecoins): tokens as building blocks for finance
- [DAOs and Governance](/wiki/computer-science/daos-and-governance): tokens as votes
- [Design a Flash Sale (Inventory System)](/wiki/system-design/design-a-flash-sale-inventory-system): selling limited numbers without a chain

Sources: [ERC-20 standard](https://eips.ethereum.org/EIPS/eip-20), [ERC-721 standard](https://eips.ethereum.org/EIPS/eip-721). The contracts were compiled with Solidity 0.8.30 and run in the JavaScript version of the Ethereum VM on one machine.
