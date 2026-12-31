---
title: "Micro-services and Monolithic Architecture"
slug: "micro-services-and-monolithic-architecture"
section: "Fundamentals"
group: "Non-functional requirements"
order: 2012
icon: "🎮"
cover: "https://images.unsplash.com/photo-1550432163-9cb326104944"
coverPosition: "15.89%"
---

<callout icon="🧱" color="pink_bg">
**A monolith is one program that contains everything. Microservices are many small programs that talk over the network.** Neither is more modern, they solve different problems.

- The complexity does not go away, it moves between the parts
- Start with a tidy monolith, take parts out when teams block each other
- If two services share one table, they are one service
</callout>

<table-of-contents />

---

## In plain words

A family restaurant has one kitchen. Everyone does everything, they talk across the table, and dinner is ready quickly. That is a **monolith**: one program that contains everything.

A food hall has twelve stalls. Each has its own kitchen, its own cook and its own till. If the pasta stall closes, the others stay open. If burgers sell well, you open a second burger stall. That is **microservices**: many small programs, each with one task.

But who wants burger, salad and coffee together must now go to three counters. And somebody has to organise power, cleaning and signs for twelve stalls. **You did not remove the work, you moved it:** from inside the kitchen to between the kitchens.

So neither is "more modern". They solve different problems, and the second one is worth it only when you **have** the problem.

---

## The two shapes

![The same shop, once as one program and once as five](sd-micro-two-shapes.svg)

---

## The monolith

Screens, rules and database access are in one code base and are delivered together.

**What is good:**

- Quick to build, test and understand
- One part calls another inside the program. That takes nanoseconds and never gets lost on the way
- An error can be followed from start to end in one place
- One database, so a transaction can cover everything
- Little to operate

**What hurts later:**

- One bad delivery can stop everything
- Only the search is busy, but you must copy the **whole** program
- Fifty developers in one code base step on each other's feet
- A tiny change means building and delivering all of it

**Note the word "later".** With five people, none of these hurts.

---

## Microservices

Each service has one business task (orders, payments, search), usually its **own database**, and speaks with the others over the network.

**What is good:**

- Each part grows alone
- If recommendations fail, people can still buy, provided you built it that way
- Teams deliver when they want, without asking others
- Each can use the tool that fits

**What it costs:**

| Before: inside one program | Now: between programs |
| --- | --- |
| A function call, always works | A network call: slow, or lost, or done twice |
| One transaction | Several databases that must be brought into line, see [Saga Pattern](/wiki/system-design/saga-pattern) |
| One log | A request passes eight services, and you need [Observability](/wiki/system-design/observability) to follow it |
| Start one program for testing | Start twelve |
| One delivery | Twelve deliveries, and versions that must fit together |

---

## Which one?

![Flow diagram: More than about 30 developers?, Monolith with clean modules, Do teams wait for each other to deliver?, Are the borders between the parts clear?, First tidy up inside the monolith, Take out one part at a time](diagram:flow-44cf1e3bdeb5.svg)

A good default for most teams: **start with a monolith, and keep it tidy inside.** Three reasons:

1. In the beginning you do not know yet where the borders are. Moving a border inside one program is an afternoon. Moving it between services is a project
2. The extra work of running many services has to be paid from the first day, the gain comes much later
3. Splitting later is possible. Many well-known companies did it that way

Martin Fowler, who has written much about this, gives the same advice under the name *MonolithFirst*.

### The middle way

A **modular monolith** is delivered as one program, but inside there are firm walls: the order module may not touch the tables of the payment module, only call its functions. You keep the simplicity, and if one part must really leave, it already has a clean border.

---

## How to split well

- **By business task, not by technical layer.** "Orders" is good. "All database access" is bad, because then every change touches every service
- **What changes together stays together**
- **Own data.** If two services write to the same table, they are one service in two parts. See [Database Per Microservice](/wiki/system-design/database-per-microservice)
- **Few conversations.** If two services call each other ten times per request, the border is in the wrong place

**Taking a part out, step by step** (known as the *strangler fig* pattern): put a router in front, send only `/search` to the new service, keep the old code as a way back, compare the results, and delete the old part at the end. Then the next one.

---

## Other shapes you will hear about

**Architecture** is the set of decisions for *your* system. A **pattern** is a proven shape that you adapt.

| Shape | In one sentence |
| --- | --- |
| Layered | Screen, rules, data: each layer talks only to the next |
| Client-server | One asks, one answers |
| Primary-replica | One accepts changes, copies help with reading |
| Pipe and filter | Data runs through a chain of small steps, as in a data pipeline |
| Event-driven | Parts react to messages about what happened |
| Broker | Somebody in the middle passes messages on |
| Peer to peer | All are equal, no centre |
| MVC | Data, display and control separated, common in user interfaces |
| Blackboard | Several specialists add to one shared board until the solution is there, used in speech recognition |

And ways of **running** the backend:

- **Containers:** the program with all it needs in one package, equal everywhere
- **Serverless functions:** you deliver only a function. It runs when something happens, and you pay per use. The first call after a pause is slow (a *cold start*)
- **Service mesh:** a small helper beside each service (or on each machine) takes care of retries, encryption and measuring, so that not every team has to build it

---

## In an interview

Large problems are usually drawn as services, and that is fine. What counts is whether you can explain the borders:

1. Which services, and **why these**
2. Who owns which data
3. How they talk: directly or through messages, see [Synchronous Communication](/wiki/system-design/synchronous-communication)
4. What happens when one is missing: time limits, repeated tries, a substitute answer

And saying "for this size I would start with one program and a clean structure" is a **strong** answer, not a weak one.

---

## Common mistakes

- Microservices because the big companies have them. They also have thousands of developers
- Splitting so finely that every request visits ten services
- A shared database behind "separate" services
- No central logs, and then searching for an error in twelve places

---

## Deep dive (interview Q&A)

<toggle>
What is a distributed monolith?

The worst of both: many services that can only be delivered together, because each change touches several. You notice it when releases have to be coordinated in a calendar. Repair the borders, or join the services again.
</toggle>

<toggle>
Can a monolith be scaled?

Yes. Run ten copies behind a [Load balancer](/wiki/system-design/load-balancer). It is less exact, because you copy everything, but memory is cheap. Large, well-known sites have worked this way for years.
</toggle>

<toggle>
How large should a service be?

Large enough that one team can own it and a normal change stays inside. A common rule: one team, a few services. Not one developer, five services.
</toggle>

---

## Interview cheatsheet

- Monolith: simple, one delivery. Microservices: independent, much to run
- "The complexity does not go away, it moves into the network"
- Start with a tidy monolith, take out parts when teams block each other
- Split by business task, each service owns its data
- If they must be delivered together, they are not separate

Source: [Martin Fowler: MonolithFirst](https://martinfowler.com/bliki/MonolithFirst.html)
