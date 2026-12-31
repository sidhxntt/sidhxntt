---
title: "How a Computer Works: CPU, Memory and Instructions"
slug: "how-a-computer-works-cpu-memory-and-instructions"
section: "Computer Systems"
group: "Computer Basics"
order: 1003
icon: "🖥️"
cover: "https://images.unsplash.com/photo-1766941234616-ba978cb000e3"
coverPosition: "50%"
---

<callout icon="🖥️" color="purple_bg">
<b>A computer fetches a tiny instruction from memory, does it, and moves to the next one, billions of times a second.</b> Everything you see on the screen is built from that loop.

- The <b>CPU</b> does the work, <b>memory</b> holds what is being worked on, <b>storage</b> keeps things when the power is off
- One instruction does almost nothing: add two numbers, copy a value, jump to another place
- A program is slow for one of four reasons: it waits for the CPU, for memory, for a disk or for the network. Find out which before you fix anything
</callout>


<table-of-contents />

---

## In plain words

Imagine a cook in a small kitchen, following a recipe book.

- The <b>cook</b> is the processor (CPU). Very quick, but does one small step at a time.
- The <b>worktop</b> is memory (RAM). Small, right in front of the cook, cleared at the end of the day.
- The <b>pantry</b> down the hall is the disk. Huge, keeps everything overnight, but every trip takes time.
- The <b>supplier across town</b> is the network. Endless stock, slow delivery.
- The <b>recipe</b> is the program: a list of tiny steps.

A good kitchen keeps the cook busy. Most of the time a slow kitchen is not a slow cook, it is a cook standing around waiting for something from the pantry.

Where the comparison stops: a cook understands the dish. A CPU has no idea what it is making. It follows steps, including wrong ones, exactly.

---

## The four layers of a computer system

| Layer | What it is | Examples |
| --- | --- | --- |
| People | Whoever is using it | You |
| Application software | Programs that do a job you care about | Browser, word processor, game |
| System software | Programs that run the machine for other programs | Operating system, drivers, compilers |
| Hardware | The physical parts | CPU, memory, disk, keyboard, screen |

Each layer only talks to the one next to it. Your browser does not know which brand of disk you own. It asks the operating system, and that is what makes software portable: [What an Operating System Does](/wiki/computer-science/what-an-operating-system-does).

---

## The parts that matter

![The parts of a computer and the paths between them](cs-computer-parts.svg)

| Part | Job |
| --- | --- |
| Control unit | Reads the next instruction and tells the other parts what to do |
| ALU (arithmetic logic unit) | Adds, subtracts, compares |
| Registers | A few dozen tiny slots inside the CPU, each holding one value |
| Program counter | A special register with the address of the next instruction |
| Cache | A small, very fast copy of recently used memory |
| RAM | Working memory. Every byte has a number, its <b>address</b> |
| Bus | The wires that carry data between the parts |

Programs and data sit in the same memory, side by side. That idea, called the <b>stored program</b> or von Neumann design, is why one machine can be a calculator now and a game a second later: you load different bytes.

---

## The loop that never stops

![Fetch, decode, execute, repeat](cs-instruction-cycle.svg)

1. <b>Fetch.</b> Read the instruction at the address held in the program counter.
2. <b>Decode.</b> Work out what it means and which registers it needs.
3. <b>Execute.</b> Do it: add, compare, read memory, write memory.
4. <b>Move on.</b> The program counter goes to the next instruction, or somewhere else if the instruction was a jump.

An `if` in your code is a jump that is taken or not. A `for` loop is a jump back to the top. There is nothing else hidden inside.

### See it for yourself

Python does not run on the CPU directly. It turns your code into small steps of its own, called <b>bytecode</b>, which look a lot like CPU instructions.

```py
import dis

def total(price, qty):
    if qty > 10:
        price = price - 5
    return price * qty

for i in dis.get_instructions(total):
    print(f"{i.offset:>3} {i.opname:<24} {i.argrepr}")
```

Output:

```text
  0 RESUME                   
  2 LOAD_FAST                qty
  4 LOAD_CONST               10
  6 COMPARE_OP               bool(>)
 10 POP_JUMP_IF_FALSE        to L1
 14 LOAD_FAST                price
 16 LOAD_CONST               5
 18 BINARY_OP                -
 22 STORE_FAST               price
 24 LOAD_FAST_LOAD_FAST      price, qty
 26 BINARY_OP                *
 30 RETURN_VALUE
```

Read down the list: load a value, load another, compare them, jump if false. Your three readable lines became a list of tiny moves. The exact names change between Python versions.

---

## Clock speed, cores and why faster got hard

A CPU has a clock that ticks, for example, 3 billion times a second (3 GHz). A simple instruction takes about one tick, and modern CPUs overlap several at once.

For decades the clock simply got faster every year. That stopped around the mid 2000s, because a faster clock makes more heat than a small chip can get rid of. So manufacturers did something else: they put several CPUs on one chip, called <b>cores</b>.

