---
title: "Design an Online Auction (eBay)"
slug: "design-an-online-auction-ebay"
section: "Real Use Cases"
group: ""
order: 4035
icon: "🔨"
cover: "https://images.unsplash.com/photo-1593115057322-e94b77572f20"
coverPosition: "50%"
---

<callout icon="🔨" color="blue_bg">
**Goal:** Let thousands of people bid for one item, and name exactly one winner on time.

- Bids for one item must be judged one after another
- Price and end time are checked in the same step
- The total traffic is small. The last minute of a famous item is not
</callout>

<table-of-contents />

---

## In plain words

In an auction house the auctioneer stands in front, points at one hand at a time and calls the price. Nobody argues about who was first, because **one person decides, one bid at a time**.

Online there is no such person. A thousand people press "bid" in the last two seconds, from phones all over the world. We have to rebuild the auctioneer in software: for each item, one place that looks at bids one after another and says yes or no.

Everything else, such as showing items, sending news and taking payment, is an ordinary web shop.

---

## What we are building

<columns>
<column>
### It must

1. Put an item up with a start price and an end time
2. Bid. A bid counts only if it beats the current one
3. See the current price live
4. End on time and name exactly one winner
</column>
<column>
### And it should be

- **Correct:** two people can never both be told they lead
- **Fair at the end:** late bids are judged the same way for all
- **Never lose a bid** that was confirmed
- **Quick:** answer under 200 ms, new price on all screens within a second
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> payment details (see [Design a Payment System](/wiki/system-design/design-a-payment-system)), shipping, and detecting stolen goods.
</callout>

---

## Rough numbers

- 10 million auctions run at once, for 7 days, with 100 bids each
- 1 billion bids ÷ 604,800 seconds in a week ≈ **1,650 bids a second** on average

That is not much. The difficulty is not the total. It is that **half of the bids for one item can arrive in its last minute**. A famous item may see a thousand a second, and all want to change the same row.

---

## The bid that breaks simple code

```txt
current price: 100

Asha's request:  read 100   ... 110 is more, ok ...   write 110
Ravi's request:     read 100   ... 105 is more, ok ...      write 105
```

Both were told "you lead", and the price went **down** from 110 to 105. Reading and writing in two steps leaves a gap. This is a *race condition*.

The repair is to check and change in **one step**. The database allows only one writer per row at a time:

```python
import sqlite3
from concurrent.futures import ThreadPoolExecutor

DB = "/tmp/auction-demo.db"


def connect():
    return sqlite3.connect(DB, timeout=30, isolation_level=None)


setup = connect()
setup.executescript("""
    DROP TABLE IF EXISTS auctions;
    DROP TABLE IF EXISTS bids;
    CREATE TABLE auctions (id INTEGER PRIMARY KEY, price INTEGER, leader TEXT, ends_at INTEGER);
    CREATE TABLE bids (id INTEGER PRIMARY KEY, auction INTEGER, who TEXT, amount INTEGER, result TEXT);
    INSERT INTO auctions VALUES (1, 100, NULL, 5000);
""")


def bid(who, amount, now=4000):
    db = connect()
    db.execute("BEGIN IMMEDIATE")
    changed = db.execute(
        """UPDATE auctions SET price = ?, leader = ?
           WHERE id = 1 AND price < ? AND ends_at > ?""",
        (amount, who, amount, now)).rowcount
    result = "accepted" if changed else "too low or too late"
    db.execute("INSERT INTO bids (auction, who, amount, result) VALUES (1, ?, ?, ?)",
               (who, amount, result))
    db.execute("COMMIT")
    db.close()
    return result


with ThreadPoolExecutor(20) as pool:                    # 200 bids at the same time
    list(pool.map(lambda i: bid(f"user-{i}", 100 + i), range(1, 201)))

print("winner:", setup.execute("SELECT leader, price FROM auctions").fetchone())
print("bids recorded:", setup.execute("SELECT count(*) FROM bids").fetchone()[0])
print("late bid:", bid("user-late", 999, now=5001))
```

```txt
winner: ('user-200', 300)
bids recorded: 200
late bid: too low or too late
```

Notice `ends_at > now` inside the same statement. Price **and** time are judged together, by one clock, the clock of the database. The phone's clock never counts.

Every attempt is also written to `bids`, including refused ones. When someone complains, you can show exactly what happened. That table is only ever added to, like the [Event Sourcing vs CRUD](/wiki/system-design/event-sourcing-vs-crud) page describes.

---

## When one item gets too busy

