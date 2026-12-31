---
title: "Producers, Consumers and Back Pressure"
slug: "producers-consumers-and-back-pressure"
section: "Computer Systems"
group: "Operating Systems"
order: 1015
icon: "🏭"
cover: "https://images.unsplash.com/photo-1614948229442-74e63a468d62"
coverPosition: "50%"
---

<callout icon="🏭" color="brown_bg">
<b>One side makes work, the other side does it, and a queue sits between them. The queue must have a limit, or a slow consumer will sink the ship.</b>

- The queue lets both sides run at their own speed for a while
- If work keeps arriving faster than it is done, no queue is big enough
- <b>Back pressure</b> means telling the fast side to slow down, wait or give up
</callout>


<table-of-contents />

---

## In plain words

A restaurant kitchen has a shelf between the cooks and the waiters. Cooks put plates on it, waiters take them away. If the waiters are busy for a minute, the shelf fills a little and nobody has to stop.

Now suppose the waiters are always slower than the cooks. The shelf fills completely. There are only a few honest choices: the cooks pause, the extra plates go in the bin, or you hire more waiters. A longer shelf only delays the moment, and the food gets cold on it.

The shelf is the <b>queue</b> or <b>buffer</b>. The pause is <b>back pressure</b>.

Where the comparison stops: a cook can see the full shelf. A program cannot, unless you make putting something on a full shelf wait or fail.

---

## The pattern

![A queue with a limit between two speeds](cs-bounded-buffer.svg)

- <b>Producers</b> create items: requests, log lines, rows read from a file.
- The <b>bounded buffer</b> holds a fixed number of them.
- <b>Consumers</b> take items and work on them.

Two things have to be right: only one worker may change the queue at a time, and a worker who cannot continue must sleep and not burn the CPU by asking again and again. Language libraries give you a queue that does both: `queue.Queue` in Python, `BlockingQueue` in Java, a channel in Go.

---

## Worked example: with and without a limit

The producer makes an item every millisecond. The consumer needs four. Watch how many items pile up.

```py
import threading, queue, time

def run(limit):
    q, deepest = queue.Queue(maxsize=limit), 0
    def consumer():
        while q.get() is not None: time.sleep(0.004)
    c = threading.Thread(target=consumer); c.start()
    t = time.perf_counter()
    for i in range(200):
        q.put(i)                      # waits here when the queue is full
        deepest = max(deepest, q.qsize()); time.sleep(0.001)
    producing = time.perf_counter() - t
    q.put(None); c.join()
    print(f"limit {limit or 'none':>4}: deepest queue {deepest:>3}, producer needed {producing:.2f} s")

run(0)       # 0 means unlimited
run(10)
```

Output:

```text
limit none: deepest queue 148, producer needed 0.21 s
limit   10: deepest queue  10, producer needed 0.77 s
```

Without a limit the producer finished quickly and left a big pile behind. That looks good and is the dangerous case: on a server the pile is your memory, and it grows until the process is killed.

With a limit the producer was slowed to the consumer's pace. Nothing piled up.

---

## What to do when the queue is full

| Choice | What happens | Fits |
| --- | --- | --- |
| Wait | The producer stops until there is room | Reading a file, copying data |
| Wait a little, then fail | An error after a time limit | User requests: a quick "try again" beats a page that hangs |
| Drop the new item | It is thrown away | Metrics, debug logs |
| Drop the oldest | Room is made for fresh data | Live prices, video frames |
| Add consumers | More hands | When the work can be shared and the machine has room |

Choose on purpose. If you do not choose, you get "unlimited queue until the crash".

```py
import queue
q = queue.Queue(maxsize=2)
for order in ("a", "b", "c"):
    try:
        q.put(order, timeout=0.05); print(order, "accepted")
    except queue.Full:
        print(order, "refused: busy, please retry")
```

Output:

```text
a accepted
b accepted
c refused: busy, please retry
```

---

## How long will an item wait?

