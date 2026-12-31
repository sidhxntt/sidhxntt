---
title: "The Data Link Layer: Frames, MAC Addresses and Error Checks"
slug: "the-data-link-layer-frames-mac-addresses-and-error-checks"
section: "Networks & Security"
group: "Network Basics"
order: 3004
icon: "🪪"
cover: "https://images.unsplash.com/photo-1780764374674-7eb0ec12b803"
coverPosition: "50%"
---

<callout icon="🪪" color="green_bg">
<b>The data link layer brings a frame safely from one machine to the next one. Only to the next, not further.</b>

- <b>MAC address:</b> the number of the network card. Valid only within your own network
- <b>Checksum:</b> every frame carries one. If it does not match, the frame is thrown away
- <b>Switch:</b> learns which address is behind which socket. <b>ARP:</b> finds the MAC address for an IP address
</callout>


<table-of-contents />

---

## In plain words

A letter goes from Delhi to Paris. On the envelope is the final address. But it does not fly there on its own: a postman carries it to the sorting office, a van to the airport, a plane to Paris.

Every one of these stages has <b>its own delivery note</b>: "from the post office to the airport". On arrival the note is thrown away and a new one is written for the next stage. The letter inside stays the same.

- The <b>letter</b> is the IP packet. Its address stays the same all the way.
- The <b>delivery note</b> is the <b>frame</b> with MAC addresses. New at every stage.
- "Parcel damaged, please reject" is the <b>checksum</b>.

Where the comparison stops: the postman brings a damaged parcel back. Ethernet simply throws it away and says nothing. Somebody further up has to notice that something is missing: [The Transport Layer: TCP and UDP](/wiki/computer-science/the-transport-layer-tcp-and-udp).

---

## The frame

![What a network card really sends](cs-ethernet-frame.svg)

```py
import struct, zlib
def frame(dst, src, kind, data):
    head = bytes.fromhex(dst.replace(":", "")) + bytes.fromhex(src.replace(":", "")) + struct.pack("!H", kind)
    body = data.ljust(46, b"\0")                                           # at least 46 bytes
    return head + body + struct.pack("<I", zlib.crc32(head + body))
def read(f):
    if zlib.crc32(f[:-4]) != struct.unpack("<I", f[-4:])[0]: return "checksum wrong, throw away"
    mac = lambda b: ":".join(f"{x:02x}" for x in b)
    return f"to {mac(f[:6])} from {mac(f[6:12])} type {f[12:14].hex()} content {f[14:-4].rstrip(bytes(1)).decode()}"

f = frame("aa:bb:cc:00:00:02", "aa:bb:cc:00:00:01", 0x0800, b"hello")
print(len(f), "bytes |", read(f))
damaged = bytearray(f); damaged[15] ^= 1                                    # one single bit flips
print(read(bytes(damaged)))
```

Output:

```text
64 bytes | to aa:bb:cc:00:00:02 from aa:bb:cc:00:00:01 type 0800 content hello
checksum wrong, throw away
```

| Field | Bytes | Meaning |
| --- | --- | --- |
| Preamble | 8 | 10101010...: "wake up, set your clock" |
| Target, sender | 6 + 6 | MAC addresses |
| Type | 2 | What is inside? 0x0800 = IPv4, 0x86dd = IPv6, 0x0806 = ARP |
| Content | 46 to 1,500 | Usually an IP packet |
| Checksum (FCS) | 4 | CRC over everything |

That is where the famous <b>1,500</b> comes from (MTU). In data centres <b>jumbo frames</b> with 9,000 are often used.

### Two halves

- <b>LLC:</b> the upper half, which says what is inside.
- <b>MAC</b> (Media Access Control): the lower half: who may send, addresses, checksum. That is where the name MAC address comes from.

---

## MAC addresses

48 bits, written as twelve hexadecimal digits. The first half belongs to the manufacturer. <code>ff:ff:ff:ff:ff:ff</code> means "to everybody" (<b>broadcast</b>).

```bash
python3 - <<'END'
def look(mac):
    first = int(mac.split(":")[0], 16)
    return f"{mac}: {'group' if first & 1 else 'single'}, {'made up locally' if first & 2 else 'from a manufacturer ' + mac[:8]}"
for m in ("00:1a:2b:3c:4d:5e", "02:42:ac:11:00:02", "ff:ff:ff:ff:ff:ff"): print(look(m))
END
```

