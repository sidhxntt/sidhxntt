---
title: "The Consistency Problem"
slug: "the-consistency-problem"
section: "Fundamentals"
group: "Caching"
order: 2025
icon: "😵‍💫"
cover: "https://images.unsplash.com/photo-1633069404479-2a8aa9526ea6"
coverPosition: "50%"
---

<callout icon="⚖️" color="green_bg">
**As soon as a fact exists twice, the two copies can disagree, even if nobody makes a mistake.**

- You can make it rare and short, not impossible
- Deleting a copy is safer than correcting it
- Give every entry a lifetime, so each error ends by itself
</callout>

<table-of-contents />

---

## In plain words

The timetable at the station is correct. You take a photo of it. The next day a train is cancelled, and you stand on the platform with your photo, waiting.

A cache is such a photo. As soon as there are **two copies** of one fact, they can disagree. And the surprising part: this happens **even if you do everything right**, whenever two things happen at the same time.

You cannot make it impossible. You can make it rare and short. This page shows how it goes wrong, and what each repair costs.

---

## The normal way

On a change: first change the database, then delete the copy in the cache. The next reader fetches the new value. (Why in this order, and why delete? Below.)

Two accidents are still possible.

### Accident 1: the program stops in the middle

1. The price in the database is changed to 280
2. **The server crashes**
3. The copy with 300 is never deleted

The cache shows 300 until the lifetime of the entry is over. Without a lifetime: forever.

### Accident 2: a slow reader

This one is harder to see. Nobody crashes, and all steps are right:

![The reader fetched the old value before the change and put it back after the deletion](sd-cacheconsist-race.svg)

```python
database, cache = {"price": 300}, {}


def reader_part_1():
    return cache.get("price") or database["price"]     # nothing in the cache, so ask the database


def reader_part_2(value):
    cache["price"] = value                             # put a copy into the cache


def change(new_price):
    database["price"] = new_price
    cache.pop("price", None)


value = reader_part_1()          # the reader has 300 in its hand, then it is held up
change(280)                      # meanwhile somebody changes the price, and deletes the copy
reader_part_2(value)             # the reader wakes up and stores what it has

print("database:", database["price"], "| cache:", cache["price"])
```

```txt
database: 280 | cache: 300
```

It is rare, because reading is usually quicker than changing. But with thousands of requests a second, "rare" happens every day.

---

## Why delete, and not correct?

"Write the new value into the cache" sounds better. But look at two changes at nearly the same time:

| Step | Database | Cache |
| --- | --- | --- |
| Asha sets 100 | 100 | |
| Ravi sets 120 | 120 | |
| Ravi's message to the cache arrives first | | 120 |
| Asha's message arrives late | | **100** |

The database says 120, and the cache says 100. **Deleting has no such problem:** delete, delete, in any order, and the result is the same.

## Why not delete first?

Because between deleting and changing, a reader comes, finds nothing, reads the **old** value from the database, and stores it. This gap is much wider than in accident 2.

---

## Five ways to make it better

| Way | Helps against | Costs |
| --- | --- | --- |
| **1. Lifetime on every entry** | Everything, after a while | Some more misses |
| **2. Delete twice**, the second time half a second later | The slow reader | A second step, and "half a second" is a guess |
| **3. A version number**: store only if newer | Slow reader, mixed order | You need a reliable number |
| **4. Delete from the database log** ([Change Data Capture](/wiki/system-design/change-data-capture)) | The crash, forgotten places | One more system |
| **5. Do not use the cache for it** | Everything | Slower |

**Number 1 always.** The others when you need them.

### The version number in code

The database increases a number with each change. The cache accepts only something newer:

```python
database = {"price": (300, 1)}                  # value and version
cache = {}


def store(key, value, version):
    if key in cache and cache[key][1] >= version:
        return "ignored, I have something newer"
    cache[key] = (value, version)
    return "stored"


old = database["price"]                         # the slow reader holds 300, version 1
database["price"] = (280, 2)                    # the change
print("writer:", store("price", 280, 2))        # leaves the new value as a marker
print("reader:", store("price", *old))          # comes late
print("cache: ", cache["price"][0])
```

```txt
writer: stored
reader: ignored, I have something newer
cache:  280
```

In Redis, comparing and storing must be **one** step, for example a small Lua script. And with this method the entry stays and is not deleted, because the cache must remember the number.

---

## How exact must it be?

Not everything needs the same effort:

| Data | May be old for | What to do |
| --- | --- | --- |
| Balance, stock at the moment of buying | Not at all | Ask the database |
| Price on the product page | Seconds | Delete on change, short lifetime. **Check again when paying** |
| Profile | Minutes | Delete on change, 15 minutes |
| Recommendations | Hours | Only a lifetime |
| Pictures | Forever | New file name for a new content |

The line about the price holds the most useful idea: **show from the cache, decide on the database.** Then an old copy is a small flaw and never a loss.

And for the person who made the change: show them their own new value directly. Most complaints come from exactly this.

---

## Common mistakes

- "We delete on change, so it is always right"
- No lifetime, because "we delete anyway"
- Forgetting the second program that changes the same table
- Trying to make cache and database perfectly equal with locks. Then the cache is as slow as the database

---

## Deep dive (interview Q&A)

<toggle>
Can a transaction cover both?

No. A database transaction does not include Redis. There are protocols for several systems ([Distributed Transactions](/wiki/system-design/distributed-transactions)), but they are slow, and then the cache has lost its purpose.
</toggle>

<toggle>
How do you notice that they differ?

Take a few random keys every minute, compare them with the database, and count the differences older than some seconds. This one number tells you more than all theory. It is also what you show when somebody asks "is it a big problem?"
</toggle>

<toggle>
Does a read copy of the database make it worse?

Yes. If the cache is filled from a copy that is behind, it can store an old value **after** the deletion, without any slow reader. Fill it from the main database for a few seconds after a change, or delete a second time after the usual delay of the copy.
</toggle>

---

## Interview cheatsheet

- Two copies can disagree, even without a mistake
- Change the database, then delete the copy
- Deleting twice does no harm, correcting in the wrong order does
- Know the slow-reader story, it shows understanding
- Lifetime always, version number or log when it matters
- Show from the cache, decide on the database
