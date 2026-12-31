---
title: "Core Challenges in Web-scale System Design"
slug: "core-challenges-in-web-scale-system-design"
section: "Fundamentals"
group: "Introduction"
order: 2002
icon: "🏸"
cover: "https://images.unsplash.com/photo-1593085512500-5d55148d6f0d"
coverPosition: "33.02%"
---

<callout icon="🧠" color="blue_bg">
**Every large website meets the same four problems.** Learn these four, and most designs explain themselves.

- Too many people at once: make copies
- Too much data for one machine: cut it into slices
- Too slow: answer now, finish later
- And because of all that: not everybody sees the same at the same moment
</callout>

<table-of-contents />

---

## In plain words

One woman runs a small tea stall. She takes orders, makes tea, remembers who has paid. It works perfectly, because **everything is in one head**.

Then the stall becomes famous. Four things go wrong, always the same four:

1. Too many customers at once. She needs helpers
2. Too many ingredients for one shelf. She needs several shelves
3. Orders that take long, such as a large catering job, block the small ones. She needs to say "I'll bring it to you"
4. Now that there are many heads, **they do not all know the same thing**. One helper sells the last cake while another promises it to someone

Every large website meets these four problems. The first three have clear solutions. The fourth is the price you pay for solving the others.

![Three solutions that grow the system, and one problem they create together](sd-challenges-map.svg)

---

## Challenge 1: too many people at once

One server can answer only so many requests per second (short: **RPS**, or **QPS** for queries). Above that, the waiting time grows, and then errors begin.

**The idea: have more of the same, and share the crowd.**

- More copies of the program, with a [Load balancer](/wiki/system-design/load-balancer) in front that spreads the requests
- More copies of the data, so that many can read at the same time. See [Database Replication](/wiki/system-design/database-replication)

**Example.** One server manages 500 requests a second. At noon 4,000 come. You need at least 8 servers, better 11, so that three may fail or be updated.

Copies of the program are easy, as long as no server keeps something in its own memory that the others need. Such servers are called **stateless**. Copies of data are harder, and we come back to that in challenge 4.

---

## Challenge 2: too much data

At some point the data does not fit on one machine any more, or it fits and takes forever to search. Think of all web pages, all messages of a messenger, or all events of a video site.

**The idea: cut the data, and give each machine one slice.** This is called **sharding**.

**Example.** 10 TB of messages, and a machine handles 1 TB well. We cut by user: users whose number ends in 0 go to machine 0, and so on. All messages of one user lie together, so "show my messages" asks one machine only.

The cut must follow the most common question. If you cut by user and then ask "all messages of today", you have to ask every machine. More in [Database Partitioning](/wiki/system-design/database-partitioning).

---

## Challenge 3: it must feel quick

People feel an answer within about 0.1 seconds as immediate. After about 1 second they notice the waiting, and after 10 seconds they do something else.

Reading becomes quick with copies and caches. **Writing** is harder, because one click may cause much work: check, save, tell others, send an email, update the search.

**The idea: do only what must happen now, and the rest later.**

![Flow diagram: User, Service, Queue, Worker](diagram:flow-d12dde8bc377.svg)

The queue keeps the work safe until a worker has time. The user sees "being processed" and goes on. See [Asynchronous Communications Through Messaging](/wiki/system-design/asynchronous-communications-through-messaging).

---

## Challenge 4: not everybody knows the same

This one is **caused by our own solutions**. We copied the data (1), and we do things later (3). So for a moment there is an old and a new truth.

**Example.** You change your profile photo. The main database has the new one. The copy your friend reads from gets it half a second later. For half a second you and your friend see different things.

**The idea: decide where this is acceptable, and design for it.** When copies become equal after a short time, we speak of **eventual consistency**.

| | A short difference is fine | It must be right at once |
| --- | --- | --- |
| Examples | Likes, profile photo, feed, number of views | Money, the last seat, a password change |
| What you do | Read from copies, update later | Read and write in one place, wait for confirmation |
| Price | Sometimes a strange moment for the user | Slower, and it may refuse to work when a machine is away |

Often a small trick is enough: after a user changes something, show **this user** the new version at once. The others can wait half a second.

---

## All four in one picture

| Challenge | Solution | New problem it brings |
| --- | --- | --- |
| Too many people | Copies behind a load balancer | Copies can differ |
| Too much data | Slices on many machines | Questions across slices are slow |
| Too slow | Do it later through a queue | "Later" can fail, and must be repeated safely |
| Different truths | Choose where it matters | The strict parts are slower |

Each solution costs something. That is why you add them **when needed**, one after another, and not on the first day.

---

## Deep dive (interview Q&A)

<toggle>
Which problem usually comes first?

Reading. Most sites are read far more often than written, so the database gets too many reading requests. A cache or read copies help for a long time before you need to cut the data.
</toggle>

<toggle>
Why not simply buy a bigger machine?

Do it first. It is quick, and nothing in the program has to change. But there is a largest machine, the price rises faster than the power, and one machine is still one machine: when it fails, everything fails.
</toggle>

<toggle>
Can a system avoid challenge 4 completely?

Only if there is one copy, or if every write waits for all copies. The second is slower and stops when a copy cannot be reached. This choice is described by the [CAP Theorem & PACELC](/wiki/system-design/cap-theorem-pacelc).
</toggle>

---

## Interview cheatsheet

- Four problems: people, data, speed, different truths
- Copies, slices, later, and choosing where it matters
- "The fourth one is created by the solutions to the first three"
- Say what each solution costs
- Grow step by step, not all at once
