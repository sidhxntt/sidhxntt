---
title: "dApps and Decentralised Storage"
slug: "dapps-and-decentralised-storage"
section: "Web3"
group: "Programmable Chains"
order: 9009
icon: "📲"
cover: "https://images.unsplash.com/photo-1555864326-5cf22ef123cf"
coverPosition: "50%"
---

<callout icon="📲" color="green_bg">
<b>A dApp is an ordinary website whose back end is partly a contract on a chain.</b>

- The page loads as usual. Reading goes through a node, writing goes through <b>your wallet</b>
- Large files do not belong on the chain. They go into a storage network where the <b>name of a file is its hash</b>
- Many dApps are less decentral than they claim. It is worth asking which part could be switched off
</callout>


<table-of-contents />

---

## In plain words

A normal web shop: you talk to the shop assistant (website), and she goes to the storeroom (database), to which only she has a key.

With a dApp the storeroom has glass walls and stands in the market square. The assistant only makes things easier for you. If she goes home, you can walk to the storeroom yourself and operate it with your own key.

Where the comparison stops: hardly anybody can really operate a contract by hand. For most people, if the website is gone, the service is gone.

---

## What it is made of

![Flow diagram: You, Website, Node or provider, Your wallet, Contract on the chain, Indexer, IPFS or other storage](diagram:flow-f6403c0d0dbf.svg)

| Part | In an ordinary app | In a dApp |
| --- | --- | --- |
| Interface | HTML, JavaScript | The same |
| Login | Password | Signature from the wallet |
| Rules | Your server | Contract |
| Data | Database | State of the contract |
| Lists, search | SQL | Indexer, for example The Graph |
| Files | Object storage | IPFS, Arweave |
| Changing something | At once, free | Seconds to minutes, costs a fee |

---

## Reading and writing

<b>Reading</b> is free. The website asks a node: "what does this contract answer?" Most use a provider such as Infura or Alchemy instead of running a node of their own.

<b>Writing</b> means a transaction. The website prepares it, your <b>wallet</b> shows it to you, you sign, and it goes to the network. The website never sees your key.

Here is how a page would do it, against the piggy bank from [Smart Contracts](/wiki/computer-science/smart-contracts):

```js
import { BrowserProvider, Contract, parseEther } from 'ethers';
const provider = new BrowserProvider(window.ethereum);              // the wallet in the browser
const signer = await provider.getSigner();                          // the wallet asks: may this page see your address?
const bank = new Contract(address, abi, signer);
console.log(await bank.total());                                    // reading: free, at once
const tx = await bank.pay({ value: parseEther('0.1') });            // writing: the wallet opens and asks you
await tx.wait();                                                    // wait until it is in a block
```

(Not run here, because it needs a wallet in a browser.)

### Design for waiting

Between clicking and being confirmed, seconds or minutes pass, and it may still fail. A good interface shows: sign → sent → confirmed → final. Do not show success before that.

### Lists are hard

A contract can answer "how much does Asha have?", but not "the ten largest payments last week". So a program called an <b>indexer</b> listens to all events and writes them into a normal database. That is quick, and it means that there is a normal database in the middle again.

---

## Files: named after their content

An ordinary address says <b>where</b> something is: <code>https://example.com/cat.jpg</code>. The owner can swap the cat for a dog tomorrow.

In a content-addressed system such as <b>IPFS</b> the name says <b>what</b> it is: the name is the hash of the content.

![Where, or what?](cs-content-address.svg)

```py
import hashlib
class Node:
    def __init__(s): s.files = {}
    def add(s, data): cid = "cid-" + hashlib.sha256(data).hexdigest()[:16]; s.files[cid] = data; return cid
nodes = [Node() for _ in range(3)]
cid = nodes[0].add(b"picture of a cat"); print("name:", cid)
nodes[2].files[cid] = nodes[0].files[cid]                                   # someone else keeps a copy
def fetch(cid):
    for i, n in enumerate(nodes):
        if cid in n.files:
            good = "cid-" + hashlib.sha256(n.files[cid]).hexdigest()[:16] == cid
            print(f"  node {i}:", "content fits the name" if good else "FORGED, ignored")
            if good: return n.files[cid].decode()
    return "nobody has it any more"
nodes[0].files[cid] = b"picture of a dog"                                   # node 0 cheats
print(fetch(cid)); nodes[0].files.clear(); nodes[2].files.clear(); print(fetch(cid))
print("same content, same name:", nodes[1].add(b"picture of a cat") == cid)
```

