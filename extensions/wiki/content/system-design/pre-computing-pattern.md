---
title: "Pre-Computing Pattern"
slug: "pre-computing-pattern"
section: "Fundamentals"
group: "Patterns & Templates"
order: 2052
icon: "⛵"
cover: "https://images.unsplash.com/photo-1760907217917-0a6080ce7505"
coverPosition: "48.21%"
---

<callout icon="🥪" color="blue_bg">
**Make the sandwiches at six, and at eight everybody just takes one.** Do the work before somebody asks.

- Worth it when something is read often and changed seldom
- The price: storage, work when writing, and slightly old results
- Prepare the normal cases, calculate the extreme ones
</callout>

<table-of-contents />

---

## In plain words

A sandwich shop at the station. At 8 in the morning, 200 people want something within ten minutes.

- **Making each to order:** every wish is possible, and the last customer misses the train
- **Prepared from 6 o'clock:** take one and go. But some are left over in the evening, and "without tomato" is not available

**Pre-computing** is the second way: do the work **before** somebody asks, for the things that you know will be asked for. It is one of the most powerful ideas in the whole wiki, and it hides behind many names.

---

## The calculation behind it

A dashboard calculates the sales of the year. This takes 0.3 seconds of full power. 200 people look at it, each 20 times a day:

- **On every look:** 4,000 calculations a day
- **Once a minute, beforehand:** 1,440 calculations a day, no matter whether 200 or 20,000 people look
- **On every order, plus one:** a tiny step per order

The question is always: **how often is it read, and how often does it change?**

```python
def work(reads, writes, cost_read_raw, cost_write_extra, cost_read_ready):
    on_read = reads * cost_read_raw
    before = writes * cost_write_extra + reads * cost_read_ready
    return on_read, before


cases = {
    "home feed (read a lot)": (1_000_000, 10_000, 50, 200, 1),
    "audit log (hardly read)": (100, 1_000_000, 50, 2, 1),
}
for name, c in cases.items():
    on_read, before = work(*c)
    print(f"{name:<24} on reading: {on_read:>11,}   beforehand: {before:>10,}   -> {'beforehand' if before < on_read else 'on reading'}")
```

```txt
home feed (read a lot)   on reading:  50,000,000   beforehand:  3,000,000   -> beforehand
audit log (hardly read)  on reading:       5,000   beforehand:  2,000,100   -> on reading
```

The feed is about 17 times cheaper beforehand, although each post costs 200 units more. The log is the opposite: preparing something that nobody reads is pure waste.

---

## The same idea under many names

| Name | What is prepared | Page |
| --- | --- | --- |
| **Materialized view** | The result of a question | [Real-time & Analytics](/wiki/system-design/real-time-analytics) |
| **Denormalising** | The join: the customer's name is already in the order | [Database Optimization Techniques](/wiki/system-design/database-optimization-techniques) |
| **Fan-out on write** | Each follower's feed | [Fan-Out/Fan-In Pattern](/wiki/system-design/fan-out-fan-in-pattern) |
| **Search index** | Word to documents | [Inverted Index Fundamentals](/wiki/system-design/inverted-index-fundamentals) |
| **Static pages** | The finished HTML | |
| **Several video sizes** | The film in 480p, 720p, 1080p | [Video Transcoding and Playback](/wiki/system-design/video-transcoding-and-playback) |
| **Suggestions** | "You may also like" for each user, at night | |
| **Tiles of a map** | The finished pictures | |

A **cache** is related, but it waits for the first customer: only when somebody asks is it calculated and kept. Pre-computing does not wait. Both together is common.

---

## An example: the feed

Asha follows 500 people and opens the app.

**On reading:** fetch the latest posts of 500 people, sort, take 20. Every time she opens it. With millions of people opening it at the same time, that is a lot.

**Beforehand:** when Ravi posts something, its number is put into the prepared list of each of his followers. Asha's app reads **one** list.

![Work when writing, so that reading is only looking up](sd-precompute-feed.svg)

**And the star with 50 million followers?** One post would mean 50 million entries. So stars are not distributed. Their posts are fetched when reading and mixed in. **Prepare the normal, calculate the extreme:** you find this mixture nearly everywhere.

---

## What you pay

1. **Storage.** The same thing lies in many places
2. **Work when writing.** Also for people who never look
3. **Old results.** Between the change and the update, the old one is shown. Decide: how old may it be?
4. **Fixed questions.** "Without tomato" does not exist
5. **More that can go wrong.** Two things must fit together: the truth and what was prepared from it

The fifth is underestimated. So **always** be able to make everything new from the truth, with one command, and compare a sample every night.

---

## How to keep it fresh

| Way | How | Fits |
| --- | --- | --- |
| **By the clock** | New every 5 minutes | Reports. Simple and robust |
| **On each change, directly** | In the same transaction | Small things: the number of comments |
| **On each change, by message** | A worker does it a moment later | Feeds, search index. The usual way |
| **When reading, if it is old** | Show the old one, make a new one in the background | Pages with changing interest |

In the third way messages can arrive twice or in the wrong order. "Add one" is then dangerous, and "set to 7, as of version 12" is safe.

---

## When not

- Hardly ever read
- Changes all the time and must be exact: account balance, last seat
- Free questions: "all customers from Pune who bought a lamp in May"
- You do not yet know what people will want. First build it simply, measure, then prepare the three most expensive questions

---

## Common mistakes

- Preparing before anything is slow
- Preparing for all users, although 70% have not been here for months. Only do it for active ones, and for the others when they return
- No way of making everything new
- Everything new at midnight, exactly. Then all jobs hit the database at once

---

## Deep dive (interview Q&A)

<toggle>
How do I bring in a new prepared table without a break?

First write new changes into it, then fill in the old ones in the background, compare, and only then switch reading over. If something is wrong, go back: the old way still exists.
</toggle>

<toggle>
What is the difference to CQRS?

CQRS is the structure: one model for writing and others for reading. Pre-computing is what fills the reading side. You can prepare a single number without calling it CQRS. See [Read-Write Separation & CQRS](/wiki/system-design/read-write-separation-cqrs).
</toggle>

<toggle>
A calculation takes 40 seconds, and users can choose from 1,000 combinations of filters. What do you do?

Look at what is really chosen. Usually 20 combinations make up 95% of requests. Prepare those. For the rest, prepare a middle level (sums per day, country and product) from which any combination can be added up quickly.
</toggle>

---

## Interview cheatsheet

- Read often, changed seldom: prepare
- Name the price: storage, writing, age, fixed questions
- "Prepare the normal, calculate the extreme"
- How old may it be? Put a number on it
- Always be able to make it new from the truth
