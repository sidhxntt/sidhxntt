---
title: "Race Conditions, Locks and Atomic Operations"
slug: "race-conditions-locks-and-atomic-operations"
section: "Computer Systems"
group: "Operating Systems"
order: 1014
icon: "🚦"
cover: "https://images.unsplash.com/photo-1781550438544-b6163b082160"
coverPosition: "50%"
---

<callout icon="🚦" color="red_bg">
<b>When two workers change the same thing at the same time, one change can vanish. Locks and atomic operations make them take turns.</b>

- The bug is called a <b>race condition</b>: the result depends on who gets there first
- A <b>mutex</b> lets one in at a time. A <b>semaphore</b> lets N in. A <b>read/write lock</b> lets many readers in, or one writer
- For a single number, an <b>atomic</b> operation is simpler and quicker than a lock
</callout>


<table-of-contents />

---

## In plain words

There is one shared notebook that says "stock: 1". Asha reads it, sees 1, and walks off to pack the item. Before she writes 0, Ben reads it, also sees 1, and packs one too. You have sold something you do not have.

Nobody made a mistake alone. The problem is the gap between <b>looking</b> and <b>writing down</b>.

The fix is a rule such as "whoever holds the pen may look and write, everybody else waits". That pen is a <b>lock</b>.

Where the comparison stops: people notice each other. Threads do not. If one thread ignores the lock, nothing stops it.

---

## A race, step by step

`count = count + 1` looks like one action. For the CPU it is three: read, add, write.

![Two additions, one of them lost](cs-lost-update.svg)

### Worked example: lose some updates for real

Two threads each add one, a million times. The right answer is 2,000,000. The same program is run three ways.

```bash
cat > race.c <<'C'
#include <pthread.h>
#include <stdatomic.h>
#include <stdio.h>
#define N 1000000
volatile long plain = 0; long guarded = 0; atomic_long atom = 0;
pthread_mutex_t m = PTHREAD_MUTEX_INITIALIZER;
void *w_plain(void *_){ for (int i=0;i<N;i++) plain = plain + 1; return 0; }
void *w_lock (void *_){ for (int i=0;i<N;i++){ pthread_mutex_lock(&m); guarded++; pthread_mutex_unlock(&m);} return 0; }
void *w_atom (void *_){ for (int i=0;i<N;i++) atomic_fetch_add(&atom, 1); return 0; }
void go(void *(*f)(void*)){ pthread_t a,b; pthread_create(&a,0,f,0); pthread_create(&b,0,f,0); pthread_join(a,0); pthread_join(b,0); }
int main(void){
  go(w_plain); go(w_lock); go(w_atom);
  printf("no protection: %s\n", plain == 2*N ? "2000000 (lucky)" : "less than 2000000, updates were lost");
  printf("with a mutex:  %ld\n", guarded);
  printf("atomic add:    %ld\n", atom);
}
C
gcc -O1 -pthread -o race race.c && ./race
```

Output:

```text
no protection: less than 2000000, updates were lost
with a mutex:  2000000
atomic add:    2000000
```

The unprotected total is different on every run. That is what makes races so unpleasant: the test passes, and the live system does not.

---

## The words

- <b>Shared resource:</b> anything more than one worker can change. A variable, a file, a row.
- <b>Critical section:</b> the lines that touch it. Keep them few.
- <b>Mutual exclusion:</b> only one worker in the critical section at a time.
- <b>Atomic:</b> happens completely or not at all. Nobody can see it half done.

A good solution has three properties: only one is inside, someone waiting does get in if the room is free, and nobody waits for ever. Waiting for ever while others keep getting in is <b>starvation</b>.

---

## The tools

### Mutex: one key

```py
import threading, time
stock, sold, lock = 5, [], threading.Lock()

def buy(name):
    global stock
    with lock:                       # take the key, give it back at the end, even after an error
        if stock > 0:
            time.sleep(0.001)        # a real gap between looking and writing
            stock -= 1
            sold.append(name)

ts = [threading.Thread(target=buy, args=(f"c{i}",)) for i in range(20)]
[t.start() for t in ts]; [t.join() for t in ts]
print("stock", stock, "| sold", len(sold))
```

Output:

```text
stock 0 | sold 5
```

Remove the `with lock:` line and more than five get sold.

A <b>re-entrant</b> lock (`RLock`) may be taken again by the thread that already holds it, which helps when one protected function calls another.

### Semaphore: N tickets

A <b>semaphore</b> is a counter. Taking a ticket subtracts one, giving it back adds one, and at zero you wait. Use it to limit how many run at once, for example at most three calls to a slow service.

