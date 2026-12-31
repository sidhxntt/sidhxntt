---
title: "Database Per Microservice"
slug: "database-per-microservice"
section: "Fundamentals"
group: "Patterns & Templates"
order: 2053
icon: "👾"
cover: "https://images.unsplash.com/photo-1633450838197-11f85584f022"
coverPosition: "50%"
---

<callout icon="🧊" color="blue_bg">
**Everyone gets their own fridge, and whoever wants something from another one has to ask.**

- Each service can change and grow without disturbing the others
- You lose joins, foreign keys and the common transaction
- For one small team, one database is usually better
</callout>

<table-of-contents />

---

## In plain words

Four people share a flat with **one fridge**. Asha moves the milk, and Ravi cannot find it. Meera fills it completely before her party, and nobody else gets anything in. If it breaks, everybody's food spoils. And nobody may exchange it without asking the other three.

So everyone buys **their own fridge**. From now on, peace. But if you would like some of Ravi's cheese, you must **ask Ravi**, you cannot just reach in. And a meal that needs something from all four takes some organising.

**Database per service** means: every service has its own data, and all others must ask politely.

---

## Why the shared fridge hurts

The program was divided into ten services, but all ten work on the same database. Then:

- The product team renames a column, and at the same moment orders and invoices break
- One heavy report makes **everything** slow
- Nobody dares to change a table, because nobody knows who reads it

The services look separate, but they are tied together underneath. That is the worst of both worlds: the effort of many services **and** the immobility of one. It is sometimes called a *distributed monolith*.

---

## The rule

> **No service touches the database of another. Only its door (the API) or its messages.**

![One shared fridge, or one each with a door to knock at](sd-dbperservice-fridge.svg)

So the product team may rebuild its tables as it likes. As long as the answers at the door stay the same, nobody notices.

**"Own database" does not mean "own server".** At the beginning, one server with separate areas (*schemas*) is enough, in which each service has its own user with rights only for its own area. What counts is the boundary, not the machine.

---

## What you gain

- **Changing independently.** The most important reason
- **Growing independently.** Only the orders need a larger machine
- **Failing independently.** Suggestions are down, but buying continues
- **The right tool.** Orders in PostgreSQL, search in a search engine, sessions in Redis

---

## What you lose, and what helps

### 1) No common transaction

Order, payment and stock used to be one step. Now they are three databases, and "all or nothing" no longer comes for free.

**What helps:** the steps one after another, with a way of undoing each: [Saga Pattern](/wiki/system-design/saga-pattern).

### 2) No join

"Orders with product names and customer's city" used to be one statement. Three ways out:

| Way | How | Good for | Price |
| --- | --- | --- | --- |
| **Ask and put together** | Fetch 20 orders, then ask for **all 20** products in one call | A page, few entries | The slowest decides, and each must be there |
| **Keep a small copy** | The order service gets messages "product renamed" and remembers the names | Asked often | Is a moment behind |
| **Collect for reports** | Everything flows into a warehouse | "Sales by city and product" | Hours or minutes old |

(For the second and third: [Multi-System Data Sync](/wiki/system-design/multi-system-data-sync) and [Change Data Capture](/wiki/system-design/change-data-capture).)

**Beware of the first way with a loop:** 20 orders and one call **each** for the product are 20 calls of 10 ms, so 200 ms. One call with 20 numbers takes about 10 ms.

### 3) No foreign keys

The database used to prevent deleting a product that is still in orders. Now nobody does. So do not delete but mark ("no longer for sale"). And copy into the order what has to stay: name and price at the time of buying. That is right anyway, because the invoice must not change when the price does.

### 4) More to look after

Ten databases: ten backups, ten updates, ten alarms. Without automation, this eats up a small team.

---

## How do I cut?

By **business areas**, not by tables. Good question: *who is allowed to say what is true here?*

- Stock decides how many are there
- Prices decide what it costs
- Orders decide what was bought

A sign of a wrong cut: two services always have to change together, or talk to each other in every single request. Then they belong together. Put them together again. That is allowed!

---

## From one database to many

Not in one night, but one area after the other:

1. In the existing program: only **one** module may touch the product tables. Everyone else calls it
2. Give the tables their own schema and their own user. Now it can be seen who still breaks the rule
3. Move them to their own database, and keep both in step for a while
4. Switch over, delete the old one

After step 2 you already have most of the benefit. Many can stop there.

---

## When to do it, and when not

**Yes:** several teams that get in each other's way, or parts that need very different things.

**No:** one team, one product, still searching for customers. One database with clear areas is quicker to build, and "all or nothing" is free. See [Micro-services and Monolithic Architecture](/wiki/system-design/micro-services-and-monolithic-architecture).

---

## Common mistakes

- "Only reading, just this once" from the other's database. It never stays at once
- One service per table
- Messages and copies without a plan for when one gets lost
- A central "data service" through which everything must pass. That is the shared fridge with a doorman

---

## Deep dive (interview Q&A)

<toggle>
The stock service is down. Can we still sell?

A business question. Often yes: accept the order, reserve later, and apologise in the rare case that it was sold out. For the last concert ticket: no. Say in the interview that you would ask.
</toggle>

<toggle>
How do I make sure that a change in the database and the message about it both happen?

Write both into the **own** database in one transaction, the message into a small table (*outbox*). A second program sends what is in there. So neither can happen without the other. More: [Change Data Capture](/wiki/system-design/change-data-capture).
</toggle>

<toggle>
Who may change a customer's address if five services need it?

One owns it, for example the customer service. The others may keep a copy, but never change it. If somebody wants to change it elsewhere, the request goes to the owner, and the copies follow.
</toggle>

---

## Interview cheatsheet

- Nobody touches another's database. Only door or messages
- Win: change, grow, fail independently
- Lose: joins, foreign keys, one transaction
- Answers: ask in bulk, small copies, saga, warehouse
- Cut by business areas, and separate schemas first