Output:

```text
name: cid-fac3cb73f7a37b10
  node 0: FORGED, ignored
  node 2: content fits the name
picture of a cat
nobody has it any more
same content, same name: True
```

Three things follow:

- You can fetch a file from <b>anybody</b>, even from a liar, because you can check it.
- A new version has a <b>new</b> name. For "always the newest" one needs another pointer on top.
- <b>Nothing stays by itself.</b> If nobody keeps a file any more, it is gone. IPFS is a way of finding things, not a promise to store them. Somebody has to <b>pin</b> the file, that is, commit to keeping it, usually a paid service.

| Network | Promise |
| --- | --- |
| IPFS | Finding by content. Storing is up to you |
| Filecoin | Paid storage contracts for a period, with proofs |
| Arweave | Pay once, meant to last for ever |

---

## How decentral is it really?

Go through the parts and ask "who could switch it off?"

1. The <b>website</b>: a domain and a hosting company.
2. The <b>node</b>: often one of two or three large providers. When one of them had a breakdown, many wallets stood still.
3. The <b>indexer</b>.
4. The <b>contract</b>: is there an administrator with special rights?
5. The <b>pictures</b>: on whose computer?

Often only number 4 is really on the chain. That can still be valuable: your property survives the company. But say so honestly.

---

## Is a dApp worth building?

Yes, if users must be able to rely on rules that you yourself cannot change, or if things should go on working without you. No, if you only need logins and data. You pay for it with fees, waiting, difficult operation and mistakes that cannot be repaired: [Web1, Web2 and Web3](/wiki/computer-science/web1-web2-and-web3).

---

## Common mistakes

- <b>Storing private data on IPFS.</b> Everyone who knows the name can read it. Encrypt first.
- <b>Relying on a single provider.</b>
- <b>Showing "done" as soon as the transaction has been sent.</b>
- <b>Trusting the website.</b> Check in the wallet what you really sign. The page can be hacked while the contract is in perfect order. That has happened.

---

## Deep dive (interview Q&A)

<toggle>
What distinguishes a dApp from a normal app?

Its rules and important data are in a contract, not on a private server, and users sign changes with their own key.
</toggle>

<toggle>
Why not store everything on the chain?

Every node would have to keep it for ever, which makes it extremely expensive. One stores a hash on the chain and the file elsewhere.
</toggle>

<toggle>
What is content addressing?

A file is named after the hash of its content. So the content can be checked wherever it comes from, and changed content automatically has a different name.
</toggle>

<toggle>
What is an indexer for?

It reads the events of a contract and prepares them in a database, so that lists and searches become possible.
</toggle>

<toggle>
Does IPFS keep files for ever?

No. Only as long as at least one node keeps them, usually because somebody has pinned them.
</toggle>

---

## Interview cheatsheet

- Website + wallet + node + contract + storage.
- Reading is free, writing asks the wallet.
- Name = hash. Checkable, unchangeable, not automatically permanent.
- Ask for every part: who can switch it off?

## Where this leads

- [Blob/Object Storage](/wiki/system-design/blob-object-storage): the usual home for files
- [Change Data Capture](/wiki/system-design/change-data-capture): an indexer is a listener on a log of changes
- [Layer 2: Rollups and Scaling a Chain](/wiki/computer-science/layer-2-rollups-and-scaling-a-chain): where most dApps live today, because it is cheaper

Sources: [IPFS on persistence](https://docs.ipfs.tech/concepts/persistence/). The storage model was run in Python. The browser example was not run.