```py
import threading, time
tickets, now, most, guard = threading.Semaphore(3), 0, 0, threading.Lock()

def call_service():
    global now, most
    with tickets:
        with guard: now += 1; most = max(most, now)
        time.sleep(0.02)
        with guard: now -= 1

ts = [threading.Thread(target=call_service) for _ in range(12)]
[t.start() for t in ts]; [t.join() for t in ts]
print("12 callers, most at the same time:", most)
```

Output:

```text
12 callers, most at the same time: 3
```

A semaphore with one ticket looks like a mutex, but a mutex has an owner: only the thread that locked it should unlock it. A semaphore ticket can be returned by anyone, so it can also be used as a signal between threads.

### Read/write lock: many readers or one writer

Readers do not disturb each other. Only writing needs peace and quiet.

| Already inside | A reader arrives | A writer arrives |
| --- | --- | --- |
| Nobody | Enters | Enters |
| Readers | Enters | Waits |
| A writer | Waits | Waits |

It pays off when reads are frequent and take a while. With short sections a plain mutex is often faster, because the bookkeeping is lighter. A steady stream of readers can starve the writer, so many versions let a waiting writer go first.

### Condition variable: wake me when it changes

A thread that waits for "there is something in the box" should not keep checking. A <b>condition variable</b> lets it sleep until another thread says "look again". It must always re-check after waking, because someone else may have been quicker.

### Atomic operations: no lock at all

The CPU has special instructions that read, change and write in one unbreakable step. The most general is <b>compare-and-swap</b> (CAS): "if the value is still what I saw, replace it, and tell me whether it worked".

![Flow diagram: Read value: 7, Work out the new value: 8, Is it still 7?, Write 8. Done](diagram:flow-31630657d984.svg)

Keep this loop in mind. The same idea, "write only if nothing changed since I looked", protects rows in databases and files in cloud storage. It is called <b>optimistic</b> locking. A mutex is <b>pessimistic</b>: it assumes trouble and blocks everybody first.

---

## Which one do I use?

| You need to | Use |
| --- | --- |
| Add to a counter, set a flag | Atomic operation |
| Change several things together | Mutex |
| Limit how many run at once | Semaphore |
| Read often, write rarely | Read/write lock |
| Wait until something happens | Condition variable, or better a queue |
| Avoid all of this | Do not share: give each worker its own data and pass messages |

The last row is the best one. The safest shared variable is the one you removed.

---

## Common mistakes

- <b>Check, then act.</b> `if file does not exist: create it` has a gap in the middle. Ask for both in one step.
- <b>Holding a lock while waiting for a network.</b> Everyone queues behind your slowest call.
- <b>Protecting the write and not the read.</b> A reader can see half-finished data.
- <b>Two locks in different orders.</b> That is how everything freezes: [Deadlocks](/wiki/computer-science/deadlocks).
- <b>Fixing a race with a sleep.</b> It hides the problem until the machine is busy.

---

## Deep dive (interview Q&A)

<toggle>
What is a race condition?

Two or more workers use shared data at the same time, at least one of them writes, and the result depends on the timing.
</toggle>

<toggle>
Mutex or semaphore?

A mutex guards something for one owner at a time. A semaphore counts permits and limits how many get in. It can also be used to signal.
</toggle>

<toggle>
Is `i++` atomic?

Usually not. It is read, add, write. Use an atomic type or a lock.
</toggle>

<toggle>
What is a spinlock, and when does it make sense?

A lock that keeps checking in a tight loop and does not sleep. It is good when the wait is shorter than the cost of going to sleep, mostly inside kernels, and wasteful otherwise.
</toggle>

<toggle>
How does optimistic locking work?

Read the value with its version, do the work, write only if the version is unchanged. On a clash, start again. It shines when clashes are rare.
</toggle>

<toggle>
Do I need locks in single-threaded JavaScript?

Not for one uninterrupted block of code. Yes, in spirit, across an `await`: other code runs in the gap, so a value you checked earlier may have changed.
</toggle>

---

## Interview cheatsheet

- Find the shared data, then the critical section, then pick the smallest tool that protects it.
- Mutex 1, semaphore N, read/write lock many or one.
- CAS: "change it only if it is still what I saw".
- Keep locks short, always in the same order, never across a network call.
- Best answer of all: do not share.

## Where this leads

- [Database Locking & Concurrency](/wiki/system-design/database-locking-concurrency): the same locks, held on rows
- [Database Isolation Levels](/wiki/system-design/database-isolation-levels): which races a database allows, by name
- [Design a Flash Sale (Inventory System)](/wiki/system-design/design-a-flash-sale-inventory-system): selling the last item once, with thousands trying

Sources: [Python threading](https://docs.python.org/3/library/threading.html). All programs were run on a two-core Linux machine.
