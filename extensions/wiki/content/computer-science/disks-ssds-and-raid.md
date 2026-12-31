---
title: "Disks, SSDs and RAID"
slug: "disks-ssds-and-raid"
section: "Computer Systems"
group: "Computer Basics"
order: 1005
icon: "💽"
cover: "https://images.unsplash.com/photo-1620046311691-5d93d65f69e9"
coverPosition: "50%"
---

<callout icon="💽" color="gray_bg">
<b>A disk keeps data when the power is off, and it is far quicker at reading neighbours in a row than at jumping around.</b>

- A hard disk has moving parts, so every jump costs milliseconds. An SSD has none, but still prefers big orderly reads
- <b>Sequential</b> beats <b>random</b>. Most database and log designs exist to turn random work into sequential work
- <b>RAID</b> combines several disks for speed, safety or both. It is not a backup
</callout>


<table-of-contents />

---

## In plain words

A hard disk is a record player. The music is on a spinning plate, and an arm has to move to the right groove. Playing one song from start to end is easy. Playing one second from each of a hundred songs means a hundred trips of the arm.

An SSD is a wall of numbered lockers. There is no arm, so any locker opens quickly. But the lockers come in blocks, and to reuse one you must first empty the whole block.

RAID is a team of disks doing the same job together, so that one of them can fall ill without the shop closing.

---

## Inside a hard disk (HDD)

![Move the arm, wait for the spin, then read](cs-hdd-anatomy.svg)

- <b>Platter:</b> a spinning disk coated with magnetic material. Tiny spots are magnetised one way or the other: a 1 or a 0.
- <b>Track:</b> one ring on the platter.
- <b>Sector:</b> a slice of a track, the smallest piece the disk reads. It was 512 bytes for decades. Most disks now use 4,096 bytes, and many pretend to have 512 for old software.
- <b>Head:</b> the reader at the end of the arm, floating just above the surface.

A read has three parts:

1. <b>Seek:</b> move the arm to the track, a few milliseconds.
2. <b>Rotational delay:</b> wait for the sector to come round. At 7,200 turns a minute, one turn takes 60 ÷ 7,200 = 8.3 ms, so the average wait is half of that, about 4.2 ms.
3. <b>Transfer:</b> read as it passes, a tiny fraction of the total.

```py
seek = 8.0                       # ms, a typical average
half_turn = 60_000 / 7200 / 2    # ms
per_read = seek + half_turn
print(f"one random read: {per_read:.1f} ms, so about {1000 / per_read:.0f} per second")
print(f"random 4 KB reads:  {1000 / per_read * 4 / 1000:.2f} MB/s")
print("one long read:      about 200 MB/s")
```

Output:

```text
one random read: 12.2 ms, so about 82 per second
random 4 KB reads:  0.33 MB/s
one long read:      about 200 MB/s
```

The same disk is several hundred times slower when it has to jump. That single fact shaped forty years of database design.

---

## Inside an SSD

An SSD stores each bit as electric charge trapped in a cell. No motors, no arm.

| | Hard disk | SSD |
| --- | --- | --- |
| Moving parts | Yes | No |
| Small random read | About 10 ms | About 0.1 ms or less |
| Random reads per second | About 80 to 200 | Tens of thousands to over a million |
| Price per TB | Lower | Higher |
| Wears out from | Mechanical failure | Writing. Each cell survives a limited number of writes |
| Fits | Archives, backups, huge cold data | Operating systems, databases, almost everything else |

The odd rule of an SSD: it reads and writes in <b>pages</b> (a few KB, often 4 to 16), but it can only erase in <b>blocks</b> (hundreds of pages). Changing one page means writing a new copy elsewhere and marking the old one as stale. Later, a clean-up job copies the pages still in use out of a block and erases it.

So one small write from you can cause several writes inside the drive. That is <b>write amplification</b>. It is another reason to prefer large, orderly writes over many small scattered ones.

---

## Two different meanings of "fast"

- <b>IOPS</b> (input/output operations per second): how many separate small requests it can serve.
- <b>Throughput</b>: how many megabytes per second when moving something large.

A lorry has great throughput and terrible IOPS. A motorbike courier is the reverse. A database serving many small lookups needs IOPS. A video archive or a nightly table scan needs throughput. Always ask which one a quoted number means.

---

## RAID: many disks acting as one

<b>RAID</b> stands for Redundant Array of Independent Disks. Three building blocks explain every level:

- <b>Striping:</b> cut the data into pieces and spread them over disks. Several disks work at once, so it is faster.
- <b>Mirroring:</b> keep a full second copy. One disk can die.
- <b>Parity:</b> keep a small calculated value from which a lost piece can be worked out again.

![Where the pieces go in the levels you will meet](cs-raid-levels.svg)

### How parity brings data back

Parity is XOR, the "are they different?" operation from [Binary, Bits and Bytes](/wiki/computer-science/binary-bits-and-bytes). XOR all the pieces to get the parity. If one piece is lost, XOR the rest with the parity and it reappears.

