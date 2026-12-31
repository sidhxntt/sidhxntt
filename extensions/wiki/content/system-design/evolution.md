---
title: "Evolution"
slug: "evolution"
section: "Fundamentals"
group: "Scaling Services"
order: 2019
icon: "🪜"
cover: "https://images.unsplash.com/photo-1531214159280-079b95d26139"
coverPosition: "58.3%"
---

<callout icon="🏠" color="purple_bg">
**Programs live like people: in their own house, a flat, a shared room or a hotel.** From one to the next there is less control and more comfort.

- Physical server, virtual machine, container, serverless
- Constant load: own machines. Irregular load: serverless
- Servers without a memory of their own can be added and removed at any time
</callout>

<table-of-contents />

---

## In plain words

How can you live?

1. **Build your own house.** Everything exactly as you like. But you look after the roof too, and moving takes a year
2. **A flat in a large building.** Own walls and own kitchen, but the ground and the roof are shared
3. **A room in a shared flat.** You bring only your things, and kitchen and bathroom are there for all. You move in within a day
4. **A hotel.** You come when you need a bed, and pay per night. Nobody asks you about the heating. But you cannot knock down a wall either

Programs live in the same four ways: **physical server, virtual machine, container, serverless.** From one to the next you give up some control and get some speed and comfort. None is "the modern one". Even today some build houses, and for good reasons.

---

## The four ways

![What you bring yourself becomes less from left to right](sd-evolution-four.svg)

### 1) Physical server

A real machine, only for you.

- **Good:** full power, no neighbours, predictable cost
- **Bad:** ordering takes days to weeks. If it is only 10% busy, you pay for 100%
- **For:** large databases, constant heavy load, special hardware, strict rules about where data lies

### 2) Virtual machine

One real machine pretends to be ten. A program called a **hypervisor** gives each its share. Every one has its own complete operating system.

- **Good:** strong separation. Rented within a minute, and given back
- **Bad:** each carries a whole operating system along: gigabytes, and it takes from seconds to a minute to start
- **For:** nearly everything in the cloud runs on them, even what is above

### 3) Container

A program with everything it needs, in one package. But it **shares** the core of the operating system (the *kernel*) with the others on the machine.

- **Good:** starts in about a second. Small. "Works on my machine" now also means "works everywhere"
- **Bad:** weaker separation, because all share a kernel. And with a hundred containers you need someone to look after them: usually **Kubernetes**, which starts them, replaces broken ones and spreads them out
- **For:** web services, many small services

### 4) Serverless

You hand over a function, and the provider does the rest. Nobody calls: nothing runs, nothing is paid. Ten thousand call: ten thousand run.

- **Good:** no machines to look after, paid by use
- **Bad:** the first call after a break has to start everything first (*cold start*: from a tenth of a second to several seconds). Limits on time and memory. Expensive under constant load. Each instance opens its own connection to the database, and that can overwhelm it
- **For:** irregular traffic, small helpers, "when a file arrives, make a thumbnail"

---

## Side by side

| | Physical | VM | Container | Serverless |
| --- | --- | --- | --- | --- |
| Ready in | Days | About a minute | About a second | Milliseconds to seconds |
| Separation | Complete | Strong | Medium | Strong, done by the provider |
| You look after | Everything | System and program | Program, and the platform | Only the program |
| Paid | Always | While it runs | While the machine runs | Per call |
| Constant full load | **Cheapest** | Medium | Medium | Most expensive |
| Seldom used | Most expensive | Expensive | Medium | **Cheapest** |

**An example with invented but realistic proportions.** A function needs 0.2 seconds of computing time and costs 0.000003 per call. A small machine costs 30 a month and can do 50 calls a second.

- 100,000 calls a month: serverless 0.30, machine 30
- 100 million calls a month (about 39 a second): serverless 300, machine 30

The turning point is at 10 million calls. So: **serverless for the irregular, your own machines for the constant.**

---

## From one server to many

The four ways only become interesting when you need **more than one**. A small shop grows:

1. **One machine for everything:** website and database. Completely fine at the beginning
2. **A larger machine.** Simple, until there is no larger one. And if it fails, everything is gone
3. **Several machines** with a [Load balancer](/wiki/system-design/load-balancer) in front

And with the third step comes a problem that everyone falls into once.

---

## The shopping basket that disappears

Asha puts dog food into her basket. Server 1 remembers it, in its memory. The next click lands on server 2. Server 2 knows nothing about a basket. **Empty.**

The servers have a **memory of their own** (*stateful*). That does not go together with "any server can answer". Three ways out:

![The memory has to move out of the servers](sd-evolution-basket.svg)

| Way | How | Good | Bad |
| --- | --- | --- | --- |
| **Always the same server** (*sticky sessions*) | The load balancer remembers that Asha belongs to server 1 | Nothing to change | Server 1 fails: basket gone. Uneven load |
| **The browser keeps it** | In a signed cookie or token | Nothing to store | Small (about 4 KB), can be old, hard to call back |
| **A shared memory** | Redis, and the browser only has a number | Any server can answer | One more system, which must not fail |

**The third is the usual way.** The servers then have no memory of their own (*stateless*). You can add ten, take away five, replace each one at any time. Only then does automatic growing work, only then containers, only then serverless.

> Keep state in few places that are made for it: databases, caches, object storage. Everything else should be able to die at any time.

How tokens and sessions work in detail: [API Authentication & Authorization](/wiki/system-design/api-authentication-authorization).

---

## Growing automatically

If the servers have no memory, their number can follow the load: at more than 60% busy, two more. When it is quiet, fewer. Two hints:

- **Starting takes time.** If it takes three minutes, the wave is already over. So begin early, or by timetable ("every day at 7 p.m.")
- **The database does not grow along.** Fifty new servers with twenty connections each are a thousand new connections

---

## Which one shall I take?

![Flow diagram: Irregular or seldom, and short tasks?, Serverless, Several services, or several releases a day?, Containers, preferably run by the provider, Special hardware or constantly full load?, A few VMs, Physical servers](diagram:flow-41347ad95b62.svg)

And mixtures are normal: containers for the website, serverless for thumbnails, a managed database.

---

## Common mistakes

- Kubernetes for one small service
- Files uploaded by users on the disk of a container. After the restart they are gone
- Serverless with a thousand direct connections to the database
- "Stateless" servers that secretly keep a cache on which something depends

---

## Deep dive (interview Q&A)

<toggle>
Are containers less secure than VMs?

The wall is thinner, because all use the same kernel. An error in it affects all. For your own programs that is normally fine. If you run **other people's** code, use VMs, or a mixture: tiny VMs that start as quickly as containers. That is how several serverless providers work.
</toggle>

<toggle>
How do you deal with cold starts?

A small package, few libraries, a language that starts quickly, and connections opened only when needed. Some providers keep a few instances warm for a fee. And do not put serverless where every request must be answered in 50 ms.
</toggle>

<toggle>
Can a database run in containers?

Yes, but it has a memory, and that makes it different from a web server: it needs a fixed disk, a fixed name, and care when moving. Kubernetes can do that (StatefulSets, operators). Many companies still prefer a managed database, because it is the part where mistakes hurt most.
</toggle>

---

## Interview cheatsheet

- House, flat, room, hotel: less control, more comfort
- Constant load: own machines. Irregular: serverless
- Servers without a memory of their own are the condition for growing
- Basket in Redis, files in object storage
- Automatic growing: starting time and database connections
- Choose the simplest that is enough
