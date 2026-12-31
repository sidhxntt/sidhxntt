---
title: "Non-functional Requirements"
slug: "non-functional-requirements"
section: "Fundamentals"
group: "Non-functional requirements"
order: 2007
icon: "🧠"
cover: "/wiki/covers/ai-generated-1774550981185.jpg"
coverPosition: "50%"
---

<callout icon="🧩" color="pink_bg">
**Functional requirements say what a system does. Non-functional requirements say how well,** and they decide what it looks like inside.

- The big four: availability, scalability, latency, consistency
- They pull against each other, so choose two or three
- A requirement without a number cannot be checked
</callout>

<table-of-contents />

---

## In plain words

Two people order "a car". One is a family with three children and a dog. The other drives an ambulance. Both say: *it should drive from A to B.* That is the **functional** requirement, and it is the same.

But the family needs space and low cost. The ambulance must start **every time**, be fast, and be ready day and night. These are the **non-functional** requirements, and they decide what is actually built.

With software it is the same. "Users can send messages" fits a class project and WhatsApp. The difference is *how many, how fast, how safe, how often may it fail*.

---

## Why they shape everything

A chat for 100 people: one server, one database, done on a weekend. The same chat for 100 million people needs caches, queues, live connections on hundreds of servers, and data split over many machines. **No feature was added.** Only the numbers changed.

So the numbers must be asked early, and they must be **numbers**. "It should be fast" cannot be checked. "95 of 100 searches answer within 300 ms" can.

---

## The big four

![Each corner pulls. Moving towards one usually costs another](sd-nfr-big-four.svg)

| | The question | A useful number | Read more |
| --- | --- | --- | --- |
| **Availability** | How often does it work? | 99.9% of requests succeed per month | [High Availability](/wiki/system-design/high-availability) |
| **Scalability** | What if ten times more come? | 5,000 requests a second at peak, 50,000 next year | [How to Scale a System](/wiki/system-design/how-to-scale-a-system) |
| **Latency** | How long does one person wait? | 95% under 300 ms | [Latency](/wiki/system-design/latency) |
| **Consistency** | Does everybody see the same? | A sold seat is gone for all at once, likes may be 5 seconds old | [Consistency Models](/wiki/system-design/consistency-models) |

### Availability: it works when you need it

99.9% sounds perfect. It allows **8.8 hours** of failure a year. 99.99% allows about **53 minutes**.

How to get there:

- **No part exists only once.** Two servers, two databases, two network lines
- **Notice quickly.** A load balancer asks every server every few seconds "are you well?" and stops sending work to the sick
- **Spread out.** Several buildings (*availability zones*), and for the highest demands several regions

### Scalability: it grows with you

- **Servers without memory:** any server can answer anyone, so adding one is easy
- **Caches:** when 90% of the questions are answered from memory, the database has one tenth of the work
- **Queues:** when you upload a video, the upload ends at once, and the conversion happens later. A rush makes the line longer, not the site slower

### Latency: nobody likes to wait

- **Be near.** Light in a glass fibre needs time. India to the US east coast and back takes around 200 ms, before any work is done. A CDN keeps pictures and files near the user
- **Do less.** The right index can turn a one-second query into a few milliseconds
- **Do it at the edge.** Small programs can run at the CDN, so some requests never travel far

### Consistency: everyone sees the same truth

- **Strict:** after a change, everybody sees the new value. Needed for money, seats and passwords. It costs waiting, and sometimes the system must say "not now"
- **Relaxed:** copies become equal after a moment. Fine for likes, feeds and view counts

You do not choose once for the whole system. The shopping basket may be relaxed while the payment is strict.

---

## Three more that people forget

- **Durability:** once saved, never lost. This is **not** availability. A bank vault that is closed on Sunday is not available, but your gold is still there
- **Security and privacy:** who may see it, how long it is kept, what the law demands
- **Cost and simplicity:** can three people run it, and can the company pay for it?

---

## They pull against each other

| If you want more... | ...you often pay with |
| --- | --- |
| Consistency | Latency, because copies must agree first |
| Availability | Cost, because everything exists twice |
| Low latency | Consistency, because you answer from a copy |
| Throughput through batches | Latency, because the first item waits for the others |

**A worked choice.** A shop asks for "always available, always correct, always fast, and cheap". Ask back: *What hurts more, a customer who sees "sold out" too late, or a site that is down?* For most shops, a few apologies are cheaper than an hour offline. So: browsing is highly available and may be a little old. The payment step is strict, and may say "please try again".

---

## Which part helps with what?

| Building block | Availability | Scalability | Latency | Consistency |
| --- | --- | --- | --- | --- |
| [Load balancer](/wiki/system-design/load-balancer) | Goes around broken servers | Shares the work | Avoids full servers | |
| [Caching Fundamentals](/wiki/system-design/caching-fundamentals) | Takes load off the database | Fewer database reads | Memory instead of disk | **Can be old** |
| [Database Partitioning](/wiki/system-design/database-partitioning) | A failure hits only one part | Splits data and writes | Smaller parts to search | Harder across parts |
| [Database Replication](/wiki/system-design/database-replication) | A copy takes over | More readers | A copy near the user | Copies may lag |
| [Message Queues (AMQP vs Log-based)](/wiki/system-design/message-queues-amqp-vs-log-based) | Work waits safely | Smooths peaks | Answers early | Result comes later |
| [Batch Processing](/wiki/system-design/batch-processing) | | Large amounts at low cost | **Single items wait** | Data as old as the last run |

Bold means: here it makes things worse. An honest answer names these too.

---

## How to use this in an interview

1. Name the two or three that matter most **for this product**
2. Put a number on each
3. Later, when you add a box, say which one it serves

> "For a payment system: never charge twice, never lose a payment, 99.99% for the pay button. Speed comes after that. One second is fine."

---

## Common mistakes

- Listing all of them with equal weight. Then you have chosen nothing
- Words without numbers
- Promising 99.999% for a tool that is used in office hours
- Forgetting that each number has to be **measured** later, see [Observability](/wiki/system-design/observability)

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between SLI, SLO and SLA?

**SLI** is what you measure (share of successful requests). **SLO** is your own goal (99.9% per month). **SLA** is the promise in the contract, with money back if you break it. Set your own goal stricter than the promise.
</toggle>

<toggle>
What is an error budget?

A goal of 99.9% means 0.1% may fail. In a month of 30 days that is 43 minutes. As long as budget is left, you may ship new things and take risks. When it is used up, you work on stability. It ends the quarrel between "faster" and "safer".
</toggle>

<toggle>
How do you find the right number if nobody tells you?

Think of the user and the damage. What does a minute of failure cost? What do competitors offer? How do people do it today? Then propose a number and ask whether it sounds right.
</toggle>

---

## Interview cheatsheet

- Functional: what. Non-functional: how well
- Pick two or three, with numbers
- 99.9% = 8.8 hours a year, 99.99% = 53 minutes
- Durable is not the same as available
- Different parts of one system may choose differently
- "This box is here because of the latency goal"
