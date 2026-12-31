---
title: "Overload Control: Load Shedding, Backpressure & Waiting Rooms"
slug: "overload-control-load-shedding-backpressure-waiting-rooms"
section: "Fundamentals"
group: "Scaling Services"
order: 2077
icon: "🦆"
cover: "https://images.unsplash.com/photo-1649055984069-e075c1074256"
coverPosition: "50%"
---

<callout icon="🦆" color="blue_bg">
**When more work arrives than you can finish, you must choose who waits and who is turned away.** If you do not choose, everybody gets a timeout.

- Say no early and cheaply, before the work has cost anything
- Keep queues short, because a long queue serves people who already left
- For a rush you can predict, let people into a waiting room in order
</callout>

<table-of-contents />

---

## In plain words

A small restaurant can cook 100 meals an hour. Tonight 150 people an hour arrive.

- **Bad plan:** take every order. The kitchen falls behind. After a while each meal comes two hours late, the guest has already left, and the food goes in the bin. The cooks work flat out and **nobody eats**.
- **Good plan:** when the waiting list is full, say kindly at the door: "We are full, please come back at nine." The hundred people inside get dinner on time.

Turning people away feels wrong, yet it serves more people. This page is about saying no well.

Where the comparison stops: guests go home. Programs often **ask again immediately**, so an overloaded system can be kept down by its own clients. That needs its own answer, further down.

---

## Watch it happen

This little simulation has 10 workers, each needing 0.1 seconds per request. So the limit is 100 requests per second. Users give up after 1 second. A finished answer counts as *useful* only if the user is still there.

```python
import heapq, random


def run(rate, limit=None, seconds=60, workers=10, work=0.1, patience=1.0):
    rng = random.Random(1)
    t, useful, refused = 0.0, 0, 0
    free = [0.0] * workers            # when each worker is free again
    waiting = []                      # start times of requests still in the queue
    while t < seconds:
        t += rng.expovariate(rate)    # next arrival
        waiting = [s for s in waiting if s > t]
        if limit is not None and len(waiting) >= limit:
            refused += 1              # say no at the door
            continue
        start = max(t, heapq.heappop(free))
        end = start + work
        heapq.heappush(free, end)
        waiting.append(start)
        if end - t <= patience and end <= seconds:
            useful += 1
    return useful / seconds, refused / seconds


for rate in (80, 100, 150, 300):
    a, _ = run(rate)
    b, no = run(rate, limit=50)
    print(f"{rate:>3}/s arrive | no limit: {a:5.1f} useful/s | queue of 50: {b:5.1f} useful/s, {no:5.1f} refused/s")
```

```txt
 80/s arrive | no limit:  79.5 useful/s | queue of 50:  79.5 useful/s,   0.0 refused/s
100/s arrive | no limit:  98.9 useful/s | queue of 50:  98.9 useful/s,   0.1 refused/s
150/s arrive | no limit:   4.4 useful/s | queue of 50:  99.8 useful/s,  48.9 refused/s
300/s arrive | no limit:   2.3 useful/s | queue of 50:  99.8 useful/s, 199.2 refused/s
```

![Without a limit the system does not slow down a little. It collapses](sd-overload-goodput.svg)

Read the 150 row again. With no limit the workers are busy the whole minute, and almost everything they produce arrives too late. A simple queue limit takes useful work from 4 per second to about 100.

Useful work per second has its own name: **goodput**. It is the number to protect, not throughput.

---

## Four tools and when each one fits

| Tool | In one line | Use it when |
| --- | --- | --- |
| **Rate limiting** | Each customer has an allowance | One client uses too much. See [Design Rate Limiter](/wiki/system-design/design-rate-limiter) |
| **Load shedding** | Refuse some requests because *we* are full | Total traffic is above what we can do |
| **Backpressure** | Tell the sender to slow down | The sender is our own system and can wait |
| **Waiting room** | Let people in one by one, in order | A rush at a known time: concert tickets, sales |

Auto scaling is also an answer, but new servers need minutes and overload hurts in seconds. These tools keep you alive until help arrives. See [Load balancer](/wiki/system-design/load-balancer).

---

## Load shedding: how to say no

**1. Decide early.** Refuse before reading from the database, best at the gateway. A refusal must be a hundred times cheaper than an answer.

**2. Answer clearly.** Return `503 Service Unavailable` (we are full) or `429 Too Many Requests` (you ask too much), with `Retry-After` so the client knows when to come back.

**3. Refuse the right requests.** Not everything is equally important:

| Priority | Example | When full |
| --- | --- | --- |
| 1 Critical | Pay, log in | Keep to the last |
| 2 Normal | Open a product | Refuse if needed |
| 3 Nice to have | "People also bought" | Refuse first, the page works without it |
| 4 Background | Reports, search crawlers | Stop at the first sign of trouble |

**4. Know when you are full.** CPU alone misleads, because a server waiting for a slow database looks idle. Better signs are **how many requests are in progress** and **how long they wait in the queue**.

A neat way to find the limit is to let the system discover it: raise the allowed number of requests in progress slowly while answers stay fast, and cut it as soon as they get slow. This is called *adaptive concurrency*, and it is the same idea TCP uses on the internet.

---

## Keep queues short

A queue helps with a short burst. It does not help when more arrives than leaves, for hours. Then it only turns "refused" into "waited, then failed".

A simple rule links the numbers:

<callout icon="🧮" color="gray_bg">
<code>waiting time ≈ people in the queue ÷ people served per second</code>

50 waiting ÷ 100 per second = <b>half a second</b>. 5,000 waiting ÷ 100 per second = <b>50 seconds</b>, and nobody waits that long for a web page.
</callout>

