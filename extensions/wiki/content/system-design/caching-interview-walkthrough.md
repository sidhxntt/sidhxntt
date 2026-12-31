---
title: "Caching Interview Walkthrough"
slug: "caching-interview-walkthrough"
section: "Fundamentals"
group: "Caching"
order: 2030
icon: "🥇"
cover: "https://images.unsplash.com/photo-1620428268482-cf1851a36764"
coverPosition: "50%"
---

<callout icon="🎤" color="green_bg">
**"I would add Redis" is not an answer. This page shows a whole conversation about caching, with one shop as the example.**

- Eight questions in their natural order, choose three or four
- Always say what remains for the database
- Say what may be old and what never may
</callout>

<table-of-contents />

---

## In plain words

"I would add Redis" is like answering "How do you cook a good curry?" with "I would use a pot".

Interviewers do not want to hear the name of the pot. They want to see that you know **what** goes in, **how long** it stays, and **what you do when it burns**. This page is one conversation from start to end. You can use the same thread for any system.

---

## The example

An online shop. The product page shows name and pictures, price, stock, reviews and the seller.

- 50,000 page views a second at peak
- A product changes a few times a day
- 5 million products, but about 200,000 get nearly all the visits

---

## Eight questions, one thread

You never need all eight. Choose the **three or four** that matter most for the problem, and go deep there.

![The order in which the questions come up naturally](sd-cacheinterview-eight.svg)

### 1) What do I cache, and why?

> "The product query runs for every page view, 50,000 times a second, and the data changes a few times a day. That is an ideal case. The basket changes with every click and belongs to one person, so I gain nothing there."

**Show that you calculate:** with 95% hits, 2,500 a second remain for the database.

**Weak:** "We cache everything."

### 2) What is the key?

> "`product:v1:detail:77` for the description and `product:v1:reviews:77` for the reviews, because they have different lifetimes. If the form changes, I raise the version, and old entries just run out."

More: [Cache Key Design](/wiki/system-design/cache-key-design).

### 3) Who fills it, and what happens on a change?

> "The program looks into the cache, and on a miss asks the database and stores the copy. On a change, first the database, then I delete the entry."

**Weak:** describing only the reading. The interviewer is waiting for the writing. More: [Read Patterns: Fetching Data & Write Patterns: Mutating Data](/wiki/system-design/read-patterns-fetching-data-write-patterns-mutating-data).

### 4) How does it stay fresh?

> "Two nets. I delete on every change, and if that fails, a lifetime limits the damage. Different per field, with ten percent of randomness."

| Part | Lifetime | Because |
| --- | --- | --- |
| Name, text, pictures | 15 minutes, and deleted on change | A slightly old text harms nobody |
| Price | 60 seconds, and deleted on change | And it is checked again when paying |
| Reviews | 10 minutes | |
| Stock | Not cached, or 5 seconds as "few left" | The real check is at the purchase |

### 5) What if it is full?

> "200,000 popular products of 2 KB are 400 MB. That is small, so LRU is fine. If a night job reads the whole catalogue, I would take LFU, so it does not push out the favourites."

### 6) Is one server enough?

> "By memory, yes. By quantity, 50,000 a second for a few keys per page is still within reach of one, but I take three with copies, so that one can fail."

Do not divide only to look clever. Say **why**. And mention that one very popular product cannot be divided.

### 7) What goes wrong first?

Choose **one** that fits:

> "The most likely accident here is the stampede. A popular product ends its lifetime, and 3,000 requests ask the database at the same moment. So only one may load, and the others get the old copy for that short time."

If they ask further: [Cold Starts & Failure Modes](/wiki/system-design/cold-starts-failure-modes).

### 8) What may be wrong, and what never?

> "The text may be fifteen minutes old, the price one minute **on the page**. At checkout I read price and stock from the database. So the customer may see an old price, but never pays one."

This sentence is worth more than any technical term.

---

## The same in 90 seconds

> "Reads dominate, about a thousand to one, and 200,000 products get nearly all visits. I put the product data into Redis, key `product:v1:detail:id`, filled on a miss, deleted on a change, with 15 minutes as a safety net. I expect 95% hits, so 2,500 a second remain for the database. The risk is that a popular entry ends and everybody runs to the database, so only one request loads and the others get the old copy. Price and stock are checked in the database at checkout. Shall I go deeper into the failure cases or into scaling?"

The last sentence matters: **you offer the choice.**

---

## Where to go deep, depending on the problem

| Problem | Deep here |
| --- | --- |
| Social feed | Prepared lists, stampede, one key wanted by all |
| Payments | What you do **not** cache, correctness, security |
| Shop | Nearly everything on this page |
| Live display | Very short lifetimes, writing often |
| Chat | Who is online, copies and failover |
| Shortener for links | Hit rate, CDN, links that do not exist |

---

## Questions they like to ask

<toggle>
"What if Redis is down?"

"The program treats it as a miss, with a time limit of 50 ms. But the database cannot carry the full load, so there is a barrier: at most so many loads at once, the rest gets a simpler page. And with a copy in another zone, the case is rare."
</toggle>

<toggle>
"Why not simply a bigger database?"

"For 2,500 a second one is enough, for 50,000 I would need perhaps 20 read copies. A cache of 400 MB does the same for a small part of the cost. If the numbers were ten times smaller, I would leave the cache out."
</toggle>

<toggle>
"How do you know that your 95% is right?"

"I do not. It is an estimate from the distribution of the visits. I would measure it in the first week, and if it is 80%, the database gets four times as much. So I plan enough room for that."
</toggle>

<toggle>
"Your editor changed a text and still sees the old one. Why?"

"Either the deletion failed, or a slow reader put the old value back, or it is the browser or the CDN and not Redis at all. I would check from outside to inside."
</toggle>

---

## Common mistakes in the interview

- The product before the reason
- Listing all eight points for one minute each
- The word "consistency" without saying what the customer notices
- No number at all

---

## Interview cheatsheet

- [ ] What, and why is it wanted so often?
- [ ] Key with person and version
- [ ] Filled how, changed how?
- [ ] Deleted on change, lifetime as a net, randomness
- [ ] The one accident that fits, with its cure
- [ ] What may be old, what never
- [ ] What remains for the database, as a number
- [ ] "Shall I go deeper here or there?"
