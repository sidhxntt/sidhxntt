---
title: "Design URL Shortener"
slug: "design-url-shortener"
section: "Real Use Cases"
group: ""
order: 4001
icon: "⛱️"
cover: "#f0452e"
coverPosition: "40%"
---

<callout icon="🧥" color="blue_bg">
**A link shortener is a cloakroom: in goes a long address, out comes a small tag that brings it back.**

- Seven characters are enough for 3.5 trillion links
- Opening is a hundred times more frequent than making, so cache
- Counting clicks happens on the side, never while somebody waits
</callout>

<table-of-contents />

---

## In plain words

A cloakroom. You hand in a heavy coat and get a small tag with a number. Later you show the tag, and the coat comes back.

A link shortener is a cloakroom for web addresses. In goes `https://shop.example/products/shoes?colour=red&campaign=summer...`, and out comes `sho.rt/9Xk2pQa`. Whoever opens the tag is taken to the long address.

It is a popular first interview question because the task is tiny, and still nearly everything comes up: unique numbers, reading far more than writing, caching, counting, abuse.

---

## What we are building

<columns>
<column>
### It must

1. Make a short link from a long one
2. Take whoever opens it to the long one
3. Count the clicks
4. Optionally: a name of your own, an expiry date
</column>
<column>
### And it should be

- **Quick:** forwarding within a few milliseconds
- **Nearly always there:** a dead shortener breaks links all over the web
- **Never two targets** for one short link
- **Durable:** links stand in printed books
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> user accounts, payment, detailed evaluations.
</callout>

---

## Rough numbers

| | Calculation | Result |
| --- | --- | --- |
| New links | 1 million a day | 12 a second |
| Opened | 100 times as many | 1,200 a second, at peak 5,000 |
| After 5 years | 1 million x 365 x 5 | 1.8 billion links |
| Storage | x 500 bytes | 0.9 TB |

You see: **this is not large.** One good database can hold it. What matters is that reading is quick and never fails.

**How long must the code be?** With 62 characters (a to z, A to Z, 0 to 9):

| Length | Possibilities |
| --- | --- |
| 5 | 916 million |
| 6 | 57 billion |
| **7** | **3.5 trillion** |

Seven are enough for a very long time.

---

## Where does the code come from?

This is the heart of the task. Three ways:

**1) Fingerprint of the address.** Hash the long address and take the first 7 characters. Problem: with 1.8 billion links two will certainly have the same beginning. So you must look each time and try again.

**2) Dice.** 7 random characters. The database refuses doubles (unique key), then dice again. Simple, and it cannot be guessed.

**3) Count, and write the number in 62 characters.** Never a double, no looking. But `aaaaab` follows `aaaaaa`: anybody can go through all links and see how many you have. So **mix the number first**, reversibly:

```python
ABC = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
SPACE = 62 ** 7
FACTOR, SHIFT = 2_971_215_073, 1_234_567_890_123            # FACTOR shares no divisor with 62
BACK = pow(FACTOR, -1, SPACE)


def write62(n):
    out = ""
    for _ in range(7):
        n, r = divmod(n, 62)
        out = ABC[r] + out
    return out


def read62(code):
    n = 0
    for c in code:
        n = n * 62 + ABC.index(c)
    return n


def code_for(number):
    return write62((number * FACTOR + SHIFT) % SPACE)


def number_of(code):
    return (read62(code) - SHIFT) * BACK % SPACE


for n in (1, 2, 3, 1_800_000_000):
    print(n, "->", write62(n), "simply written |", code_for(n), "mixed -> back:", number_of(code_for(n)))
print("doubles among 300,000:", 300_000 - len({code_for(n) for n in range(300_000)}))
```

```txt
1 -> 0000001 simply written | LmpPy0K mixed -> back: 1
2 -> 0000002 simply written | Lq4Usm5 mixed -> back: 2
3 -> 0000003 simply written | LtJZnXq mixed -> back: 3
1800000000 -> 01xocE4 simply written | 5LheIvb mixed -> back: 1800000000
doubles among 300,000: 0
```

