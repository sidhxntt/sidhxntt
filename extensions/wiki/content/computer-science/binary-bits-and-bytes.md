---
title: "Binary, Bits and Bytes"
slug: "binary-bits-and-bytes"
section: "Computer Systems"
group: "Computer Basics"
order: 1001
icon: "🔢"
cover: "https://images.unsplash.com/photo-1600186403905-e08fca68e392"
coverPosition: "50%"
---

<callout icon="🔢" color="blue_bg">
<b>Everything inside a computer is stored as on or off, written as 1 or 0.</b> Numbers, letters, photos and programs are all patterns of those two values.

- One 1 or 0 is a <b>bit</b>. Eight of them make a <b>byte</b>, which has 256 possible patterns
- The pattern means nothing by itself. The program reading it decides whether it is a number, a letter or a colour
- Working directly on bits is fast and tiny, which is why permissions, network addresses and Bloom filters use it
</callout>


<table-of-contents />

---

## In plain words

Picture a row of eight light switches on a wall. Each one is either up or down. If you and a friend agree that "up, down, up..." stands for a particular number, you can send that number across the room by setting the switches.

That is all a computer does. It has billions of tiny electrical switches, called <b>transistors</b>, and people have agreed on what the patterns mean.

Why only two positions? Because telling "voltage" from "no voltage" is easy even when the wire is noisy. Telling ten voltage levels apart is hard and error-prone. Two values are slow to write by hand but very hard to misread.

The comparison stops here: wall switches stay put when the power goes out. Many of a computer's switches do not, which is the subject of [The Memory Hierarchy and Locality](/wiki/computer-science/the-memory-hierarchy-and-locality).

---

## Counting with two digits

You already know <b>decimal</b>, which has ten digits. In 352 the 3 is worth 3 × 100, the 5 is worth 5 × 10 and the 2 is worth 2 × 1. Each place is worth ten times the place on its right.

<b>Binary</b> works the same way with two digits, so each place is worth <b>twice</b> the place on its right.

![Add up the places that hold a 1](cs-binary-place-values.svg)

### Going the other way

To turn a decimal number into binary, keep dividing by two and write down the remainders. For 13:

| Step | Divide | Answer | Remainder |
| --- | --- | --- | --- |
| 1 | 13 ÷ 2 | 6 | 1 |
| 2 | 6 ÷ 2 | 3 | 0 |
| 3 | 3 ÷ 2 | 1 | 1 |
| 4 | 1 ÷ 2 | 0 | 1 |

Read the remainders from the bottom up: `1101`. Check: 8 + 4 + 1 = 13.

```py
print(bin(13), int("1101", 2))
print(bin(77), int("01001101", 2))
```

Output:

```text
0b1101 13
0b1001101 77
```

The `0b` in front only says "what follows is binary".

---

## Hexadecimal: binary for humans

Long rows of 1s and 0s are easy to misread. <b>Hexadecimal</b> (hex) uses sixteen digits: 0 to 9 and then A to F for ten to fifteen. One hex digit stands for exactly four bits, so a byte is always two hex digits.

| Binary | Hex | Decimal |
| --- | --- | --- |
| `0000` | 0 | 0 |
| `1001` | 9 | 9 |
| `1010` | A | 10 |
| `1111` | F | 15 |
| `0100 1101` | 4D | 77 |

You see hex in web colours (`#FF8800` is red 255, green 136, blue 0), in network card addresses, in memory addresses and in the output of hash functions.

---

## How the same byte becomes a number, a letter or a colour

### Whole numbers

Eight bits give 2 × 2 × 2 × 2 × 2 × 2 × 2 × 2 = 256 patterns, so an <b>unsigned</b> byte (no minus sign) holds 0 to 255. Every extra bit doubles the range.

| Size | Patterns | Unsigned range |
| --- | --- | --- |
| 8 bits | 256 | 0 to 255 |
| 16 bits | 65,536 | 0 to 65,535 |
| 32 bits | about 4.3 billion | 0 to 4,294,967,295 |
| 64 bits | about 1.8 × 10¹⁹ | enough for almost any counter |

### Negative numbers

Computers store negative numbers with a trick called <b>two's complement</b>: the leftmost bit is worth a <i>negative</i> amount. In a byte that place is worth −128 instead of +128.

- `0111 1111` is 64 + 32 + 16 + 8 + 4 + 2 + 1 = 127, the largest value
- `1000 0000` is −128, the smallest
- `1111 1111` is −128 + 127 = −1

The nice part is that ordinary addition still works without a special case for minus signs. The nasty part is what happens at the edge:

```py
import ctypes
print(ctypes.c_int8(127).value)
print(ctypes.c_int8(127 + 1).value)          # wraps round
print(ctypes.c_int32(2_147_483_647 + 1).value)
```

Output:

```text
127
-128
-2147483648
```

This is <b>overflow</b>. It is a real source of bugs: an order counter stored in 32 bits breaks after 2,147,483,647 orders. Python's own integers grow as needed, but database columns, file formats and most other languages have fixed sizes.

### Fractions

Numbers with a decimal point are usually stored as <b>floating point</b>: some bits hold the digits and some hold where the point goes. Just as 1 ÷ 3 never ends in decimal, 1 ÷ 10 never ends in binary, so it is rounded.

```py
from decimal import Decimal
print(0.1 + 0.2)
print(0.1 + 0.2 == 0.3)
print(Decimal("0.1") + Decimal("0.2"))
```

Output:

```text
0.30000000000000004
False
0.3
```

