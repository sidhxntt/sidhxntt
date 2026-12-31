---
title: "Powers of Two, Units and Logarithms"
slug: "powers-of-two-units-and-logarithms"
section: "Computer Systems"
group: "Computer Basics"
order: 1002
icon: "📏"
cover: "https://images.unsplash.com/photo-1784397379306-19c4cc1a1f23"
coverPosition: "50%"
---

<callout icon="📏" color="green_bg">
<b>Three small ideas let you judge the size of anything in computing: units, powers of two and logarithms.</b>

- Units go up in steps of 1,000 (or 1,024). Learn the ladder once and big numbers stop being scary
- Every extra bit doubles what you can count, so 10 extra bits is about 1,000 times more
- A logarithm answers "how many times can I halve this?", and that is why searching a billion sorted items takes about 30 steps
</callout>


<table-of-contents />

---

## In plain words

Think of sheets of paper. One sheet is nothing. A pack of 500 is a thumb's width. A pallet fills a doorway. You do not count sheets to compare a pack with a pallet, you compare the <b>steps</b> between them.

Computing works the same way. The useful skill is not exact arithmetic. It is knowing which step of the ladder you are on: thousands, millions or billions.

---

## The ladder of sizes

| Name | Symbol | Bytes | Rough picture |
| --- | --- | --- | --- |
| Kilobyte | kB | 1,000 | Half a page of plain text |
| Megabyte | MB | 1,000,000 | A minute of MP3 music, or a small photo |
| Gigabyte | GB | 1,000,000,000 | Around half an hour to an hour of HD video |
| Terabyte | TB | 1,000,000,000,000 | A laptop disk |
| Petabyte | PB | a thousand TB | A large company's data lake |

### 1,000 or 1,024?

Memory chips are built in powers of two, and 2¹⁰ = 1,024 is close to 1,000, so people used "kilobyte" for both. To end the confusion, a separate set of names was approved in December 1998:

| Decimal | | Binary | | Gap |
| --- | --- | --- | --- | --- |
| 1 kB | 1,000 | 1 KiB | 1,024 | 2.4% |
| 1 MB | 1,000² | 1 MiB | 1,024² | 4.9% |
| 1 GB | 1,000³ | 1 GiB | 1,024³ | 7.4% |
| 1 TB | 1,000⁴ | 1 TiB | 1,024⁴ | 10.0% |

This is why a "1 TB" disk shows up as about 931 "GB" on a system that divides by 1,024. Nothing is missing.

```py
print(round(10**12 / 1024**3), "GiB in a 1 TB disk")
for name, p in [("K", 1), ("M", 2), ("G", 3), ("T", 4)]:
    print(name, f"{(1024**p / 1000**p - 1) * 100:.1f}% bigger")
```

Output:

```text
931 GiB in a 1 TB disk
K 2.4% bigger
M 4.9% bigger
G 7.4% bigger
T 10.0% bigger
```

For rough estimates, treat them as equal. For billing and capacity limits, check which one is meant.

### Bits for speed, bytes for size

A small `b` is a bit and a capital `B` is a byte. Divide megabits per second by 8 to get megabytes per second. Downloading 1 GB on a 200 Mbps line takes about 1,000 ÷ 25 = 40 seconds at best.

---

## Time has a ladder too

| Unit | One second holds | Something that takes about this long |
| --- | --- | --- |
| Millisecond (ms) | 1,000 | A round trip inside a city |
| Microsecond (µs) | 1,000,000 | A quick SSD answers a small read in roughly 100 of these |
| Nanosecond (ns) | 1,000,000,000 | A handful of processor steps |

Light travels only about 30 cm in a nanosecond. Distance alone puts a floor under network delays.

### Seconds in a day

There are 60 × 60 × 24 = 86,400 seconds in a day. Round it to 100,000 and daily totals turn into rates in your head: 10 million requests a day is about 100 a second on average. Real traffic is not spread evenly, so the busiest moment is often several times higher.

---

## Powers of two worth memorising

| Power | Exact | Say it as |
| --- | --- | --- |
| 2¹⁰ | 1,024 | a thousand |
| 2¹⁶ | 65,536 | 65 thousand (the number of network ports) |
| 2²⁰ | 1,048,576 | a million |
| 2³⁰ | 1,073,741,824 | a billion |
| 2³² | 4,294,967,296 | 4 billion (the number of IPv4 addresses) |
| 2⁴⁰ | about 1.1 × 10¹² | a trillion |
| 2⁶⁴ | about 1.8 × 10¹⁹ | more than you will ever count |

The shortcut: <b>every 10 bits is another factor of about a thousand</b>. So 2³³ is 2³ × 2³⁰, or 8 billion.

