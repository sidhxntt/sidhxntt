---
title: "CPU Scheduling"
slug: "cpu-scheduling"
section: "Computer Systems"
group: "Operating Systems"
order: 1012
icon: "⏱️"
cover: "https://images.unsplash.com/photo-1597670250484-0e9aff7f8804"
coverPosition: "50%"
---

<callout icon="🎪" color="orange_bg">
<b>There are more programs than processors. Scheduling decides who goes next, and there is no method that is best for everybody.</b>

- <b>In order of arrival:</b> fair, but one long job holds up all the others
- <b>Shortest first:</b> the shortest average wait, but you do not know the length beforehand and long ones may starve
- <b>In turns (round robin):</b> everyone gets a slice. The basis of all desktop systems
</callout>


<table-of-contents />

---

## In plain words

One till in the supermarket, and a queue.

- <b>In order</b> (FCFS): in front of you is somebody with two full trolleys. You only have a bottle of water. Unlucky.
- <b>Shortest first</b> (SJF): people with few items go to the front. On average everybody waits less. But the woman with the two trolleys is still standing there in the evening, because somebody with a bottle of water keeps coming.
- <b>By importance</b> (priority): the doctor on call goes first.
- <b>In turns</b> (round robin): the cashier scans five items from each person, then it is the next one's turn. The bottle of water is through at once. The big shopping takes longer, but is making progress the whole time.

Where the comparison stops: at the till you can see how much is in the trolley. The operating system does not know how long a program will still need. It has to guess from its past behaviour.

---

## What is "good"?

| Measure | Question | Important for |
|---|---|---|
| <b>Waiting time</b> | How long did it stand in the queue? | Everybody |
| <b>Turnaround time</b> | From arrival to finished | Batch jobs |
| <b>Response time</b> | How long until the <b>first</b> reaction? | People at the screen |
| <b>Throughput</b> | How many are finished per hour? | Servers |
| <b>Fairness</b> | Does everybody get their share? | Shared machines |

waiting time = turnaround time − calculating time

These aims contradict each other. Whoever wants quick reactions has to switch often, and switching costs throughput.

Two more words:

- <b>Non-preemptive:</b> whoever has the processor keeps it until they are finished or have to wait.
- <b>Preemptive:</b> the operating system may take it away, with the help of a timer that interrupts. All modern systems do this. Otherwise a single endless loop would freeze everything.

---

## The classics side by side

Four jobs. The numbers of the textbook are only meaningful together with the jobs, so here they are:

| Job | Arrives at | Needs | Priority (1 = highest) |
|---|---|---|---|
| A | 0 | 8 | 3 |
| B | 1 | 4 | 1 |
| C | 2 | 9 | 4 |
| D | 3 | 5 | 2 |

![The same four jobs, five methods](cs-gantt-scheduling.svg)

```py
from collections import deque
jobs = {"A": (0, 8, 3), "B": (1, 4, 1), "C": (2, 9, 4), "D": (3, 5, 2)}

def simulate(choose, preempt=False, quantum=None):
    t, left, order, finished, first = 0, {n: j[1] for n, j in jobs.items()}, "", {}, {}
    queue, seen = deque(), set()
    def arrivals():
        for n, j in jobs.items():
            if j[0] <= t and n not in seen: seen.add(n); queue.append(n)
    arrivals()
    while left:
        n = queue[0] if quantum else min(queue, key=choose(left))
        queue.remove(n); first.setdefault(n, t)
        for _ in range(1 if preempt else quantum or 99):          # one unit of time at a time
            t += 1; order += n; left[n] -= 1; arrivals()
            if left[n] == 0: break
        if left[n]: queue.append(n)
        else: del left[n]; finished[n] = t
    wait = sum(finished[n] - jobs[n][0] - jobs[n][1] for n in jobs) / 4
    react = sum(first[n] - jobs[n][0] for n in jobs) / 4
    return order, wait, react

print(f"{'':<28}{'timeline':<28}waiting  first reaction")
for name, args in (("in order (FCFS)", (lambda l: lambda n: jobs[n][0],)), ("shortest first (SJF)", (lambda l: lambda n: l[n],)),
                   ("shortest remaining (SRT)", (lambda l: lambda n: l[n], True)), ("priority, preemptive", (lambda l: lambda n: jobs[n][2], True)),
                   ("in turns, slice 2 (RR)", (None, False, 2)), ("in turns, slice 5 (RR)", (None, False, 5))):
    o, w, r = simulate(*args); print(f"{name:<28}{o:<28}{w:>7.2f}{r:>16.2f}")
```

