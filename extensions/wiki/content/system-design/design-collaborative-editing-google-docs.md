---
title: "Design Collaborative Editing (Google Docs)"
slug: "design-collaborative-editing-google-docs"
section: "Real Use Cases"
group: ""
order: 4006
icon: "🔑"
cover: "#b9cdf6"
coverPosition: "40%"
---

<callout icon="✍️" color="blue_bg">
**Many people write in one text at the same time, and in the end everybody must see the same.**

- One place per document gives every change a number
- Changes are adapted to what has happened in the meantime
- A log of changes with snapshots gives you the history for free
</callout>

<table-of-contents />

---

## In plain words

Two people write on the same sheet of paper, by post. Both have a copy with the word **"HELP"**.

- Asha writes: "Insert an **S** at the end." She means: HELP**S**
- At the same moment Ravi writes: "Strike out the **first** letter."

Asha's letter reaches Ravi. He now has "ELP" and reads: "Insert S at position 4". But his word has only three letters! If he follows the instruction blindly, something wrong happens.

He must **adapt** the instruction: "I have removed one at the front, so position 4 is position 3 for me." Then both have ELP**S**.

This adapting is the heart of Google Docs. Sending letters quickly is easy. That **everyone has the same in the end**, although all write at the same time, that is the art.

---

## What we are building

<columns>
<column>
### It must

1. Write a document, open, delete
2. Several people at once
3. Show others' cursors
4. Share: read, comment, write
5. Go back to earlier versions
</column>
<column>
### And it should be

- **Immediate:** my own letter without any delay
- **Equal for all in the end,** always
- **Never lose anything**
- Up to 100 people in one document
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> tables and pictures, working for days without internet, encryption that even we cannot read.
</callout>

---

## Rough numbers

1 million people a day, 10 documents each at 100 KB: 1 TB of text. Perhaps 50,000 documents are open at the same time, with one change a second each: **50,000 changes a second**, about 200 bytes each: 10 MB/s. That is not much. But each change must reach everyone in the same document in under a fifth of a second.

---

## Why not simply lock or send everything?

- **Only one may write:** no longer working together
- **Lock paragraphs:** and if somebody goes to lunch?
- **Send the whole text with every letter,** the last one wins: Asha's sentence disappears because Ravi typed a full stop at the same time

So send only the **changes**: "insert *S* at position 4", "delete 1 at position 0".

---

## Adapting (operational transformation, OT)

```python
def apply(text, op):
    if op is None:
        return text
    kind, at, what = op
    return text[:at] + what + text[at:] if kind == "ins" else text[:at] + text[at + 1:]


def adapt(op, done, op_first):
    """Rewrite `op` so that it still means the same after `done` has already happened."""
    if op is None or done is None:
        return op
    kind, at, what = op
    dkind, dat, _ = done
    if dkind == "ins":
        if dat < at or dat == at and not (kind == "ins" and op_first):
            at += 1                                         # something was put in before me
    else:
        if dat < at:
            at -= 1                                         # something before me is gone
        elif dat == at and kind == "del":
            return None                                     # the other one has already deleted it
    return kind, at, what


def both_ways(text, a, b):
    asha = apply(apply(text, a), adapt(b, a, op_first=False))        # sees her own first, then his
    ravi = apply(apply(text, b), adapt(a, b, op_first=True))         # the other way round
    return asha, ravi


print("careless:", apply(apply("HELP", ("ins", 4, "S")), ("del", 0, "")),
      "and", apply(apply("CAT", ("del", 0, "")), ("ins", 1, "O")), "vs", apply(apply("CAT", ("ins", 1, "O")), ("del", 0, "")))
print("adapted: ", both_ways("HELP", ("ins", 4, "S"), ("del", 0, "")), both_ways("CAT", ("ins", 1, "O"), ("del", 0, "")))
print("same place:", both_ways("AB", ("ins", 1, "x"), ("ins", 1, "y")))

ops = lambda t: [("ins", i, c) for i in range(len(t) + 1) for c in "xy"] + [("del", i, "") for i in range(len(t))]
pairs = [(a, b) for a in ops("abcd") for b in ops("abcd")]
print(f"all {len(pairs)} pairs of changes, how often different at the end:", sum(x != y for x, y in (both_ways("abcd", *p) for p in pairs)))
```

```txt
careless: ELPS and AOT vs OAT
adapted:  ('ELPS', 'ELPS') ('OAT', 'OAT')
same place: ('AxyB', 'AxyB')
all 196 pairs of changes, how often different at the end: 0
```

