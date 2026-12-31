---
title: "The Memory Hierarchy and Locality"
slug: "the-memory-hierarchy-and-locality"
section: "Computer Systems"
group: "Computer Basics"
order: 1004
icon: "🪜"
cover: "https://images.unsplash.com/photo-1524779709304-40b5a3560c60"
coverPosition: "50%"
---

<callout icon="🪜" color="orange_bg">
<b>Fast memory is small and costly, big memory is slow and cheap, so computers use several kinds stacked together.</b>

- From the top down: registers, cache, RAM, disk, archive. Each step is bigger, cheaper and slower
- It works because programs keep coming back to the same data and its neighbours. That habit is called <b>locality</b>
- The gap between the top and the bottom is not 10 times, it is millions of times
</callout>


<table-of-contents />

---

## In plain words

You are studying at a desk.

- The sentence you are reading is in your <b>head</b> (registers).
- The open book is on the <b>desk</b> (cache).
- Other books for this subject are on the <b>shelf</b> behind you (RAM).
- The rest are in the <b>library</b> across town (disk).
- Very old records are in a <b>warehouse</b> in another city (archive).

You do not go to the library for one sentence. You fetch the whole book, because you will probably need the next page too. And you keep it on the desk while you use it. Those two habits are what the whole page is about.

Where the comparison stops: you choose which books to bring. In a computer, most of this copying happens automatically, without your program knowing.

---

## The levels

![Each step down is larger, cheaper and slower](cs-memory-pyramid.svg)

| Level | Where it is | Typical size | Kept without power? |
| --- | --- | --- | --- |
| Registers | Inside the CPU core | Under a kilobyte to a few kilobytes | No |
| L1, L2, L3 cache | On the CPU chip | Tens of KB, then MB, then tens of MB | No |
| RAM (main memory) | On the motherboard | Gigabytes | No |
| SSD or hard disk | Attached storage | Hundreds of GB to many TB | Yes |
| Tape, optical disks | A robot library or a shelf | Practically unlimited | Yes |

You will also see three family names. <b>Primary storage</b> is what the CPU can reach directly (registers, cache, RAM). <b>Secondary storage</b> is disks and flash drives. <b>Tertiary storage</b> is slow archive media such as tape, used for backups.

<b>Volatile</b> means the contents vanish when the power goes. Primary storage is volatile. The rest is not.

### How big are the gaps?

These are round numbers from widely shared lists. Real hardware varies, but the ratios are what matter. The last column stretches time so that one L1 read takes one second.

| Read from | Roughly | If an L1 read took one second |
| --- | --- | --- |
| L1 cache | 1 ns | 1 second |
| L2 cache | 4 ns | 4 seconds |
| RAM | 100 ns | under 2 minutes |
| SSD, small random read | 100 µs | a bit over a day |
| Same data centre, there and back | 500 µs | almost 6 days |
| Hard disk, random read | 10 ms | about 4 months |
| India to the USA and back | 200 ms or more | over 6 years |

That last column is why people care so much about caches.

---

## Why a small fast copy helps at all

Cache is tiny next to RAM. If programs touched memory at random it would be useless. They do not.

- <b>Temporal locality</b> (the same thing again soon): a loop counter, a popular product, the logged-in user.
- <b>Spatial locality</b> (its neighbours next): the next item in a list, the next row in a table.

Hardware takes advantage of the second habit by never fetching a single byte. It fetches a <b>cache line</b>, usually 64 bytes, so eight neighbouring 8-byte numbers arrive for the price of one.

![Same data, same number of reads, very different trips to RAM](cs-cache-line-walk.svg)

### Worked example: the same sum, in two directions

This program adds up the same 64 million numbers twice. Only the order changes.

```bash
cat > walk.c <<'C'
#include <stdio.h>
#include <stdlib.h>
#include <time.h>
#define N 8000
static double now(void){ struct timespec t; clock_gettime(CLOCK_MONOTONIC,&t); return t.tv_sec + t.tv_nsec/1e9; }
int main(void){
  long *a = malloc(sizeof(long)*N*N), s1 = 0, s2 = 0;
  for (long i = 0; i < (long)N*N; i++) a[i] = i & 7;
  double t = now();
  for (int r = 0; r < N; r++) for (int c = 0; c < N; c++) s1 += a[(long)r*N + c];
  double rows = now() - t; t = now();
  for (int c = 0; c < N; c++) for (int r = 0; r < N; r++) s2 += a[(long)r*N + c];
  double cols = now() - t;
  printf("same answer: %s\n", s1 == s2 ? "yes" : "no");
  printf("along the rows:    %.3f s\n", rows);
  printf("down the columns:  %.3f s  (%.0f times slower)\n", cols, cols/rows);
}
C
gcc -O1 -o walk walk.c && ./walk
```

