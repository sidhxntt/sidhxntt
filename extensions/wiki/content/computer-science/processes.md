---
title: "Processes"
slug: "processes"
section: "Computer Systems"
group: "Operating Systems"
order: 1011
icon: "🏃"
cover: "https://images.unsplash.com/photo-1759943919276-8ae0215a2a0b"
coverPosition: "50%"
---

<callout icon="🏃" color="green_bg">
<b>A program is a recipe on the shelf. A process is that recipe being cooked right now, with its own worktop and ingredients.</b>

- Each process has its own private memory. One cannot look into another's
- The system switches between processes so quickly that they all seem to run at once
- That separation is safe but costs something: more memory, slower switching, and extra effort to share data
</callout>


<table-of-contents />

---

## In plain words

The same cake recipe can be used in three kitchens at the same time. The recipe is one <b>program</b>. The three cakes in progress are three <b>processes</b>. A mess in one kitchen does not ruin the others.

A cook who has to make several dishes writes a note before stepping away: "onions done, rice has 4 minutes left". When he returns he reads the note and carries on. The operating system keeps exactly such a note for every process.

Where the comparison stops: a real kitchen has one cook per dish at most times. A computer may have eight cores and four hundred processes, nearly all of them asleep.

---

## What a process is made of

![The private memory of one process](cs-process-memory.svg)

| Part | Holds | Grows? |
| --- | --- | --- |
| Text (code) | The program's instructions, read only | No |
| Data | Global and static variables | No |
| Heap | Memory you ask for while running: objects, lists | Yes |
| Stack | One frame per function call: parameters, local variables, where to return to | Yes, and shrinks when functions return |

Endless recursion fills the stack: that is a <b>stack overflow</b>. Never letting go of heap memory is a <b>memory leak</b>.

Besides memory, a process has an id number (PID), an owner, open files, and the CPU's registers, including the program counter that says which instruction comes next.

### The note the OS keeps: the PCB

The <b>process control block</b> is the kernel's record of one process: its id and state, saved registers and program counter, priority, memory map, open files and accounting. Without it a paused process could never continue.

---

## The life of a process

![The states of a process](cs-process-states.svg)

- <b>New:</b> being created.
- <b>Ready:</b> could run, waiting for a CPU.
- <b>Running:</b> on a CPU at this moment.
- <b>Waiting</b> (blocked): needs something first, such as a disk, a reply or a key press.
- <b>Terminated:</b> finished or stopped.

A simpler model has only two states, running and not running. It is not useful in practice, because it cannot tell "wants the CPU" from "would not know what to do with it".

To support this the OS keeps queues: a <b>ready queue</b> for those that can run, and one <b>waiting queue</b> per device or event. Old textbooks add a <b>job queue</b> of everything waiting to be admitted to memory.

### Three schedulers from the textbooks

| Scheduler | Decides | Today |
| --- | --- | --- |
| Long-term | Which jobs are let into memory | Mostly gone from laptops, alive in batch and cluster systems |
| Medium-term | Which processes are moved out to disk for a while | Replaced by moving single pages of memory |
| Short-term | Who gets the CPU next, many times a second | The one people mean by "the scheduler": [CPU Scheduling](/wiki/computer-science/cpu-scheduling) |

---

## Context switch: the cost of juggling

To swap one process for another the kernel:

1. saves the registers and program counter of the first into its PCB,
2. picks the next one,
3. switches to that process's memory map,
4. loads its registers and jumps to where it stopped.

The switch itself takes a few microseconds or less. The hidden cost is larger: the CPU caches are full of the old process's data, so the new one runs slowly until they refill. A machine that switches too often is busy and gets little done.

---

## Creating a process: fork

On Linux and macOS a process makes a copy of itself with `fork`. Both copies continue from the same line. The only difference is the answer they get: the parent receives the child's id, the child receives 0.

