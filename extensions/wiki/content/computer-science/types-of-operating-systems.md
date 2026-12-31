---
title: "Types of Operating Systems"
slug: "types-of-operating-systems"
section: "Computer Systems"
group: "Operating Systems"
order: 1010
icon: "🗂️"
cover: "https://images.unsplash.com/photo-1649778650608-841ab432b14c"
coverPosition: "50%"
---

<callout icon="🗂️" color="green_bg">
<b>All operating systems share out one computer. They differ in what they consider most important: throughput, quick reaction, punctuality, or battery.</b>

- <b>Batch:</b> as much work as possible. <b>Time-sharing:</b> everyone gets a turn quickly. <b>Real-time:</b> punctual, guaranteed
- "Real-time" does <b>not</b> mean fast. It means: never too late
- Today's systems are mixtures. Linux runs on watches, in cars, and on the largest supercomputers
</callout>


<table-of-contents />

---

## In plain words

Four ways of running a kitchen:

- <b>Canteen</b> (batch): at 11 o'clock 500 identical meals are cooked. Extremely efficient. But if you want something without onions, bad luck.
- <b>Restaurant</b> (time-sharing): one cook looks after twenty tables, a bit here, a bit there. Everyone has the feeling of being served, although nobody has the cook to themselves.
- <b>Hospital</b> (real-time): the medicine must be there at 8:00. At 8:05 it is worthless, no matter how good it is. So there are fixed times and reserves, even if the cook sometimes stands around idle.
- <b>Chain</b> (distributed): ten kitchens appear to the guest as one restaurant. If one burns down, the others carry on.

No kitchen is "the best". It depends on who is hungry.

Where the comparison stops: a kitchen decides on one way. Your computer does several at once: music punctually, the browser quickly, the backup at some point.

---

## The kinds at a glance

![What each kind optimises](cs-os-goals.svg)

| Kind | Aim | Weakness | Examples |
|---|---|---|---|
| <b>Batch</b> | Finish many jobs | No conversation with the user, long wait | Payroll, today: Spark jobs, Slurm on supercomputers |
| <b>Multiprogramming</b> | Processor never idle | More complicated | Basis of all today's systems |
| <b>Time-sharing</b> (multitasking) | Quick reaction for all | Constant switching costs time | Linux, Windows, macOS |
| <b>Real-time</b> | Punctual | Does not use the computer fully | FreeRTOS, VxWorks, QNX |
| <b>Network</b> | Files, users and printers for a network | Depends on the server | Windows Server, Linux with Samba |
| <b>Distributed</b> | Many computers look like one | Very difficult | Plan 9, Amoeba (research) |
| <b>Mobile</b> | Battery, touch, security | Closed in | Android, iOS |
| <b>Embedded</b> | Small, one task | Hard to update | Router, washing machine |

---

## Batch: one after another, no questions

In the 1950s you handed in a stack of punched cards and collected the result the next day. The computer worked through jobs of the same kind one after the other.

The weakness: if a job waits for the tape, the expensive processor stands still. The remedy was <b>multiprogramming</b>: several jobs in memory, and while one waits, another calculates.

```py
jobs = [("wages", [("calc", 2), ("tape", 6), ("calc", 2)]), ("invoices", [("calc", 3), ("tape", 5), ("calc", 1)]), ("report", [("calc", 4), ("tape", 2), ("calc", 2)])]
busy = sum(t for _, steps in jobs for kind, t in steps if kind == "calc")
alone = sum(t for _, steps in jobs for _, t in steps)

now, ready_at, left, free = 0, {n: 0 for n, _ in jobs}, {n: list(s) for n, s in jobs}, 0
while any(left.values()):
    n = min((n for n in left if left[n]), key=lambda k: ready_at[k])      # who is ready first?
    now = max(now, ready_at[n]); _, t = left[n].pop(0); now += t          # calculate
    if left[n]: _, wait = left[n].pop(0); ready_at[n] = now + wait        # tape works on its own (one tape each)
print(f"one after another: {alone} minutes, processor busy {busy / alone:.0%}")
print(f"overlapping:       {now} minutes, processor busy {busy / now:.0%}")
```

Output:

```text
one after another: 27 minutes, processor busy 52%
overlapping:       14 minutes, processor busy 100%
```

Batch is not old-fashioned, by the way. Every nightly data processing is exactly this: [Batch Processing](/wiki/system-design/batch-processing).

---

## Time-sharing: a turn for everybody

Each program gets a <b>time slice</b> of a few thousandths of a second. Then it is the next one's turn. That happens so quickly that everything seems to run at the same time.

| Good | Bad |
|---|---|
| Quick reaction | Each switch costs a little |
| Many users on one machine | Programs must be kept apart from each other |
| Processor well used | Under heavy load everything becomes slow for everybody |

How the next one is chosen: [CPU Scheduling](/wiki/computer-science/cpu-scheduling).

---

## Real-time: never too late

