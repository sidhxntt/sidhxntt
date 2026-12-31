---
title: "Keys, Addresses and Wallets"
slug: "keys-addresses-and-wallets"
section: "Web3"
group: "Blockchain Basics"
order: 9003
icon: "👛"
cover: "https://images.unsplash.com/photo-1580656449278-e8381933522c"
coverPosition: "50%"
---

<callout icon="👛" color="orange_bg">
<b>On a chain you are your key. Whoever has the private key owns everything that belongs to it, and nobody can overrule that.</b>

- A <b>private key</b> is a secret random number. From it follow the public key and the <b>address</b>
- A <b>wallet</b> contains no coins. It contains keys. The coins are entries on the chain
- The <b>recovery phrase</b> (12 or 24 words) is the key to all your keys. Anyone who asks you for it is a thief
</callout>


<table-of-contents />

---

## In plain words

Imagine a wall of glass letterboxes in a public square. Everybody can see what is in each box, and everybody can put something in. Each box has a number, and only one key opens it.

- The <b>number</b> of the box is your <b>address</b>. You may tell it to anyone.
- The <b>key</b> is your <b>private key</b>. Whoever has it can empty the box.
- Your <b>key ring</b> is the wallet.

There is no caretaker. If you lose the key, the box stays shut for ever, in full view of everybody. If someone copies the key, he can empty it, and there is nobody to complain to.

Where the comparison stops: a locksmith can open a real letterbox. Here there is no locksmith, not even in theory.

---

## From a random number to an address

![Easy from left to right, impossible from right to left](cs-key-to-address.svg)

1. Draw a random number of 256 bits. That is the private key. There are about as many as atoms in the visible universe, so nobody will ever draw yours by accident.
2. Calculate the <b>public key</b> on an elliptic curve. There is no way back: [Encryption and Digital Signatures](/wiki/computer-science/encryption-and-digital-signatures).
3. Hash it and shorten it. For Ethereum: Keccak-256 of the public key, of which the last 20 bytes. That is the address, <code>0x</code> plus 40 characters.

You need nobody's permission. No registration, no name, no internet connection.

```py
from eth_account import Account
from eth_account.messages import encode_defunct
asha, eve = Account.create(), Account.create()                       # new random keys, never shown and thrown away afterwards
print("address:", asha.address[:8] + "..." + asha.address[-4:], "|", len(asha.address), "characters")
message = encode_defunct(text="Asha pays Ben 5, number 1")
signature = asha.sign_message(message).signature
def who(msg): return Account.recover_message(msg, signature=signature)
print("the signature says it was Asha:", who(message) == asha.address)
print("somebody changes the amount:   ", who(encode_defunct(text="Asha pays Ben 500, number 1")) == asha.address)
print("Eve signs in Asha's name:      ", Account.recover_message(message, signature=eve.sign_message(message).signature) == asha.address)
```

Output:

```text
address: 0x39846F...cA66 | 42 characters
the signature says it was Asha: True
somebody changes the amount:    False
Eve signs in Asha's name:       False
```

The network never sees the private key. It sees a transaction and a signature, and from these two it <b>calculates</b> who signed.

"Number 1" is the <b>nonce</b>: each transaction from an address has a running number. Otherwise someone could simply send your signed payment a second time.

---

## The recovery phrase

Nobody can write down 64 random characters without a mistake. So wallets turn the number into 12 or 24 ordinary words from a fixed list of 2,048. The standard is called BIP-39.

```py
import hashlib, math, secrets
print(f"12 words: {12 * 11} bits, of which 128 are random and 4 are a check. {2 ** 128:.1e} possibilities")
print(f"trying a million million per second would take {2 ** 128 / 1e12 / 3.15e7:.0e} years")
def words(entropy):                                                   # returns only the positions in the list, not the words
    check = bin(hashlib.sha256(entropy).digest()[0])[2:].zfill(8)[:4]; bits = bin(int.from_bytes(entropy))[2:].zfill(128) + check
    return [int(bits[i:i + 11], 2) for i in range(0, 132, 11)]
def valid(ws):
    bits = "".join(bin(w)[2:].zfill(11) for w in ws); e = int(bits[:128], 2).to_bytes(16); return words(e) == ws
w = words(secrets.token_bytes(16)); wrong = [(w[0] + 1) % 2048] + w[1:]
print("valid phrase:", valid(w)); ok = sum(valid([i] + w[1:]) for i in range(2048)); print(f"one word wrong: noticed in {1 - ok / 2048:.0%} of cases")
```

Output:

```text
12 words: 132 bits, of which 128 are random and 4 are a check. 3.4e+38 possibilities
trying a million million per second would take 1e+19 years
valid phrase: True
one word wrong: noticed in 94% of cases
```

