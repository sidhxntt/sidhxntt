---
title: "Failure Handling Patterns"
slug: "failure-handling-patterns"
section: "Domain Knowledge"
group: "Distributed Systems"
order: 3008
icon: "🏤"
cover: "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04"
coverPosition: "50%"
---

<callout icon="🚢" color="blue_bg">
**Something will always break. Good systems decide beforehand how far it can spread.**

- Slow is worse than dead
- Five walls: time limit, limited repeating, circuit breaker, no doubles, bulkhead
- For every neighbour, know what you show without it
</callout>

<table-of-contents />

---

## In plain words

One light bulb in the cellar has a short circuit. In an old house, **everything** goes dark. In a new one, only the cellar, because there is a **fuse for each room.**

And ships: the hull is divided by walls. If one chamber is full of water, the others are dry, and the ship still swims.

Something will always break. **Failure handling** does not mean preventing it, but deciding beforehand **how far it spreads**. This page is about the walls and fuses, and how they work together. How the single tools work inside (time limits, repeating, circuit breakers) is explained, with code, in [Timeout, Retries, Circuit Breaker, Fallbacks & Service Discovery](/wiki/system-design/timeout-retries-circuit-breaker-fallbacks-service-discovery).

---

## How a small thing brings down everything

The suggestions service has become slow. Not broken: **slow**. It takes 30 seconds instead of 30 ms.

1. The shop asks it for each product page and waits
2. The shop has 200 workers. Soon all 200 are waiting for suggestions
3. Now nobody is left to handle **payments**, although payment has nothing to do with it
4. Users press reload, so twice as many requests
5. The load balancer notices that the shop no longer answers and takes it out. The other shop servers get its share as well, and fall too

![One slow helper, and in the end nobody can buy any more](sd-failure-cascade.svg)

This is a **cascading failure**. Note the beginning: **slow is worse than dead.** Something dead refuses at once. Something slow holds you tight.

---

## The five walls

| Wall | Protects from | In one sentence |
| --- | --- | --- |
| **Time limit** | Waiting for ever | "After 300 ms I continue without you" |
| **Limited repeating** | Short hiccups | "Once or twice more, with pauses, not all at the same time" |
| **Circuit breaker** | Asking the dead again and again | "You have failed 10 times, I will ask again in 30 seconds" |
| **Harmless repetition** | Doing something twice | "Order 102? Already done, here is the result" |
| **Bulkhead** | One eating up everything | "Suggestions may use at most 20 of my 200 workers" |

---

## The bulkhead, calculated

It is the least known of the five and often the most effective. A shop with 20 workers. 5 payments and 40 suggestions per second, and suggestions suddenly take 10 seconds each:

```python
def simulate(limit, workers=20, seconds=60):
    """limit = how many workers may wait for suggestions at the same time"""
    busy, paid, refused, without = [], 0, 0, 0           # busy = [(free again at, kind)]
    for tick in range(seconds * 10):
        now = tick / 10
        busy = [b for b in busy if b[0] > now]
        wanted = ["suggestions"] * 4 + (["payment"] if tick % 2 == 0 else [])
        for kind in wanted:
            waiting = sum(k == "suggestions" for _, k in busy)
            if kind == "suggestions" and waiting >= limit:
                without += 1                             # show the page without suggestions, at once
            elif len(busy) >= workers:
                refused += kind == "payment"
                without += kind == "suggestions"
            else:
                busy.append((now + (10 if kind == "suggestions" else 0.1), kind))
                paid += kind == "payment"
    return paid, refused, without


for name, limit in (("no wall", 20), ("at most 5 for suggestions", 5)):
    paid, refused, without = simulate(limit)
    print(f"{name:<27} payments: {paid} ok, {refused} refused | pages without suggestions: {without}")
```

```txt
no wall                     payments: 2 ok, 298 refused | pages without suggestions: 2280
at most 5 for suggestions   payments: 300 ok, 0 refused | pages without suggestions: 2370
```

