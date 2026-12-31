---
title: "Design Rate Limiter"
slug: "design-rate-limiter"
section: "Real Use Cases"
group: ""
order: 4003
icon: "🎰"
cover: "#2f6bff"
coverPosition: "40%"
---

<callout icon="🚦" color="blue_bg">
**A doorman who lets in only so many per minute, at fifty doors at the same time.**

- Token bucket: allows short bursts, needs only two numbers
- Counting must happen in one single step, otherwise it is worthless
- If the counting fails, the service must go on
</callout>

<table-of-contents />

---

## In plain words

In front of a club stands a doorman. "Ten people a minute, no more." Not because he dislikes guests, but because otherwise it gets too full inside for everybody.

A **rate limiter** is this doorman for a service. It protects against attackers, against programs that have gone mad, and against one large customer taking everything from all the others.

What makes it difficult: there is not one door but **fifty**. If each doorman counts only his own guests, 500 get in instead of 10. They must count together, and that with a million guests a second, without a queue forming.

---

## What we are building

<columns>
<column>
### It must

1. Allow or refuse each request
2. Count by customer, key or address
3. Allow short bursts
4. Count together over all entrances
5. Change rules without a restart
</column>
<column>
### And it should be

- **Hardly noticeable:** a millisecond or two
- **1 million** requests a second, 100 million customers
- **Not a danger itself:** if the counting fails, the service must continue
- **Fair and clear:** the customer knows when he may come back
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> telling people from robots, billing by use.
</callout>

---

## Where does the doorman stand?

At the **entrance** (gateway), before anything expensive has happened. A request that is refused after three database queries has already done the damage.

Other places have their purpose, too: in the **client**, out of politeness, so that it does not even ask too often. In the **service** itself, before a particularly expensive step. And the idea does not only help with interfaces: login attempts, emails per user, new connections to the database.

---

## Five ways of counting

"100 per minute." What exactly does that mean?

![The weak point of fixed minutes](sd-ratelimiter-window.svg)

| | Idea | Good | Bad |
| --- | --- | --- | --- |
| **Fixed window** | One counter per minute | Very simple, one number | At the change of the minute, double gets through |
| **List** | Note the time of each request | Exact | Much memory |
| **Sliding window** | This minute plus a share of the last | Nearly exact, two numbers | Slightly estimated |
| **Token bucket** | A bucket with 100 coins, and coins trickle in again | Allows short bursts, two numbers | Two settings to explain |
| **Leaky bucket** | A queue with an even outflow | Protects what is behind perfectly | People wait |

And there is a **sixth** that is often forgotten: do not limit how many per minute, but **how many at the same time** (*concurrency limit*). "At most 20 running reports per customer." For slow, expensive things that is the better protection, because 100 a minute is harmless at 10 ms each and deadly at 30 seconds each.

The first against the others, in an attack exactly at the change of the minute:

```python
def fixed(times, limit=100, window=60):
    counts, ok = {}, []
    for t in times:
        w = t // window
        if counts.get(w, 0) < limit:
            counts[w] = counts.get(w, 0) + 1
            ok.append(t)
    return ok


def sliding(times, limit=100, window=60):
    counts, ok = {}, []
    for t in times:
        w, part = int(t // window), t % window / window
        if counts.get(w - 1, 0) * (1 - part) + counts.get(w, 0) < limit:
            counts[w] = counts.get(w, 0) + 1
            ok.append(t)
    return ok


def bucket(times, limit=100, window=60, size=20):
    coins, last, ok = size, times[0], []
    for t in times:
        coins, last = min(size, coins + (t - last) * limit / window), t
        if coins >= 1:
            coins -= 1
            ok.append(t)
    return ok


def worst_minute(ok):
    return max(sum(t <= u < t + 60 for u in ok) for t in ok)


attack = [59 + i / 100 for i in range(200)] + [60 + 59 + i / 100 for i in range(100)]     # 200 within 2 seconds, later more
for name, f in (("fixed window", fixed), ("sliding window", sliding), ("token bucket", bucket)):
    ok = f(attack)
    print(f"{name:<15} let through {len(ok):>3}, most within any 60 seconds: {worst_minute(ok)}")
```

```txt
fixed window    let through 200, most within any 60 seconds: 200
sliding window  let through 200, most within any 60 seconds: 103
token bucket    let through  44, most within any 60 seconds: 24
```

The fixed window lets through **twice** the limit. The bucket is the strictest here, because it only allows a burst of 20.

**My choice: token bucket.** It fits how people really behave: a page loads 15 things at once, and then it is quiet.

---

## Counting together

