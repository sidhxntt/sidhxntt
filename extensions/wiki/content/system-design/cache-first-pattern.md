---
title: "Cache-First Pattern"
slug: "cache-first-pattern"
section: "Fundamentals"
group: "Patterns & Templates"
order: 2051
icon: "🗜️"
cover: "https://images.unsplash.com/photo-1760007417512-a70cb7b8aae5"
coverPosition: "37.69%"
---

<callout icon="🚀" color="blue_bg">
**For systems with very many readers, the cache is the normal way and the database is the exception.**

- Worth it when something is read often, changes rarely and is expensive to get
- Say what remains for the database, as a number
- Show from the cache, decide on the database
</callout>

<table-of-contents />

---

## In plain words

At a ticket counter, the same question comes all day: "When does the next train to Delhi leave?" A tired clerk looks it up each time. A clever one writes it on a board: **"Next to Delhi: 10:42".** Now most people do not even come to the counter.

**Cache-first means: look at the board first, ask at the counter only if it is not there.** For systems with very many readers this is not an improvement you add later. It is the normal way, and the database is the exception.

---

## Why it is the normal way for large sites

**A small calculation.** 100 million people open their feed 10 times a day. That is a billion a day, about 12,000 a second, at peak perhaps 50,000. If each feed collected the posts of 500 friends from the database, it would be 25 million reads a second. No database does that.

With prepared feeds in memory, the same thing is 50,000 quick reads a second. A few cache servers manage that.

**A famous moment.** An article is shared by a star, and 100,000 people a second want it. The first one causes a database query. The others get the copy.

**Money.** Many cloud databases charge per read. With 99% hits, 10 million reads a day become 100,000.

---

## The basic movement

![Flow diagram: Request, In the cache?, Answer, Put a copy into the cache](diagram:flow-e136ba1d4731.svg)

This is called **cache-aside** and is the right start in nearly every case. On writing: change the database, then delete the copy. The other ways, and when they fit, are in [Read Patterns: Fetching Data & Write Patterns: Mutating Data](/wiki/system-design/read-patterns-fetching-data-write-patterns-mutating-data).

---

## What is worth it?

Three questions. Three times yes: cache it.

1. Is it read **often**?
2. Does it change **rarely** compared with that?
3. Is it **expensive** to get?

| Good | Why |
| --- | --- |
| Product pages, categories, settings | Read all the time, changed now and then |
| Finished lists: feeds, best sellers, rankings | Expensive to calculate |
| Popular articles | Everybody wants the same |
| Logins (sessions) | Needed for every request, may be lost |
| Counters | Shown often, may be a bit off |

| Not good | Why |
| --- | --- |
| Values of a robot, prices for trading | A moment old is already wrong |
| Something different for each request | Never asked a second time |
| Balance and stock **at the time of the decision** | Must be exact |
| A quick query on a small table | Nothing to gain |

---

## How long?

A lifetime for each kind of data, not one for everything:

| Data | Start with |
| --- | --- |
| User profile | 15 minutes, and delete on change |
| Post | 5 minutes |
| Number of likes | 10 to 30 seconds |
| Best sellers | As long as until the next calculation |

---

## "Cache-first" is not "cache only"

Plan for the day when the cache is empty:

- **The database must survive the misses.** With 95% hits it sees 5%. Without the cache it sees 20 times as much, and will probably fall over. So you need a limit for parallel loads and a slow start, see [Cold Starts & Failure Modes](/wiki/system-design/cold-starts-failure-modes)
- **The program must work without it,** only slower. A cache error must not become an error page
- **The truth stays in the database.** Whoever decides (pays, books) asks there

<callout icon="🧪" color="yellow_bg">
<b>A good test:</b> switch the cache off in the test system at normal load. What you learn in ten minutes is worth more than any diagram.
</callout>

---

## A worked example

**A news site,** 20,000 page views a second, 5,000 articles, 50 new ones a day.

1. Everything needed: 5,000 articles × 30 KB = 150 MB. **All of it fits into memory**
2. Lifetime 60 seconds in the CDN, 10 minutes in Redis, and delete when an editor saves
3. Popular articles: hit rate far above 99% in the CDN alone
4. The database sees at most each article once per 10 minutes: 5,000 ÷ 600 = **8 queries a second**
5. The database could be small. Its job is now to be **safe**, not to be fast

---

## In an interview

> "Reading dominates here, about 100 to 1. So I read from a cache first. I expect about 95% hits, because most people look at the same few thousand items. That leaves 5%, about 600 a second, for the database. On changes I delete the entry, and a lifetime of ten minutes repairs whatever goes wrong."

Four things are in these sentences: **why, how much, what remains, and how it stays fresh.** "We add Redis" contains none of them.

---

## Common mistakes

- Cache first, thinking later: a wrong index hidden for a year
- The same lifetime for all
- Deciding on old data
- No idea what happens at an empty start

---

## Deep dive (interview Q&A)

<toggle>
What if 95% is not reached?

Look at why. Too little memory (many entries thrown out)? Lifetimes too short? Keys too detailed, so that the same thing is stored many times? Or do people really ask for different things? Then a cache is the wrong tool, and a better index or a prepared table helps more, see [Pre-Computing Pattern](/wiki/system-design/pre-computing-pattern).
</toggle>

<toggle>
Can Redis be the main store?

For things you may lose or make again, yes: sessions, counters, rankings. For orders, no. See [Redis](/wiki/system-design/redis).
</toggle>

---

## Interview cheatsheet

- Look at the board first, go to the counter only if needed
- Read often, changes rarely, expensive: cache it
- Say hit rate **and** what is left for the database
- Must work without the cache, only slower
- Decisions are made on the database
