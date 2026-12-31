---
title: "Latency"
slug: "latency"
section: "Fundamentals"
group: "Non-functional requirements"
order: 2009
icon: "⭐"
cover: "https://images.unsplash.com/photo-1612635466104-e3aab50680b6"
coverPosition: "50%"
---

<callout icon="⚡" color="pink_bg">
**Latency is how long one person waits.** It is made of the time on the road, the time in line and the time for the work.

- Often most of it is spent on the road, not in your code
- The average hides the bad moments, so look at p95 and p99
- Find out where the time goes before you change anything
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [Latency, Bandwidth and Timeouts](/wiki/computer-science/latency-bandwidth-and-timeouts), [Statistics: Averages, Percentiles and Spread](/wiki/computer-science/statistics-averages-percentiles-and-spread)

## In plain words

You order a coffee. The time from your order until the cup is in your hand is the **latency**. It has two parts: the walk to the counter and back, and the time the machine needs. A faster machine does not help if the cafe is ten minutes away.

**Throughput** is something else: how many cups the cafe makes per hour. A cafe can make a thousand cups an hour, and you may still wait fifteen minutes. That one has its own page: [Throughput](/wiki/system-design/throughput).

---

## The parts of the wait

```txt
what the user feels = time on the road (network) + time at the counter (server)
```

![Where 420 ms go. The server did its work in 60](sd-latency-budget.svg)

**On the road:**

- **Distance.** Light in glass travels about 200 km per millisecond. 12,000 km there and 12,000 km back is 120 ms, and real cables are not straight, so it is more
- **Number of trips.** A new secure connection needs several round trips before the first byte: finding the address (DNS), opening the connection (TCP), agreeing on encryption (TLS)
- **Traffic jams and lost packets.** What is lost must be sent again

**At the counter:**

- Waiting in line until a worker is free
- The work itself
- Asking others: database, cache, other services
- Building the answer

**A surprise:** the line is often longer than the work. A server that is 90% busy makes people wait far longer than one that is 50% busy, although it is not "full".

---

## Numbers worth knowing

Rounded, so that you can calculate in your head:

| What | About |
| --- | --- |
| Read from main memory | 100 nanoseconds |
| Read from an SSD | 0.1 milliseconds |
| Ask another server in the same data centre | 0.5 milliseconds |
| Move the head of a hard disk | 5 to 10 milliseconds |
| Round trip within a continent | 20 to 50 milliseconds |
| Round trip India to US east coast | around 200 milliseconds |

And what people feel: up to **0.1 seconds** is immediate. Up to **1 second** the thought is not interrupted. After **10 seconds** they are gone.

---

## Why the average lies

Ten people wait 1 second, except one, who waits 30. The average is about 4 seconds. **Nobody waited 4 seconds.** Nine are happy, one is furious, and the average hides both.

So we sort all waiting times and look at places in the line. These are *percentiles*:

- **p50** (the median): half of the people were faster. The normal experience
- **p95:** 5 of 100 were slower than this
- **p99:** 1 of 100 was slower. The bad experience

```python
import random

random.seed(5)


def percentile(values, p):
    values = sorted(values)
    return values[min(len(values) - 1, int(len(values) * p / 100))]


def request():
    if random.random() < 0.02:                   # 2 of 100 hit a slow moment
        return random.uniform(800, 2000)
    return random.uniform(20, 60)


times = [request() for _ in range(100_000)]
print(f"average {sum(times) / len(times):.0f} ms")
for p in (50, 95, 99):
    print(f"p{p:<3} {percentile(times, p):.0f} ms")

print("\none page asks several services and waits for all of them:")
for n in (1, 10, 50):
    pages = [max(request() for _ in range(n)) for _ in range(20_000)]
    slow = sum(t > 500 for t in pages) / len(pages)
    print(f"{n:>3} services: {slow:.0%} of the pages are slow")
```

```txt
average 66 ms
p50  40 ms
p95  59 ms
p99  1371 ms

one page asks several services and waits for all of them:
  1 services: 2% of the pages are slow
 10 services: 19% of the pages are slow
 50 services: 64% of the pages are slow
```

Two lessons in one small program:

1. The average (66 ms) looks harmless. **p99 shows the trouble**
2. **Slow moments add up.** Each service is slow only 2 times in 100. A page that waits for 50 of them is slow most of the time

### Tail latency

The slow end of the line is called the *tail*. It deserves attention for two reasons: a person who opens fifty pages a day meets the p99 nearly every second day, and your best customers, with the most data, are often the ones in the tail.

Where slow moments come from: a pause while the program cleans its memory, a cold cache, a lock, a neighbour using the same machine, a lost packet, a busy queue.

---

## How to become faster

**Shorten the road**

1. **CDN:** pictures, scripts and public pages from a place near the user
2. **Choose the region** near most of your users
3. **Fewer trips:** keep connections open, use HTTP/2 or HTTP/3, ask for everything at once
4. **Send less:** compress, smaller pictures

**Shorten the work**

5. **Cache** what is asked often, see [Caching Fundamentals](/wiki/system-design/caching-fundamentals)
6. **Index** the database, and look at the slowest queries, see [Database Optimization Techniques](/wiki/system-design/database-optimization-techniques)
7. **Do it later:** emails and statistics go into a queue
8. **Do it at the same time:** three independent questions in parallel take as long as the slowest one, not all three added

**Shorten the line**

9. **Spread the load** with a [Load balancer](/wiki/system-design/load-balancer), and keep spare room
10. **Tame the tail:** set a time limit for each question. For reading, if no answer comes after the p95 time, ask a second copy and take whichever comes first (a *hedged request*). This costs only about 5% more requests

---

## A worked example

A product page takes 900 ms. Measured, not guessed:

| Step | Before | What we do | After |
| --- | --- | --- | --- |
| Connection from India to the US | 380 ms | Region in Mumbai | 40 ms |
| Product, price, reviews, one after another | 3 × 90 ms | Ask at the same time | 90 ms |
| Recommendations | 150 ms | Load after the page is shown | 0 ms |
| Everything else | 100 ms | | 100 ms |
| **Together** | **900 ms** | | **230 ms** |

Nobody touched the code of a single service. That is typical: first look at **where the time goes**, then change something.

---

## Common mistakes

- Reporting averages
- Averaging percentiles of ten servers. The average of ten p99 values is not the p99 of all
- Measuring only at the server. The user also waits for the network
- Making a 5 ms step twice as fast while 400 ms are lost on the road

---

## Deep dive (interview Q&A)

<toggle>
Is latency the same as response time?

In daily talk, yes. Strictly, latency is the waiting part, and response time is everything the user feels: waiting plus work. If someone gives you a number, ask where it was measured.
</toggle>

<toggle>
Why does it get slow long before the server is full?

Because requests do not arrive evenly. Sometimes three come at once. When there is spare room, the line empties quickly. At 90% there is hardly any, so each small group stays in line for long. For a simple queue the waiting time grows like `busy ÷ (1 − busy)`: at 50% it is 1, at 90% it is 9.
</toggle>

<toggle>
How do you set a goal?

For the most important actions, as a percentile with a limit: "95% of searches under 300 ms, 99% under 1 second, measured at the user's device." Then divide it among the parts, so each team knows its share.
</toggle>

---

## Interview cheatsheet

- User waits = road + line + work
- p50 for normal, p99 for trouble, never only the average
- A page that asks 50 services is only as fast as the slowest
- CDN, region, cache, index, parallel, later
- Measure first, change second, measure again
- "Within 300 ms for 95%" is a goal, "fast" is not
