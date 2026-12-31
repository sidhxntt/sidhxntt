---
title: "System Design for Ticketmaster"
slug: "system-design-for-ticketmaster"
section: "Real Use Cases"
group: ""
order: 4021
icon: "🎫"
cover: "https://images.unsplash.com/photo-1579548122080-c35fd6820ecb"
coverPosition: "50%"
---

<callout icon="🎫" color="blue_bg">
**20,000 seats, 2 million people at 10 o'clock sharp. First you need a barrier, and only then a database.**

- The waiting room decides how many come in, by lot
- One seat, one name: a single conditional statement
- The plan on the screen may be slightly wrong, the booking never
</callout>

<table-of-contents />

---

## In plain words

A box office with 20,000 seats, and 2 million people storm it at 10 o'clock sharp. Without order they would trample each other to death. A good box office does three things:

1. **Barriers outside.** Everyone gets a number, and only as many are let in as can be served
2. **Reserved for ten minutes.** Whoever points at a seat gets it held while he looks for his purse
3. **One seat, one name.** Whatever happens, never sell it twice

Technically, the third is easy (one line of SQL). The first is what decides whether the site survives. Most candidates talk only about the third.

---

## What we are building

<columns>
<column>
### It must

1. Find events
2. Show the seating plan
3. Reserve a seat, pay, get a ticket
4. A waiting list when everything is gone
</column>
<column>
### And it should be

- **No seat twice.** Ever
- **Standing** when 2 million come at once
- **Fair:** as far as possible people, not robots
- **Honest:** what is shown as free should be free
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> prices that change with demand, reselling, checking at the entrance.
</callout>

---

## Rough numbers

On an ordinary day: 10 million visitors, perhaps 1,000 requests a second. Boring.

When a star starts the sale: **2 million in one minute**, all look at the same plan and press reload every 3 seconds: 600,000 requests a second. For **20,000** seats. 99 of 100 people will not get any.

So this is not a problem of storage. It is a problem of **crowds at one point**.

---

## The barrier: a waiting room

![Two million outside, a few thousand inside](sd-ticketmaster-room.svg)

- Before the start, everyone who comes is put in the waiting room, a completely simple page from the CDN
- **At 10 o'clock the places are drawn by lot** among all who are already there. Otherwise it is a race, and robots win every race
- Then the shop lets in **as many as it can manage**, for example 2,000 a minute, and only as many as there is still a chance for
- Everyone sees: "place 48,200, about 25 minutes, still tickets in categories B and C"
- Whoever is let in gets a signed pass with an expiry. Without it, the shop does not answer

So the shop never sees 2 million people. It sees 5,000. **For 5,000 an ordinary database is enough.** More about it: [Overload Control: Load Shedding, Backpressure & Waiting Rooms](/wiki/system-design/overload-control-load-shedding-backpressure-waiting-rooms).

---

## One seat, one name

![A seat can only move along these arrows](sd-ticketmaster-seat.svg)

```python
import sqlite3
import threading

keep = sqlite3.connect(":memory:", isolation_level=None, check_same_thread=False)
keep.execute("CREATE TABLE seats (id INTEGER PRIMARY KEY, state TEXT DEFAULT 'free', who TEXT, until INTEGER)")
keep.executemany("INSERT INTO seats (id) VALUES (?)", [(i,) for i in range(1, 201)])
guard = threading.Lock()                                  # this small database serves one at a time


def run(sql, *args):
    with guard:
        return keep.execute(sql, args).rowcount


def hold(ids, who, now):
    """All of them or none, in one statement."""
    marks = ",".join("?" * len(ids))
    free = f"id IN ({marks}) AND (state = 'free' OR state = 'held' AND until < ?)"
    return run(f"UPDATE seats SET state = 'held', who = ?, until = ? WHERE {free} "
               f"AND (SELECT COUNT(*) FROM seats WHERE {free}) = ?",
               who, now + 600, *ids, now, *ids, now, len(ids)) == len(ids)


def sell(ids, who, now):
    marks = ",".join("?" * len(ids))
    return run(f"UPDATE seats SET state = 'sold' WHERE id IN ({marks}) AND state = 'held' AND who = ? AND until >= ?",
               *ids, who, now) == len(ids)


won = []


def fan(n):
    for k in range(40):                                   # 50 people grab at pairs of seats
        first = (n * 7 + k * 5) % 199 + 1
        if hold([first, first + 1], f"fan{n}", now=0):
            won.append((first, f"fan{n}"))


threads = [threading.Thread(target=fan, args=(n,)) for n in range(50)]
[t.start() for t in threads], [t.join() for t in threads]
seats = [s for first, _ in won for s in (first, first + 1)]
print(f"2,000 attempts, {len(won)} pairs held, a seat held twice: {len(seats) != len(set(seats))}")

first, who = won[0]
print("paid in time:     ", sell([first, first + 1], who, now=500))
second, slow = won[1]
print("paid too late:    ", sell([second, second + 1], slow, now=700))
print("free for the next:", hold([second, second + 1], "somebody else", now=700))
```