Output:

```text
00:1a:2b:3c:4d:5e: single, from a manufacturer 00:1a:2b
02:42:ac:11:00:02: single, made up locally
ff:ff:ff:ff:ff:ff: group, made up locally
```

The old saying "it is burnt in and unique in the world" is no longer true. It can be changed with one command, virtual machines and containers invent theirs, and phones use a <b>random</b> one for each Wi-Fi, so that nobody can follow you. So never use it as a proof of identity.

| | MAC address | IP address |
| --- | --- | --- |
| Belongs to | The network card | The place in the network |
| Valid | In your own network | Worldwide |
| On the journey | New at every stage | Stays the same (except with NAT) |
| Comparable to | Name | Postal address |

### ARP: from the IP to the MAC address

Your computer wants to go to 192.168.1.7, but the frame needs a MAC address. So it shouts to everybody: "Who has 192.168.1.7?" The right one answers, the answer is noted for a while. (With IPv6 this is called <b>NDP</b>.)

If the target is <b>outside</b> your network, you do not ask for its address, but for that of the <b>router</b>.

ARP believes everybody. In a foreign Wi-Fi somebody can answer "that's me!" and read along (<b>ARP spoofing</b>). That is one more reason why everything has to be encrypted: [TLS, HTTPS and Certificates](/wiki/computer-science/tls-https-and-certificates).

---

## The switch learns

```py
class Switch:
    def __init__(self, ports): self.ports, self.table = ports, {}
    def receive(self, port, src, dst):
        self.table[src] = port                                             # now I know where the sender sits
        if dst in self.table: return f"{src}->{dst}: only to socket {self.table[dst]}"
        return f"{src}->{dst}: unknown, to all others {[p for p in self.ports if p != port]}"
s = Switch([1, 2, 3, 4])
for port, src, dst in ((1, "A", "B"), (2, "B", "A"), (1, "A", "B"), (3, "C", "everybody")): print(s.receive(port, src, dst))
```

Output:

```text
A->B: unknown, to all others [2, 3, 4]
B->A: only to socket 1
A->B: only to socket 2
C->everybody: unknown, to all others [1, 2, 4]
```

Nobody has to set anything up. Two consequences:

- <b>Loops are deadly.</b> Two cables between the same switches, and a broadcast circles for ever. The <b>Spanning Tree Protocol</b> switches off superfluous paths.
- <b>VLAN:</b> a number in the frame divides one switch into several separate networks. Guests here, accounting there, on the same device.

![IP addresses stay, MAC addresses change at every hop](cs-hop-by-hop.svg)

---

## Finding errors

| Kind | What |
| --- | --- |
| <b>Single-bit error</b> | One bit has flipped |
| <b>Multiple-bit error</b> | Several, scattered |
| <b>Burst error</b> | A whole stretch. The most common: a lightning strike does not hit just one bit |

### Parity: the simplest check

One extra bit, so that the number of ones is even.

```py
import random, zlib
def parity(b): return sum(b) % 2
data = [1, 0, 1, 1, 0, 0, 1]; sent = data + [parity(data)]; print("sent:", sent)
one = sent[:]; one[2] ^= 1; two = one[:]; two[5] ^= 1
print("one bit flipped:", "noticed" if parity(one) else "NOT noticed", "| two bits flipped:", "noticed" if parity(two) else "NOT noticed")

r = random.Random(1); msg = bytes(r.randrange(256) for _ in range(200)); missed = {"parity": 0, "CRC-32": 0}
for _ in range(100_000):
    bad = bytearray(msg); at = r.randrange(1500)
    for i in range(at, at + 30):                                            # a burst of up to 30 bits
        if r.random() < .5: bad[i // 8] ^= 1 << (i % 8)
    if bytes(bad) == msg: continue
    missed["parity"] += parity([b.bit_count() for b in bad]) == parity([b.bit_count() for b in msg]); missed["CRC-32"] += zlib.crc32(bad) == zlib.crc32(msg)
print("100,000 bursts, not noticed:", {k: f"{v / 1000:.0f}%" for k, v in missed.items()})
```

Output:

```text
sent: [1, 0, 1, 1, 0, 0, 1, 0]
one bit flipped: noticed | two bits flipped: NOT noticed
100,000 bursts, not noticed: {'parity': '50%', 'CRC-32': '0%'}
```

