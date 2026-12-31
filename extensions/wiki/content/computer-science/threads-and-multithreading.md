---
title: "Threads and Multithreading"
slug: "threads-and-multithreading"
section: "Computer Systems"
group: "Operating Systems"
order: 1013
icon: "🧵"
cover: "https://images.unsplash.com/photo-1644365977963-e96e883a8e74"
coverPosition: "50%"
---

<callout icon="🧵" color="orange_bg">
<b>A thread is one line of work inside a process. Several threads share the same memory, so they can help each other quickly and hurt each other just as quickly.</b>

- <b>Concurrency</b> is dealing with many things at once. <b>Parallelism</b> is doing many things at the same instant. One core can give you the first, never the second
- Threads help most when the work spends its time waiting, or when it can be split over several cores
- Because they share memory, two threads changing the same value need rules: [Race Conditions, Locks and Atomic Operations](/wiki/computer-science/race-conditions-locks-and-atomic-operations)
</callout>


<table-of-contents />

---

## In plain words

A process is a flat. Threads are the people living in it. They share the kitchen, the fridge and the front door key. Asking a flatmate to pass the salt is instant. Asking a neighbour in another flat means a walk and a knock.

Sharing has a price. If two flatmates both see one egg left and both plan an omelette, somebody will be unhappy.

Each person still has some private things: their own to-do list and their own place in the book they are reading. Threads do too: each has its own <b>stack</b>, registers and program counter.

Where the comparison stops: a flatmate who trips does not bring the building down. A crashing thread usually takes the whole process with it.

---

## Process or thread?

![Threads share the heap and the code, not the stack](cs-process-vs-threads.svg)

| | Process | Thread |
| --- | --- | --- |
| Memory | Private | Shared with the other threads |
| Cost to create | Higher | Lower |
| Switching | Slower, the memory map changes | Quicker, the map stays the same |
| Talking to each other | Pipes, sockets, shared memory | Just read the same variable |
| If one crashes | The others live on | The whole process usually dies |
| Good for | Isolation, safety, using many cores from Python | Shared data, many waiting tasks |

One correction to a common claim: switching between ordinary threads <b>does</b> involve the operating system. Only so-called user-level threads, described below, switch without it.

### Why bother with threads

- The program stays responsive: one thread draws the screen while another downloads.
- Work continues while something waits.
- Several cores can be used at once.
- Sharing data costs nothing extra.

---

## Concurrency and parallelism are not the same

![Taking turns, and truly at the same time](cs-concurrent-parallel.svg)

One chef cooking two dishes by switching between them is concurrent. Two chefs cooking one dish each is parallel. If the dishes mostly simmer by themselves, one chef is enough. If both need constant stirring, you need two chefs.

That gives a simple rule:

- Work that <b>waits</b> (network, disk): many threads on few cores are fine.
- Work that <b>calculates</b>: more threads than cores only adds switching.

---

## Worked example: the same four jobs, two kinds of work

```py
import time, os
from concurrent.futures import ThreadPoolExecutor, ProcessPoolExecutor

def waits(_):      time.sleep(0.3)                       # like a call to another service
def calculates(_): sum(i * i for i in range(4_000_000))  # pure CPU work

def timed(label, pool, job):
    t = time.perf_counter()
    if pool is None:
        for i in range(4): job(i)
    else:
        with pool(max_workers=4) as p: list(p.map(job, range(4)))
    print(f"{label:<28}{time.perf_counter() - t:5.2f} s")

if __name__ == "__main__":
    print("cores:", os.cpu_count())
    timed("waiting, one by one", None, waits)
    timed("waiting, 4 threads", ThreadPoolExecutor, waits)
    timed("calculating, one by one", None, calculates)
    timed("calculating, 4 threads", ThreadPoolExecutor, calculates)
    timed("calculating, 4 processes", ProcessPoolExecutor, calculates)
```

Output:

```text
cores: 2
waiting, one by one          1.20 s
waiting, 4 threads           0.30 s
calculating, one by one      0.98 s
calculating, 4 threads       0.85 s
calculating, 4 processes     0.46 s
```

Threads made the waiting jobs four times quicker and did nothing for the calculations. Processes did help, up to the number of cores.

### Why Python threads did not speed up the sums

Standard Python has a <b>global interpreter lock</b> (GIL): only one thread at a time may run Python code. While a thread waits for the network it lets go of the lock, so others can run. While it calculates it keeps hold of it.