```py
import os
stock = 10
pid = os.fork()
if pid == 0:                                   # this branch is the child
    stock -= 3
    print("child  sees", stock, flush=True)
    os._exit(0)
os.waitpid(pid, 0)                             # the parent waits for the child to finish
print("parent sees", stock)
```

Output:

```text
child  sees 7
parent sees 10
```

The child changed <b>its own</b> copy. The parent still has 10. That is process isolation in five lines.

Copying gigabytes for every fork would be slow, so the kernel cheats: both share the same memory pages until one of them writes, and only that page is copied. This is <b>copy-on-write</b>. After forking, a child usually calls `exec` to replace itself with a different program. That is how your shell starts every command.

A child that has finished but whose parent never asked for the result is a <b>zombie</b>. It uses no CPU, only a slot in the process table. A child whose parent died first is an <b>orphan</b> and is adopted by the first process of the system.

---

## How separate processes talk

Private memory is safe but lonely. The ways to exchange data are called <b>inter-process communication</b> (IPC).

| Way | Works like | Good for |
| --- | --- | --- |
| Pipe | A hose from one program's output to another's input | `cat log \| grep error` |
| Socket | A phone line, also between machines | Services, databases |
| Message queue | A shared letterbox | Handing over jobs |
| Shared memory | One whiteboard both can write on | Large data at full speed. You must take turns yourself |
| Signal | A tap on the shoulder | "Please stop" (`SIGTERM`), "stop now" (`SIGKILL`) |
| File | A note left on the table | Simple, slow, easy to inspect |

All of these are one of two ideas: <b>passing messages</b> (send a copy) or <b>sharing memory</b> (look at the same bytes).

```py
from multiprocessing import Process, Queue

def worker(orders, done):
    while (n := orders.get()) is not None:
        done.put((n, n * n))

if __name__ == "__main__":
    orders, done = Queue(), Queue()
    p = Process(target=worker, args=(orders, done)); p.start()
    for n in (3, 4, 5): orders.put(n)
    orders.put(None)                            # tells the worker to go home
    print(sorted(done.get() for _ in range(3)))
    p.join()
```

Output:

```text
[(3, 9), (4, 16), (5, 25)]
```

---

## Common mistakes

- <b>Expecting a global variable to be shared.</b> After a fork each process has its own.
- <b>Killing with -9 first.</b> `kill` asks politely and lets the program clean up. `kill -9` does not.
- <b>Starting one process per request without a limit.</b> Memory runs out long before the CPU does.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between a program and a process?

A program is a file. A process is a running copy with its own memory, state and id. One program can have many processes.
</toggle>

<toggle>
What happens in a context switch, and why does it cost time?

Registers are saved, the memory map is changed and the next registers are loaded. The larger cost is that the caches no longer hold useful data.
</toggle>

<toggle>
Process or thread for isolating untrusted work?

Process. A crash or a bad write stays inside it. Threads share memory, so one can damage all.
</toggle>

<toggle>
What is a zombie process, and how do you remove one?

A finished child whose result was never collected. Fix or restart the parent. The zombie itself cannot be killed, because it is already dead.
</toggle>

<toggle>
How do web servers use processes?

Many start a fixed number of worker processes, often about one per core. A crash loses one worker, and the parent starts another.
</toggle>

---

## Interview cheatsheet

- Program = file. Process = running copy with private memory.
- Ready means "waiting for the CPU". Waiting means "waiting for something else".
- Context switch = save, pick, switch map, load, plus cold caches.
- Processes are isolated and heavier, threads are light and share everything.
- Talk by messages when you can, share memory when you must.

## Where this leads

- [Micro-services and Monolithic Architecture](/wiki/system-design/micro-services-and-monolithic-architecture): splitting a system into services is process isolation on a larger scale
- [Synchronous Communication](/wiki/system-design/synchronous-communication): what changes when the other process is on another machine
- [Threads and Multithreading](/wiki/computer-science/threads-and-multithreading): the lighter alternative inside one process

Sources: [fork manual](https://man7.org/linux/man-pages/man2/fork.2.html). All examples were run on Linux.