### CRC: division with a remainder

The idea in everyday numbers: you want to send 1,234. You both agree on 97. 1,234 divided by 97 leaves a remainder of 70. You send "1,234, remainder 70". The receiver divides too. If the remainder is different, something is broken.

CRC does this with bits instead of numbers, and "minus" is simply XOR, so it can be built from a few switches in the network card:

```py
def remainder(bits, poly):
    b = [int(x) for x in bits]
    for i in range(len(b) - len(poly) + 1):
        if b[i]:
            for j, p in enumerate(poly): b[i + j] ^= int(p)                # subtract, without carrying over
    return "".join(map(str, b[-(len(poly) - 1):]))
data, poly = "1101011011", "10011"
r = remainder(data + "0000", poly); print("remainder:", r, "| sent:", data + r)
print("check:", remainder(data + r, poly), "| with an error:", remainder("1101111011" + r, poly))
```

Output:

```text
remainder: 1110 | sent: 11010110111110
check: 0000 | with an error: 1010
```

CRC-32 finds <b>every</b> burst up to 32 bits. But it protects against <b>chance</b>, not against malice: whoever changes the content simply calculates the checksum anew. Against that you need [Cryptographic Hashing and Storing Passwords](/wiki/computer-science/cryptographic-hashing-and-storing-passwords) with a key.

### Repairing without asking

<b>Forward error correction:</b> send so much extra that the receiver can repair it. The classic is the <b>Hamming code</b>: 4 bits of data, 3 check bits, and the three together name the <b>position</b> of the error.

```py
def encode(d): a, b, c, e = d; return [a ^ b ^ e, a ^ c ^ e, a, b ^ c ^ e, b, c, e]
def repair(w):
    w = w[:]; pos = (w[0] ^ w[2] ^ w[4] ^ w[6]) + 2 * (w[1] ^ w[2] ^ w[5] ^ w[6]) + 4 * (w[3] ^ w[4] ^ w[5] ^ w[6])
    if pos: w[pos - 1] ^= 1
    return [w[2], w[4], w[5], w[6]], pos
word = encode([1, 0, 1, 1]); print("sent:", word)
bad = word[:]; bad[4] ^= 1; data, pos = repair(bad); print("received:", bad, "-> error at position", pos, "-> data", data)
print("every single error in every word repaired:", all(repair([x ^ (i == k) for i, x in enumerate(encode(d))])[0] == d for k in range(7) for d in ([a, b, c, e] for a in (0, 1) for b in (0, 1) for c in (0, 1) for e in (0, 1))))
```

Output:

```text
sent: [0, 1, 1, 0, 0, 1, 1]
received: [0, 1, 1, 0, 1, 1, 1] -> error at position 5 -> data [1, 0, 1, 1]
every single error in every word repaired: True
```

- <b>Ask again</b> (backward correction): cheap if errors are rare and the way is short. Cable.
- <b>Repair</b> (forward correction): if asking again takes too long or is impossible. Satellite, Wi-Fi, QR codes, server memory (ECC).

---

## Not too fast, and nothing lost

<b>Flow control:</b> the receiver must be able to keep up. <b>Error control</b> (ARQ): whatever is missing is sent again.

![Frame 2 gets lost. What is sent again?](cs-arq.svg)

| Method | Idea | Sent again after a loss |
| --- | --- | --- |
| <b>Stop-and-wait</b> | Send one, wait for the answer | That one |
| <b>Go-back-N</b> | Several on the way (<b>sliding window</b>) | The lost one <b>and everything after it</b> |
| <b>Selective repeat</b> | Several on the way, the receiver keeps the rest | <b>Only</b> the lost one |

```py
import random
def run(frames, window, loss, keep, seed=3):
    r = random.Random(seed); base = sent = rounds = 0; have = set()
    while base < frames:
        rounds += 1; broken = False
        for i in range(base, min(base + window, frames)):
            if i in have: continue
            sent += 1; ok = r.random() > loss
            if ok and (keep or not broken): have.add(i)
            if not ok: broken = True
        while base in have: base += 1
    return rounds, sent
print("1,000 frames, 2% get lost      round trips   sent")
for name, a in (("stop-and-wait", (1, .02, False)), ("go-back-N, window 20", (20, .02, False)), ("selective repeat, window 20", (20, .02, True))): print(f"{name:<32}{run(1000, *a)[0]:>8}{run(1000, *a)[1]:>8}")
```