Output:

```text
                            timeline                    waiting  first reaction
in order (FCFS)             AAAAAAAABBBBCCCCCCCCCDDDDD     8.75            8.75
shortest first (SJF)        AAAAAAAABBBBDDDDDCCCCCCCCC     7.75            7.75
shortest remaining (SRT)    ABBBBDDDDDAAAAAAACCCCCCCCC     6.50            4.25
priority, preemptive        ABBBBDDDDDAAAAAAACCCCCCCCC     6.50            4.25
in turns, slice 2 (RR)      AABBCCAADDBBCCAADDCCAADCCC    12.75            2.00
in turns, slice 5 (RR)      AAAAABBBBCCCCCDDDDDAAACCCC    11.00            5.50
```

What you can read from it:

- <b>SRT</b> has the shortest waiting time. This can even be proved: nothing beats it, <b>if</b> you know the lengths.
- <b>Priority</b> gives exactly the same timeline here. That is chance: in this example the short jobs happen to be the important ones.
- <b>In turns</b> has a poor waiting time, but the quickest first reaction. This is exactly why it was invented.
- The larger the slice, the more it resembles "in order".

---

## The problems, one by one

### Convoy effect (in order)

```py
def fcfs(lengths):
    t = total = 0
    for x in lengths: total += t; t += x
    return total / len(lengths)
print("long job first:", fcfs([100, 1, 1, 1, 1]), "| long job last:", fcfs([1, 1, 1, 1, 100]))
```

Output:

```text
long job first: 81.2 | long job last: 2.0
```

Same work, average wait of 81 or 2. One slow lorry on a narrow road.

### Starvation (shortest first, priority)

Whoever is always overtaken never gets a turn. The remedy is <b>ageing</b>: the longer somebody waits, the higher their priority climbs.

### We do not know the length

So it is <b>estimated</b>: next = a × last + (1 − a) × previous estimate. The most recent past counts most.

```py
guess, a = 10, .5
for real in (6, 4, 6, 4, 13, 13, 13): print(f"estimated {guess:5.2f}, was {real}"); guess = a * real + (1 - a) * guess
```

Output:

```text
estimated 10.00, was 6
estimated  8.00, was 4
estimated  6.00, was 6
estimated  6.00, was 4
estimated  5.00, was 13
estimated  9.00, was 13
estimated 11.00, was 13
```

### How long should a slice be?

Every switch costs time: save registers, and afterwards the caches are cold: [Processes](/wiki/computer-science/processes).

```py
print("switch costs 0.01 ms, 20 programs are waiting")
for q in (.02, .1, 1, 4, 10, 100): print(f"slice {q:>6} ms: {.01 / (q + .01):>5.1%} lost to switching, each has a turn every {20 * (q + .01):>7.1f} ms")
```

Output:

```text
switch costs 0.01 ms, 20 programs are waiting
slice   0.02 ms: 33.3% lost to switching, each has a turn every     0.6 ms
slice    0.1 ms:  9.1% lost to switching, each has a turn every     2.2 ms
slice      1 ms:  1.0% lost to switching, each has a turn every    20.2 ms
slice      4 ms:  0.2% lost to switching, each has a turn every    80.2 ms
slice     10 ms:  0.1% lost to switching, each has a turn every   200.2 ms
slice    100 ms:  0.0% lost to switching, each has a turn every  2000.2 ms
```

Too small: half the power is lost. Too large: it feels sluggish. A few milliseconds are a good compromise. (Rule of thumb from textbooks: 80% of the calculating phases should fit into one slice.)

### Priority inversion

An important task waits for a lock that an unimportant one holds. The unimportant one never gets a turn, because middle ones keep pushing in. So in effect the most important waits for the middle ones. This happened to the Mars probe Pathfinder in 1997. Remedy: whoever holds the lock temporarily <b>inherits</b> the priority of the one waiting. [Race Conditions, Locks and Atomic Operations](/wiki/computer-science/race-conditions-locks-and-atomic-operations)