Since version 3.13 there is a separate "free-threaded" build of Python without that lock. The normal download still has it. Java, Go, C++ and Rust never had such a lock, so their threads calculate in parallel.

---

## Who manages the threads?

| | Kernel threads | User-level threads |
| --- | --- | --- |
| Managed by | The operating system | A library or the language |
| Cost to create and switch | Higher | Very low |
| If one makes a blocking call | The others carry on | All may stop, unless the library is clever |
| Can use several cores | Yes | Only through kernel threads underneath |

There are three ways to connect the two:

| Model | How it maps | Used by |
| --- | --- | --- |
| Many-to-one | All user threads on one kernel thread | Early "green threads" |
| One-to-one | Each user thread gets a kernel thread | Linux, Windows, macOS, ordinary Java and Python threads |
| Many-to-many | Many user threads on a few kernel threads | Go's goroutines, Java's virtual threads |

The last one explains how a Go program can have a million goroutines. They are entries in a list, not a million kernel threads.

---

## Thread pools: do not hire per customer

Creating a thread for every request looks simple. Then a thousand requests arrive, and a thousand threads each reserve memory for a stack and fight for a few cores.

A <b>thread pool</b> hires a fixed team once and gives them a queue of jobs. The queue absorbs the rush and the team size protects the machine.

How big should the team be? A common starting point:

threads ≈ cores × (1 + waiting time ÷ calculating time)

```py
def pool_size(cores, wait_ms, cpu_ms): return round(cores * (1 + wait_ms / cpu_ms))
print("image resizing (all CPU):   ", pool_size(8, 0, 50))
print("web handler, waits for a DB:", pool_size(8, 45, 5))
```

Output:

```text
image resizing (all CPU):    8
web handler, waits for a DB: 80
```

Treat the result as a first guess and measure from there.

---

## Common mistakes

- <b>Sharing data without protection.</b> It works in testing and fails on a busy Monday.
- <b>Using threads for calculations in standard Python.</b> Use processes, or a library such as NumPy that does the heavy work outside the lock.
- <b>An unlimited pool or an unlimited queue.</b> Both turn a busy hour into a crash: [Producers, Consumers and Back Pressure](/wiki/computer-science/producers-consumers-and-back-pressure).
- <b>Forgetting that a thread died.</b> An error inside a thread can vanish quietly. Collect the result, and the error comes with it.

---

## Deep dive (interview Q&A)

<toggle>
What do threads of one process share, and what is private?

Shared: code, global data, heap, open files. Private: stack, registers, program counter.
</toggle>

<toggle>
When do more threads make a program slower?

When there are more busy threads than cores. The extra ones only add switching, cold caches and queueing for locks.
</toggle>

<toggle>
Why does a web server with 200 threads stop answering while its CPU is idle?

All 200 are waiting for something slow, such as a database. New requests queue behind them. Timeouts, a bigger pool or asynchronous I/O help: [Waiting Well: Blocking, Async I/O and Event Loops](/wiki/computer-science/waiting-well-blocking-async-i-o-and-event-loops).
</toggle>

<toggle>
What is the GIL, in one sentence?

A lock in standard Python that lets one thread at a time run Python code, so threads help with waiting but not with calculating.
</toggle>

<toggle>
Goroutine or thread?

A goroutine is far lighter. Many of them share a few kernel threads, and the Go runtime does the switching.
</toggle>

---

## Interview cheatsheet

- Threads share memory and are cheap. Processes are separate and safe.
- Waiting work: many threads. Calculating work: about one per core.
- Always use a pool with a limit, and a queue with a limit.
- Python: threads for I/O, processes for CPU.

## Where this leads

- [How to Scale a System](/wiki/system-design/how-to-scale-a-system): "how many requests can one server handle" starts with its pool size
- [Timeout, Retries, Circuit Breaker, Fallbacks & Service Discovery](/wiki/system-design/timeout-retries-circuit-breaker-fallbacks-service-discovery): a slow dependency that uses up all threads is the classic way for failures to spread
- [Race Conditions, Locks and Atomic Operations](/wiki/computer-science/race-conditions-locks-and-atomic-operations): how to share memory without damage

Sources: [Python threading](https://docs.python.org/3/library/threading.html), [free-threaded Python](https://docs.python.org/3/howto/free-threading-python.html). Timings are from a small Linux machine with the number of cores shown.
