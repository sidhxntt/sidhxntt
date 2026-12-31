---
title: "Memory Management: Allocation, Paging and Segmentation"
slug: "memory-management-allocation-paging-and-segmentation"
section: "Computer Systems"
group: "Operating Systems"
order: 1017
icon: "🧩"
cover: "https://images.unsplash.com/photo-1690458775954-ad2ed96a5511"
coverPosition: "50%"
---

<callout icon="🧩" color="purple_bg">
<b>Every program believes that it has the whole memory to itself, beginning at zero. In reality its data lie scattered in small pieces all over the chip. A table translates.</b>

- <b>Paging:</b> cut everything into pieces of the same size (usually 4 kB). Then every piece fits everywhere
- <b>Page table:</b> "your page 5 is really in frame 9"
- <b>TLB:</b> a small, extremely quick memory for the last translations. Without it everything would be several times slower
</callout>


<table-of-contents />

---

## In plain words

A cinema. A school class of 30 comes and wants to sit <b>together</b>. There are 45 free seats, but scattered: three here, five there. So the class has to go home again, although there is enough room. That is <b>fragmentation</b>.

Solution: everybody sits <b>wherever there is space</b>. The teacher keeps a list: "pupil 1 is in row 4 seat 7, pupil 2 in row 12 seat 3." When she wants to speak to pupil 17, she looks at the list.

- The pupils are the <b>pages</b> of the program.
- The seats are the <b>frames</b> in memory.
- The list is the <b>page table</b>.
- The five names the teacher knows by heart without looking are the <b>TLB</b>.

For the class it feels as if they were all sitting together, in order from 1 to 30.

Where the comparison stops: the teacher needs a few seconds per question. The processor has to look things up for <b>every single</b> memory access, billions of times per second. So the list has to be unbelievably quick.

---

## Why two kinds of address?

| | Logical (virtual) address | Physical address |
|---|---|---|
| Who uses it | The program | The memory chip |
| Unique | Only within the program | In the whole computer |
| Who translates | The <b>MMU</b>, a part of the processor | |

