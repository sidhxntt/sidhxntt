---
title: "Virtual Memory and Page Replacement"
slug: "virtual-memory-and-page-replacement"
section: "Computer Systems"
group: "Operating Systems"
order: 1018
icon: "🪄"
cover: "https://images.unsplash.com/photo-1715498015264-6da4ea46648c"
coverPosition: "50%"
---

<callout icon="🎩" color="green_bg">
<b>Programs may ask for more memory than there is. The operating system only hands it over when somebody really touches it, and if it gets tight, it quietly puts something away.</b>

- <b>Page fault:</b> "this page is not here at the moment". Usually harmless and quick, sometimes a trip to the disk
- <b>Replacement:</b> throw out what has not been used for the longest time (LRU, or something similar)
- <b>Thrashing:</b> only packing and unpacking, no more working. You notice it because everything stands still
</callout>


<table-of-contents />

---

## In plain words

Your desk has room for ten folders. In the cellar there are a thousand.

- You need folder 27. Not on the table? Down to the cellar, fetch it. That is a <b>page fault</b>.
- The table is full? Then something has to go. You take the one that you have not opened for the longest time.
- Was something written in it? Then take it back down to the cellar. If not, the copy down there is still right, and you can simply throw it away.

As long as you mainly work with eight folders at a time, everything goes smoothly. But if a task needs <b>twelve at the same time</b>, you spend the whole day on the stairs. This is <b>thrashing</b>.

Where the comparison stops: the way to the cellar takes a hundred times as long as reaching across the table. For the computer it is a factor of about a <b>thousand</b> with an SSD and a hundred thousand with a spinning disk.

---

## Promised is not given

```py
import mmap, resource
def used(): return int(next(l for l in open("/proc/self/status") if l.startswith("VmRSS")).split()[1]) // 1024
def faults(): return resource.getrusage(resource.RUSAGE_SELF).ru_minflt
start = used(); f0 = faults()
m = mmap.mmap(-1, 400 * 2**20)
print(f"asked for 400 MB: really used +{used() - start} MB, page faults +{faults() - f0}")
f0 = faults()
for i in range(0, 100 * 2**20, 4096): m[i] = 1                 # touch 100 MB, one byte per page
print(f"touched 100 MB:   really used +{used() - start} MB, page faults: {'one per page' if faults() - f0 > 25000 else 'fewer, because large pages were used'}")
```

Output:

```text
asked for 400 MB: really used +1 MB, page faults +1
touched 100 MB:   really used +101 MB, page faults: one per page
```

This is <b>demand paging</b>: only on demand. That is why `top` shows two numbers per program: <b>VIRT</b> (promised) and <b>RES</b> (really in memory). Only the second is interesting.

### Three kinds of page fault

| | What happens | Duration (roughly) |
|---|---|---|
| <b>Minor</b> | Page is new or already somewhere in memory. Enter it in the table | Under a thousandth of a millisecond to a few |
| <b>Major</b> | Must be fetched from the disk | 0.1 ms (SSD) to 10 ms (hard disk) |
| <b>Invalid</b> | Access forbidden | Program is ended: segmentation fault |

![What happens if a page is missing](cs-page-fault-steps.svg)

---

## Useful tricks with it

- <b>Copy on write:</b> `fork` does not copy anything. Parent and child share all the pages, marked read-only. Only when one of them writes is this <b>one</b> page copied. That is how Redis makes a snapshot of its data while it carries on working.
- <b>Files as memory</b> (`mmap`): a file appears as an area of memory. Reading = page fault = fetched from the disk.
- <b>Sharing:</b> fifty programs, one library, one copy in memory: [From Source Code to a Running Program: Compile, Link, Load](/wiki/computer-science/from-source-code-to-a-running-program-compile-link-load).
- <b>Page cache:</b> memory that nobody needs holds copies of files. So "only 200 MB free" under Linux is no cause for alarm. Look at <b>available</b>, not at <b>free</b>: [Files and File Systems](/wiki/computer-science/files-and-file-systems).