The careless way makes *AOT* for one and *OAT* for the other. Adapted, both have the same, and in **all** 196 possible pairs.

"Same place" needs a rule for who goes first (`op_first`). Which one does not matter, as long as everybody uses the same.

### One decides on the order

With three people and changes in any order, adapting becomes extremely complicated. So there is **one place per document** that receives all changes one after another and numbers them: 1, 2, 3, ... Everybody else follows. Then only two sides ever have to be brought together: **the server and me**.

![One place per document gives every change a number](sd-gdocs-order.svg)

My own letter appears **at once** on my screen, without waiting. It is sent with the remark "I know everything up to 41". If the server is already at 43, it adapts my change to 42 and 43, gives it the number 44, and sends it to all.

### The other way: CRDT

Each letter gets a **permanent name of its own**, and changes say "insert after letter 7f3a" instead of "at position 4". Names do not shift, so there is nothing to adapt.

| | OT | CRDT |
| --- | --- | --- |
| Needs a central place | Yes | No |
| Long without internet | Difficult | **Good** |
| Memory | Little | More: a name for each letter |
| Known from | Google Docs | Figma (a related idea), libraries such as Yjs, Automerge |

**My choice:** we have a server anyway, so OT with a central place. If working offline were the main thing: CRDT.

---

## The building blocks

![Flow diagram: Asha, Gateway 1, Ravi, Gateway 2, Place for document 77 numbers, adapts](diagram:flow-bd197b495dcc.svg)

- **Permanent line** (WebSocket), because things go in both directions all the time
- **One place per document.** Which machine it is, is decided by the document number ([Consistent Hashing](/wiki/system-design/consistent-hashing)). If it fails, another takes over and reads the log. A lock with an expiring number makes sure that there are never two ([Distributed Locks](/wiki/system-design/distributed-locks))
- **First into the log, then to everyone.** What others have seen must never disappear

---

## Storing

Not the text after every letter, but **the changes**, one after another. That gives earlier versions for free.

But opening a document with 200,000 changes would take a while. So every few hundred changes a **snapshot** of the whole text is made. Opening = last snapshot + the few changes after it. (The idea has a name: [Event Sourcing vs CRUD](/wiki/system-design/event-sourcing-vs-crud).)

After some months the fine history is thinned out: only one version per hour, then per day.

---

## Cursors of the others

They change constantly and are worthless after two seconds. So **never store them**: only pass them on, at most 10 to 20 times a second, and let them disappear if nothing comes for a while. If one gets lost, nobody minds.

---

## Who may do what?

Check it **on every way in**: opening, **every single change**, history, link. If somebody's right is withdrawn while he has the document open, his line must be cut at once.

---

## When something fails

| Failure | What happens |
| --- | --- |
| My line breaks off | I continue writing, changes are collected. Afterwards: "I know everything up to 41, and here are my 12" |
| Sent, but no answer | Send again with the same number. The server recognises doubles |
| The place for the document dies | A new one reads the log. The people reconnect. A few seconds' pause |
| Gateway dies | Its people go to another one |

---

## Deep dive (interview Q&A)

<toggle>
10,000 people want to look at the same document. What then?

Only a few are writing. All the others are viewers and do not need the central place: they get the changes through a branching tree (place, to 20 distributors, to 500 each), combined to a few per second. And if only looking is needed, a cached version every few seconds is enough. Google Docs itself also limits how many may **edit** at the same time.
</toggle>

<toggle>
Asha is in India, Ravi in Canada. Where is the place?

Near most of the writers, or where the document was created. One of them has 200 ms to the server. He does not notice it with his own letters, because those appear at once. Only the letters of the other come a little later.
</toggle>

<toggle>
How does "undo" work when others are writing as well?

It must only take back **my** last change, not the last one of all. So you take the opposite of my change, adapt it to everything that has happened since, and send it as a new change. In that way the history stays complete.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | WebSocket, send changes instead of texts, sees the conflict |
| Senior | One place per document, adapting explained with an example, log and snapshots |
| Staff | OT against CRDT with reasons, failover of the place, very popular documents, rights while running |

---

## Interview cheatsheet

- Fast sending is easy, being equal in the end is the task
- One place per document numbers and adapts
- Own letters at once, and "I know everything up to n"
- Log of changes plus snapshots, history for free
- Cursors: pass on, never store