---

## What real systems do

<b>Several queues with feedback</b> (MLFQ, the principle in Windows and macOS):

- Everybody starts at the top, with a short slice.
- Whoever uses up the slice moves one queue down: "a calculator".
- Whoever gives up the processor early (waiting for a key) stays at the top: "a person is sitting there".
- Now and then everybody goes back to the top, against starvation.

So the system <b>learns</b> who is interactive, without having to know it beforehand.

<b>Fair sharing</b> (Linux): each program has a virtual clock that runs while it calculates. Whoever has had the least so far is favoured. The "nice" value makes the clock run faster or slower. For many years this method was called CFS. Since version 6.6 it has been replaced by EEVDF. In addition to fairness it calculates a <b>deadline</b> for each task, so that short, urgent work gets its turn sooner.

```py
import heapq
weights = {"normal": 1.0, "important": 2.0, "unimportant": 0.5}
heap, got = [(0.0, n) for n in weights], {n: 0 for n in weights}; heapq.heapify(heap)
for _ in range(700):
    clock, n = heapq.heappop(heap); got[n] += 1                  # the one who has had the least
    heapq.heappush(heap, (clock + 1 / weights[n], n))            # important ones' clocks run more slowly
print({n: f"{g / 7:.0f}%" for n, g in got.items()})
```

Output:

```text
{'normal': '29%', 'important': '57%', 'unimportant': '14%'}
```

A tree (or here a heap) finds the one with the smallest clock immediately: [Heaps and Priority Queues](/wiki/computer-science/heaps-and-priority-queues).

<b>Several cores:</b> each has its own queue. If one is empty, it takes work from another (<b>load balancing</b>). But one does not like moving a program, because its data lie in the old core's cache.

<b>Containers:</b> limits such as `cpu: 500m` in Kubernetes use the same mechanism. Whoever has used up their share is stopped until the next period. That shows as mysterious delays although the processor is not busy at all.

---

## Common mistakes

- <b>Comparing average waiting times without naming the jobs.</b> The number depends on them entirely.
- <b>"Round robin has the shortest waiting time."</b> No, the shortest <b>response</b> time.
- <b>"SJF is the best."</b> Only for the average wait, and only with a crystal ball.
- <b>Setting your own program to the highest priority.</b> Usually it is waiting for a disk or network, and there priority does not help.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between preemptive and non-preemptive?

Preemptive: the operating system can take the processor away from a running process. Non-preemptive: the process keeps it until it finishes or waits.
</toggle>

<toggle>
Which method has the shortest average waiting time?

Shortest job first, and with preemption shortest remaining time, provided that the running times are known.
</toggle>

<toggle>
What is the convoy effect?

With FCFS many short processes wait behind one long one, so that the average waiting time and the use of the devices get worse.
</toggle>

<toggle>
How do you prevent starvation?

With ageing: the priority of waiting processes rises over time. Or with round robin.
</toggle>

<toggle>
What happens if the quantum in round robin is very large or very small?

Very large: it becomes FCFS. Very small: most of the time is lost to context switches.
</toggle>

<toggle>
How does Linux choose?

Fair by virtual run time with weights. Since 6.6 with EEVDF, which also takes into account a virtual deadline.
</toggle>

---

## Interview cheatsheet

- FCFS: convoy. SJF/SRT: optimal, starvation. RR: response.
- Waiting = turnaround − burst.
- Ageing against starvation.
- MLFQ learns from behaviour.
- Linux: least virtual time, EEVDF.

## Where this leads

- [Processes](/wiki/computer-science/processes): states and context switch
- [Heaps and Priority Queues](/wiki/computer-science/heaps-and-priority-queues): finding the next one quickly
- [Design Job Scheduler](/wiki/system-design/design-job-scheduler): the same question for thousands of machines
- [Kubernetes: The Big Picture](/wiki/computer-science/kubernetes-the-big-picture): CPU limits for containers

Sources: [Linux kernel documentation on EEVDF](https://docs.kernel.org/scheduler/sched-eevdf.html). The simulations were run in Python 3.13.
