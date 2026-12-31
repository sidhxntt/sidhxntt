---
title: "Read Patterns: Fetching Data & Write Patterns: Mutating Data"
slug: "read-patterns-fetching-data-write-patterns-mutating-data"
section: "Fundamentals"
group: "Caching"
order: 2024
icon: "🤿"
cover: "https://images.unsplash.com/photo-1701025812558-ca9ca4e24d71"
coverPosition: "17.01%"
---

<callout icon="📖" color="green_bg">
**Reading from a cache is simple. Changing data is where you have to choose.**

- Reading: look at the shelf, if missing fetch it and put a copy there
- Changing: change the database first, then throw the copy away
- Writing to the cache first is fastest, and can lose what the user saw as saved
</callout>

<table-of-contents />

---

## In plain words

Beside the phone lies a small notebook with the numbers you call most. The big phone book is on the shelf.

**Reading:** you look into the notebook. The number is not there? You take the big book, and write it into the notebook for next time.

**Changing:** a friend moves. Do you correct the notebook, the big book, or both? In which order? And what if the phone rings after you have corrected only one?

Reading is simple. **Changing is where the decisions are.** This page shows the usual ways for both.

---

## Reading

### Cache-aside: the program does it

```python
class Shelf(dict):
    hits = misses = 0


cache, database = Shelf(), {42: "Asha"}


def get_user(user_id):
    key = f"user:v1:{user_id}"
    if key in cache:                       # 1. look at the shelf
        cache.hits += 1
        return cache[key]
    cache.misses += 1
    value = database.get(user_id)          # 2. go to the cellar
    cache[key] = value                     # 3. put a copy on the shelf
    return value


def rename_user(user_id, name):
    database[user_id] = name               # 1. change the truth
    cache.pop(f"user:v1:{user_id}", None)  # 2. throw the copy away


print(get_user(42), get_user(42), get_user(42))
rename_user(42, "Asha K.")
print(get_user(42), "| hits:", cache.hits, "misses:", cache.misses)
```

```txt
Asha Asha Asha
Asha K. | hits: 2 misses: 2
```

- **Good:** works with every cache. Only what is really asked for is stored. If the cache is down, the program goes to the database
- **Bad:** the same few lines appear everywhere, so put them into one function. And when many ask for a missing entry at the same moment, all go to the database, see [Cold Starts & Failure Modes](/wiki/system-design/cold-starts-failure-modes)

### Read-through: the cache does it

The program asks only the cache. If something is missing, the cache fetches it itself, with a function you gave it.

- **Good:** short code in the program, and many such libraries make sure that only **one** fetches a missing entry
- **Bad:** you need a library or a cache that can do it, and errors of the database now appear as errors of the cache

| | Cache-aside | Read-through |
| --- | --- | --- |
| Who loads? | Your program | The cache |
| Needs | Any key-value store | A loader function |
| Cache is down | Ask the database directly | Depends on the library |
| Everybody misses at once | You must handle it | Often handled |

**Start with cache-aside,** written once in a small helper. That is nearly read-through anyway.

---

## Writing

![Three ways to write. The order of the steps decides about speed and safety](sd-cacherw-write.svg)

### Write-around: change the database, throw the copy away

The code above does this. The next reader fetches the new value.

- **Good:** only what is read is in the cache. Little can go wrong
- **Bad:** the first reader after a change waits a bit longer

### Write-through: change both, then answer

The new value goes into the cache and the database, and only then comes "done".

- **Good:** the next reader finds the new value at once
- **Bad:** writing is slower, and everything written lands in the cache, even if nobody ever reads it. Also, two steps are still two steps: one can fail

Some products do it for you. Amazon DynamoDB Accelerator (DAX) sits in front of DynamoDB and writes through.

### Write-behind: change the cache, tell the database later

"Done" comes as soon as the cache has it. The database gets it some seconds later, often many changes together.

- **Good:** very quick. A hundred changes to one counter become one write
- **Bad:** if the cache dies in between, **these changes are lost**, although the user has seen "saved"

For view counters and positions in a game it is great. For orders never.

| | Write-around | Write-through | Write-behind |
| --- | --- | --- | --- |
| Speed of writing | Normal | Slower | Fastest |
| Cache after writing | Empty for this key | New value | New value |
| Can a change get lost? | No | No | **Yes** |
| Unread data in the cache | No | Yes | Yes |
| Use for | **Nearly everything** | Read immediately after writing | Counters, high rate, loss is fine |

---

## Which one?

![Flow diagram: May a confirmed change be lost?, Write-behind, Is it read right after every change?, Write-through, Write-around](diagram:flow-7ecd33883960.svg)

**The standard answer** that is right in most systems: cache-aside for reading, write-around for changing, and a lifetime as a safety net.

---

## Three products, three choices

- **Online shop, product data:** cache-aside and write-around. An editor changes a text, and the first visitor waits 50 ms longer
- **Player profile in a game, shown after every round:** write-through
- **Number of views of a video:** write-behind. Count in Redis, write the sum every 10 seconds. If a server dies, some thousand views are missing in a million

---

## Common mistakes

- Deleting the copy **before** changing the database. A reader in between puts the old value back
- Write-behind for something that matters
- Changing data in a second place (night job, admin tool) that does not know the cache
- An error of the cache lets the whole request fail

---

## Deep dive (interview Q&A)

<toggle>
Why throw the copy away, and not correct it?

Two people change the price nearly at once. In the database the second wins. If the messages to the cache arrive in the other order, the cache keeps the first one's price. Throwing away twice does no harm, in any order. More in [The Consistency Problem](/wiki/system-design/the-consistency-problem).
</toggle>

<toggle>
What if the database works and deleting the copy fails?

The copy is old until its lifetime ends. Try again a few times. For important data let the database log trigger the deleting, see [Change Data Capture](/wiki/system-design/change-data-capture), because then it cannot be forgotten.
</toggle>

<toggle>
Is write-through strictly consistent?

Only if nobody else can write around it and the two steps cannot fail separately. Usually neither is guaranteed. It makes the window small, not zero.
</toggle>

---

## Interview cheatsheet

- Read: cache-aside, in one helper
- Write: change the database, **then** delete the copy
- Write-through: quick to read again, slower to write
- Write-behind: fastest, and may lose data
- Always a lifetime as safety net