```py
import os
data = bytearray(200 * 2**20)
for i in range(0, len(data), 4096): data[i] = 1
def private(): return sum(int(l.split()[1]) for l in open("/proc/self/smaps_rollup") if l.startswith("Private_Dirty")) // 1024
r, w = os.pipe()
if os.fork() == 0:
    a = private()
    for i in range(0, 50 * 2**20, 4096): data[i] = 2
    os.write(w, f"child has the 200 MB, but of its own: {a} MB. After changing 50 MB: {private()} MB".encode()); os._exit(0)
os.wait(); print(os.read(r, 200).decode())
```

Output:

```text
child has the 200 MB, but of its own: 0 MB. After changing 50 MB: 50 MB
```

---

## Which page has to go?

Three places on the table, one sequence of requests:

![The same requests, three methods. Red: page fault](cs-page-replacement.svg)

```py
def simulate(refs, frames, rule):
    mem, faults, used, came = [], 0, {}, {}
    for t, p in enumerate(refs):
        if p not in mem:
            faults += 1
            if len(mem) == frames:
                if rule == "FIFO": out = min(mem, key=lambda q: came[q])
                if rule == "LRU":  out = min(mem, key=lambda q: used[q])
                if rule == "OPT":  out = max(mem, key=lambda q: refs.index(q, t) if q in refs[t:] else 10**9)
                mem.remove(out)
            mem.append(p); came[p] = t
        used[p] = t
    return faults
refs = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1]
print("page faults with 3 frames:", {r: simulate(refs, 3, r) for r in ("FIFO", "LRU", "OPT")})
b = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5]
print("FIFO, other sequence: 3 frames ->", simulate(b, 3, "FIFO"), "faults, 4 frames ->", simulate(b, 4, "FIFO"), "faults")
print("LRU,  other sequence: 3 frames ->", simulate(b, 3, "LRU"), "faults, 4 frames ->", simulate(b, 4, "LRU"), "faults")
```

Output:

```text
page faults with 3 frames: {'FIFO': 15, 'LRU': 12, 'OPT': 9}
FIFO, other sequence: 3 frames -> 9 faults, 4 frames -> 10 faults
LRU,  other sequence: 3 frames -> 10 faults, 4 frames -> 8 faults
```

| Method | Throws out | Good | Bad |
|---|---|---|---|
| <b>FIFO</b> | The one that has been there longest | Simple | Also throws out what is constantly used |
| <b>LRU</b> | Not used for the longest time | Close to the best | Noting the time of every access is too expensive |
| <b>Optimal</b> | Needed latest in the future | The best possible | You would have to know the future. Only a yardstick |
| <b>Clock</b> | Second chance: "used recently?" | Almost as good as LRU, cheap | Inexact |

Look at the second line: with FIFO, <b>more</b> memory led to <b>more</b> faults. This is called <b>Belady's anomaly</b>. LRU cannot do that.

### The clock: how it is really done

Every page has one bit that the hardware sets on access. A hand goes round in a circle: bit is 1? Set it to 0, go on (second chance). Bit is 0? Out.

```py
def clock(refs, frames):
    page, bit, hand, faults = [None] * frames, [0] * frames, 0, 0
    for p in refs:
        if p in page: bit[page.index(p)] = 1; continue
        faults += 1
        while bit[hand]: bit[hand] = 0; hand = (hand + 1) % frames
        page[hand], bit[hand] = p, 1; hand = (hand + 1) % frames
    return faults
print("clock:", clock([7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1], 3), "faults")
```

Output:

```text
clock: 14 faults
```

Linux uses a refined version with several lists ("active" and "inactive"). Databases have the same problem with their own page memory, and caches too: [LRU Lists and Time to Live](/wiki/computer-science/lru-lists-and-time-to-live), [Invalidation , Freshness, Eviction & Sizing](/wiki/system-design/invalidation-freshness-eviction-sizing).

---

## Thrashing

```py
import random
r = random.Random(0)
def share(programs, frames=1000, need=120, n=4000):              # each program works with 120 pages
    per = frames // programs; faults = 0; mem = []
    for i in range(n + 3000):
        if i == 3000: faults = 0                                  # the first loading does not count
        p = r.randrange(need)
        if p in mem: mem.remove(p)
        else:
            faults += 1
            if len(mem) >= per: mem.pop(0)
        mem.append(p)
    f = faults / n; return per, f, 1 / (1 + f * 1000)                 # a fault costs as much as 1,000 accesses
for k in (4, 7, 8, 9, 10, 14):
    per, f, use = share(k); print(f"{k:>2} programs, {per:>3} frames each: {f:>5.1%} faults, processor really working {use:>4.0%} of the time")
```

