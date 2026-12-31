---
title: "Multi-System Data Sync"
slug: "multi-system-data-sync"
section: "Fundamentals"
group: "Patterns & Templates"
order: 2054
icon: "🥌"
cover: "https://images.unsplash.com/photo-1717732596477-04f8c5d53387"
coverPosition: "50%"
---

<callout icon="📮" color="blue_bg">
**Report your new address once to the post office instead of calling everybody yourself.**

- Change one place, and let the others follow from its log
- Version numbers make late and double messages harmless
- Compare the copies every night
</callout>

<table-of-contents />

---

## In plain words

You move house. The new address has to go to the bank, the doctor, the employer and grandma.

**Way 1:** you call each one yourself. Halfway through, the phone battery dies. The bank knows, the doctor does not. And a week later you no longer know who you had already told.

**Way 2:** you report the move **once** to the post office. Everybody who has a right to it gets the message from there, and if someone cannot be reached, it is tried again.

A program has the same problem. The price of a mug changes in the main database. But it also stands in the search engine, in the cache, in the warehouse for reports, and in the order service. This page is about way 2.

(How the changes are read out of a database: [Change Data Capture](/wiki/system-design/change-data-capture). Here: how you build the **whole system** around it.)

---

## Why have the same thing in several places at all?

Because each place is good at something else:

| Place | Good at |
| --- | --- |
| Main database | Correct, quick changes. **The truth** |
| Search engine | "red mug under 500" |
| Cache | The same question a million times |
| Warehouse | "Sales by region for three years" |
| Another service's copy | Working when the owner is away |

---

## The trap: writing twice

```py
db.save(product)          # 1
search.update(product)    # 2
cache.delete(product.id)  # 3
```

It looks harmless, and is the most common mistake:

- If the program dies after line 1, the search shows the old price **for ever.** Nobody notices
- If two people change it at the same time, the database may end with 280 and the search with 300, because the order was different there

![Write once, and let the change spread from there](sd-syncpat-two.svg)

**The rule: write in one place only.** Everything else follows from its list of changes.

---

## The receiver must be careful

Messages come **at least once.** So some come twice, and after a repeat an old one may come after a new one. The remedy is a version number:

```python
search = {}                                              # id -> (version, price)


def careless(change):
    search[change["id"]] = (change["version"], change["price"])


def careful(change):
    known = search.get(change["id"], (0, None))[0]
    if change["version"] <= known:
        return "ignored (already newer)"
    # a deleted entry stays as a note, so that an old message cannot bring it back
    search[change["id"]] = (change["version"], None if change.get("deleted") else change["price"])
    return "done"


changes = [
    {"id": "mug", "version": 1, "price": 300},
    {"id": "mug", "version": 3, "price": 280},
    {"id": "mug", "version": 3, "price": 280},           # twice
    {"id": "mug", "version": 2, "price": 290},           # late
    {"id": "lamp", "version": 2, "price": 0, "deleted": True},
    {"id": "lamp", "version": 1, "price": 900},          # late, after the deletion
]

for c in changes:
    careless(c)
print("careless:", search)

search.clear()
print("careful: ", [careful(c) for c in changes])
print("careful: ", search)
```

```txt
careless: {'mug': (2, 290), 'lamp': (1, 900)}
careful:  ['done', 'done', 'ignored (already newer)', 'ignored (already newer)', 'done', 'ignored (already newer)']
careful:  {'mug': (3, 280), 'lamp': (2, None)}
```

The careless version sells the mug at the wrong price and has brought a deleted lamp back to life.

**In order, as far as needed:** all changes of **one** product go into the same partition of the log, so they arrive in order. Different products do not matter to each other.

---

## Building it step by step

1. **Name the truth.** For each kind of data exactly one owner
2. **Read the changes** from the log of the database, or from an outbox table
3. **Log in between** (Kafka), so that each receiver has its own speed. If the search is down for an hour, it catches up later
4. **One receiver per destination.** Each only translates into its own form
5. **Fill for the first time.** Read the existing data once, then continue with the changes from exactly that point
6. **Compare every night.** Count and take samples: same number? same prices? Repair differences and find out why

The sixth step is nearly always forgotten. But small differences creep in everywhere: through a manual change, an error in the receiver, a message put aside.

---

## Each destination has its own habits

- **Search engine:** collect 500 changes and send them together. To change the structure: build a second index beside it, then switch over by alias
- **Cache:** better delete than set. The next reader fetches the fresh value. See [Invalidation , Freshness, Eviction & Sizing](/wiki/system-design/invalidation-freshness-eviction-sizing)
- **Warehouse:** do not overwrite but add ("price since 31 December"). History is wanted there
- **Other service:** only the fields it needs. And in your own form, not simply the row of your table, otherwise you can never rebuild it

---

## The delay

Usually a second or two. People notice it: "I changed the price, and the search shows the old one!"

- Show the person who made the change the new value directly from the main database
- Say so: "visible in the search in a few seconds"
- **What must be exact is asked at the source.** The list may show the old price, but at the till the price comes from the main database

And watch the delay: an alarm when it is more than, say, 5 minutes.

---

## Common mistakes

- Writing to two places from the program
- Changing data in the copy. The next message overwrites it, or never does
- Not thinking of deletions, especially when a customer has a right to them. In **all** copies
- One receiver for five destinations. If one is stuck, all are
- Comparing by "changed since yesterday" and wondering about deleted rows

---

## Deep dive (interview Q&A)

<toggle>
Changing via log, or simply copy everything every night?

If a day's delay is fine and the data is small: copy. Simple and always right. The log is worth it when it must be fresh within seconds, or when copying everything takes too long.
</toggle>

<toggle>
How do I rebuild a broken copy completely?

Not in the running one. Build a new one beside it: first the whole stock, then the changes since. When the delay is close to zero, compare and switch. The old one stays for a day in case you need to go back.
</toggle>

<toggle>
Two systems must both be changed, in both directions. Is that possible?

Possible, but expensive: each change must carry a mark of where it comes from, otherwise it goes round in circles for ever, and you need a rule for conflicts. First try to divide the fields: prices belong to system A and descriptions to system B. Then every field again has one owner.
</toggle>

---

## Interview cheatsheet

- One truth, everything else follows
- Never write twice from the program. Say why
- Log in between, one receiver per destination
- Version number: old and double messages do no harm
- First filling, rebuilding, nightly comparison
- "At the till I ask the source"
