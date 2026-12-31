---
title: "Message Queues (AMQP vs Log-based)"
slug: "message-queues-amqp-vs-log-based"
section: "Fundamentals"
group: "Micro-service Asynchronous Communication"
order: 2017
icon: "🪫"
cover: "https://images.unsplash.com/photo-1606663889134-b1dedb5ed8b7"
coverPosition: "33.89%"
---

<callout icon="📬" color="brown_bg">
**Two different tools are both called "message queue": a tray for jobs and a diary for facts.**

- Tray (RabbitMQ, SQS): each message is done once, then it is gone
- Diary (Kafka): messages stay, and every reader has its own bookmark
- A queue moves the rush into quiet time, it does not remove it
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [Producers, Consumers and Back Pressure](/wiki/computer-science/producers-consumers-and-back-pressure)

## In plain words

There are two ways to hand work to a team.

**A tray of paper slips.** Each slip is a job. Someone takes one, does it, and throws the slip away. When the tray is empty, all is done. Nobody can see what was in it yesterday.

**A diary.** Everything that happens is written on the next line. Nobody tears out pages. The accountant reads it from the front, the marketing team starts today, and each puts in **their own bookmark**. Next year, someone can read it all again.

Both are called "message queue". RabbitMQ and Amazon SQS are trays. Kafka is a diary. Mixing them up leads to the wrong tool.

The basics, meaning what a message is and why you would want one, are in [Asynchronous Communications Through Messaging](/wiki/system-design/asynchronous-communications-through-messaging).

---

## Why a queue at all?

**1. Different speeds.** Photos are uploaded in a rush at eight in the evening. Making them smaller takes time. The queue keeps the work until the workers get to it.

**2. Someone is away.** The service that saves comments restarts for a minute. The comments wait, and nothing is lost.

![The rush fills the queue. The database keeps its steady pace](sd-mq-peak.svg)

---

## Tray and diary compared

![In a tray a message disappears after the work. In a diary it stays, and each reader has a bookmark](sd-mq-tray-diary.svg)

| | Tray (task queue) | Diary (log) |
| --- | --- | --- |
| Examples | RabbitMQ, ActiveMQ, Amazon SQS, Azure Service Bus, IBM MQ | Apache Kafka, Amazon Kinesis, Azure Event Hubs, Apache Pulsar |
| After reading | Message is deleted | Stays for days, or forever |
| Who remembers what is done? | The broker, for each message | The reader, with one number (*offset*) |
| Read again? | No | Yes, move the bookmark back |
| Several independent readers | A copy for each | All read the same |
| Order | Per queue, lost with several workers | Kept inside each lane |
| Sharing the work | As many workers as you like | One worker per lane and group |
| Slow job | Blocks only one worker | Blocks everything behind it in the lane |
| Sorting by rules | Strong | Hardly |
| Quantity | Tens of thousands a second | Millions a second |

**The simple rule:**

- Each message is a **job** that takes time (convert a video, send a mail): tray
- Each message is a **fact** that many want to know, in order, perhaps later again (clicks, payments, sensor values): diary

The border is getting softer. RabbitMQ has *streams*, which behave like a diary. And Kafka has had *share groups* ready for production since version 4.2 (February 2026), which let several workers take single messages from one lane, like a tray.

### The language they speak

AMQP (RabbitMQ), JMS (a Java standard), MQTT (very light, for sensors and small devices), STOMP (simple text), or their own, as Kafka has. In a design you rarely need to name it, except MQTT for devices.

---

## Two patterns

**One job, one worker (queue).** Ten workers, but each message goes to only one.

**One piece of news, all listeners (publish and subscribe).** Each interested service gets every message.

Often you want both: news to three services, and in each service five workers. With AWS: one SNS topic, three SQS queues behind it. With Kafka: one topic and three *consumer groups*. With RabbitMQ: a *fanout exchange* with three queues.

**RabbitMQ sorts with exchanges:** *direct* (exact label), *topic* (label with pattern, such as `order.*.india`), *fanout* (everyone), *headers* (by properties).

---

## Example: the hotel in the sale

A hotel site. Many people look, few book. One day an advertisement runs on television.

**Without a queue:** the web servers grow automatically and pass 2,000 bookings a second to the booking service. Its database manages 300. It answers more and more slowly, then with errors, and people lose their bookings.

**With a queue:**

![Flow diagram: Guests, Web servers grow with the rush, Queue, Booking service, Topic, Mail, Phone message, Statistics](diagram:flow-b15bf929a740.svg)

The database works at its own speed. The guest sees "We are processing your booking", and a minute later the confirmation. After booking, one message is enough for mail, phone and statistics.

<callout icon="🎯" color="yellow_bg">
<b>Be honest here.</b> A queue moves the peak, it does not remove it. After ten minutes at 2,000 a second, about a million bookings are waiting, and at 300 a second that takes nearly an hour. For a short rush this is excellent. For a long one you need more capacity, or a waiting room.
</callout>

---

## Example: answer first, work later

After a booking there is much to do:

| Task | Time |
| --- | --- |
| Save the booking | 30 ms |
| Make a PDF voucher | 1,000 ms |
| Send it by mail | 500 ms |
| Tell other services | 1,000 ms |
| **Together** | **2,530 ms** |

