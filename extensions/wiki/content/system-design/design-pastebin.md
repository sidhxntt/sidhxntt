---
title: "Design Pastebin"
slug: "design-pastebin"
section: "Real Use Cases"
group: ""
order: 4004
icon: "🚮"
cover: "#a9e5c5"
coverPosition: "70%"
---

<callout icon="📌" color="blue_bg">
**A notice board for long texts: pin it up, pass on the number, and the caretaker takes it down later.**

- The text in object storage, the list in a database
- The number is the only protection, so it must not be guessable
- Really deleting something that lies in a CDN is the hard part
</callout>

<table-of-contents />

---

## In plain words

You want to show a colleague 300 lines of an error message. In a chat it would be a wall of text. So you pin it to a notice board with a number: "Look at note `a7x3k9Qp`". After a week the caretaker takes it down.

It looks like a link shortener ([Design URL Shortener](/wiki/system-design/design-url-shortener)), but there is **one difference that changes everything:** there you store an address of 100 characters, here a text of up to 1 MB. So the question here is not "how do I make a code?", but **"where do the large texts go, and how do I get rid of them again?"**

---

## What we are building

<columns>
<column>
### It must

1. Store a text and return a link
2. Show it
3. Delete it early, only by the author
4. Delete it by itself when the time is up
</column>
<column>
### And it should be

- **Quick to open:** under 100 ms
- **Not to be guessed:** only those with the link find it
- **Cheap,** because hardly anyone pays for it
- **Really gone** when it is deleted
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> accounts, colouring of code, searching, working on it together.
</callout>

---

## Rough numbers

| | | |
| --- | --- | --- |
| New texts | 1 million a day | 12 a second |
| Opened | 100 times as many | 1,200 a second |
| Storage per day | 1 million x 10 KB | 10 GB |
| At the same time, with 3 months | x 90 | 900 GB |
| Going out | 1,200 x 10 KB | 12 MB a second |

**900 GB in a normal database** would be possible but silly: expensive storage, long backups, memory full of texts that nobody searches. In object storage it costs about 20 dollars a month.

---

## Two places

![The database knows about the text, the object storage has the text](sd-pastebin-design.svg)

| Database: what is known about it | Object storage: the text itself |
| --- | --- |
| Code, created, expires, size, state, fingerprint of the delete key | `a7x3k9Qp` -> the text, compressed |

Text compresses well: logs often to a fifth or less.

(Small ones under about 1 KB could stay in the database. It saves a second request. Say it as an improvement, not at the beginning.)

---

## The code: must not be guessable

There are no passwords here. **The code is the only protection.** So no counting, but real dice from a secure source:

```python
import math
import secrets

ABC = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"


def new_code(length):
    return "".join(secrets.choice(ABC) for _ in range(length))


print("example has", len(new_code(10)), "characters")

alive = 90_000_000                                           # texts that exist at the same time
for length in (6, 8, 10, 12):
    space = 62 ** length
    tries = space / alive                                    # guesses until somebody else's text is found
    print(f"{length:>2} characters: one hit per {tries:>18,.0f} guesses, "
          f"at 1,000 a second after {tries / 1000 / 86400:>10,.2f} days"
          f" | a new code is already taken with 1 in {tries:,.0f}")
```

```txt
example has 10 characters
 6 characters: one hit per                631 guesses, at 1,000 a second after       0.00 days | a new code is already taken with 1 in 631
 8 characters: one hit per          2,426,001 guesses, at 1,000 a second after       0.03 days | a new code is already taken with 1 in 2,426,001
10 characters: one hit per      9,325,548,510 guesses, at 1,000 a second after     107.93 days | a new code is already taken with 1 in 9,325,548,510
12 characters: one hit per 35,847,408,471,088 guesses, at 1,000 a second after 414,900.56 days | a new code is already taken with 1 in 35,847,408,471,088
```

