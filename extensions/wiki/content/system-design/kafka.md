---
title: "Kafka"
slug: "kafka"
section: "Fundamentals"
group: "Micro-service Asynchronous Communication"
order: 2018
icon: "🚀"
cover: "https://images.unsplash.com/photo-1624628639856-100bf817fd35"
coverPosition: "64.52%"
---

<callout icon="🪵" color="brown_bg">
**Kafka is a diary that many can write into and many can read, each at their own speed.**

- A topic is cut into partitions, and order exists only inside one
- The key decides where an event goes, so it is the most important choice
- Reading does not delete, so a new team can start from the beginning
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [Making Writes Survive: fsync and Append-Only Logs](/wiki/computer-science/making-writes-survive-fsync-and-append-only-logs), [Serialisation: JSON, Protobuf and Avro](/wiki/computer-science/serialisation-json-protobuf-and-avro)

## In plain words

Imagine a railway station with several platforms and a **logbook on each platform**. Every train that arrives is written on the next line. Lines are never changed. Anyone may read: the cleaning team, the statistics office, a railway fan. Each one remembers "I have read up to line 412".

- The station is a **topic**
- Each platform with its book is a **partition**
- The line number is the **offset**
- A team that shares the reading is a **consumer group**

That is Kafka. The rest is making it safe and quick for millions of lines a second. Whether you need this kind of queue at all is explained in [Message Queues (AMQP vs Log-based)](/wiki/system-design/message-queues-amqp-vs-log-based).

---

## The words, one after another

| Word | Meaning |
| --- | --- |
| **Event** | One entry: something happened. It has a key, a value and a time |
| **Topic** | A named collection of events, such as `orders` |
| **Partition** | A topic is cut into several logs. Order is kept only **inside** one |
| **Offset** | The line number inside a partition |
| **Broker** | One Kafka server. Several form a cluster |
| **Producer** | Writes events |
| **Consumer** | Reads events |
| **Consumer group** | Consumers that share the work. Each partition goes to exactly one of them |
| **Retention** | How long events are kept, by time or size |

![Two groups read the same topic. Inside a group, each partition has one reader](sd-kafka-groups.svg)

### Which partition does an event go to?

- **With a key:** `hash(key)` decides. The same key always lands in the same partition, so all events of `customer-1` stay in order
- **Without a key:** they are spread evenly. In that case, no order

**The most important decision in Kafka is the key.** It decides what stays in order, and how evenly the work is spread. `customer_id` is often good. `country` is bad: India gets a mountain, Malta gets nothing.

### How many partitions?

The number is the **upper limit for workers in a group**. With 6 partitions, a seventh worker has nothing to do. So begin with some spare, for example 12. You can add more later, but then `hash(key)` leads to other partitions, and the order for a key is broken at that moment.

---

## Try it: two groups, one topic

This runs without installing Kafka. The Python library brings a tiny test broker with it (`pip install confluent-kafka`):

```py
import time
from collections import defaultdict
from confluent_kafka import Consumer, Producer

# a tiny test broker built into the library, so no server is needed
producer = Producer({"bootstrap.servers": "", "test.mock.num.brokers": 1, "log_level": 0})
broker = next(iter(producer.list_topics(timeout=5).brokers.values()))
address = f"{broker.host}:{broker.port}"

for n in range(12):
    producer.produce("orders", key=f"customer-{n % 4}", value=f"event {n}")
producer.flush(5)


def read_with(group, members, expected=12):
    consumers = [Consumer({"bootstrap.servers": address, "group.id": group,
                           "auto.offset.reset": "earliest", "log_level": 0}) for _ in range(members)]
    for c in consumers:
        c.subscribe(["orders"])
    got, count, end = defaultdict(list), 0, time.time() + 30
    while count < expected and time.time() < end:
        for i, c in enumerate(consumers):
            m = c.poll(0.1)
            if m and not m.error():
                got[i].append((m.partition(), m.key().decode(), m.value().decode()))
                count += 1
    for c in consumers:
        c.close()
    return got


billing = read_with("billing", members=2)
for member, messages in sorted(billing.items()):
    print(f"billing member {member}: lanes {sorted({p for p, _, _ in messages})}")
one = [v for ms in billing.values() for _, k, v in ms if k == "customer-1"]
print("customer-1, in order:", one)

search = read_with("search", members=1)
print("group search got", sum(map(len, search.values())), "messages as well")
```

```txt
billing member 0: lanes [1]
billing member 1: lanes [3]
customer-1, in order: ['event 1', 'event 5', 'event 9']
group search got 12 messages as well
```

Three things to see:

1. The two billing members shared the partitions. No event was handled twice
2. The events of customer 1 arrived in the order they were sent
3. The second group got **everything again**. Reading does not delete

And a fourth, easy to miss: 4 customers landed in only 2 partitions. With few different keys the hash spreads badly. With thousands it evens out.