So never store money in a floating point type. Use whole paise or cents, or a decimal type.

### Text

Letters need an agreed list that gives each character a number. The old list, <b>ASCII</b>, had 128 entries, enough for English. <b>Unicode</b> covers every living script plus emoji. <b>UTF-8</b> is the usual way to write those numbers as bytes: common English letters take one byte, others take up to four.

```py
for ch in ["A", "é", "न", "🙂"]:
    b = ch.encode("utf-8")
    print(ch, "number", ord(ch), "| bytes", len(b), "|", b.hex(" "))
```

Output:

```text
A number 65 | bytes 1 | 41
é number 233 | bytes 2 | c3 a9
न number 2344 | bytes 3 | e0 a4 a8
🙂 number 128578 | bytes 4 | f0 9f 99 82
```

This is why "a 100 character limit" and "a 100 byte limit" are not the same thing.

---

## Working on the bits themselves

These operations look at two numbers place by place.

| Operation | Rule for each place | Common use |
| --- | --- | --- |
| AND `&` | 1 only if both are 1 | Keep some bits, clear the rest |
| OR `\|` | 1 if either is 1 | Switch a bit on |
| XOR `^` | 1 if they differ | Flip a bit, spot a difference |
| NOT `~` | Flip every bit | Build a mask |
| Shift left `<<` | Move everything one place left | Multiply by 2 |
| Shift right `>>` | Move everything one place right | Divide by 2, dropping the rest |

### Worked example: four permissions in one number

Give each permission its own switch. One small integer then holds the whole set.

```py
READ, WRITE, EXECUTE, ADMIN = 1, 2, 4, 8       # 0001, 0010, 0100, 1000

user = READ | WRITE                            # switch two bits on
print(f"{user:04b}")

print(bool(user & WRITE))                      # is WRITE on?
print(bool(user & ADMIN))                      # is ADMIN on?

user |= EXECUTE                                # grant
user &= ~WRITE                                 # take away
print(f"{user:04b}", user)
```

Output:

```text
0011
True
False
0101 5
```

A number used this way is a <b>bit mask</b>. Linux file permissions (`chmod 755`) are the same idea with three bits per group: 7 is `111`, 5 is `101`.

### A bitmap: a million yes/no answers in 125 KB

If you need one yes/no per user, one bit per user is enough. One million users need 1,000,000 ÷ 8 = 125,000 bytes.

```py
import sys
seen = bytearray(1_000_000 // 8)

def add(i): seen[i // 8] |= 1 << (i % 8)
def has(i): return bool(seen[i // 8] & (1 << (i % 8)))

add(42); add(999_999)
print(has(42), has(43), has(999_999))
print(len(seen), "bytes, against", sys.getsizeof([True] * 1_000_000), "for a Python list")
```

Output:

```text
True False True
125000 bytes, against 8000056 for a Python list
```

---

## Common mistakes

- <b>Mixing up bits and bytes.</b> Network speeds are in bits per second (Mbps), file sizes in bytes (MB). A 100 Mbps line moves about 12.5 MB each second.
- <b>Guessing the encoding.</b> Garbled text like `Ã©` means UTF-8 bytes were read as something else.
- <b>Forgetting byte order.</b> A number of several bytes can be written big end first (<b>big-endian</b>, used by network protocols) or little end first (<b>little-endian</b>, used by most processors). Both sides must agree.
- <b>Comparing floating point values with</b> `==`. Check that they are close enough instead.

---

## Deep dive (interview Q&A)

<toggle>
Why do computers use binary and not decimal?

Two levels are easy to tell apart on a noisy wire and cheap to build. Ten levels would need more precise, slower and more expensive parts.
</toggle>

<toggle>
How many values fit in n bits?

2ⁿ. Each extra bit doubles the count. Ten bits give 1,024, twenty give about a million, thirty about a billion.
</toggle>

<toggle>
How do you check whether a number is a power of two?

`n > 0 and n & (n - 1) == 0`. A power of two has a single 1 bit. Subtracting one turns that bit off and everything to its right on, so nothing overlaps.
</toggle>

<toggle>
How do you find the one number that appears once when all others appear twice?

XOR them all. A number XOR itself is 0, so every pair cancels and only the single one is left.
</toggle>

<toggle>
Why does 0.1 + 0.2 not equal 0.3?

None of the three can be written exactly in binary floating point. Each is rounded, and the rounding shows up in the 17th digit.
</toggle>

<toggle>
What is the difference between UTF-8 and Unicode?

Unicode is the list that gives each character a number. UTF-8 is one way to write that number as bytes.
</toggle>

---

## Interview cheatsheet

- 1 byte = 8 bits = 2 hex digits = 256 patterns.
- "n bits give 2ⁿ values. A signed 32-bit number stops at about 2.1 billion."
- AND keeps, OR switches on, XOR flips, shift doubles or halves.
- Money goes in whole cents or a decimal type, never in a float.
- One bit per item turns a million flags into 125 KB.

## Where this leads

- [Bloom Filters](/wiki/system-design/bloom-filters) and [HyperLogLog](/wiki/system-design/hyperloglog): both are clever uses of plain bit arrays
- [Unique ID Generators](/wiki/system-design/unique-id-generators): packs a time, a machine number and a counter into 64 bits by shifting
- [Geohash](/wiki/system-design/geohash): turns a place on the map into a string of bits

Sources: [NIST on binary prefixes](https://physics.nist.gov/cuu/Units/binary.html). The code on this page was run in Python 3.