Only the first must happen before the answer. What about the rest?

- **Threads in the background:** the answer is quick, but if the program restarts, the work is gone and nobody knows
- **A queue:** the job lies safely outside, and somebody can see whether it was done

With Redis and the library RQ (`pip install rq`), the jobs are normal functions:

```py
# jobs.py
import time

def make_voucher(booking):
    time.sleep(1)
    return f"voucher-{booking}.pdf"

def unlucky(booking):
    raise ValueError("printer on fire")
```

```py
# app.py
import time
from redis import Redis
from rq import Queue, Retry
from jobs import make_voucher, unlucky

q = Queue(connection=Redis())
start = time.time()
q.enqueue(make_voucher, "B17")
q.enqueue(unlucky, "B18", retry=Retry(max=2))
print(f"answered after {(time.time() - start) * 1000:.0f} ms, the work is still to do")
```

```bash
python app.py
rq worker --burst          # works until the queue is empty
```

In my run the program answered after **3 ms**. The worker then made the voucher in one second, tried the unlucky job three times in all, and put it into the box for failed jobs.

---

## When a worker fails

![Flow diagram: Queue, Worker, deleted, Dead letter queue, A person looks](diagram:flow-1c0d6072e03d.svg)

**Crash:** a message that was given out but not confirmed comes back after some time. So a worker must confirm **after** the work.

**Short problem:** try again, with growing random pauses, see [Timeout, Retries, Circuit Breaker, Fallbacks & Service Discovery](/wiki/system-design/timeout-retries-circuit-breaker-fallbacks-service-discovery).

**Hopeless message:** broken content, or a customer who does not exist. It would come back forever. After a few tries it goes into the **dead letter queue**. There it disturbs nobody, you can look at it, repair the program, and put it back.

**Unimportant:** sometimes throwing it away is right. Yesterday's position of a taxi helps no one.

A dead letter queue without an alarm is a bin with a nice name. Someone must be told when it is not empty.

---

## How a diary works inside

1. The sender packs a message as bytes (JSON, Avro, Protobuf)
2. A **lane** (*partition*) is chosen: by key, so that all messages of one customer land in the same lane, or in turns
3. It is written at the end and gets the next number, its **offset**
4. Copies on other machines receive it
5. Each reader reads on from its own bookmark, whenever it wants

It is the same idea as the log a database uses for its copies: append only, numbered, and everyone who was away simply continues where they stopped.

**The trap:** inside a group, one lane is read by one worker. If message 57 takes ten minutes, 58 and all after it wait ten minutes. So give slow work to a tray, or let the diary reader pass it on.

More, with a running example: [Kafka](/wiki/system-design/kafka).

---

## Once, twice, never?

| Promise | How | When |
| --- | --- | --- |
| **At most once** | Confirm before working | A lost message does not matter |
| **At least once** | Confirm after working | Nearly always. Doubles are possible |
| **Exactly once** | Only inside one system, or by recognising doubles | Money |

In practice: **at least once, plus a receiver that recognises doubles.** Amazon's SQS FIFO queues remove repeated *sends* within five minutes, but even there a worker can crash after the work and before the confirmation. So the receiver must be safe anyway, see [Idempotency](/wiki/system-design/idempotency).

---

## Choosing a product

| Situation | Fits |
| --- | --- |
| On AWS, simple jobs | SQS, with SNS in front for news to many |
| Complicated sorting, own servers | RabbitMQ |
| Many facts, many readers, history | Kafka, or a managed version |
| On Google Cloud | Pub/Sub |
| On Azure | Service Bus for jobs, Event Hubs for streams |
| Already have Redis, small jobs | A Redis library such as RQ |
| Already have PostgreSQL, a few jobs a second | A table with `FOR UPDATE SKIP LOCKED` |

---

## Common mistakes

- Kafka for a hundred mails a day
- A tray for facts that a new team will want next month
- Large files as messages. Send the address
- Watching the *number* of messages. Watch the **age of the oldest**
- No limit on size or age, until the disk is full

---

## Deep dive (interview Q&A)

<toggle>
The queue keeps growing. What do you do?

Find out why: more arriving, or slower work? Then more workers, if the database behind can take it. Or larger batches. Or separate queues, so urgent messages do not wait behind a million newsletters. If it lasts, accept fewer.
</toggle>

<toggle>
How do urgent messages overtake others?

Best with two queues. Workers look into the urgent one first. Some brokers have priorities inside one queue, but these are weak at large sizes, and Kafka has none.
</toggle>

<toggle>
How do you guarantee the order?

Ask first: order of *what*? Usually only per customer or per order. Then a key per customer and one worker per key. A global order means one worker in total, and that is slow.
</toggle>

---

## Interview cheatsheet

- Tray: a job, done once, deleted. Diary: a fact, stays, many readers
- A queue moves the peak, it does not remove it
- Confirm after the work, so doubles are possible
- Hopeless messages go to a dead letter queue **with an alarm**
- Order costs parallelism, so ask for it per key only

Sources: [Apache Kafka 4.2.0 release](https://kafka.apache.org/blog/2026/02/17/apache-kafka-4.2.0-release-announcement/), [RQ documentation](https://python-rq.org/)