So choose the longest wait that still makes sense, and calculate the queue size from it. More tricks:

- **Throw away the expired.** If the user's limit has passed, do not start the work. Send the deadline along with the request, so every service behind you can check it too
- **Newest first.** In a long overload, the newest request is the one whose user is still there
- **Separate queues.** One customer importing a million rows must not stand in front of everyone else

---

## Backpressure: slow the sender

A video service reads uploads, converts them and stores them. Converting is slowest. If reading never stops, memory fills up and the server dies.

Backpressure means the slow part controls the fast part. The queue between them has a fixed size. When it is full, the reader **has to wait**.

![Flow diagram: Reader, Queue, room for 100, Converter](diagram:flow-ad8e8056722a.svg)

```python
import asyncio


async def main():
    queue = asyncio.Queue(maxsize=3)      # the fixed size is the whole trick
    biggest = 0

    async def reader():
        nonlocal biggest
        for n in range(10):
            await queue.put(n)            # waits here when the queue is full
            biggest = max(biggest, queue.qsize())
        await queue.put(None)

    async def converter():
        done = 0
        while await queue.get() is not None:
            await asyncio.sleep(0.01)     # slow work
            done += 1
        return done

    _, done = await asyncio.gather(reader(), converter())
    print("converted:", done, "| most items ever waiting:", biggest)


asyncio.run(main())
```

```txt
converted: 10 | most items ever waiting: 3
```

You meet the same idea in TCP, where the receiver says how much it can still take, and in Kafka, where the consumer asks for the next messages only when it is ready.

Backpressure ends at the edge of your own system. You cannot tell a million strangers to wait inside their browsers, so at the edge you refuse, or you use a waiting room.

---

## The retry storm

The database is slow for ten seconds. Every client gets a timeout and tries again, three times. Now the database, already struggling, gets **four times** the normal traffic. The first problem is long gone and the system still cannot get up, because the retries keep it down.

In a chain it multiplies. If the app, the gateway and the service each try up to 4 times, one click can become 4 × 4 × 4 = **64** requests at the last service.

What stops it:

- **Retry in one layer only**, normally the one closest to the user
- **Wait longer each time, and add randomness**, so clients do not all return in the same second
- **A retry budget:** retries may add at most, for example, 10% on top of normal traffic. After that, fail
- **A circuit breaker:** after many failures stop calling for a while, see [Timeout, Retries, Circuit Breaker, Fallbacks & Service Discovery](/wiki/system-design/timeout-retries-circuit-breaker-fallbacks-service-discovery)

---

## A waiting room for a known rush

Tickets go on sale at 10:00. The shop can handle 500 buyers at once. 300,000 people are ready.

![Flow diagram: Fan, Waiting room at the CDN, Ticket shop](diagram:flow-69d48f044ccf.svg)

The details that decide whether it works:

- **It runs outside the shop**, on the CDN or on its own small service, so the crowd never touches the shop
- **The waiting page is a plain static page** and asks rarely
- **Fair start:** people who arrive before 10:00 get a random place at 10:00. Otherwise the fastest internet connection wins
- **The pass is signed and expires**, so nobody can invent one or share it. The shop checks the signature without asking anybody
- **Let in as many as leave**, not a fixed number per minute, because buyers are sometimes slow
- **Tell people the truth:** their place, the waiting time, and when it is sold out

The seat logic behind it is in [System Design for Ticketmaster](/wiki/system-design/system-design-for-ticketmaster), and the stock logic is in [Design a Flash Sale (Inventory System)](/wiki/system-design/design-a-flash-sale-inventory-system).

---

## Giving less instead of nothing

Often the best answer to "too much" is a cheaper answer:

- Show a cached copy that is five minutes old
- Hide recommendations and comments, keep the buy button
- Return 10 results instead of 50
- Lower the video quality

This is called *graceful degradation*. Put each of these behind a switch **before** the bad day, and try the switches regularly.

---

## Common mistakes

- An endless queue "so that no request is lost". All of them are lost
- A timeout on the client that is shorter than on the server, so the server works for people who left
- Health checks that need the database. A busy database then removes every healthy server at once
- Testing up to the expected load and never beyond it. Find out *how* the system breaks

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between rate limiting and load shedding?

Rate limiting looks at the **caller**: "you have used your 100 requests". Load shedding looks at **us**: "we are full". A polite caller well inside the limit can still be refused when the system is full.
</toggle>

<toggle>
How do you set the limit for requests in progress?

By a rule called Little's law: `in progress = requests per second × seconds each takes`. If a server handles 200 per second and each takes 0.1 seconds, about 20 are in progress. Test where answers begin to slow down, and set the limit a little above that point.
</toggle>

<toggle>
The system is stuck even though traffic is back to normal. Why?

Something feeds itself: retries, a cold cache that sends everything to the database, or a long queue full of expired work. Cut traffic sharply for a short time, empty the queue, let it recover, and then let users back step by step.
</toggle>

<toggle>
How do you protect one customer from another?

Give each a share: separate queues served in turn, separate limits, or separate groups of servers for the biggest ones. See [Multi-Tenant SaaS](/wiki/system-design/multi-tenant-saas).
</toggle>

---

## Interview cheatsheet

- "Without a limit, goodput collapses. With a limit it stays flat"
- Refuse early, cheaply, and by importance
- Short queues, with a deadline on every item
- Backpressure inside, refusal at the edge, waiting room for known rushes
- Retries: one layer, growing random waits, a budget
- "What can we show that costs less?"

Sources: own simulations on this page