### Doubling is faster than it feels

Put one grain of rice on the first square of a chessboard, two on the second, four on the third. The 21st square alone holds about a million grains and the 31st holds about a billion. Growth that doubles looks harmless for a long time, then is suddenly enormous. That is <b>exponential growth</b>.

---

## Logarithms: doubling, run backwards

An exponent asks "if I double 10 times, where do I end up?" The answer is 1,024. A <b>logarithm</b> asks the reverse: "how many doublings does it take to reach 1,024?" The answer is 10, written log₂(1,024) = 10.

The most useful way to read it in computing: <b>how many times can I cut this in half before one item is left?</b>

![A thousand items need only ten cuts](cs-log-halving.svg)

```py
import math
for n in [1_000, 1_000_000, 1_000_000_000, 8_000_000_000]:
    print(f"{n:>13,}  halvings: {math.ceil(math.log2(n))}")
```

Output:

```text
        1,000  halvings: 10
    1,000,000  halvings: 20
1,000,000,000  halvings: 30
8,000,000,000  halvings: 33
```

Going from a million items to a billion adds a thousand times more data and only ten more steps. This is why sorted data, search trees and database indexes stay fast as they grow.

### The other bases

- <b>log₁₀</b> counts digits: log₁₀(1,000) = 3. It is used for charts where values run from tiny to huge.
- <b>ln</b> (base 2.718...) turns up in statistics and machine learning.
- Changing the base only multiplies the answer by a fixed number, so people often write "log n" and leave the base out.

### Two rules that make life easier

- log(a × b) = log(a) + log(b). Multiplying becomes adding, so long products of tiny probabilities do not shrink to zero.
- log(aᵏ) = k × log(a). Powers come down to the front.

---

## Worked example: will it fit in memory?

You want to keep 50 million user sessions in memory. Each one has a 16-byte id, an 8-byte time and about 200 bytes of data.

1. One session: 16 + 8 + 200 ≈ 225 bytes. Round to 250 to leave room for bookkeeping.
2. All of them: 50 million × 250 bytes = 12,500 million bytes = <b>12.5 GB</b>.
3. Verdict: it fits on one machine with 32 GB. No need for anything clever yet.

```py
sessions, each = 50_000_000, 250
print(sessions * each / 1e9, "GB")
print(sessions * each / 1e9 / 32 * 100, "% of a 32 GB machine")
```

Output:

```text
12.5 GB
39.0625 % of a 32 GB machine
```

Three lines of rough maths decided it. Being wrong by 20% would not have changed the answer, and that is the point of an estimate.

---

## Common mistakes

- <b>Carrying too many digits.</b> 86,400 becomes 100,000 without harm. Round early, keep the units.
- <b>Dropping the units.</b> "It is 500" means nothing. 500 what, per what?
- <b>Averages hiding the peak.</b> A daily total says nothing about 9 a.m. on a Monday.
- <b>Mixing Mb and MB.</b> That is a factor of 8.

---

## Deep dive (interview Q&A)

<toggle>
How many steps does it take to find a name in a sorted list of 8 billion people?

About 33, because 2³³ is roughly 8.6 billion.
</toggle>

<toggle>
How many characters does a short code need if it must give 100 billion different values, using a to z, A to Z and 0 to 9?

There are 62 symbols, so count the powers of 62. 62⁶ is about 57 billion, which is too few. 62⁷ is about 3.5 trillion, so 7 characters.
</toggle>

<toggle>
Why is log₂ so common in computer science?

Many good algorithms throw away half of the remaining work at every step. Counting those steps is exactly what log₂ does.
</toggle>

<toggle>
What is the difference between linear, exponential and logarithmic growth?

Double the input. Linear work doubles. Logarithmic work grows by one step. Exponential work is squared.
</toggle>

---

## Interview cheatsheet

- 2¹⁰ ≈ a thousand, 2²⁰ ≈ a million, 2³⁰ ≈ a billion.
- A day is about 100,000 seconds.
- Divide bits by 8 to get bytes.
- log₂ of a million is about 20, of a billion about 30.
- Say the rounding out loud: "about 100 a second, call it 500 at peak".

## Where this leads

- [Resource Estimation](/wiki/system-design/resource-estimation): uses this ladder to size servers and storage
- [Design URL Shortener](/wiki/system-design/design-url-shortener): the length of the code comes from the powers of 62 above
- [Data Structures Behind Databases](/wiki/system-design/data-structures-behind-databases): indexes are quick because their height grows like a logarithm

Sources: [NIST on binary prefixes](https://physics.nist.gov/cuu/Units/binary.html). The sums were checked in Python.