```py
from functools import reduce
xor = lambda *parts: bytes(reduce(lambda a, b: a ^ b, col) for col in zip(*parts))

d1, d2, d3 = b"ORDER-01", b"ORDER-02", b"ORDER-03"
parity = xor(d1, d2, d3)

# disk 2 dies. Rebuild it from what is left:
print(xor(d1, d3, parity))
```

Output:

```text
b'ORDER-02'
```

### All the levels

| Level | How it works | Disks that can fail | Space you can use with n disks | Note |
| --- | --- | --- | --- | --- |
| 0 | Striping only | None | All of it | Losing one disk loses everything |
| 1 | Mirroring | All but one | One disk's worth | Simple and safe |
| 2 | Bit striping with error-correcting codes | 1 | Varies | History only. Disks now correct errors themselves |
| 3 | Byte striping, one parity disk | 1 | n − 1 | Rare today |
| 4 | Block striping, one parity disk | 1 | n − 1 | The parity disk is busy on every write |
| 5 | Block striping, parity spread over all disks | 1 | n − 1 | Needs at least 3 disks |
| 6 | Like 5 with two parities | 2 | n − 2 | Needs at least 4 disks |
| 10 | Mirrored pairs, then striped | 1 for sure, more with luck | Half | The usual pick for busy databases |

### The price of a small write

In RAID 5, changing one block means reading the old block and the old parity, then writing the new block and the new parity: four disk operations for one write. RAID 10 needs two. That is the main reason write-heavy databases avoid RAID 5.

### Worked example: 8 disks of 4 TB

```py
n, size = 8, 4
for name, usable, survives in [("RAID 0", n, "0"), ("RAID 5", n-1, "1"), ("RAID 6", n-2, "2"), ("RAID 10", n//2, "1 to 4")]:
    print(f"{name:<8} {usable*size:>3} TB usable, survives {survives} lost disk(s)")
```

Output:

```text
RAID 0    32 TB usable, survives 0 lost disk(s)
RAID 5    28 TB usable, survives 1 lost disk(s)
RAID 6    24 TB usable, survives 2 lost disk(s)
RAID 10   16 TB usable, survives 1 to 4 lost disk(s)
```

<callout icon="⚠️" color="yellow_bg">
<b>RAID is not a backup.</b> It protects you from a dead disk. It does not protect you from deleting the wrong table, from a software bug or from a fire, because every copy changes at the same moment. You still need [Backup and Recovery](/wiki/computer-science/backup-and-recovery).
</callout>


### Two traps

- <b>The write hole.</b> If the power fails between writing the data and writing the parity, the two disagree, and a later rebuild produces rubbish. Real systems use a journal or a battery to close the gap.
- <b>Rebuild time.</b> Refilling a replaced disk of many terabytes can take a day or more, with the remaining disks working hard. With RAID 5 a second failure in that window loses the array, which is why big arrays use RAID 6.

In the cloud you rarely build RAID yourself. The provider already keeps copies behind the disk you rent.

---

## Common mistakes

- <b>Quoting one speed for a disk.</b> Always say sequential or random, read or write, and the size of each request.
- <b>Treating an SSD as if order did not matter.</b> It matters less than on a hard disk, but large orderly work still wins and wears the drive less.
- <b>Leaving a failed disk in the array.</b> RAID keeps running quietly. Without an alert, nobody notices until the second one goes.

---

## Deep dive (interview Q&A)

<toggle>
Why is random access so slow on a hard disk?

The arm has to move and the platter has to turn, about 10 ms together. In a long read you pay that once. In a random pattern you pay it every time.
</toggle>

<toggle>
If SSDs have no moving parts, why is sequential still better?

One large request is cheaper to handle than many small ones, read-ahead works, and orderly writes fill whole blocks, so there is less internal copying and less wear.
</toggle>

<toggle>
RAID 5 or RAID 10 for a database with many writes?

RAID 10. A small write costs two operations instead of four, and a rebuild copies one mirror rather than reading every disk. You pay with half the space.
</toggle>

<toggle>
Which RAID level gives the most space while surviving two failures?

RAID 6. Any two disks can go, and you lose only two disks' worth of space.
</toggle>

<toggle>
What is write amplification?

The drive writes more than you asked it to, because it has to move live data out of a block before erasing it.
</toggle>

---

## Interview cheatsheet

- Hard disk: about 10 ms per random read, so roughly 80 to 200 a second.
- SSD: about 100 times quicker for small random reads, or better.
- "Turn random writes into sequential ones" explains logs, LSM trees and Kafka.
- RAID 0 speed, 1 copies, 5 one parity, 6 two parities, 10 copies plus speed.
- RAID keeps you running. Backups get you back.

## Where this leads

- [Data Structures Behind Databases](/wiki/system-design/data-structures-behind-databases): B-trees and LSM trees are two answers to the random write problem
- [Kafka](/wiki/system-design/kafka): fast on ordinary disks because it only ever appends
- [Introduction to Storage](/wiki/system-design/introduction-to-storage): choosing between block, file and object storage

Sources: [Linux md RAID manual](https://man7.org/linux/man-pages/man4/md.4.html). The sums were run in Python.