Without a wall, hardly anybody can pay, because of the **suggestions**. With one line of limit, not a single payment is lost.

In practice: a separate connection pool, a separate queue, or a counter (*semaphore*) for each neighbour. The same idea on a larger scale: important and unimportant customers on separate servers, or every region for itself.

---

## What do I show instead?

For each neighbour, decide **beforehand** what happens without it:

| Neighbour | Without it |
| --- | --- |
| Suggestions | Show popular products, or nothing |
| Reviews | The state from an hour ago, from the cache |
| Search | A list of categories |
| Stock | "Will be checked at the till" |
| Payment | An honest message, and keep the basket |

Two kinds of attitude: **continue in doubt** (*fail open*), for example when the spam filter is down. Or **stop in doubt** (*fail closed*), for example when the rights check is down. The second is right for everything to do with security and money.

---

## The time limits must fit together

If the browser waits 3 seconds, but the service behind waits 10 for its database, it works for 7 seconds for somebody who has long gone.

**From outside to inside, shorter and shorter:** browser 3 s, shop 2 s, stock 800 ms, database 500 ms. Even better: pass on how much time is **left**, and whoever gets a request with 0 ms left does not even begin.

And **repeat in one place only.** Three levels that each try three times are 27 attempts at the bottom, exactly when it is already struggling.

---

## Who is still alive?

- **Heartbeat:** every machine reports every second. Three times nothing: considered dead
- **Ask from outside:** the load balancer calls `/health`

What should `/health` check? Only **"am I all right?"**, not "is the database all right?". Otherwise, when the database hiccups, **all** servers report ill at the same time, all are taken out, and a hiccup has become a total failure.

And how long do you wait? Short: many false alarms, and moving around costs a lot. Long: failures last. 10 to 30 seconds is common. Clever systems learn the normal rhythm and report a **suspicion level** instead of yes or no (*phi accrual*, in Cassandra).

---

## After the failure

Coming back is a dangerous moment:

- Everybody comes back **at the same time**. So come back gradually, and spread repeats by chance
- The cache is **empty**, and everything lands on the database. Warm it up first
- The queue is full of **old** work. What is older than a minute and nobody needs any more: throw it away

What helps against overload in general: [Overload Control: Load Shedding, Backpressure & Waiting Rooms](/wiki/system-design/overload-control-load-shedding-backpressure-waiting-rooms).

---

## Practise it

A time limit that has never been tested probably does not work. So make things fail **on purpose**: first in the test environment, then in a quiet hour in the real one, with a stop button. "What happens if suggestions take 10 seconds?" Netflix became known for it with a program that switches off random servers during working hours (*chaos engineering*).

---

## Common mistakes

- A call without a time limit. The default in many libraries is "wait for ever"
- Repeating what can never work: "not found" and "not allowed" stay that way
- A replacement answer that is itself slow, or needs the same broken database
- One common pool for everything
- Replacing quietly without an alarm. After three weeks somebody notices that nobody sees suggestions any more

---

## Deep dive (interview Q&A)

<toggle>
How large should the pool for a neighbour be?

Calls per second times normal duration, plus some reserve. 40 a second times 0.03 seconds are 1.2, so on average one is busy. With 5 to 10 you have plenty. If the pool is suddenly full, something is wrong, and then you **want** it to be full.
</toggle>

<toggle>
In which order are the five built around a call?

From outside to inside: bulkhead, circuit breaker, repeating, time limit for each attempt, and around everything a total limit. And all calls that change something carry a number against doubles.
</toggle>

<toggle>
What do you say about a service in an interview?

One sentence for each neighbour: "Payment: 2 seconds, one repeat with the same order number, circuit opens after 5 errors, own pool of 20. If it is away, the order stays 'waiting for payment', and we try again later."
</toggle>

---

## Interview cheatsheet

- Slow is worse than dead
- Five walls: limit, repeat, breaker, no doubles, bulkhead
- For each neighbour: what do we show without it?
- Limits shorter towards the inside, repeat in one place only
- `/health` only checks itself
- Coming back: gradually