### With a real broker

```bash
docker run -d --name broker -p 9092:9092 apache/kafka:latest
docker exec --workdir /opt/kafka/bin/ -it broker sh
./kafka-topics.sh --bootstrap-server localhost:9092 --create --topic orders --partitions 3
./kafka-topics.sh --bootstrap-server localhost:9092 --describe --topic orders
```

In the Python code, use `"bootstrap.servers": "localhost:9092"` and leave out the test setting. (I ran the version with the test broker, not this one.)

---

## How events stay safe

Every partition has a **leader** and several copies (**followers**) on other brokers. Writing goes to the leader, and the followers copy.

![Flow diagram: Producer, Broker 1 leader, Broker 2 copy, Broker 3 copy, Consumers](diagram:flow-9b9df9ebf32c.svg)

How sure does the sender want to be? The setting `acks` decides:

| `acks` | Waits for | Risk |
| --- | --- | --- |
| `0` | Nothing | Lost without notice |
| `1` | The leader | Lost if the leader dies before the copy is made |
| `all` | All copies that are up to date | Safest. Combine with `min.insync.replicas=2` and 3 copies |

If the leader dies, one of the up-to-date copies takes over.

Earlier versions needed a second system, ZooKeeper, to organise the cluster. Since Kafka 4.0 it is gone, and the brokers organise themselves (KRaft).

---

## Why is it so quick, although it writes to disk?

- **Only at the end.** Disks are slow when they jump about, and quick when they just continue
- **In bundles.** Senders collect for some milliseconds and send many events together, compressed
- **No bookkeeping per event.** The broker does not remember who has read what. A reader has one number
- **Nothing is unpacked.** The broker passes the bytes on as they came

---

## Bookmarks and doubles

A consumer saves its offset from time to time. When it crashes, the next one continues at the last **saved** place, and some events are handled again. So:

- Save the offset **after** the work: doubles are possible, nothing is lost. The usual way
- Save it **before**: nothing twice, but something may be missing
- For Kafka to Kafka, there are transactions that make "read, calculate, write" one step. As soon as another system is involved (a mail, a different database), you need a receiver that recognises doubles, see [Idempotency](/wiki/system-design/idempotency)

### When the team changes

If a member joins or leaves, the partitions are given out again (**rebalance**). That can cause a short pause. Frequent causes are workers that take too long for one bundle, so the group believes they are dead.

---

## Not only deleting by time

- **Retention:** keep 7 days, then delete. Good for clicks
- **Compaction:** for each key, keep at least the **latest** event. Good for "current address of customer X". A new service can read the topic once and has the present state of everything

---

## The family around it

| Part | Purpose |
| --- | --- |
| **Kafka Connect** | Ready-made bridges: from databases into Kafka, from Kafka into search or a data lake. No own code |
| **Schema Registry** | Keeps the agreed form of each message, and refuses changes that would break readers. Not part of Kafka itself |
| **Kafka Streams, Flink** | Calculate on running data, see [Stream Processing](/wiki/system-design/stream-processing) |

---

## When not to use Kafka

- A few jobs a minute: a simple queue is enough
- Jobs that take minutes each: they block their lane
- Request and answer: call directly
- As the only place for your data that must be searched. It is a log, not a database

---

## Common mistakes

- A key that puts half of all events into one partition
- More consumers than partitions, and wondering why it does not get faster
- Expecting an order over the whole topic
- Not watching the **lag**: how many events a group is behind
- Changing the form of messages without a rule

---

## Deep dive (interview Q&A)

<toggle>
One event cannot be processed. Now everything behind it waits. What do you do?

After a few tries, write it into a separate topic for failures, move on, and raise an alarm. If the order for this customer must be kept, also hold back the later events with the same key.
</toggle>

<toggle>
One partition is much busier than the others. What helps?

Look at the keys. If one customer is huge, add a part to the key (`customer-1#0` to `#7`) and accept that the order is kept only within each part. Adding partitions does not help, because one key still goes to one place.
</toggle>

<toggle>
How do you read last week again?

Start a **new** consumer group, set its offset to a time last week, and let it write its result to a new place. Compare, and switch over. The running group is not disturbed.
</toggle>

<toggle>
How do several workers share one partition?

With share groups, ready for production since Kafka 4.2. Members take single events and confirm each one, like in a classic queue. You lose the order, and you are no longer limited by the number of partitions.
</toggle>

---

## Interview cheatsheet

- Topic, partition, offset, group: be able to draw them
- Order only inside a partition, so the **key** is the decision
- At most as many working consumers as partitions
- `acks=all`, 3 copies, at least 2 in step
- Save the bookmark after the work: at least once
- Watch the lag

Sources: [Apache Kafka 4.2.0 release](https://kafka.apache.org/blog/2026/02/17/apache-kafka-4.2.0-release-announcement/), [apache/kafka image](https://hub.docker.com/r/apache/kafka)