There is one formula worth knowing, <b>Little's law</b>:

items in the system = arrival rate × time each spends there

Turn it round and you get the waiting time: a queue of 500 with 100 finished per second means the last one waits 5 seconds. So a long queue is not a safety cushion. It is a long wait.

```py
for depth, per_second in [(10, 100), (500, 100), (100_000, 100)]:
    print(f"{depth:>7} waiting at {per_second}/s: {depth / per_second:>7.1f} s until the last one is served")
```

Output:

```text
     10 waiting at 100/s:     0.1 s until the last one is served
    500 waiting at 100/s:     5.0 s until the last one is served
 100000 waiting at 100/s:  1000.0 s until the last one is served
```

If your users give up after 3 seconds, a queue longer than 3 seconds of work only holds requests nobody wants any more.

### Why "nearly full" hurts

Queues do not grow evenly with load. In the simplest textbook model, with random arrivals and one worker, the average wait is `busy ÷ (1 − busy)` times the job length.

```py
for busy in (0.5, 0.8, 0.9, 0.95, 0.99):
    print(f"{busy:.0%} busy: waits about {busy / (1 - busy):5.1f} job lengths")
```

Output:

```text
50% busy: waits about   1.0 job lengths
80% busy: waits about   4.0 job lengths
90% busy: waits about   9.0 job lengths
95% busy: waits about  19.0 job lengths
99% busy: waits about  99.0 job lengths
```

This is why people aim for 60 to 70% use and not 95%.

---

## Finishing cleanly

- Send a special "that is all" item (a <b>poison pill</b>), one per consumer, as `None` did above.
- Stop the producers first, let the queue drain, then stop the consumers.
- Decide what happens to an item whose consumer crashed halfway. In one program it is usually lost. If that is not acceptable, you need a queue that lives outside the program.

---

## Common mistakes

- <b>No limit.</b> The default in many libraries, including the ones used above.
- <b>Making the queue longer when it fills up.</b> That treats the symptom.
- <b>Checking "is it empty?" and then taking.</b> Another consumer may get there first. Just take, and let the library make you wait.
- <b>One slow item blocking everything behind it.</b> Use more than one consumer, or a separate queue for heavy jobs.

---

## Deep dive (interview Q&A)

<toggle>
What is back pressure?

The slow side makes the fast side slow down, by blocking, refusing or signalling, so that work does not pile up without limit.
</toggle>

<toggle>
Why is an unlimited queue dangerous?

It hides overload. Memory grows, waiting times grow, and the failure comes late and all at once.
</toggle>

<toggle>
How big should a buffer be?

Large enough for normal bursts and short enough that the last item is still useful: roughly (longest acceptable wait) × (items finished per second).
</toggle>

<toggle>
Where does TCP use back pressure?

The receiver tells the sender how much room it has left. At zero the sender stops: [The Transport Layer: TCP and UDP](/wiki/computer-science/the-transport-layer-tcp-and-udp).
</toggle>

<toggle>
How do several consumers avoid taking the same item?

Taking an item is one atomic step inside the queue, protected by a lock.
</toggle>

---

## Interview cheatsheet

- Producer, bounded buffer, consumer.
- "Every queue has a limit and a plan for when it is full."
- Little's law: queue length = rate × wait.
- A longer queue does not add capacity. More or faster consumers do.
- Waiting time explodes as the workers get close to 100% busy.

## Where this leads

- [Message Queues (AMQP vs Log-based)](/wiki/system-design/message-queues-amqp-vs-log-based): the same shelf, moved out of the program so that it survives a crash
- [Kafka](/wiki/system-design/kafka): many producers and consumers on one shared log
- [Design Rate Limiter](/wiki/system-design/design-rate-limiter): refusing work before it enters the queue

Sources: [Python threading](https://docs.python.org/3/library/threading.html). The programs were run in Python 3, and the formulas are the textbook Little's law and M/M/1 queue.
