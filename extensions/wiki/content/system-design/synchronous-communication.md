---
title: "Synchronous Communication"
slug: "synchronous-communication"
section: "Fundamentals"
group: "Micro-service Synchronous Communication"
order: 2013
icon: "🥂"
cover: "https://images.unsplash.com/photo-1524481905007-ea072534b820"
coverPosition: "50%"
---

<callout icon="📞" color="red_bg">
**Synchronous means calling and waiting on the line. Asynchronous means leaving a message and going on.**

- Ask: does the user need the answer to continue?
- In a chain of calls, waiting times and failures add up
- Keep it to one or two calls in a row, and send messages for the rest
</callout>

<table-of-contents />

---

## In plain words

You need something from a colleague. You can **call** her and wait on the line until you have the answer. Or you can **write** a message and go on with your work.

- Calling: you know at once. But if she does not pick up, you are stuck
- Writing: nobody waits. But you do not know when, or whether, the answer comes

Services in a system have the same two choices. Calling is called **synchronous**, writing is called **asynchronous**. Good systems use both, and the art is knowing when.

---

## Why do services talk at all?

A shop with separate services gets an order. The order service cannot finish alone. It needs to know:

- Is it in stock? (stock service)
- Is it paid? (payment service)
- Somebody has to send the email (notification service)

If they cannot work together, there is no order.

---

## Calling: synchronous

Service A sends a request and **waits** for the answer before it goes on.

![Flow diagram: Order service, Stock service](diagram:flow-67f41df6599f.svg)

**Good about it:** easy to write and to read, and an error is seen immediately. The usual ways are **REST** (HTTP with JSON) and **gRPC**. Both are shown in [Implementation and Failure Handling](/wiki/system-design/implementation-and-failure-handling).

### Calling a function on another machine

The idea behind gRPC is old and is called **RPC**, *remote procedure call*. You write `stock.get(123)` as if the function were in your own program, and the library sends it over the network.

That is comfortable, and **the comfort is the danger**. A real function call does not take 200 ms, does not get lost, and is not done twice. A remote one can do all three. So never treat it as a normal call.

### Weak point 1: they are chained together

If the stock service is down, the order service is down too. If it is slow, orders are slow. This is called *runtime coupling*.

### Weak point 2: chains add up

![Four services in a row: waiting times add up, and so do the failures](sd-sync-chain.svg)

With four services in a row, each at 99.9%, only 99.6% of requests succeed. And the user waits for the sum of all times.

### Weak point 3: waiting costs something

While A waits, it keeps a worker and a connection busy. If B suddenly takes 10 seconds, all workers of A are soon just waiting. Then A cannot answer anyone, not even people who do not need B. **One slow service brings down healthy ones.** How to prevent this is in [Timeout, Retries, Circuit Breaker, Fallbacks & Service Discovery](/wiki/system-design/timeout-retries-circuit-breaker-fallbacks-service-discovery).

---

## Writing: asynchronous

A puts a message somewhere and goes on. B picks it up when it is ready.

### Way 1: a shared table (usually not)

A writes a row, B looks every few seconds for new rows. Quick to build. But both now depend on the same table, and at high load the constant looking becomes a burden for the database.

### Way 2: a message broker (the usual way)

A gives the message to a broker such as RabbitMQ or Kafka. The broker keeps it until B has taken it.

![Flow diagram: Order service, Broker, Stock: reserve, Email: confirm, Statistics: count](diagram:flow-d90b3bb845a3.svg)

- The email service may be down for an hour. The mails go out later, and no order is lost
- A short rush makes the line longer, not the shop slower
- Tomorrow a fourth service can listen too, **without changing the order service**

How it works inside: [Asynchronous Communications Through Messaging](/wiki/system-design/asynchronous-communications-through-messaging).

---

## Which one when?

Ask one question: **does the user need the result to go on?**

| Call and wait | Send a message |
| --- | --- |
| Is the password right? | Send the welcome mail |
| What does the page show? | Count the visit |
| Is the payment accepted? | Convert the video |
| Is the seat still free? | Update the search |

| | Synchronous | Asynchronous |
| --- | --- | --- |
| Dependence | Both must be running | The receiver may be away |
| Waiting | The user waits | The work happens later |
| Failure | Seen at once, passed upwards | Repeated later, needs a place for hopeless cases |
| Finding errors | Follow the call | Harder, needs tracing |
| Correct data | Easy to know the state | A moment of difference |

**A rule of thumb:** at most one or two calls in a row. If you need a third, ask whether it can become a message, or whether two services should be one.

---

## A worked example: the order

A first version calls four services in a row: stock 40 ms, payment 600 ms, email 300 ms, statistics 60 ms. Together a second, and if the mail server is down, **nobody can buy**.

Better:

1. Reserve stock: call and wait (40 ms). We need the answer
2. Payment: call and wait (600 ms). We need the answer
3. Save the order and send one message, "order placed" (5 ms)
4. Email and statistics take it from there

The user waits 645 ms instead of 1,000, and a broken mail server disturbs no one.

---

## Common mistakes

- Making everything asynchronous. Then the user sees "we are checking your password"
- No time limit on a call
- Calling in a loop: 50 products, 50 calls. Offer one call for many
- Forgetting that an unanswered call may still have **worked**

---

## Deep dive (interview Q&A)

<toggle>
Is asynchronous code the same as asynchronous communication?

No. With `async/await` one worker can wait for many calls at the same time. That saves workers, but the user still waits, and the other service still has to be running. It is a way of waiting cheaply, not a way of not waiting.
</toggle>

<toggle>
Can a user-facing request use a queue?

Yes: accept it, answer "in progress" with a number, and let the app ask or be told later. Good for reports and videos. For a login it would be silly.
</toggle>

<toggle>
How do you avoid that two services call each other in a circle?

Draw the arrows. They should point in one direction. If A needs B and B needs A, let one of them send events in place of calls, or join them.
</toggle>

---

## Interview cheatsheet

- "Does the user need the answer to go on?" Yes: call. No: message
- In a chain, waiting times and failures add up
- A remote call can be slow, lost, or done twice
- One slow service can stop healthy ones
- One or two calls in a row, the rest as messages
