---
title: "Deadlocks"
slug: "deadlocks"
section: "Computer Systems"
group: "Operating Systems"
order: 1016
icon: "🔒"
cover: "https://images.unsplash.com/photo-1797337344818-2cc25d9b3f1b"
coverPosition: "50%"
---

<callout icon="🔒" color="gray_bg">
<b>A deadlock is two or more workers each holding what the other one needs, so nobody can ever move again.</b>

- It needs four conditions at the same time. Break any one and it cannot happen
- The everyday cure is boring and effective: <b>always take locks in the same order</b>
- A deadlocked program does not crash. It just goes quiet, with the CPU idle
</callout>


<table-of-contents />

---

## In plain words

Two people meet in a narrow corridor, each carrying one end of what the other needs. Or picture two children: one has the pencil, the other has the paper. Each says "I will give you mine when you give me yours". They sit there until bedtime.

Nobody is doing anything wrong alone. The arrangement as a whole is stuck.

Where the comparison stops: children get bored or a parent steps in. Threads wait for ever unless you built in a time limit or a referee.

---

## The shape of the problem

![Everyone waits for the next one, in a circle](cs-deadlock-cycle.svg)

Draw an arrow from each worker to the one it is waiting for. If the arrows form a <b>circle</b>, it is a deadlock.

### Four conditions, all required

| Condition | Meaning | In the corridor |
| --- | --- | --- |
| Mutual exclusion | The thing can only be held by one | One pencil |
| Hold and wait | You keep what you have while asking for more | "Mine first" |
| No preemption | Nobody can take it from you | No parent in the room |
| Circular wait | The waiting forms a circle | A waits for B, B waits for A |

---

## Worked example: make one, then fix it

Two bank transfers in opposite directions. Each locks its "from" account and then the "to" account.

```py
import threading, time

class Account:
    def __init__(self, id, money): self.id, self.money, self.lock = id, money, threading.Lock()

def transfer_risky(a, b, amount, log):
    with a.lock:
        time.sleep(0.05)                          # long enough for the other one to start
        if not b.lock.acquire(timeout=0.5):       # without this limit it would hang for ever
            log.append("stuck, gave up"); return
        a.money -= amount; b.money += amount; b.lock.release(); log.append("done")

def transfer_safe(a, b, amount, log):
    first, second = sorted((a, b), key=lambda acc: acc.id)     # the whole fix is this line
    with first.lock:
        time.sleep(0.05)
        with second.lock:
            a.money -= amount; b.money += amount; log.append("done")

for fn in (transfer_risky, transfer_safe):
    x, y, log = Account(1, 100), Account(2, 100), []
    ts = [threading.Thread(target=fn, args=(x, y, 10, log)), threading.Thread(target=fn, args=(y, x, 20, log))]
    [t.start() for t in ts]; [t.join() for t in ts]
    print(f"{fn.__name__:<15} {log}  balances {x.money}, {y.money}")
```

Output:

```text
transfer_risky  ['stuck, gave up', 'done']  balances 120, 80
transfer_safe   ['done', 'done']  balances 110, 90
```

In the risky version each thread holds one lock and wants the other. In the safe version both start with account 1, so one of them simply waits its turn.

---

## Four ways to deal with it

### 1) Prevent: break one of the four conditions

| Break | How |
| --- | --- |
| Circular wait | Give every lock a number and always take them from low to high. The usual choice |
| Hold and wait | Ask for everything you need in one go, or let go before asking for more |
| No preemption | Use a time limit. If you cannot get the second lock, release the first and try later |
| Mutual exclusion | Do not share: copy the data, or use an atomic operation |

### 2) Avoid: look ahead

The <b>banker's algorithm</b> is a classic from the textbooks. Every process states its maximum need in advance, and the system only grants a request if there is still some order in which everyone could finish.

```py
def is_safe(free, holds, needs):
    order, waiting = [], set(range(len(holds)))
    while waiting:
        ready = [p for p in sorted(waiting) if needs[p] <= free]
        if not ready: return f"UNSAFE, stuck with {sorted(waiting)}"
        p = ready[0]; free += holds[p]; waiting.discard(p); order.append(f"P{p}")
    return "safe: " + " then ".join(order)

# 12 units in total. holds = has now, needs = may still ask for
print(is_safe(free=3, holds=[5, 2, 2], needs=[5, 2, 7]))
print(is_safe(free=2, holds=[5, 2, 3], needs=[5, 2, 6]))
```

Output:

```text
safe: P1 then P0 then P2
UNSAFE, stuck with [0, 2]
```

It is rarely used in real operating systems, because programs seldom know their maximum in advance. The word to remember is <b>safe state</b>: a state from which everyone can still finish.

### 3) Detect and recover

Let it happen, look for circles now and then, and break one by stopping a <b>victim</b>. Databases do this, because they can undo a transaction and run it again.

### 4) Ignore

General operating systems do not solve this for your programs. If your program deadlocks, you restart it. It sounds lazy, but checking everything all the time would cost more than it saves. The kernel developers do check themselves: Linux has a tool called lockdep that records the order in which locks are taken and warns about any order that could form a circle, even if it has not happened yet.

---

## Two relatives

- <b>Livelock:</b> both step aside, again and again, in the same direction. Everyone is busy and nobody gets anywhere. The cure is a random pause before trying again.
- <b>Starvation:</b> the system moves, but one unlucky worker never gets its turn. The cure is fairness: raise the priority of those who have waited long.

---

## Finding one in real life

- The program hangs, the CPU is close to zero, and nothing is written to the log.
- Print what every thread is doing: `py-spy dump --pid N` for Python, `jstack N` for Java. Look for two threads that each wait inside a lock.
- Databases report it for you with an error, and the right reaction is to run the transaction again.

---

## Common mistakes

- <b>Calling unknown code while holding a lock.</b> It may take another lock you do not know about.
- <b>Trusting tests.</b> A deadlock needs unlucky timing, which tests rarely have.
- <b>Adding a time limit without a retry.</b> The hang becomes an error, and someone still has to handle it.

---

## Deep dive (interview Q&A)

<toggle>
What are the four conditions for a deadlock?

Mutual exclusion, hold and wait, no preemption, circular wait. All four must hold at once.
</toggle>

<toggle>
What is the simplest way to prevent deadlocks in application code?

One global order for locks, for example by id. If everyone goes from low to high, a circle cannot form.
</toggle>

<toggle>
Can a single thread deadlock with itself?

Yes, by taking an ordinary mutex it already holds. A re-entrant lock avoids that.
</toggle>

<toggle>
What is the difference between a deadlock and a livelock?

In a deadlock everyone is asleep. In a livelock everyone is busy reacting to each other and still makes no progress.
</toggle>

<toggle>
The dining philosophers: five people, five forks, each needs two. How do you solve it?

Number the forks and pick up the lower number first. The last person then reaches for the fork in the other order, and the circle is broken.
</toggle>

---

## Interview cheatsheet

- Circle in the waiting graph = deadlock.
- Four conditions, break one. Lock ordering breaks the circle.
- Time limits turn a hang into an error you can handle.
- Symptoms: hanging, idle CPU, silent log.

## Where this leads

- [Database Locking & Concurrency](/wiki/system-design/database-locking-concurrency): how a database finds the circle and picks a victim
- [Database Transactions](/wiki/system-design/database-transactions): why your code should be ready to run a transaction twice
- [Distributed Transactions](/wiki/system-design/distributed-transactions): the same trap when the locks are on different machines

Sources: [Linux lockdep design](https://docs.kernel.org/locking/lockdep-design.html). The programs were run in Python 3.