Three neighbours look completely different, and there is **never** a double, because the calculation can be reversed.

(It is not encryption. Somebody who tries hard can work out the pattern. If links must be secret, take dice and longer codes.)

**And who counts?** One counter would be a bottleneck and a weak point. So each server fetches a **block** of 10,000 numbers and uses them up itself. If it dies, the rest is lost, and nobody minds. More: [Unique ID Generators](/wiki/system-design/unique-id-generators).

---

## The way through the system

![Opening links goes through two memories before the database is asked](sd-urlshort-design.svg)

**Making a link:** check the address (length, allowed kind, not on the blocking list), take a number, make the code, write it to the database.

**Opening a link:** look in the cache. Otherwise in the database. Answer with a forwarding.

**Data:** one table is enough.

| code (key) | long_url | owner | created | expires |
| --- | --- | --- | --- | --- |
| `9Xk2pQa` | https://... | 42 | 2026-12-31 | |

Every question is "give me exactly this key". So a key-value store such as DynamoDB fits just as well as PostgreSQL. A few links are opened extremely often, so a cache with only a small part of them answers most requests.

### 301 or 302?

- **301, moved permanently:** browsers remember it and do not ask you again next time. Less work, but you **no longer see the clicks**, and you can never change the target
- **302, for the moment:** you are asked every time

Whoever wants to count takes 302 (or 301 with a short time limit).

---

## Counting clicks

Not in the database while someone is waiting. Forwarding comes first:

![Flow diagram: Forwarding, Log, Add up per minute](diagram:flow-248f5940241b.svg)

If the counting fails, people are still forwarded. A viral link with 100,000 clicks a second is no problem either, because it is added up first: [Distributed Counters](/wiki/system-design/distributed-counters).

---

## Abuse

Short links hide where they lead. That attracts criminals:

- Check new addresses against lists of dangerous pages, and **again later**, because the target can change
- Limit how many somebody may create ([Design Rate Limiter](/wiki/system-design/design-rate-limiter))
- A preview page: `sho.rt/9Xk2pQa+` shows the target
- Do not allow addresses that lead to your own service, otherwise links go round in circles

---

## When something fails

| Failure | What happens |
| --- | --- |
| Cache | The database takes over. It must be able to bear that for a while |
| Main database | Copies continue to answer, so all links work. Only making new ones pauses |
| Counting | Is made up later from the log |
| A whole region | Links are copied to a second one, and it takes over |

**Opening links is ten times as important as making them.** That can be said in one sentence, and it explains the whole design.

---

## Deep dive (interview Q&A)

<toggle>
The same address is entered twice. The same code?

Usually not, because each owner wants to see their own clicks. If you do want it, you need a second index on a fingerprint of the address. For anonymous links that saves space.
</toggle>

<toggle>
How do names of your own work, sho.rt/summer?

They go into the same table with the same key. The database refuses doubles. So that a wish never meets a calculated code, wishes must have a different length, or a character that otherwise does not occur, such as a hyphen.
</toggle>

<toggle>
How do you delete expired links?

When opening, compare the date and answer "gone" (410). The actual deletion is done at leisure at night. DynamoDB and others can do that by themselves. Do not give the code to anyone else, or old printed links lead to strangers.
</toggle>

<toggle>
How do you go to 100 times the size?

Reading: more cache, and the forwarding directly at the edge of the CDN. Writing and storage: divide by the code. As the codes are mixed, they are evenly distributed.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | 62 characters, length calculated, cache, 301 against 302 |
| Senior | Blocks of numbers without a bottleneck, counting on the side, failure of each part |
| Staff | Several regions, abuse, what the business really needs, cost |

---

## Interview cheatsheet

- 7 characters of 62: 3.5 trillion
- Count in blocks and mix, or dice with a unique key
- Cache before database, reading far more important than writing
- 302, if you want to count. Count on the side
- Do not forget dangerous links
