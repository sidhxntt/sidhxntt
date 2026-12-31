---
title: "Resource Estimation"
slug: "resource-estimation"
section: "Fundamentals"
group: "Non-functional requirements"
order: 2011
icon: "🌏"
cover: "https://images.unsplash.com/photo-1599623560574-39d485900c95"
coverPosition: "50%"
---

<callout icon="🧮" color="pink_bg">
**Estimation finds the right size, not the right number.** One machine or a hundred? The answer decides the design.

- 1 million a day is about 12 a second
- Users × actions × size, then the busy hour, then the years
- Finish with one sentence: what is full first?
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [Powers of Two, Units and Logarithms](/wiki/computer-science/powers-of-two-units-and-logarithms)

## In plain words

You are planning a wedding. You do not know exactly how much rice you need. But you can say: 300 guests, 150 grams each, so about 45 kilos. Take 50. That took ten seconds, and it is good enough to know that one small pot will not do.

**Resource estimation is exactly this for computers.** Not a precise result, but the right *size*: one machine or a hundred? A thousand gigabytes or a million? The answer decides the design.

If you are off by a factor of two, nothing happens. If you are off by a factor of a hundred, you build the wrong thing.

---

## What do we want to know?

- **Traffic:** requests per second, on average and at the busiest time
- **Storage:** how much per day, and after some years
- **Bandwidth:** how many megabytes per second go through the line
- **Memory:** how much must be kept ready in a cache
- **Machines:** how many servers follow from that

And always: **which of these will be the narrowest point?**

---

## Tools for calculating in your head

### Round without shame

| Exact | Use |
| --- | --- |
| A day has 86,400 seconds | **100,000** (10⁵) |
| A month has about 2.6 million seconds | 2.5 million |
| A year has about 31.5 million seconds | 30 million |

So the most useful shortcut of all:

<callout icon="🧮" color="gray_bg">
<b>1 million a day is about 12 a second.</b> Say "about 10" and go on.

100 million a day is about 1,200 a second. 1 billion a day is about 12,000 a second.
</callout>

### Sizes

| Name | Bytes | Example |
| --- | --- | --- |
| KB | thousand | A short text, a row in a table |
| MB | million | A photo (1 to 3 MB) |
| GB | thousand million | An hour of video |
| TB | million million | A large disk |
| PB | thousand TB | A big company's collection |

Trick: **million × KB = GB.** Ten million entries of 1 KB are 10 GB. And **million × MB = TB**.

### The busy hour

People sleep. The peak is usually **2 to 5 times** the average, and for events such as ticket sales far more. Design for the peak.

---

## The five steps

![Flow diagram: Users per day, Actions per user, Per second, then the peak, × size: bandwidth, storage, What is full first?](diagram:flow-107883245fc8.svg)

### A worked example: a writing platform

**Given:** 500,000 people a day. Each reads 5 texts and writes 1. A text has 50 KB.

**1. Requests**

- Reading: 500,000 × 5 = 2.5 million a day, about **29 a second**
- Writing: 500,000 a day, about **6 a second**
- At the peak, times 3: about 90 and 20

**2. Storage**

- 500,000 × 50 KB = **25 GB a day**
- Ten years: 25 GB × 3,650 = **91 TB**
- With three copies and room for indexes: about 300 TB

**3. Bandwidth**

- 90 × 50 KB = 4.5 MB a second. Nothing special

**4. Cache**

- Usually a small part is read most. Keep the most-read 20% of one day: 2.5 million × 20% × 50 KB = **25 GB**. Fits into one machine

**5. What is full first?**

Not the processor. 29 requests a second is what a laptop can do. It is the **storage** after some years. So: a normal database for titles and authors, and the texts in object storage. Not a hundred servers.

![The calculation shows where to think, and where not to](sd-estimation-example.svg)

**This is the point of the exercise.** Many candidates calculate for five minutes and then never use the result. End with one sentence: "So the design problem here is storage, not traffic."

---

## Words that go with it