Output:

```text
same answer: yes
along the rows:    0.033 s
down the columns:  0.367 s  (11 times slower)
```

Going along the rows uses every number in a cache line. Going down the columns uses one number from each line and throws the rest away. Same arithmetic, many more trips to RAM.

---

## Hit, miss and the hit rate

When the data is already in the faster level, that is a <b>hit</b>. When it is not, that is a <b>miss</b>, and you pay for the slower level.

Average cost = hit rate × fast cost + miss rate × slow cost

```py
fast, slow = 1, 100          # for example 1 ns and 100 ns
for hit in (0.50, 0.90, 0.99, 0.999):
    print(f"hit rate {hit:.1%}  average {hit * fast + (1 - hit) * slow:6.2f}")
```

Output:

```text
hit rate 50.0%  average  50.50
hit rate 90.0%  average  10.90
hit rate 99.0%  average   1.99
hit rate 99.9%  average   1.10
```

Look at the jump from 90% to 99%. It sounds like a small improvement, but the average drops to less than a fifth, because misses dominate the cost. The same formula works for a web cache in front of a database.

### What to throw out

A full cache must drop something to make room. The usual choice is the item that has not been used for the longest time, called <b>LRU</b> (least recently used), because of temporal locality. How to build one is on [LRU Lists and Time to Live](/wiki/computer-science/lru-lists-and-time-to-live).

---

## Writing is trickier than reading

If the CPU changes a value in cache, RAM now holds an old copy. There are two approaches:

| | How it works | Good | Bad |
| --- | --- | --- | --- |
| Write-through | Update the cache and the level below at the same time | The copy below is always right | Every write is slow |
| Write-back | Update only the cache, copy down later | Quick writes | A crash before the copy loses the change |

The same choice returns every time someone puts a cache in front of something slower, from CPU chips to web applications.

---

## Common mistakes

- <b>Thinking RAM is instant.</b> To a CPU, a trip to RAM is time for a hundred or more instructions.
- <b>Judging code only by counting steps.</b> A linked list and an array may both take n steps, yet the array is often much quicker because its items are neighbours.
- <b>Trusting volatile memory with something you cannot lose.</b> Until it reaches a disk, it can vanish: [Making Writes Survive: fsync and Append-Only Logs](/wiki/computer-science/making-writes-survive-fsync-and-append-only-logs).

---

## Deep dive (interview Q&A)

<toggle>
Why not build the whole memory out of cache?

Cost and distance. Cache uses more transistors per bit than RAM, and a bigger cache is also a slower one because signals travel further. That is why there are three levels and not one giant one.
</toggle>

<toggle>
What is a cache line?

The fixed-size block, usually 64 bytes, that moves between RAM and cache. You ask for one byte and get its neighbours too.
</toggle>

<toggle>
Explain temporal and spatial locality with an example.

In `for x in list: total += x`, the variable `total` is used again and again (temporal), and the items sit next to each other (spatial).
</toggle>

<toggle>
My cache hit rate went from 98% to 96%. Should I care?

Yes. The misses doubled from 2% to 4%, so the slower system behind the cache now gets twice the traffic.
</toggle>

<toggle>
Why is an array usually faster than a linked list to walk through?

Array items are next to each other, so one cache line brings several. Linked list nodes can be anywhere, so each step may be a new trip to RAM.
</toggle>

---

## Interview cheatsheet

- Registers, cache, RAM, SSD, disk, archive. Down means bigger, cheaper, slower.
- RAM is about 100 times slower than L1 cache. An SSD read is about 1,000 times slower than RAM.
- Locality is the reason caching works: same item again, or its neighbour next.
- Talk about the <b>miss</b> rate: 99% to 98% doubles the load behind the cache.
- Write-through is safe, write-back is quick.

## Where this leads

- [Caching Fundamentals](/wiki/system-design/caching-fundamentals): the same idea, with servers in place of chips
- [Redis](/wiki/system-design/redis): keeps data in RAM precisely to avoid the disk step
- [Latency](/wiki/system-design/latency): where these numbers come back in every design discussion

Sources: [latency numbers list](https://gist.github.com/jboner/2841832), [NYU lecture on caches](https://cs.nyu.edu/wies/teaching/cso-fa19/class23_caches.pdf). The timing test was run on a small Linux machine.