```txt
2,000 attempts, 80 pairs held, a seat held twice: False       (the number of pairs varies a little from run to run, the last word never does)
paid in time:      True
paid too late:     False
free for the next: True
```

Two details that are often forgotten:

- **Expired = free.** The condition contains `until < now`. So the correctness does not depend on a cleaning job arriving in time. It only makes the plan look nice again
- **Two seats together: both or none.** And always in the same order, otherwise two buyers block each other ([Database Locking & Concurrency](/wiki/system-design/database-locking-concurrency))

---

## Paying

![Flow diagram: Asha, Ticket service, Payment company](diagram:flow-e712bec16da7.svg)

- Reserve for 10 minutes, but the payment company gets **9**. So it does not happen that the money arrives after the seat has gone
- If it happens all the same: try to get the seat once more. If it is gone, pay the money back at once and say so honestly
- The confirmation is a [Design Webhook](/wiki/system-design/design-webhook): comes late, comes twice, sometimes not at all. So ask yourself after a minute

---

## Showing the plan

5,000 people are looking at the plan, and every second seats disappear. Fresh to the millisecond is impossible, and unnecessary:

- The plan itself (where is which seat) never changes: CDN
- **The colours** come as a small bit map: 20,000 seats, 2 bits each: 5 KB. Renewed every second, the same for all
- Somebody clicks on a seat that has just gone: "Sorry, just taken", and the plan is refreshed

**The plan may be slightly wrong. Reserving never.** (Show loosely, check strictly: [Consistency Models](/wiki/system-design/consistency-models).)

Even better with a rush: **do not let people choose.** "Two seats, category B" and the system gives the best ones. It is quicker, and nobody fights over the same seat.

---

## Finding events

A quite ordinary search with cache ([Elasticsearch Architecture Essentials](/wiki/system-design/elasticsearch-architecture-essentials)). It runs **separately** from the sale, so that a rush at one does not pull down the other.

---

## Waiting list

If reservations expire or payments fail, seats become free again. Then not "whoever clicks fastest", but the next one on the list: he gets a message, and the seat is held for him for 10 minutes. After that the next. A simple queue per event and category, in order of registration.

---

## Robots

You never get rid of them completely. You make it expensive for them:

- An account that existed before the sale, with a checked phone number
- At most 4 tickets per person, card and address
- Drawing lots instead of a race. Then a robot has no advantage by being fast
- Tickets with a name, or that can only be passed on in the app
- Behaviour: 200 seats in 3 seconds is not a person

---

## When something fails

| Failure | What happens |
| --- | --- |
| The shop gets slow | Let in fewer. The waiting room is the regulator |
| Payment company is down | Extend reservations, tell people, let nobody new in |
| Database of this event | A copy takes over. It must have **everything**, so wait for a second copy when selling |
| Waiting room | That is why it is so simple and lies at the CDN |

**Divide by event:** a large concert gets its own database, and no other event notices anything.

---

## Deep dive (interview Q&A)

<toggle>
Why not a lock in Redis for each seat?

It works, and some do it. But then the truth lies in two places: "held" in Redis and "sold" in the database. If Redis loses its memory in a failure, seats are free again that somebody is just paying for. As the waiting room keeps the load small, I do not need the second system.
</toggle>

<toggle>
And a queue in which all reservations are worked off one after another?

Also correct: one worker per event, no conflicts. The disadvantage: people wait for an answer, and one slow step holds up everyone. With conditional updates different seats can be reserved at the same time.
</toggle>

<toggle>
How do you test for 2 million people?

With artificial visitors against a copy of the system, weeks before. And with a small sale beforehand. Practise the emergency lever, too: how do we slow down the admission within ten seconds?
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Reservation with expiry, conditional update, payment |
| Senior | Waiting room as the regulator, plan loosely and booking strictly, late payments |
| Staff | Fairness, robots, separation by event, practising, cost of a failure |

---

## Interview cheatsheet

- First the barrier, then the seat
- Lots instead of a race
- One conditional statement, expired counts as free
- The plan may be wrong, the booking not
- The payment limit is shorter than the reservation