This matters to you. A second core does not make one task faster. It lets two tasks run at once, but only if the program was written to split the work: [Threads and Multithreading](/wiki/computer-science/threads-and-multithreading).

| Trick | What it does | In the kitchen |
| --- | --- | --- |
| Pipelining | Starts the next instruction before the last one has finished | Water boils while you chop |
| Branch prediction | Guesses which way an `if` will go and starts early | Preheating the oven because it is usually pizza |
| Several cores | Runs separate streams of work at the same time | More cooks |
| Vector instructions | Applies one operation to many numbers at once | A cutter that slices eight carrots |

---

## Which part is your program waiting for?

Every slow program is limited by one thing at a time. That limit has a name.

| The work is... | It spends its time | Typical example | What helps | What does not help |
| --- | --- | --- | --- | --- |
| CPU bound | Calculating | Video encoding, hashing, training a model | Better algorithm, more cores, faster CPU | More memory |
| Memory bound | Waiting for RAM | Huge joins, walking through scattered objects | Smaller data, data kept close together | A faster clock |
| Disk bound | Waiting for storage | Scanning a table that does not fit in memory | Indexes, caching, faster disks | More cores |
| Network bound | Waiting for another machine | A page that calls five services | Fewer trips, doing the calls at the same time | A bigger server |

Disk and network waiting are often grouped as <b>I/O bound</b> (I/O means input and output).

### Worked example: spot the difference

Two functions that both take a while. The trick is to compare <b>wall time</b> (what your watch shows) with <b>CPU time</b> (how long the CPU was really busy).

```py
import time

def measure(name, fn):
    w, c = time.perf_counter(), time.process_time()
    fn()
    wall, cpu = time.perf_counter() - w, time.process_time() - c
    print(f"{name:<14} wall {wall:.2f}s  cpu {cpu:.2f}s  busy {cpu / wall:.0%}")

measure("calculating", lambda: sum(i * i for i in range(5_000_000)))
measure("waiting", lambda: time.sleep(0.5))      # stands in for a network call
```

Output:

```text
calculating    wall 0.27s  cpu 0.27s  busy 100%
waiting        wall 0.50s  cpu 0.00s  busy 0%
```

Busy near 100% means the CPU is the limit, so better code or more cores will help. Busy near 0% means the program is waiting, so the cure is to wait less or wait for several things together: [Waiting Well: Blocking, Async I/O and Event Loops](/wiki/computer-science/waiting-well-blocking-async-i-o-and-event-loops).

On Linux, `top` shows the same split: a high `us` figure is calculating, a high `wa` figure is waiting for disks.

---

## Common mistakes

- <b>Buying a bigger CPU for a waiting problem.</b> If the CPU is 5% busy, a faster one changes nothing.
- <b>Counting cores as speed.</b> A program that uses one core is no quicker on 64 of them.
- <b>Confusing memory and storage.</b> "16 GB of memory" is the worktop. "512 GB of storage" is the pantry.

---

## Deep dive (interview Q&A)

<toggle>
What happens, step by step, when the CPU runs one instruction?

It reads the instruction at the address in the program counter, decodes it, carries it out using registers and the ALU, stores the result, and sets the program counter to the next address.
</toggle>

<toggle>
Why have registers when there is already RAM?

Distance and size. A register answers within a single tick. RAM can take a few hundred ticks. The CPU copies values into registers, works on them there and writes the result back.
</toggle>

<toggle>
Why did processors stop getting faster clocks?

Heat. Power use rises steeply with clock speed, and a small chip can only shed so much. Extra transistors went into more cores and bigger caches instead.
</toggle>

<toggle>
A service is slow and its CPU sits at 8%. Where do you look?

At what it is waiting for: the database, another service, a disk, a lock or an exhausted connection pool. Adding CPU will not help.
</toggle>

<toggle>
If I double the cores, does my program run twice as fast?

Only the part that can be split. If 20% of the work must happen in order, the speed-up can never pass 5 times, no matter how many cores you add. This is Amdahl's law.
</toggle>

---

## Interview cheatsheet

- Fetch, decode, execute, repeat.
- "Is it CPU bound or I/O bound?" is the first question about any slow program.
- CPU bound: more cores, better algorithm. I/O bound: fewer waits, more waiting at the same time.
- Memory is quick and forgets. Storage is slow and remembers.
- Amdahl's law: the part you cannot split sets the limit.

## Where this leads

- [How to Scale a System](/wiki/system-design/how-to-scale-a-system): choosing between a bigger machine and more machines starts with knowing which part is full
- [Latency](/wiki/system-design/latency) and [Throughput](/wiki/system-design/throughput): both are about where the time goes
- [Resource Estimation](/wiki/system-design/resource-estimation): turns "how busy is one server" into "how many servers"

Sources: [Python dis module](https://docs.python.org/3/library/dis.html). The timings are from a small Linux machine, so yours will differ.