From this one phrase a wallet derives any number of keys, in a fixed order (<b>HD wallet</b>, hierarchical deterministic). So one backup is enough for all accounts and chains. And one theft is enough for all of them too.

<callout icon="🚨" color="red_bg">
<b>Three rules without exceptions.</b> Never type the phrase into a website. Never send or photograph it. Never tell it to anybody, not even to "support". Real support never asks for it. The only moment you need it is when you restore your wallet on a new device.
</callout>


---

## Kinds of wallets

| Kind | Where is the key? | Good | Bad |
| --- | --- | --- | --- |
| Browser or phone app ("hot") | On a device with internet | Convenient, free | Malware can reach it |
| Hardware wallet ("cold") | In a small device that never gives it out | Signs without revealing the key | Costs money, can be lost |
| Paper or metal | Only written down | Out of reach of hackers | Fire, water, the finder |
| Exchange account | With the company | Password can be reset | They are not your keys. If the company fails, you stand in a queue |
| Multi-signature | Several keys, for example 2 of 3 | One loss or one theft is not the end | More effort |
| Smart-contract wallet | Rules in a contract | Recovery through friends, daily limits | Depends on the code |

A sentence you will hear often: <b>"Not your keys, not your coins."</b> If somebody else holds the key, you own a promise.

### Account abstraction

Classic accounts know only one rule: whoever has the key may do anything. The newer idea is that an account is a <b>program</b> with rules of its own: "up to 100 a day with the phone, more only with two signatures". Since the Pectra upgrade in 2025, even an ordinary Ethereum address can borrow such abilities through a signed permission. Useful, and at the same time a new trick for thieves: such a permission can hand over everything. Read what you sign.

---

## Signing: the moment that counts

A wallet asks for your signature in quite different situations:

| Request | What it does |
| --- | --- |
| Log in with a message | Proves that the address is yours. Costs nothing, moves nothing |
| Transaction | Sends money or calls a contract |
| <b>Approve</b> | Allows a contract to take tokens from you <b>later</b>, often without a limit |
| Typed data (Permit) | The same, but only as a signature and without a transaction. Looks harmless |

Most thefts today do not break any cryptography. They get people to sign the third or fourth kind: [Web3 Security, Scams and Honest Limits](/wiki/computer-science/web3-security-scams-and-honest-limits).

### Sending to the wrong address

Addresses contain a small check in their capital and small letters. Most typing errors are noticed. But if the address is valid and wrong, the money is gone. So send a tiny amount first, and compare the beginning <b>and</b> the end <b>and</b> the middle. Thieves create addresses that look similar at both ends.

---

## Common mistakes

- <b>Storing the phrase in the cloud</b>, in notes or as a screenshot.
- <b>Keeping everything in one wallet.</b> Use one for trying things out and another for savings.
- <b>Believing that an address is anonymous.</b> One link to your name, and the entire history is yours.
- <b>No plan for your family.</b> What only you know disappears with you.

---

## Deep dive (interview Q&A)

<toggle>
What is in a crypto wallet?

Keys, not coins. The coins are entries on the chain. The wallet signs transactions that move them.
</toggle>

<toggle>
How does the network know that a transaction is really from you?

It checks the signature. From the message and the signature it calculates the address of the signer, without knowing the private key.
</toggle>

<toggle>
What is a seed phrase?

Twelve or 24 words that stand for a random number. All keys of the wallet are derived from it.
</toggle>

<toggle>
What is a nonce for?

It numbers the transactions of an account, so that a signed transaction cannot be used twice and the order is fixed.
</toggle>

<toggle>
Custodial or self-custody: what is the difference?

Custodial: a company holds the keys, which is convenient and requires trust. Self-custody: you hold them, with all the freedom and all the risk.
</toggle>

---

## Interview cheatsheet

- Private key → public key → address. One way only.
- Wallet = key ring. The phrase = all keys.
- Signature proves, nonce prevents repetition.
- Hot for small change, cold for savings, several signatures for teams.
- Nobody ever needs your phrase.

## Where this leads

- [Ethereum: Accounts, Transactions and Gas](/wiki/computer-science/ethereum-accounts-transactions-and-gas): what accounts can do
- [Encryption and Digital Signatures](/wiki/computer-science/encryption-and-digital-signatures): signatures in detail
- [API Authentication & Authorization](/wiki/system-design/api-authentication-authorization): logging in without a chain
- [Security: Encryption, Secrets & Personal Data](/wiki/system-design/security-encryption-secrets-personal-data): how companies look after keys

Sources: [ethereum.org on security](https://ethereum.org/en/security/), [ethereum.org on Pectra](https://ethereum.org/en/roadmap/pectra/). The programs were run in Python with the eth-account library. The keys were made for one run and never stored or shown.