One row in a good database takes some hundreds up to a few thousand careful changes per second. For nearly all items that is plenty. For the star item, rebuild the auctioneer:

![One lane per item: bids for the same item can never overlap, other items are not slowed down](sd-auction-lanes.svg)

1. All bids go into a log (such as Kafka) that is split **by auction id**, so bids for one item are always in one lane, in one order
2. One worker per lane keeps the current price in memory and decides one by one. No locks, because there is nobody to compete with
3. The decision is saved and published

The price for this: the bidder gets "received" first, and "you lead" a moment later. Tell the app to show that honestly.

| | Conditional update in the database | One lane per item |
| --- | --- | --- |
| Answer | At once | A moment later |
| Busy item | Slows down | Stays fast |
| Difficulty | Low | Higher |
| Good for | Nearly everything | Star items, very large sites |

**Start with the first.** Change only when you have measured a problem.

---

## Showing the price live

Viewers of an item keep a connection open and get each new price, through one channel per item. The design is the same as in [Design Live Comments](/wiki/system-design/design-live-comments). Only the **newest** price matters, so if ten changes come within a second, send the last.

The number on the screen is always slightly old. So the app never says "you will win". It sends the bid and shows the real answer.

---

## Ending on time

**The simple idea:** a job that looks every minute for finished auctions. An auction could then end up to a minute late, but no harm is done, because the bid itself checks the time. After `ends_at` nothing is accepted, whether the job has run or not.

That is the trick: **the time limit is part of the rule, the job only does the paperwork.**

![Flow diagram: *](diagram:flow-e6f219dcd988.svg)

The closing step must be safe to run twice. Move the state from `OPEN` to `CLOSED` with a condition, and only the one that really changed it sends the "you won" message. How to run such jobs is in [Design Job Scheduler](/wiki/system-design/design-job-scheduler).

### Last-second bids

People write programs that bid in the final second, so nobody can answer. This is called *sniping*. Many sites extend the auction: a bid in the last 2 minutes moves the end to 2 minutes from now. It is one more change in the same statement, so it stays correct.

---

## Automatic bidding

"Bid for me, up to 500." The system then raises only as far as needed.

Asha's secret limit is 500, and the price is 200. Ravi bids 300. The system answers for Asha at once with 310. Ravi sees he is behind and never learns her limit.

With two such limits, do not play the game step by step. Calculate the end directly: the higher limit wins, at the **lower limit plus one step**. Asha 500 against Ravi 400 gives Asha the lead at 410.

---

## When things go wrong

| Problem | What to do |
| --- | --- |
| The bid was saved but the answer got lost, and the app tries again | Each bid carries its own id. The second one returns the first result, see [Idempotency](/wiki/system-design/idempotency) |
| The database fails over in the final minute | Use a synchronous copy for auctions, so a confirmed bid is never lost. Extend auctions hit by the outage |
| The clocks of servers differ | Only one clock decides: the one of the database or the lane worker |
| The live channel is down | Bidding still works. The app asks for the price every few seconds |

---

## Deep dive (interview Q&A)

<toggle>
Why not keep the price in Redis?

You can, with a small script that checks and changes in one step. It is very fast. But a Redis failover can lose the last moments, and here that means a lost winning bid. If you use it, write every bid to a safe log **before** confirming it.
</toggle>

<toggle>
Optimistic or pessimistic locking?

`UPDATE ... WHERE price < ?` is the optimistic way: try, and see whether it worked. It suits auctions, because a failed try means "somebody bid more", which is a real answer and not an error. Details in [Database Locking & Concurrency](/wiki/system-design/database-locking-concurrency).
</toggle>

<toggle>
How do you split the data?

By auction id. All bids and the current price of one item stay together, so each decision touches one machine. "All my bids" is a different question, so keep a second copy sorted by user, filled a moment later.
</toggle>

<toggle>
How do you stop the seller from bidding on their own item?

Refuse the seller's own account in the bid check. For friends and second accounts, look afterwards for patterns: same device, same address, always bidding on the same seller and never winning. Hold the payout while it is checked.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Sees the race, fixes it with a conditional update, stores all bids |
| Senior | Time check inside the statement, closing that can run twice, live prices, retries |
| Staff | One lane per star item, the promise during failover, automatic bidding rules, fraud |

---

## Interview cheatsheet

- "One auctioneer per item: bids are judged one by one"
- `UPDATE ... WHERE price < new AND ends_at > now()`
- The end time is a rule in the bid check, not a job
- Keep every bid, also the refused ones
- The screen may be a second old, the decision may not