With **6** characters an attacker finds a stranger's text in under a second. With **10** he asks a thousand times a second for more than three months to find a **single** one, and with **12** for about a thousand years. A few more characters make the difference between public and private. In addition, slow down anyone who opens many codes that do not exist: then 10 are plenty.

If a new code is taken after all, the database refuses it (unique key), and you dice again.

---

## Writing

1. Check the size (at most 1 MB), check the limit for this sender
2. Dice the code and a **delete key**
3. Text to the object storage
4. Entry in the database
5. Return the link and the delete key

**Why in this order?** If it breaks off after 3, there is a text without an entry. Nobody knows the code, and a cleaning job removes it. The other way round there would be a link that leads nowhere.

Of the delete key you store only a **fingerprint**, as with passwords. Then even someone who steals the database cannot delete anything.

---

## Reading

A text **never changes** after it has been stored. That is a gift: it can be copied anywhere without worrying. So a CDN in front, and most requests never reach you.

![Flow diagram: Reader, CDN, Service: expired? deleted?, Object storage](diagram:flow-6119f48eb75b.svg)

---

## Deleting is the difficult part

### Expired

The **cheap** way: when opening, compare the date and answer "gone". That is immediately right. The bytes are removed later: object storage has a rule for it ("delete everything under `90d/` after 90 days"), which costs nothing and needs no program. So sort the texts by lifetime when storing: `1d/`, `7d/`, `90d/`.

### Deleted by the author

"I have pasted a password by mistake!" Now it matters **how quickly it really is gone**. The text may lie in 200 CDN locations.

1. Mark it in the database as deleted
2. Tell the CDN to forget this address (usually takes a few seconds)
3. Delete the text

If that is not good enough: only allow the CDN to store for a **short time** (5 minutes). Or let a small program at the edge of the CDN check a list of deleted codes before it delivers.

**Keep the mark for a while** ("deleted", not simply nothing). Otherwise each request for a deleted one goes through to the database as "unknown", and with a popular text that is thousands a second. This is called a *tombstone*.

---

## Abuse

An open notice board will be used for stolen data, insults and instructions for malware. Plan it from the beginning:

- Limits per address, and per day
- Automatic search for typical patterns: card numbers, passwords, keys
- A button "report this", and people who look at it
- Show it only as **text**, never as HTML. Otherwise somebody runs his program in your readers' browsers. And preferably from a separate domain

---

## When something fails

| Failure | What happens |
| --- | --- |
| Database | Popular texts still come from the CDN. New ones pause |
| Object storage | The same. Storing gives an honest error, never a link without content |
| Cleaning job | Nothing visible, because opening checks the date itself. Only the storage bill grows |

---

## Deep dive (interview Q&A)

<toggle>
How do you build "read once, then destroyed"?

The first person to open it must win: mark it in the database in one step (`UPDATE ... SET opened = true WHERE code = ... AND opened = false`), and only whoever changed a row gets the text. Never through the CDN. And beware: chat programs open links for a preview, and then it is already gone. So put a button in front: "Show now".
</toggle>

<toggle>
How do you make it so that even you cannot read it?

Encrypt in the browser and put the key behind a # in the link. Browsers never send this part to the server. You only store something unreadable. But then you cannot search for illegal content either. This is a decision, not only a technique.
</toggle>

<toggle>
Suddenly ten times as many new texts. What do you do?

The servers have no memory of their own, so add more. The object storage does not mind. The first bottleneck is the database, and 120 small entries a second is still nothing for it. With 10,000 you would put a queue in front or divide by code.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Text and entry separate, CDN, expiry date |
| Senior | Guessing calculated, order of writing, deletion through to the CDN |
| Staff | Abuse, privacy, cost per text, several regions |

---

## Interview cheatsheet

- Large texts into object storage, the list into the database
- 10 random characters, because the code is the protection
- Never changes, so CDN
- Expiry: check when opening, tidy up later
- Deletion must also reach the CDN
