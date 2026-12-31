---
title: "Fan-Out/Fan-In Pattern"
slug: "fan-out-fan-in-pattern"
section: "Fundamentals"
group: "Patterns & Templates"
order: 2057
icon: "🛣️"
cover: "https://images.unsplash.com/photo-1638803040283-7a5ffd48dad5"
coverPosition: "50%"
---

<callout icon="🔑" color="blue_bg">
**Ten friends search ten rooms at the same time. It takes as long as the slowest of them.**

- Fan-out sends out, fan-in brings together
- Ask 100 machines, and the rare slow answer becomes normal
- A deadline and a backup question help against it
</callout>

<table-of-contents />

---

## In plain words

Your key is lost somewhere in a house with ten rooms.

- **Alone,** room after room, ten minutes each: up to 100 minutes
- **Ten friends,** one room each: ten minutes. Then everybody comes back to the kitchen and reports

Sending out is **fan-out**, coming together is **fan-in**. The total time is no longer the **sum** but the **slowest**. And with that you know the weak point as well: nine friends stand in the kitchen and wait for the one who is looking through the attic very thoroughly.

---

## Two uses

![Reading: ask many, put together. Writing: one event, many entries](sd-fanout-two.svg)

**1) Asking many** (reading). A search index lies on 100 machines. The question goes to all of them. Each returns its ten best, and at the end the ten best are chosen from 1,000. In the same way, a page fetches price, stock, reviews and suggestions at the same time.

**2) Distributing to many** (writing). One post, 10,000 followers. One goal, 5 million phones. Here nobody has to wait for the end: put it into a queue, and many workers take a part each.

---

## Putting it together again

| Data | How to combine | Beware |
| --- | --- | --- |
| Sorted lists | Always take the best of the front ones | Each must send **its** ten best. "Two from each" may be wrong |
| Sets | Join, remove doubles | |
| "Contains A **and** B" | Only what occurs in both | |
| Sums, counts | Add | |
| **Averages** | Add sums **and** counts, then divide | Never the average of the averages |
| **Middle value, percentile** | Not possible exactly from parts | Merge small summaries (histograms) |

---

## The problem of the slowest

One machine answers in 10 ms, but in 1 case out of 100 it takes 1 second (cleaning up memory, disk busy, bad luck). That sounds harmless. But if you ask **100** machines and wait for all:

```python
import random

random.seed(7)


def one_call():
    return 1000 if random.random() < 0.01 else random.uniform(5, 15)       # ms


def with_backup(wait=20):                 # no answer after 20 ms? ask a copy as well
    first = one_call()
    return first if first <= wait else min(first, wait + one_call())


def slow_share(call, machines, rounds=20_000):
    return sum(max(call() for _ in range(machines)) > 100 for _ in range(rounds)) / rounds


for machines in (1, 10, 100):
    print(f"{machines:>3} machines: slow answers {slow_share(one_call, machines):6.1%}"
          f"   with a backup question {slow_share(with_backup, machines):6.1%}")
```

```txt
  1 machines: slow answers   1.0%   with a backup question   0.0%
 10 machines: slow answers   9.6%   with a backup question   0.1%
100 machines: slow answers  63.4%   with a backup question   1.1%
```

**With 100 machines, more than 60% of all answers are slow,** although each single machine is fine 99% of the time. The rare case has become the normal one.

What helps:

- **The backup question** (*hedged request*). If there is no answer after a short time, ask a copy as well, and take whichever comes first. In the example: from over 60% to about 1%, and only about 1% more questions
- **A deadline.** After 200 ms you show what is there: "results from 98 of 100 parts". Perfectly fine for a search, not for an account balance
- **Asking fewer.** If the data is cut well, the question only goes to one piece, see [Database Partitioning](/wiki/system-design/database-partitioning)

---

## Does everything have to be there?

Decide it beforehand, for each part:

| Part of the product page | If it is missing |
| --- | --- |
| Price, name | Error. Without them the page makes no sense |
| Stock | "Being checked" |
| Reviews | Leave them out |
| Suggestions | Show popular products instead |

---

## In code

```python
import asyncio


async def ask(name, seconds, answer):
    await asyncio.sleep(seconds)
    return answer


async def page():
    jobs = {
        "price": asyncio.create_task(ask("price", 0.02, 280)),
        "reviews": asyncio.create_task(ask("reviews", 0.05, "4.6 stars")),
        "suggestions": asyncio.create_task(ask("suggestions", 5, ["cup"])),      # hangs
    }
    await asyncio.wait(jobs.values(), timeout=0.2)                               # one deadline for all
    result = {}
    for name, job in jobs.items():
        if job.done():
            result[name] = job.result()
        else:
            job.cancel()                                                         # stop useless work
            result[name] = None
    if result["price"] is None:
        raise RuntimeError("no page without a price")
    return result


print(asyncio.run(page()))
```

```txt
{'price': 280, 'reviews': '4.6 stars', 'suggestions': None}
```

The page is there after 0.2 seconds and not after 5. And what is no longer needed gets cancelled.

---

## Distributing to many

A football club sends "GOAL!" to 5 million phones.

1. **One** message into the queue: "goal, for all fans of club 7"
2. A worker divides the list: 5,000 packets of 1,000 people
3. 200 workers take packets and send them. At 1,000 a second each: 25 seconds
4. Packets that fail go back into the queue

![Flow diagram: Goal!, Divider, Queue 5,000 packets, Worker, ... 200 workers, Phones](diagram:flow-24d21329df8c.svg)

**A packet can be sent twice** if a worker dies in the middle. So each phone gets the number of the message, and shows the same number only once.

**The limit is seldom with you.** The receiver (Apple, Google, an SMS provider) accepts only so many per second. More workers only bring more refusals then.

### Feeds: distribute or collect?

- **Distribute when posting:** reading is quick. Good for people with few followers
- **Collect when reading:** nothing to do when posting. Good for stars
- **Both,** depending on the author. The usual answer. More in [Pre-Computing Pattern](/wiki/system-design/pre-computing-pattern)

---

## Common mistakes

- No deadline: one slow service holds up everything
- 1,000 calls at the same time without a limit. You bring down your own neighbour
- Fan-out within fan-out: 10 services that each ask 10 are 100
- Continuing to calculate although the user has long gone
- Averages of averages

---

## Deep dive (interview Q&A)

<toggle>
Does the backup question not double the load?

Not if you wait. Ask only when it takes longer than for 95 to 99% of all questions. Then there are 1 to 5% more. And switch it off when the system is overloaded as a whole, otherwise it makes things worse. It is only allowed for questions that change nothing, or that do no harm twice.
</toggle>

<toggle>
How do I know when all 5,000 packets are finished?

Each finished packet is noted by its number, not only counted, because one can finish twice. When all numbers are there, the last step starts. Tools such as Step Functions or Temporal do that for you.
</toggle>

<toggle>
How many machines can one place ask?

At some point putting together 1,000 answers becomes the bottleneck itself. Then a middle level is put in: 30 helpers each ask 30 machines and pass on only the ten best.
</toggle>

---

## Interview cheatsheet

- Sum becomes "the slowest"
- 1% slow times 100 machines is 63% slow. Say this number
- Deadline, backup question, parts that may be missing
- Distribute by queue in packets, and count each only once
- Few followers: distribute. Stars: collect