Two programs may both use address 1000 and mean different places. That gives you three things for free: <b>protection</b> (nobody can even <b>name</b> somebody else's memory), <b>freedom</b> (the program need not know where it lies) and <b>sharing</b> (one library, entered in fifty tables).

---

## The old way: everything in one piece

(<b>contiguous allocation</b>) Each program gets one connected block. Which gap do you choose?

```py
def place(gaps, sizes, rule):
    gaps, out = list(gaps), []
    for s in sizes:
        fits = [i for i, g in enumerate(gaps) if g >= s]
        if not fits: out.append(f"{s}: NO ROOM (free in total: {sum(gaps)})"); continue
        i = {"first": fits[0], "best": min(fits, key=lambda k: gaps[k]), "worst": max(fits, key=lambda k: gaps[k])}[rule]
        out.append(f"{s} -> gap {gaps[i]}"); gaps[i] -= s
    return out
for rule in ("first", "best", "worst"): print(f"{rule:<6}", place([100, 500, 200, 300, 600], [212, 417, 112, 426], rule))
```

Output:

```text
first  ['212 -> gap 500', '417 -> gap 600', '112 -> gap 288', '426: NO ROOM (free in total: 959)']
best   ['212 -> gap 300', '417 -> gap 500', '112 -> gap 200', '426 -> gap 600']
worst  ['212 -> gap 600', '417 -> gap 500', '112 -> gap 388', '426: NO ROOM (free in total: 959)']
```

- <b>First fit:</b> the first that is large enough. Quick.
- <b>Best fit:</b> the tightest one. Leaves tiny, useless gaps.
- <b>Worst fit:</b> the largest. Leaves usable remains, but uses up the large ones.

In this example only best fit manages everything. In general first fit is about as good and quicker.

### Two kinds of waste

![Left gaps between the blocks, right waste within them](cs-fragmentation.svg)

| | <b>External</b> fragmentation | <b>Internal</b> fragmentation |
|---|---|---|
| Where | <b>Between</b> the blocks | <b>Within</b> a block |
| Cause | Blocks of different sizes come and go | Fixed sizes: you need 5 kB and get 8 |
| Remedy | Push together (expensive), or paging | Smaller pieces |

---

## Paging

Memory is divided into <b>frames</b> of the same size, the program into <b>pages</b> of the same size. Every page fits into every frame. External fragmentation no longer exists.

![From the program's address to the place in the chip](cs-page-translation.svg)

An address consists of two parts: <b>which page?</b> and <b>where in it?</b>

```py
import mmap
size = mmap.PAGESIZE; print("page size here:", size, "bytes")
table = {0: 5, 1: 9, 2: 1}                                      # page -> frame
def translate(address):
    page, offset = divmod(address, size)
    if page not in table: return f"{address}: page {page} is not entered -> page fault"
    return f"{address}: page {page}, offset {offset} -> frame {table[page]} -> {table[page] * size + offset}"
for a in (0, 4095, 4096, 8200, 20000): print(translate(a))
```

Output:

```text
page size here: 4096 bytes
0: page 0, offset 0 -> frame 5 -> 20480
4095: page 0, offset 4095 -> frame 5 -> 24575
4096: page 1, offset 0 -> frame 9 -> 36864
8200: page 2, offset 8 -> frame 1 -> 4104
20000: page 4 is not entered -> page fault
```

4,095 and 4,096 are neighbours for the program. In the chip they lie in completely different places.

And because the page size is a power of two, the processor does not even have to divide. The lowest 12 bits are the offset, the rest is the page: [Binary, Bits and Bytes](/wiki/computer-science/binary-bits-and-bytes).

The price: some <b>internal</b> waste, on average half a page per area. And a table is needed.

### Why not simply one large table?

```py
bits = 48; entries = 2 ** bits // 4096
print(f"one flat table for {bits}-bit addresses: {entries:,} entries x 8 bytes = {entries * 8 / 2 ** 30:.0f} GiB per program")
used = 100 * 2 ** 20                                            # a program that uses 100 MB in one area
last = -(-used // (512 * 4096)); print(f"in 4 levels: {3 + last} small tables = {(3 + last) * 4} kB")
```

Output:

```text
one flat table for 48-bit addresses: 68,719,476,736 entries x 8 bytes = 512 GiB per program
in 4 levels: 53 small tables = 212 kB
```

So the table is nested: a table of contents that points to chapters, which point to sections. For areas that are not used, whole branches are missing. Usual are four or five levels.

The price: for a single access the processor would first have to look in memory <b>four times</b>. Therefore:

### The TLB

A small memory in the processor with the last translations (from some dozens to a few thousand).

```py
tlb, ram, levels = 1, 100, 4                                    # nanoseconds, rounded
for hit in (1, .99, .9, .5, 0): t = hit * (tlb + ram) + (1 - hit) * (tlb + levels * ram + ram); print(f"hit rate {hit:>4.0%}: {t:5.0f} ns per access")
```

Output:

```text
hit rate 100%:   101 ns per access
hit rate  99%:   105 ns per access
hit rate  90%:   141 ns per access
hit rate  50%:   301 ns per access
hit rate   0%:   501 ns per access
```

At 99% you hardly notice the translation. That works because programs mostly stay in the same neighbourhood: [The Memory Hierarchy and Locality](/wiki/computer-science/the-memory-hierarchy-and-locality). Two consequences:

- After switching to another program, the TLB is largely useless. Part of the cost of a context switch.
- Databases like to use <b>huge pages</b> (2 MB instead of 4 kB). One entry then covers 512 times as much.

---

## Segmentation

Instead of equal pieces you divide by <b>meaning</b>: code, data, stack. Each segment has a beginning, a length and its own rights ("code may be read but not changed").

| | Paging | Segmentation |
|---|---|---|
| Pieces | All the same size | As large as needed |
| The program notices | Nothing | Yes |
| Waste | Internal | External |
| Good at | Managing | Protecting and sharing |

Today paging has won. On 64-bit computers segmentation is practically switched off. The <b>idea</b> survives: the areas with their own rights still exist, only made of pages. You can look at them:

```bash
python3 - <<'END'
wanted = {"[heap]", "[stack]"}
rows = [l.split() for l in open("/proc/self/maps")]
seen = set()
for r in rows:
    name = r[5].split("/")[-1] if len(r) > 5 else ""
    if (name in wanted or name.startswith(("python3", "libc.so"))) and (name, r[1]) not in seen:
        seen.add((name, r[1])); a, b = (int(x, 16) for x in r[0].split("-"))
        print(f"{r[1]}  {(b - a) // 1024:>7} kB  {name}")
END
```

Output:

```text
r--p     7224 kB  python3.13
r-xp    10508 kB  python3.13
rw-p      672 kB  python3.13
rw-p     1312 kB  [heap]
r-xp     1640 kB  libc.so.6
---p       76 kB  libc.so.6
r--p       12 kB  libc.so.6
rw-p        8 kB  libc.so.6
rw-p      152 kB  [stack]
```

`r` read, `w` write, `x` execute, `p` private. Notice: nothing is `w` and `x` at the same time. Whoever smuggles in data cannot execute it.

If you access a page that you are not allowed to touch, you get the well-known <b>segmentation fault</b>. The name comes from those old days.

---

## Within your program: stack and heap

| | <b>Stack</b> | <b>Heap</b> |
|---|---|---|
| Holds | Local variables, return addresses | Everything that is to live longer or is large |
| Allocating | Move a pointer. Instantly | Look for a suitable gap |
| Freeing | Automatically at the end of the function | By you, or by a cleaner |
| Limit | Small (often 8 MB) | Almost the whole memory |
| Typical fault | Stack overflow | Memory leak |

On the heap the old problem with the gaps comes up again, one level smaller. That is the reason why a long-running service sometimes occupies more and more memory although it uses the same amount.

### Who clears up?

- <b>By hand</b> (C): `malloc` and `free`. Forgotten → leak. Twice → crash or security hole.
- <b>Ownership</b> (Rust): the compiler works out when something is no longer needed.
- <b>Counting</b> (Python, Swift): each object counts how many point to it. At 0 it goes.
- <b>Garbage collection</b> (Java, Go, JavaScript): from time to time everything reachable is marked, the rest is removed. That may cause short <b>pauses</b>.

```py
import gc, sys, weakref
class Node: pass
a = Node(); b = a; print("two names point to it, plus the question itself:", sys.getrefcount(a))
w = weakref.ref(a); del a, b; print("no name left:", "gone" if w() is None else "still there")
gc.disable()
x, y = Node(), Node(); x.other, y.other = y, x                  # they point to each other
w = weakref.ref(x); del x, y; print("circle, only counted:", "gone" if w() is None else "still there")
gc.collect(); print("after the collector:", "gone" if w() is None else "still there"); gc.enable()
```

Output:

```text
two names point to it, plus the question itself: 3
no name left: gone
circle, only counted: still there
after the collector: gone
```

That is why Python has both: a counter for everyday use, a collector for circles.

---

## Common mistakes

- <b>Mixing up internal and external.</b> Internal = in the block.
- <b>"Paging has no waste."</b> No <b>external</b> waste.
- <b>Page and frame.</b> The page belongs to the program, the frame to the chip.
- <b>"With garbage collection there are no leaks."</b> Whatever you still keep in a list is not garbage.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between internal and external fragmentation?

Internal: unused space within an allocated block. External: free space that is scattered in pieces that are too small.
</toggle>

<toggle>
How is an address translated in paging?

It is split into page number and offset. The page table gives the frame for the page. The frame plus the offset is the physical address.
</toggle>

<toggle>
What is the TLB?

A cache in the processor for recent page table entries. It saves the way through the tables in memory.
</toggle>

<toggle>
Why multi-level page tables?

Because a flat table for a large address space would be enormous. With several levels, tables for unused areas do not exist at all.
</toggle>

<toggle>
What is the difference between paging and segmentation?

Paging divides into equal pieces without regard to content. Segmentation divides into logical areas of different length.
</toggle>

<toggle>
What is the difference between stack and heap?

The stack is managed automatically with function calls and is quick but limited. The heap is for data with a free lifetime and must be cleaned up.
</toggle>

---

## Interview cheatsheet

- Page → frame, offset stays.
- 4 kB, 12 bits.
- TLB hit rate decides.
- Internal: in it. External: between.
- Best fit: tiny gaps. First fit: quick.

## Where this leads

- [Virtual Memory and Page Replacement](/wiki/computer-science/virtual-memory-and-page-replacement): when there are more pages than frames
- [The Memory Hierarchy and Locality](/wiki/computer-science/the-memory-hierarchy-and-locality): why caches work
- [Resource Estimation](/wiki/system-design/resource-estimation): how much memory does a system need?

Sources: [Linux kernel, memory management concepts](https://docs.kernel.org/admin-guide/mm/concepts.html). The programs were run in Python 3.13 on Linux. The nanoseconds in the TLB example are rounded assumptions, not measurements.