An airbag has about 30 thousandths of a second. An average of 5 is of no use if it takes 200 once in a million times.

| | <b>Hard</b> | <b>Soft</b> |
|---|---|---|
| Late means | <b>Failure</b>, perhaps danger to life | Annoying |
| Examples | Airbag, pacemaker, flight control, robot arm | Video call, game, music |
| Measured by | The <b>worst</b> case | Usually on time |

```py
import random
r = random.Random(4)
fast = [r.gauss(3, 1) if r.random() > .001 else r.uniform(40, 200) for _ in range(100_000)]      # usually very quick
steady = [r.uniform(14, 18) for _ in range(100_000)]                                             # slower, but reliable
for name, t in (("fast on average", fast), ("steady", steady)):
    print(f"{name:<16} average {sum(t) / len(t):5.1f} ms   worst {max(t):6.1f} ms   later than 30 ms: {sum(x > 30 for x in t)}")
```

Output:

```text
fast on average  average   3.1 ms   worst  198.6 ms   later than 30 ms: 86
steady           average  16.0 ms   worst   18.0 ms   later than 30 ms: 0
```

The first is five times faster on average, and for an airbag it is unusable. So "real-time" means <b>predictable</b>, not fast.

How do you achieve that? Fixed priorities, no waiting for disks, no memory management that may pause at any time, and proof in advance that everything fits.

Linux was long considered unsuitable for it. After about twenty years of work the necessary additions (PREEMPT_RT) were taken into the official kernel with version 6.12 at the end of 2024. They must be switched on when building the kernel.

---

## Many computers

- <b>Network operating system:</b> every computer knows that there are others. You log on to a server and fetch files from there. Users, rights and files are managed centrally.
- <b>Distributed operating system:</b> you no longer notice that there are several computers. A program runs "somewhere".

The second one remained a dream of research, at least as an operating system. The idea came true one level higher: <b>Kubernetes</b> shares out programs over hundreds of machines, <b>Spark</b> spreads calculations. The computers themselves run ordinary Linux. [Kubernetes: The Big Picture](/wiki/computer-science/kubernetes-the-big-picture), [Clusters and MapReduce](/wiki/computer-science/clusters-and-mapreduce)

And <b>parallel</b> (several processors in one housing with <b>shared</b> memory) is not the same as <b>distributed</b> (several computers, each with its <b>own</b> memory, which send messages). In the second case parts can fail or messages get lost: [Introduction to Distributed Systems](/wiki/system-design/introduction-to-distributed-systems).

---

## Phones, devices, cloud

- <b>Mobile:</b> Android uses the Linux kernel, iOS is related to macOS. New priorities: apps are frozen when you do not see them, each lives in its own box and has to ask for permission.
- <b>Embedded:</b> from tiny chips with 32 kB of memory (often without any operating system) to television sets with a complete Linux.
- <b>Virtual machines:</b> a <b>hypervisor</b> shares out one computer among several operating systems: [Virtualisation](/wiki/computer-science/virtualisation).
- <b>Container systems:</b> slimmed-down Linux versions such as Bottlerocket or Talos, whose only purpose is to run containers.

---

## Common mistakes

- <b>"Real-time = very fast."</b>
- <b>"Real-time dashboard" and "real-time system".</b> The first only means "quite fresh".
- <b>Confusing parallel and distributed.</b>
- <b>Considering batch outdated.</b> The largest computers in the world work this way.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between multiprogramming and time-sharing?

Multiprogramming switches when a program has to wait, in order to use the processor fully. Time-sharing also switches after a time slice, so that all users get an answer quickly.
</toggle>

<toggle>
What is a real-time operating system?

One that guarantees that tasks react within a fixed deadline. Hard: a missed deadline is a failure. Soft: it only reduces quality.
</toggle>

<toggle>
Is Linux a real-time operating system?

A normal one is not. With PREEMPT_RT, part of the official kernel since 6.12, it can be configured for many real-time tasks.
</toggle>

<toggle>
What is the difference between a network and a distributed operating system?

With a network system users know about the separate computers. A distributed one makes many computers look like a single one.
</toggle>

<toggle>
Which kind is Android?

A mobile, time-sharing system based on the Linux kernel.
</toggle>

---

## Interview cheatsheet

- Batch: throughput. Time-sharing: reaction. Real-time: deadline.
- Hard = failure, soft = annoying.
- Worst case, not average.
- Distributed ideas live on in Kubernetes and Spark.

## Where this leads

- [CPU Scheduling](/wiki/computer-science/cpu-scheduling): who gets the processor next?
- [Virtualisation](/wiki/computer-science/virtualisation): several systems on one computer
- [Batch Processing](/wiki/system-design/batch-processing) and [Stream Processing](/wiki/system-design/stream-processing): batch and real-time in data processing

Sources: [Phoronix on PREEMPT_RT in Linux 6.12](https://phoronix.com/news/Linux-6.12-Does-Real-Time). The programs were run in Python 3.13.