Output:

```text
1,000 frames, 2% get lost      round trips   sent
stop-and-wait                       1017    1017
go-back-N, window 20                  60    1188
selective repeat, window 20           60    1017
```

Stop-and-wait is fine in a cable of ten metres. To a satellite (half a second there and back) you would send two frames per second.

You will find the same thing again one floor higher in TCP. Ethernet itself does <b>not</b> repeat anything, because errors are rare in a cable. Wi-Fi does, for every single frame.

---

## Who may speak?

When everybody hangs on the same line or shares the same air, two can speak at the same time (<b>collision</b>).

- <b>CSMA/CD</b> (old Ethernet): listen first. If it is quiet, send. If somebody else speaks at the same time: stop, wait for a random time, try again. The time doubles with every further attempt.
- <b>CSMA/CA</b> (Wi-Fi): you cannot hear others while you are shouting yourself. So <b>avoid</b> it: wait a random time beforehand, and have every frame confirmed.

With switches and full duplex every computer has its own line today. There are no collisions there any more. CSMA/CD is history, its idea "wait randomly and longer each time" is not: it is called <b>exponential backoff with jitter</b> and is in every good client. [Timeout, Retries, Circuit Breaker, Fallbacks & Service Discovery](/wiki/system-design/timeout-retries-circuit-breaker-fallbacks-service-discovery)

---

## Worked example: what happens with one ping?

Your laptop (192.168.1.5) sends to 142.250.1.1:

1. Is the target in my network? No, it does not start with 192.168.1. So to the router, 192.168.1.1.
2. ARP: "Who has 192.168.1.1?" Answer: <code>cc:...:01</code>.
3. Frame: to <code>cc:...:01</code>. Inside it: packet to 142.250.1.1.
4. The router checks the checksum, unpacks, looks into its table, and <b>packs a new frame</b> for the next stage.
5. This goes on ten to fifteen times.

---

## Common mistakes

- <b>"The MAC address of the server."</b> You never see it, only that of your router.
- <b>Using MAC addresses as protection.</b> They can be changed in seconds.
- <b>"CRC protects against manipulation."</b>
- <b>Mixing up switch and router.</b> Switch: MAC, one network. Router: IP, between networks.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between a MAC and an IP address?

The MAC address identifies the network card on the local network and changes at every hop. The IP address identifies the machine in the overall network and stays the same on the way.
</toggle>

<toggle>
How does a switch learn?

It notes the sender address and the port of every frame. It sends unknown targets to all ports, known ones only to the right one.
</toggle>

<toggle>
What does ARP do?

It finds the MAC address for a known IP address in the local network by asking everybody. IPv6 uses NDP for this.
</toggle>

<toggle>
What is the difference between Go-Back-N and Selective Repeat?

Go-Back-N repeats everything from the lost frame onwards. Selective Repeat repeats only the lost one, but the receiver needs a buffer.
</toggle>

<toggle>
Why does Wi-Fi use CSMA/CA instead of CD?

A radio cannot reliably hear others while it is sending, and some stations do not hear each other at all (hidden node).
</toggle>

<toggle>
Can parity find all errors?

No, only an odd number of flipped bits.
</toggle>

---

## Interview cheatsheet

- Frame: target, sender, type, content, CRC.
- MAC changes, IP stays.
- Switch learns from senders.
- Parity: odd. CRC-32: every burst up to 32. Hamming: repairs one.
- Backoff: random and doubling.

## Where this leads

- [The Network Layer: IP, Subnets and Routing](/wiki/computer-science/the-network-layer-ip-subnets-and-routing): beyond your own network
- [The Transport Layer: TCP and UDP](/wiki/computer-science/the-transport-layer-tcp-and-udp): what checks the whole way
- [Timeout, Retries, Circuit Breaker, Fallbacks & Service Discovery](/wiki/system-design/timeout-retries-circuit-breaker-fallbacks-service-discovery): waiting randomly, as with old Ethernet
- [VPC: Your Private Network](/wiki/computer-science/vpc-your-private-network): networks that only exist as software

Sources: own programs in Python 3.13. The frame format follows the usual description of Ethernet II.