Output:

```text
 4 programs, 250 frames each:  0.0% faults, processor really working 100% of the time
 7 programs, 142 frames each:  0.0% faults, processor really working 100% of the time
 8 programs, 125 frames each:  0.0% faults, processor really working 100% of the time
 9 programs, 111 frames each:  7.5% faults, processor really working   1% of the time
10 programs, 100 frames each: 16.2% faults, processor really working   1% of the time
14 programs,  71 frames each: 41.2% faults, processor really working   0% of the time
```

Between 8 and 9 programs it tips over. Not gradually, but like a cliff. The fateful thing: the processor is now mostly <b>idle</b> (it is waiting for the disk). An old operating system thought "there is still room" and started even more programs.

- <b>Working set:</b> the pages that a program needs at the moment. If they all fit, everything is fine.
- <b>Remedies:</b> fewer programs, more memory, or stop one completely.

---

## Swap, and when even that is not enough

<b>Swap</b> is an area on the disk for pages that do not belong to any file. Good for things that are hardly ever touched. Terrible if something important ends up there.

- <b>Databases and Elasticsearch</b> are often run without swap, or with `swappiness` set low. Better a clear error than mysterious slowness.
- <b>Kubernetes</b> for a long time required swap to be switched off.
- <b>Out-of-memory killer:</b> if nothing helps any more, Linux chooses a program and ends it. In the log it says "Out of memory: Killed process". In a container with a memory limit: exit code <b>137</b> (= 128 + 9, signal 9).

If a service disappears for no visible reason, look for exactly this: `dmesg | grep -i "killed process"`.

---

## Common mistakes

- <b>Considering every page fault bad.</b> Only the major ones hurt.
- <b>Taking VIRT for memory use.</b>
- <b>Worrying about little "free" memory.</b>
- <b>Creating huge swap instead of memory.</b> It does not make anything quicker, it only postpones the end.
- <b>Setting the JVM heap larger than the container's limit.</b> → 137.

---

## Deep dive (interview Q&A)

<toggle>
What is virtual memory?

A layer that gives every process its own large address space. Pages lie in memory or on the disk, and are fetched when needed.
</toggle>

<toggle>
What happens in a page fault?

The processor interrupts the program, the operating system checks whether the access is allowed, looks for a free frame (or clears one), loads the page, updates the table, and repeats the instruction.
</toggle>

<toggle>
What is thrashing?

A state in which more time is spent on moving pages than on working, because the working sets do not fit into memory.
</toggle>

<toggle>
What is Belady's anomaly?

With FIFO more frames can lead to more page faults. LRU and the optimal method are not affected.
</toggle>

<toggle>
Why does nobody use exact LRU for pages?

Because every single memory access would have to be recorded. Instead an approximation with a reference bit is used.
</toggle>

<toggle>
What is copy on write?

Shared pages are only copied when somebody writes to them. This makes fork quick.
</toggle>

---

## Interview cheatsheet

- Given only when touched.
- Minor quick, major slow, invalid deadly.
- FIFO < clock ≈ LRU < optimal.
- Working set > memory = thrashing.
- 137 = memory limit exceeded.

## Where this leads

- [LRU Lists and Time to Live](/wiki/computer-science/lru-lists-and-time-to-live): LRU as a data structure
- [Invalidation , Freshness, Eviction & Sizing](/wiki/system-design/invalidation-freshness-eviction-sizing): the same question for caches
- [Docker](/wiki/computer-science/docker): memory limits of containers
- [Cold Starts & Failure Modes](/wiki/system-design/cold-starts-failure-modes): why the first request is slow

Sources: [Linux kernel, memory management concepts](https://docs.kernel.org/admin-guide/mm/concepts.html). The programs were run in Python 3.13 on Linux. The costs in the thrashing example are assumptions.