| Word | Meaning |
| --- | --- |
| **RPS** | Requests per second, everything that arrives |
| **QPS** | Queries per second, usually those reaching the database. One request can cause ten queries |
| **Throughput** | Work done per second, also in MB per second |
| **Latency** | Waiting until the first sign of an answer |
| **Response time** | Waiting until the complete answer. For a video these two are very different |
| **DAU, MAU** | People active per day, per month |
| **Read-write ratio** | 100:1 means a hundred reads for one write |

The same throughput can mean completely different work. 10 requests of 100 MB and 1,000 requests of 1 MB are both 1,000 MB a second. The first needs a wide line, the second needs many workers.

### Open connections

A chat keeps a connection open even when nobody writes. 10 million people online × 1 connection = 10 million connections. If one server holds 100,000, that is **100 servers**, although hardly any messages are sent. Here connections are the narrow point, not requests.

---

## What the number tells you

Rough, with many exceptions:

| Requests per second at the database | Usually enough |
| --- | --- |
| Up to 100 | One server, one SQL database |
| 100 to 1,000 | The same with good indexes, a second server for safety, perhaps a cache |
| 1,000 to 10,000 | Cache, read copies, larger database machine |
| 10,000 to 100,000 | Splitting the data, queues, a cache cluster |
| Above | Several regions, and people who do nothing else |

**And what the kind of traffic tells you:**

| Product | Reads to writes | Difficult part | Typical answer |
| --- | --- | --- | --- |
| Shop | Many reads | Stock must be right | Cache for browsing, transaction for buying |
| Social network | Many reads | Quick feeds | Prepared feeds in memory |
| Sensors, logs | Nearly only writes | Taking in the flood | Queue, batches, column storage |
| Tickets | Short, huge peaks | The same seat for two | Waiting room, locking |
| Chat | About equal | Open connections | Many connection servers |

---

## From load to machines

```python
import math


def servers(peak_rps, seconds_each, workers_each=100, busy=0.6, spare=1):
    at_once = peak_rps * seconds_each               # Little's law
    needed = at_once / (workers_each * busy)        # never plan for 100% busy
    return math.ceil(needed) + spare                # one may fail


print("writing platform:", servers(peak_rps=110, seconds_each=0.05), "servers")
print("busy shop:       ", servers(peak_rps=12_000, seconds_each=0.10), "servers")

day = 86_400
print("25 GB a day is", round(25e9 / day / 1e6, 2), "MB a second")
print("5 million photos of 2 MB a day:", 5e6 * 2e6 / 1e12, "TB")
```

```txt
writing platform: 2 servers
busy shop:        21 servers
25 GB a day is 0.29 MB a second
5 million photos of 2 MB a day: 10.0 TB
```

Two servers for the writing platform, and one of them only as a spare. Now you know that you should not talk about sharding.

---

## Common mistakes

- Calculating with 86,400 on paper for three minutes. Nobody wants the last digit
- Forgetting copies, indexes and the peak
- Confusing bits and bytes. Network speed is given in **bits**: 1 gigabit per second is about 125 megabytes
- Mixing up people registered and people active
- Not using the result

---

## Deep dive (interview Q&A)

<toggle>
The interviewer gives no numbers. What now?

Suggest some and ask: "Let me assume 10 million people a day, each posting once a week. Is that about right?" They will correct you if it matters.
</toggle>

<toggle>
When should I skip it?

When the numbers do not change your design. For "design a parking app for a city" one sentence is enough: "A few requests a second, one database will do." For a video service or a rate limiter, calculate properly.
</toggle>

<toggle>
How do I find the size of one entry?

Add up the fields: an id has 8 bytes, a time 8, a short text 100, a link 100. Round up, and double it for indexes and extras. A row is usually between 100 bytes and 1 KB.
</toggle>

---

## Interview cheatsheet

- A day is 100,000 seconds. 1 million a day is about 12 a second
- Million × KB = GB, million × MB = TB
- Peak = 2 to 5 times the average
- Storage: per day × days × copies
- End with: "So the narrow point is ..."
