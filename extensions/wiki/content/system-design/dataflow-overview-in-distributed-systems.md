---
title: "Dataflow Overview in Distributed Systems"
slug: "dataflow-overview-in-distributed-systems"
section: "Fundamentals"
group: "Dataflow"
order: 2031
icon: "🚥"
cover: "https://images.unsplash.com/photo-1612036782180-6f0b6cd846fe"
coverPosition: "50%"
---

<callout icon="🔀" color="gray_bg">
**Services on different machines share no memory, so data has to travel.** There are only three ways.

- A shared notebook: the database
- A phone call: a direct request that waits for the answer
- A letter: a message that is read when there is time
</callout>

<table-of-contents />

---

## In plain words

Two people in the same room can point at a sheet of paper: "this number here". If one is in Delhi and the other in Berlin, pointing does not work. They must **write it down, send it, and read it**.

Parts of one program are in the same room: they share memory. Services on different machines are not. So data has to travel, and there are three ways:

1. A **shared notebook** that both can open: the database
2. A **phone call:** a direct request
3. A **letter:** a message through a queue

![Notebook, phone call, letter](sd-dataflow-three.svg)

We use one example all the way: the *order service* needs to know the address of a customer, which belongs to the *user service*.

---

## Writing it down: encoding

In memory, data is a web of objects and pointers. That web makes no sense on another machine. So it must become a row of bytes (*encoding*, or serialisation) and be unpacked on the other side.

| Format | Looks like | Good | Bad |
| --- | --- | --- | --- |
| JSON | `{"id": 7}` | Everybody can read it | Large, few types |
| Protobuf | Bytes with field numbers | Small, typed | Needs the form on both sides |
| Avro | Bytes, form stored separately | Small, good for data files and Kafka | Needs the form |

**The rule that saves you:** old and new versions run side by side during every update. So a new reader must understand old data, and an old reader must be able to ignore new fields. Only add fields, never change the meaning of one.

---

## Way 1: the shared database

The user service writes the address into a table. The order service reads the same table.

**Good:** there is one truth, transactions protect it, and nothing new has to be built.

**Bad:** both now depend on the **shape** of the table. If the user team renames a column, orders break. And everything goes through one database.

**Use it** inside one service or one team, or when several steps must be strictly right together. Between teams, better not: [Database Per Microservice](/wiki/system-design/database-per-microservice) explains why.

---

## Way 2: the direct call

The order service asks the user service: `GET /users/7`. It waits for the answer.

**Good:** always the current value. The user team can change its tables as it likes, as long as the answer stays the same.

**Bad:** if the user service is slow or down, so is the order. With every further service in the chain it gets worse. You need time limits and more, see [Timeout, Retries, Circuit Breaker, Fallbacks & Service Discovery](/wiki/system-design/timeout-retries-circuit-breaker-fallbacks-service-discovery).

**Use it** when you cannot go on without the answer. More in [Synchronous Communication](/wiki/system-design/synchronous-communication).

---

## Way 3: the message

The user service announces: `AddressChanged`. The order service listens and keeps **its own copy** of the addresses it needs. When an order comes, it looks into its own copy.

**Good:** the order works even if the user service is down. New listeners cost nothing.

**Bad:** the copy may be a few seconds old. More parts, and harder to follow.

**Use it** when one event interests many, or when the work can be done later. More in [Asynchronous Communications Through Messaging](/wiki/system-design/asynchronous-communications-through-messaging).

---

## Side by side

| | Database | Direct call | Message |
| --- | --- | --- | --- |
| Receivers | Many | One | Many |
| Does the sender wait? | No | **Yes** | No |
| Answer | None | At once | None |
| How fresh? | Current | Current | A moment old |
| What ties them together? | The table | Both must be running | The form of the message |
| Main danger | Bottleneck, nobody dares to change the table | Failures spread | Doubles, delay |

---

## Choosing

![Flow diagram: Do I need the answer to go on?, Is it my own data?, Own database, Direct call, Message](diagram:flow-4194c7ac1360.svg)

**One order uses all three:**

- The payment is asked for directly, because without it nothing goes on
- The order is stored in the own database
- "Order placed" goes out as a message, to stock, mail and statistics

---

## Who speaks first?

For each way there is a second question: does the receiver ask (pull), or does the sender speak (push)? A table that is looked at every minute is pull, a queue that hands out work is push. This is explained in [Push vs Pull](/wiki/system-design/push-vs-pull).

---

## Common mistakes

- A "shared database for all services" because it is quick at the beginning
- Messages for something the user is waiting for
- Fetching the same address with a direct call in every request. Keep a copy, or a cache
- No plan for old and new versions of a message at the same time

---

## Deep dive (interview Q&A)

<toggle>
My service needs data of another one in every request. What do you do?

Three steps. First ask whether the border between the services is right. If yes, cache the answer for a short time. If it is still too slow or the dependence hurts, keep your own copy through messages, and only of the fields you need.
</toggle>

<toggle>
How does data get into the search and into the data warehouse?

Best from the database log, without touching the application, see [Change Data Capture](/wiki/system-design/change-data-capture).
</toggle>

<toggle>
What about files?

Large amounts are often exchanged as files in object storage: one writes, one reads, and a message says "the file is ready". Old-fashioned, and very robust.
</toggle>

---

## Interview cheatsheet

- Three ways: shared database, direct call, message
- "Do I need the answer to go on?"
- Only add fields, because old and new versions run together
- Database inside a service, calls and messages between services
- Copies through messages make services independent, and a little out of date
