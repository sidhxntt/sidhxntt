---
title: "Design a Flash Sale (Inventory System)"
slug: "design-a-flash-sale-inventory-system"
section: "Real Use Cases"
group: ""
order: 4027
icon: "🛍️"
cover: "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04"
coverPosition: "50%"
---

<callout icon="⚡" color="blue_bg">
**10,000 phones, five million people, 12 o'clock sharp. The task is to say "no" almost five million times, quickly and cheaply.**

- Four sieves, each lets through a small part
- Looking and taking in one single step
- Better to sell too few for a moment than one too many
</callout>

<table-of-contents />

---

## In plain words

A new phone, half price, 10,000 pieces, 12 o'clock sharp. In front of the shop stand **five million** people.

So 4,990,000 will go home empty-handed, no matter what you build. Most people think about how to sell 10,000 phones. The real task is different: **how do you say "no" to almost five million people, quickly, politely and cheaply, without the shop collapsing?**

And in doing so not make a single mistake: whoever hears "yes" must really get a phone.

---

## What we are building

<columns>
<column>
### It must

1. Page with a countdown
2. Reserve one piece
3. 10 minutes to pay
4. Whatever is not paid for goes back on sale
5. One piece per person
</column>
<column>
### And it should be

- **Never sell more** than there are
- Survive **1 million requests a second**
- Reasonably **fair**, also against robots
- **The rest of the shop** keeps running
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> catalogue, delivery, the payment itself ([Design a Payment System](/wiki/system-design/design-a-payment-system)).
</callout>

**How is this different from concert tickets?** There, each seat is different: row 7, seat 12. Here all pieces are the same, so you only need to **count**. That makes it easier, but then everything is concentrated on a single number. Compare [System Design for Ticketmaster](/wiki/system-design/system-design-for-ticketmaster).

---

## Rough numbers

- 5 million people, 10,000 pieces: **99.8% get nothing**
- 1 million requests a second at 12 o'clock, mostly pressing "reload"
- And in the end there are **10,000 orders**. Any database can do that in passing

It is not a storage problem. It is a **sieve problem**.

---

## Four sieves

![Each sieve is cheap and lets through a hundredth](sd-flash-sieves.svg)

### Sieve 1: the page comes from the CDN

Page, pictures, countdown: the same for everybody, so it lies ready all over the country. Our servers don't notice any of this.

The countdown runs according to **our** time, not according to the user's clock. And the button must not contain any secret, because clever people read the page at 11:50.

### Sieve 2: the waiting room

Everybody first enters a waiting room, which costs almost nothing (a page and a number). From there only as many per second are let through as the system can bear. The rest see: "You are number 48,200."

As soon as everything is gone, **all** the others get the answer straight away in the waiting room. Without a single request to the back. How to build it is on [Overload Control: Load Shedding, Backpressure & Waiting Rooms](/wiki/system-design/overload-control-load-shedding-backpressure-waiting-rooms).

### Sieve 3: the counter in memory

Whoever is let through reserves. In Redis there is a single number: 10,000. **Looking and taking away must be one step**, otherwise two see the last piece. A small program that Redis carries out without interruption:

```lua
-- KEYS[1] = pieces left, KEYS[2] = who already has one, ARGV[1] = person
if redis.call('SISMEMBER', KEYS[2], ARGV[1]) == 1 then return -1 end
if tonumber(redis.call('GET', KEYS[1]) or '0') <= 0 then return 0 end
redis.call('DECR', KEYS[1])
redis.call('SADD', KEYS[2], ARGV[1])
return 1
```

I tested it with 20,000 attempts from 50 threads at the same time, for 1,000 pieces. Once with looking and taking separately, once with the program above:

| | Said "yes" | Pieces |
| --- | --- | --- |
| Looking, then taking | **1,022 to 1,030** (three runs) | 1,000 |
| In one step | 1,000 (three runs) | 1,000 |

### Sieve 4: the database has the last word

The winners go into a queue, and workers enter them calmly. The database checks **once more**:

```sql
UPDATE stock SET reserved = reserved + 1
WHERE item = 77 AND reserved + sold < total;
-- 0 rows changed: sold out
```

Why again? Because Redis is quick but forgetful (see below). **The memory is the sieve, the database is the truth.**

---

## The rule that must always hold

> reserved + sold ≤ total

Say it aloud in the interview. Every step is measured against it.

---

## The way back

Ten minutes, not paid. Then the piece goes back on sale:

1. A job looks for expired reservations
2. `UPDATE ... SET state = 'expired' WHERE id = 5 AND state = 'held'`. Only if **one row** changed:
3. counter in Redis +1, remove the person from the list

The condition `state = 'held'` prevents a piece from being returned twice, or payment and expiry both winning at the same second. Whoever changes the row first has won.

---

## Why not just the database?

Because all five million want to change **the same row**. Everybody waits for everybody. A row can take perhaps a few hundred to a few thousand changes a second. The connections pile up, and then the **whole** shop is down, including people who only want to buy a toothbrush.

So: let the crowd fail in memory, and only the winners reach the database.

---

## When something fails

| Failure | What happens |
| --- | --- |
| **Redis fails** | The copy may not know the last few "yes". It gives out a few too many. The database notices: these few get a friendly "sorry, sold out" |
| After the restart | Calculate the counter anew from the database: total − reserved − sold |
| Service crashes between "yes" and the queue | The piece hangs. So let the program in Redis write the order into a list **in the same step**, and somebody compares every minute |
| Payment provider is slow | Extend the time limit, do not lose reservations |
| Everything too much | Waiting room lets in fewer. A single lever |

**Which mistake is allowed?** Selling too few for a few minutes: annoying. Selling too many: broken promises, bad press. So when in doubt always "sold out", and give back later.

---

## Keep the rest of the shop alive

An own service, own Redis, own connections to the database. If the sale collapses, only the sale collapses.

And **get everything ready beforehand**: more machines, warm caches. Automatic enlargement needs minutes. The sale is over in one. And rehearse with artificial load, several days before.

---

## Deep dive (interview Q&A)

<toggle>
A single number in Redis: isn't that too much for one machine?

100,000 such steps a second are possible, and the waiting room ensures that no more arrive. If it still isn't enough: ten heaps of 1,000 pieces, and each person belongs to one by hash. If his is empty, look in another one. The last few pieces then take a little longer to find.
</toggle>

<toggle>
How do you keep out robots?

No single trick, but several: only with an account that is older than the announcement. One piece per account, address and payment method. A small test in the waiting room. An admission pass that is signed and valid for two minutes.

And the best one: **draw lots.** Everybody who arrives in the first five minutes takes part. Then being faster by a thousandth of a second brings nothing, and robots lose their advantage.
</toggle>

<toggle>
What does the user see while his order is still in the queue?

"Reserved, we are preparing payment", and the page asks every two seconds. Usually this takes less than a second. The ten minutes begin only when he can really pay.
</toggle>

<toggle>
Does somebody who has expired get a second chance?

Decide it beforehand and write it in the rules. Often: no, otherwise people block pieces again and again. And the returned pieces go to the next ones in the waiting room, not to whoever happens to be pressing "reload".
</toggle>

<toggle>
How do you check afterwards that everything was right?

Three numbers must match: reservations in Redis, rows in the database, payments collected. And: does no person have two? A list of all "yes" with the time is the proof if somebody complains.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Taking away in one step, reservation with expiry |
| Senior | Waiting room, memory as a sieve and database as truth, queue, returning exactly once |
| Staff | What happens in each failure, dividing the hot number, fairness, separation from the rest |

---

## Interview cheatsheet

- The task is to say "no" 99.8% of the time, cheaply
- Four sieves: CDN, waiting room, memory, database
- Looking and taking in one step
- Reserved + sold ≤ total
- First reserve, then pay, give back on expiry
- When in doubt, too few rather than too many
- Machines ready beforehand, not when it is burning
