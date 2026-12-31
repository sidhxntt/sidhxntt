---
title: "Asynchronous Communications Through Messaging"
slug: "asynchronous-communications-through-messaging"
section: "Fundamentals"
group: "Micro-service Asynchronous Communication"
order: 2016
icon: "💴"
cover: "https://images.unsplash.com/photo-1439436556258-1f7fab1bfd4f"
coverPosition: "50%"
---

<callout icon="📮" color="brown_bg">
**Messaging lets one program drop work into a box and go on, while another picks it up when it is ready.**

- One receiver for a job, many receivers for news
- The box survives when the receiver is down
- Messages can come twice and out of order, so plan for it
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [Stacks and Queues](/wiki/computer-science/stacks-and-queues), [Producers, Consumers and Back Pressure](/wiki/computer-science/producers-consumers-and-back-pressure)

## In plain words

You bring a letter to the post office. You drop it in the box and go home. The post keeps it, sorts it and delivers it. The receiver may be asleep, on holiday or busy. It does not matter: **the letter waits.**

Nobody stands at the box until the receiver has read it. And you do not need to know where the postman lives.

Programs can work this way too. One puts a message into a box, another takes it out later. The box is called a **queue** or **topic**, and the post office is the **message broker**.

---

## What is in a message?

Like a letter, it has an envelope and content:

```json
{
  "header": {
    "message_id": "9f1c",
    "type": "OrderConfirmed",
    "time": "2026-12-31T10:15:00Z",
    "correlation_id": "order-A456"
  },
  "body": { "order_id": "A456", "status": "confirmed" }
}
```

| Part | Purpose |
| --- | --- |
| **message_id** | To notice a message that arrives twice |
| **type** | So that the receiver knows what to do |
| **time** | When it happened, not when it was read |
| **correlation_id** | Connects all messages that belong to one order. Priceless when looking for errors |
| **body** | The content, as JSON, or in a compact form such as Avro or Protobuf |

---

## Three ways of using it

![One receiver, many receivers, and question and answer by post](sd-async-styles.svg)

### 1) One-way: a job for one

"Please resize picture 77." It goes to **one** receiver. Ten workers may listen, but only one of them gets this message. For jobs, emails and logs.

### 2) Publish and subscribe: news for all

"Order A456 was placed." Everyone who is interested gets their own copy: stock, email, statistics. The sender does not know who listens. Tomorrow a new team can listen too, **without asking anyone**.

### 3) Question and answer

A sends a question with a return address and a number. B answers into A's own box, with the same number. This is possible, but if you need the answer immediately, a direct call is simpler. It is useful when the work takes minutes.

---

## The post office: the message broker

It takes messages, keeps them safely on disk, and hands them out. It can also:

- **Sort:** "all orders from India to this box"
- **Translate** from one format into another
- **Check** who may send and read
- **Try again,** and put hopeless cases aside

| Broker | The box is called | Character |
| --- | --- | --- |
| RabbitMQ | Queue, with exchanges that sort | A classic post office with much sorting |
| Apache Kafka | Topic, cut into partitions | A diary: messages stay and can be read again |
| Amazon SQS | Queue | Simple, nothing to run yourself |
| Google Pub/Sub | Topic with subscriptions | News for all, nothing to run yourself |

The difference between "post office" and "diary" is important, and is explained in [Message Queues (AMQP vs Log-based)](/wiki/system-design/message-queues-amqp-vs-log-based).

---

## A first example

Someone signs up. The welcome mail takes 800 ms, and sometimes the mail server is down.

**Badly:** save the user, send the mail, answer. The user waits, and if the mail fails, the sign-up seems to have failed too.

**Better:**

```python
import queue, threading

box, sent, attempts = queue.Queue(), [], {}


def sign_up(name):
    box.put({"id": f"mail-{name}", "to": name})     # drop it in the box
    return f"welcome, {name}!"                      # and answer at once


def mail_worker():
    while (msg := box.get()) is not None:
        attempts[msg["id"]] = attempts.get(msg["id"], 0) + 1
        if msg["to"] == "Ravi" and attempts[msg["id"]] == 1:
            box.put(msg)                            # the mail server hiccuped: back into the box
            continue
        sent.append(msg["to"])


worker = threading.Thread(target=mail_worker)
worker.start()
for person in ("Asha", "Ravi", "Meera"):
    print(sign_up(person))
while len(sent) < 3:
    pass
box.put(None)
worker.join()
print("mails sent to:", sorted(sent), "| tries for Ravi:", attempts["mail-Ravi"])
```

```txt
welcome, Asha!
welcome, Ravi!
welcome, Meera!
mails sent to: ['Asha', 'Meera', 'Ravi'] | tries for Ravi: 2
```

Ravi noticed nothing of the failure. (This box lives only in the memory of one program. A real broker keeps it safely on disk and works between machines.)

---

## What you gain

- **Independence.** Sender and receiver need not run at the same time, nor know each other's address
- **A cushion.** 10,000 orders in a minute? They wait, and the workers continue calmly
- **Easy growth.** The line gets long: start more workers
- **Room for new ideas.** New listeners without touching old code

## What you pay

- **One more system** that must not fail. It becomes the heart of everything
- **Later.** The result comes with a delay, longer when the line is long
- **Harder to follow.** "Why did the customer get no mail?" now leads through three services
- **Twice.** Most brokers promise that a message arrives *at least once*. So sometimes twice. Receivers must be able to handle that, see [Idempotency](/wiki/system-design/idempotency)
- **Order.** With several workers, message 2 can be finished before message 1

---

## Rules that save trouble

1. **Confirm after the work, not before.** The worker tells the broker "done" (*ack*) only when it really is. If it crashes before, the message is given to somebody else
2. **A box for hopeless cases.** After some failed tries, move the message into a *dead letter queue* and tell a person. Otherwise one broken message blocks everything
3. **Events in the past tense.** `OrderPlaced` is a fact. `SendEmail` is an order. Prefer facts for news, because listeners decide themselves what to do
4. **Small messages.** Send the address of the video, not the video
5. **Watch the age of the oldest message.** It tells you what users feel

---

## Common mistakes

- Using a queue where the user needs the answer now
- Believing a message comes exactly once
- Changing the content of a message without thinking of old receivers
- No limit on tries, so a poisoned message goes round forever

---

## Deep dive (interview Q&A)

<toggle>
The order is saved, but the program crashes before it sends the message. What now?

Saving and sending are two steps. Write the message into a table (an *outbox*) in the **same** database transaction as the order. A small helper reads that table and sends. Then a message can be sent twice, but never be lost.
</toggle>

<toggle>
How do I keep the order for one customer?

Give all messages of one customer the same key. The broker puts equal keys into the same lane, and one worker reads each lane from front to back. Different customers still run at the same time.
</toggle>

<toggle>
Does a sender need service discovery?

Only for the broker. That is one of the pleasant sides: it does not need to know which receivers exist or where they are.
</toggle>

---

## Interview cheatsheet

- "Drop it in the box and go on"
- One receiver: queue. Many receivers: publish and subscribe
- Message id against doubles, correlation id for following
- Confirm after the work
- A place for hopeless messages, with an alarm
- You win independence and pay with delay and harder searching