Every entrance asks a common **Redis**. The trap: *read, calculate, write* in three steps. In between, another entrance reads the same number, and both let somebody in on the same coin.

So all of it must happen in **one** step. Redis runs small scripts without interruption:

```lua
-- KEYS[1] = who    ARGV = coins per second, bucket size
local t = redis.call('TIME')
local now = t[1] + t[2] / 1000000                    -- the clock of Redis, not of the 50 entrances
local s = redis.call('HMGET', KEYS[1], 'coins', 'at')
local size = tonumber(ARGV[2])
local coins = math.min(size, (tonumber(s[1]) or size) + (now - (tonumber(s[2]) or now)) * ARGV[1])
local ok = coins >= 1
if ok then coins = coins - 1 end
redis.call('HSET', KEYS[1], 'coins', coins, 'at', now)
redis.call('EXPIRE', KEYS[1], math.ceil(size / ARGV[1]) + 1)
return { ok and 1 or 0, math.floor(coins), ok and '0' or tostring((1 - coins) / ARGV[1]) }
```

I ran this script with 40 threads at the same time, 1,000 requests, and a bucket of 100 that refills by one coin a second:

```txt
let in:   100
refused:  900      last answer: [0, 0, '0.88'] = no, no coins, try again in 0.88 seconds
```

And for comparison the careless way, *read, compare, write* as three separate calls, with the same 40 threads and 100 coins:

```txt
let in: 1,000      not a single one was refused
```

---

## A million a second

One Redis does perhaps 100,000 such steps a second. So:

- **Divide by customer.** 20 machines, each responsible for its customers. No customer needs a comparison across machines
- **One customer who alone sends 200,000 a second:** the entrances fetch coins in **packets**, "give me 50", and use them up themselves. Fifty times fewer questions. A little less exact, and that does not matter at this size
- **Those already refused:** remember it at the entrance ("blocked for 3 more seconds") and do not ask Redis at all. During an attack that is the greater part

---

## Telling the customer

```txt
HTTP/1.1 429 Too Many Requests
Retry-After: 3
RateLimit-Remaining: 0
```

Good clients then wait three seconds, plus a little chance, so that not all come back at the same moment. Without this answer they repeat at once, and everything gets worse.

---

## Who is that?

- **Customer key:** the fairest
- **Network address (IP):** for people who are not logged in. Beware: a whole company or a mobile network can have the same one. So limit generously
- **Several at the same time:** per key, per company, and for everyone together. A single "no" is enough to refuse

Expensive things cost more coins: a search 1, an export 50.

---

## Changing the rules

"The login is being attacked, limit it to 5 a minute, **now**." The rules lie in a small database, and the entrances keep a copy in memory that is renewed every few seconds or by message. First only **watch** new rules ("would have refused 3%"), and only then switch them on. Many a company has locked out its best customer with a new rule.

---

## When Redis fails

- Set a **short time limit**: after 5 to 10 ms continue without an answer
- **Let through in doubt** (*fail open*) for most things. A limiter that brings down the service it should protect is absurd
- **Refuse in doubt** where it is dangerous: login attempts, sending text messages that cost money
- As an emergency measure, each entrance counts for itself with a rough limit

---

## Deep dive (interview Q&A)

<toggle>
Several regions of the world. One common limit?

Asking around the world would cost 200 ms per request. So divide: each region gets a share, and every few seconds it is adjusted to where the customer really is. For a short time a little too much can get through. That is acceptable. For really hard limits ("1,000 text messages, paid in advance") one region must be responsible.
</toggle>

<toggle>
What is the difference to load shedding?

A rate limiter looks at the **customer**: you have used up your share, even if we have nothing to do. Load shedding looks at **us**: we are full, so unimportant things have to go, no matter whose. You need both. See [Overload Control: Load Shedding, Backpressure & Waiting Rooms](/wiki/system-design/overload-control-load-shedding-backpressure-waiting-rooms).
</toggle>

<toggle>
100 million customers. How much memory does Redis need?

Only those active in the last minute or so have an entry, because the others expire. Say 5 million, with about 100 bytes each: 500 MB. No problem.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Token bucket, 429, common Redis |
| Senior | One step instead of three, failure of Redis, dividing, several scopes |
| Staff | Packets for large customers, several regions, introducing rules without harm |

---

## Interview cheatsheet

- At the entrance, before it costs anything
- Token bucket: two numbers per customer, allows bursts
- Script in Redis, one step, clock of Redis
- 429 with Retry-After
- Redis away: usually let through
- Not only per minute, also "how many at the same time"

The script: own run on Redis with 40 threads
